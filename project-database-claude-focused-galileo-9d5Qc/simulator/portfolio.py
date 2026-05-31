class Portfolio:
    def __init__(self, starting_cash=10000.0):
        self.cash = starting_cash
        self.starting_cash = starting_cash
        self.positions = {}   # symbol -> {'qty': int, 'avg_cost': float}
        self.trades = []

    def execute_trade(self, symbol, action, quantity, market):
        if quantity <= 0:
            return {'success': False, 'error': 'Quantity must be at least 1'}

        price = market.get_price(symbol)
        if price is None:
            return {'success': False, 'error': f'Unknown symbol: {symbol}'}

        total = round(price * quantity, 2)

        if action == 'buy':
            if total > self.cash:
                affordable = int(self.cash / price)
                return {
                    'success': False,
                    'error': (
                        f'Insufficient funds. Need ${total:,.2f}, '
                        f'have ${self.cash:,.2f}. '
                        f'Max you can buy: {affordable} shares.'
                    )
                }
            self.cash = round(self.cash - total, 2)
            pos = self.positions.get(symbol)
            if pos:
                new_qty = pos['qty'] + quantity
                pos['avg_cost'] = round(
                    (pos['avg_cost'] * pos['qty'] + total) / new_qty, 4
                )
                pos['qty'] = new_qty
            else:
                self.positions[symbol] = {'qty': quantity, 'avg_cost': price}

        elif action == 'sell':
            pos = self.positions.get(symbol)
            held = pos['qty'] if pos else 0
            if quantity > held:
                return {
                    'success': False,
                    'error': f'You only hold {held} shares of {symbol}.'
                }
            self.cash = round(self.cash + total, 2)
            pos['qty'] -= quantity
            if pos['qty'] == 0:
                del self.positions[symbol]

        else:
            return {'success': False, 'error': 'Action must be buy or sell'}

        trade = {
            'symbol':   symbol,
            'action':   action.upper(),
            'quantity': quantity,
            'price':    price,
            'total':    total,
        }
        self.trades.insert(0, trade)
        if len(self.trades) > 50:
            self.trades.pop()

        return {'success': True, 'trade': trade}

    def get_state(self, market):
        positions_out = []
        holdings_value = 0.0

        for symbol, pos in self.positions.items():
            price = market.get_price(symbol)
            if price is None:
                continue
            value = round(price * pos['qty'], 2)
            holdings_value += value
            unrealized = round((price - pos['avg_cost']) * pos['qty'], 2)
            unrealized_pct = round((price - pos['avg_cost']) / pos['avg_cost'] * 100, 2)
            stock = market.get_stock(symbol)
            positions_out.append({
                'symbol':        symbol,
                'qty':           pos['qty'],
                'avg_cost':      pos['avg_cost'],
                'current_price': price,
                'value':         value,
                'unrealized':    unrealized,
                'unrealized_pct': unrealized_pct,
                'change_pct':    stock['change_pct'] if stock else 0,
            })

        total_value = round(self.cash + holdings_value, 2)
        pnl = round(total_value - self.starting_cash, 2)
        pnl_pct = round(pnl / self.starting_cash * 100, 2)

        return {
            'cash':         round(self.cash, 2),
            'holdings':     round(holdings_value, 2),
            'total_value':  total_value,
            'pnl':          pnl,
            'pnl_pct':      pnl_pct,
            'positions':    positions_out,
            'trades':       self.trades[:25],
            'starting_cash': self.starting_cash,
        }
