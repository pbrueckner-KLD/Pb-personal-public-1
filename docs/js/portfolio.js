class Portfolio {
  constructor(startingCash = 10000) {
    this.cash         = startingCash;
    this.startingCash = startingCash;
    this.positions    = {};   // symbol → { qty, avgCost }
    this.trades       = [];
  }

  executeTrade(symbol, action, quantity, market) {
    quantity = parseInt(quantity);
    if (!quantity || quantity < 1) {
      return { success: false, error: 'Quantity must be at least 1' };
    }

    const stock = market.stocks[symbol];
    if (!stock) return { success: false, error: `Unknown symbol: ${symbol}` };

    const price = stock.price;
    const total = parseFloat((price * quantity).toFixed(2));

    if (action === 'buy') {
      if (total > this.cash) {
        const maxBuy = Math.floor(this.cash / price);
        return {
          success: false,
          error: `Need $${total.toLocaleString('en-US', { minimumFractionDigits: 2 })}, ` +
                 `have $${this.cash.toFixed(2)}. Max: ${maxBuy} shares.`,
        };
      }
      this.cash = parseFloat((this.cash - total).toFixed(2));
      const pos = this.positions[symbol];
      if (pos) {
        const newQty = pos.qty + quantity;
        pos.avgCost  = parseFloat(((pos.avgCost * pos.qty + total) / newQty).toFixed(4));
        pos.qty      = newQty;
      } else {
        this.positions[symbol] = { qty: quantity, avgCost: price };
      }

    } else if (action === 'sell') {
      const pos  = this.positions[symbol];
      const held = pos ? pos.qty : 0;
      if (quantity > held) {
        return { success: false, error: `You only hold ${held} shares of ${symbol}.` };
      }
      this.cash    = parseFloat((this.cash + total).toFixed(2));
      pos.qty     -= quantity;
      if (pos.qty === 0) delete this.positions[symbol];

    } else {
      return { success: false, error: 'Action must be buy or sell' };
    }

    const trade = { symbol, action: action.toUpperCase(), quantity, price, total };
    this.trades.unshift(trade);
    if (this.trades.length > 50) this.trades.pop();

    return { success: true, trade };
  }

  getState(market) {
    let holdings = 0;
    const positions = Object.entries(this.positions).map(([symbol, pos]) => {
      const stock     = market.stocks[symbol];
      const price     = stock ? stock.price : 0;
      const value     = parseFloat((price * pos.qty).toFixed(2));
      holdings       += value;
      const unrealized    = parseFloat(((price - pos.avgCost) * pos.qty).toFixed(2));
      const unrealizedPct = parseFloat(((price - pos.avgCost) / pos.avgCost * 100).toFixed(2));
      return {
        symbol,
        qty:         pos.qty,
        avgCost:     pos.avgCost,
        currentPrice: price,
        value,
        unrealized,
        unrealizedPct,
        changePct:   stock ? stock.changePct : 0,
      };
    });
    holdings = parseFloat(holdings.toFixed(2));
    const totalValue = parseFloat((this.cash + holdings).toFixed(2));
    const pnl        = parseFloat((totalValue - this.startingCash).toFixed(2));
    const pnlPct     = parseFloat((pnl / this.startingCash * 100).toFixed(2));
    return {
      cash: this.cash,
      holdings,
      totalValue,
      pnl,
      pnlPct,
      positions,
      trades: this.trades.slice(0, 25),
      startingCash: this.startingCash,
    };
  }

  // Persist portfolio state to localStorage
  save() {
    try {
      localStorage.setItem('tradesim_portfolio', JSON.stringify({
        cash:         this.cash,
        startingCash: this.startingCash,
        positions:    this.positions,
        trades:       this.trades,
      }));
    } catch (_) {}
  }

  // Restore from localStorage
  static load() {
    try {
      const raw = localStorage.getItem('tradesim_portfolio');
      if (!raw) return null;
      const data = JSON.parse(raw);
      const p    = new Portfolio(data.startingCash);
      p.cash      = data.cash;
      p.positions = data.positions || {};
      p.trades    = data.trades    || [];
      return p;
    } catch (_) {
      return null;
    }
  }
}
