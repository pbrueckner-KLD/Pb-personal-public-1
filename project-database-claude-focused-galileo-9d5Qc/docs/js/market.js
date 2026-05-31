const STOCK_DEFS = [
  { symbol: 'APEX',  name: 'Apex Technologies',    price: 152.40, vol: 0.022, sector: 'Tech' },
  { symbol: 'NOVA',  name: 'Nova Energy Corp',      price:  44.80, vol: 0.014, sector: 'Energy' },
  { symbol: 'CREST', name: 'Crestwood Financials',  price:  78.50, vol: 0.011, sector: 'Finance' },
  { symbol: 'PULSE', name: 'Pulse Healthcare',      price:  91.20, vol: 0.017, sector: 'Health' },
  { symbol: 'FORGE', name: 'Forge Industries',      price:  35.60, vol: 0.024, sector: 'Industrial' },
  { symbol: 'NEXUS', name: 'Nexus Networks',        price: 218.00, vol: 0.021, sector: 'Tech' },
  { symbol: 'BLOOM', name: 'Bloom Retail Group',    price:  54.30, vol: 0.013, sector: 'Retail' },
  { symbol: 'TITAN', name: 'Titan Resources',       price: 109.70, vol: 0.019, sector: 'Mining' },
  { symbol: 'SWIFT', name: 'Swift Logistics',       price:  67.40, vol: 0.015, sector: 'Transport' },
  { symbol: 'ORBIT', name: 'Orbit Aerospace',       price: 184.50, vol: 0.027, sector: 'Aerospace' },
  { symbol: 'RIDGE', name: 'Ridgeline REIT',        price:  41.90, vol: 0.009, sector: 'Real Estate' },
  { symbol: 'FLUX',  name: 'Flux Semiconductors',   price: 308.00, vol: 0.030, sector: 'Tech' },
];

const NEWS_TEMPLATES = [
  ['{name} beats earnings estimates by 12%',        0.040],
  ['{name} misses revenue targets',                 -0.030],
  ['{sym} upgraded to Strong Buy by analysts',       0.025],
  ['{sym} downgraded on valuation concerns',        -0.020],
  ['{name} announces $500M share buyback',           0.035],
  ['{name} faces regulatory investigation',         -0.045],
  ['{name} secures major government contract',       0.050],
  ['{sym} CFO resigns unexpectedly',               -0.040],
  ['{name} raises full-year guidance',               0.030],
  ['{name} cuts dividend amid cash flow concerns',  -0.025],
];

class Market {
  constructor() {
    this.stocks   = {};
    this.history  = {};
    this.news     = [];
    this.tickCount = 0;
    this.simMins  = 9 * 60 + 30;

    STOCK_DEFS.forEach(s => {
      const prev = parseFloat((s.price * (1 + (Math.random() - 0.5) * 0.03)).toFixed(2));
      this.stocks[s.symbol] = {
        symbol:     s.symbol,
        name:       s.name,
        price:      s.price,
        open:       s.price,
        high:       s.price,
        low:        s.price,
        prevClose:  prev,
        vol:        s.vol,
        sector:     s.sector,
        volume:     Math.floor(50000 + Math.random() * 150000),
        change:     parseFloat((s.price - prev).toFixed(2)),
        changePct:  parseFloat(((s.price - prev) / prev * 100).toFixed(2)),
      };
      this.history[s.symbol] = new Array(60).fill(s.price);
    });
  }

  // Box-Muller normal distribution
  _gauss(std = 1) {
    let u, v;
    do { u = Math.random(); } while (u === 0);
    do { v = Math.random(); } while (v === 0);
    return std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  tick() {
    this.tickCount++;
    this.simMins++;
    const mktShock = this._gauss(0.0025);

    Object.values(this.stocks).forEach(s => {
      const shock = this._gauss(s.vol) + mktShock * 0.4;
      const newPrice = parseFloat(Math.max(s.price * Math.exp(shock), 0.01).toFixed(2));
      s.price    = newPrice;
      s.high     = Math.max(s.high, newPrice);
      s.low      = Math.min(s.low, newPrice);
      s.volume  += Math.floor(Math.random() * 8000 + 200);
      s.change   = parseFloat((newPrice - s.prevClose).toFixed(2));
      s.changePct = parseFloat((s.change / s.prevClose * 100).toFixed(2));

      const hist = this.history[s.symbol];
      hist.push(newPrice);
      if (hist.length > 120) hist.shift();
    });

    if (Math.random() < 0.04) this._generateNews();
  }

  _generateNews() {
    const symbols = Object.keys(this.stocks);
    const symbol  = symbols[Math.floor(Math.random() * symbols.length)];
    const stock   = this.stocks[symbol];
    const [tmpl, impact] = NEWS_TEMPLATES[Math.floor(Math.random() * NEWS_TEMPLATES.length)];
    const headline = tmpl.replace('{name}', stock.name).replace('{sym}', symbol);

    stock.price = parseFloat(Math.max(stock.price * (1 + impact), 0.01).toFixed(2));
    stock.change = parseFloat((stock.price - stock.prevClose).toFixed(2));
    stock.changePct = parseFloat((stock.change / stock.prevClose * 100).toFixed(2));

    const hist = this.history[symbol];
    hist.push(stock.price);
    if (hist.length > 120) hist.shift();

    this.news.unshift({
      symbol, headline, impact,
      time: this.getTime(),
    });
    if (this.news.length > 15) this.news.pop();
  }

  getTime() {
    const total = this.simMins % (24 * 60);
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
}
