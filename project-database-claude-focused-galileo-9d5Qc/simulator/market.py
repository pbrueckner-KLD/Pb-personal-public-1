import random
import math
from datetime import datetime, timedelta

STOCK_DEFINITIONS = [
    {'symbol': 'APEX',  'name': 'Apex Technologies',    'price': 152.40, 'vol': 0.022, 'sector': 'Tech'},
    {'symbol': 'NOVA',  'name': 'Nova Energy Corp',      'price':  44.80, 'vol': 0.014, 'sector': 'Energy'},
    {'symbol': 'CREST', 'name': 'Crestwood Financials',  'price':  78.50, 'vol': 0.011, 'sector': 'Finance'},
    {'symbol': 'PULSE', 'name': 'Pulse Healthcare',      'price':  91.20, 'vol': 0.017, 'sector': 'Health'},
    {'symbol': 'FORGE', 'name': 'Forge Industries',      'price':  35.60, 'vol': 0.024, 'sector': 'Industrial'},
    {'symbol': 'NEXUS', 'name': 'Nexus Networks',        'price': 218.00, 'vol': 0.021, 'sector': 'Tech'},
    {'symbol': 'BLOOM', 'name': 'Bloom Retail Group',    'price':  54.30, 'vol': 0.013, 'sector': 'Retail'},
    {'symbol': 'TITAN', 'name': 'Titan Resources',       'price': 109.70, 'vol': 0.019, 'sector': 'Mining'},
    {'symbol': 'SWIFT', 'name': 'Swift Logistics',       'price':  67.40, 'vol': 0.015, 'sector': 'Transport'},
    {'symbol': 'ORBIT', 'name': 'Orbit Aerospace',       'price': 184.50, 'vol': 0.027, 'sector': 'Aerospace'},
    {'symbol': 'RIDGE', 'name': 'Ridgeline REIT',        'price':  41.90, 'vol': 0.009, 'sector': 'Real Estate'},
    {'symbol': 'FLUX',  'name': 'Flux Semiconductors',   'price': 308.00, 'vol': 0.030, 'sector': 'Tech'},
]

NEWS_TEMPLATES = [
    ('{name} beats earnings estimates by 12%', 0.04),
    ('{name} misses revenue targets', -0.03),
    ('{symbol} upgraded to Strong Buy by analysts', 0.025),
    ('{symbol} downgraded on valuation concerns', -0.02),
    ('{name} announces $500M share buyback', 0.035),
    ('{name} faces regulatory investigation', -0.045),
    ('{name} secures major government contract', 0.05),
    ('{symbol} CFO resigns unexpectedly', -0.04),
    ('{name} raises full-year guidance', 0.03),
    ('{name} cuts dividend amid cash flow concerns', -0.025),
]


class Market:
    def __init__(self):
        self.stocks = {}
        self.history = {}
        self.news = []
        self.sim_time = datetime.now().replace(hour=9, minute=30, second=0, microsecond=0)
        self.tick_count = 0

        for s in STOCK_DEFINITIONS:
            prev = round(s['price'] * (1 + random.uniform(-0.015, 0.015)), 2)
            self.stocks[s['symbol']] = {
                'symbol':     s['symbol'],
                'name':       s['name'],
                'price':      s['price'],
                'open':       s['price'],
                'high':       s['price'],
                'low':        s['price'],
                'prev_close': prev,
                'vol':        s['vol'],
                'sector':     s['sector'],
                'volume':     random.randint(50000, 200000),
                'change':     round(s['price'] - prev, 2),
                'change_pct': round((s['price'] - prev) / prev * 100, 2),
            }
            self.history[s['symbol']] = [round(s['price'], 2)] * 60

    def tick(self):
        self.tick_count += 1
        self.sim_time += timedelta(minutes=1)

        market_shock = random.gauss(0, 0.0025)

        for symbol, stock in self.stocks.items():
            shock = random.gauss(0, stock['vol']) + market_shock * 0.4
            new_price = max(stock['price'] * math.exp(shock), 0.01)
            new_price = round(new_price, 2)

            stock['price'] = new_price
            stock['high'] = max(stock['high'], new_price)
            stock['low'] = min(stock['low'], new_price)
            stock['volume'] += random.randint(200, 8000)
            stock['change'] = round(new_price - stock['prev_close'], 2)
            stock['change_pct'] = round(stock['change'] / stock['prev_close'] * 100, 2)

            hist = self.history[symbol]
            hist.append(new_price)
            if len(hist) > 120:
                hist.pop(0)

        # Rare news event
        if random.random() < 0.04:
            self._generate_news()

    def _generate_news(self):
        symbol = random.choice(list(self.stocks.keys()))
        stock = self.stocks[symbol]
        template, impact = random.choice(NEWS_TEMPLATES)
        headline = template.format(name=stock['name'], symbol=symbol)

        # Apply impact
        stock['price'] = round(stock['price'] * (1 + impact), 2)
        stock['change'] = round(stock['price'] - stock['prev_close'], 2)
        stock['change_pct'] = round(stock['change'] / stock['prev_close'] * 100, 2)

        self.news.insert(0, {
            'headline': headline,
            'symbol': symbol,
            'impact': impact,
            'time': self.sim_time.strftime('%H:%M'),
        })
        if len(self.news) > 10:
            self.news.pop()

    def get_state(self):
        return {
            'stocks':  list(self.stocks.values()),
            'history': self.history,
            'news':    self.news,
            'time':    self.sim_time.strftime('%H:%M'),
            'tick':    self.tick_count,
        }

    def get_price(self, symbol):
        s = self.stocks.get(symbol)
        return s['price'] if s else None

    def get_stock(self, symbol):
        return self.stocks.get(symbol)
