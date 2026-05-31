from flask import Flask, render_template, jsonify, request, session
from simulator.market import Market
from simulator.portfolio import Portfolio
import os
import uuid

app = Flask(__name__)
app.secret_key = os.urandom(24)

market = Market()
portfolios = {}


@app.route('/')
def index():
    if 'user_id' not in session:
        session['user_id'] = str(uuid.uuid4())
    uid = session['user_id']
    if uid not in portfolios:
        portfolios[uid] = Portfolio()
    return render_template('index.html')


@app.route('/api/market')
def api_market():
    market.tick()
    return jsonify(market.get_state())


@app.route('/api/portfolio')
def api_portfolio():
    uid = session.get('user_id')
    if not uid or uid not in portfolios:
        return jsonify({'error': 'no session'}), 400
    return jsonify(portfolios[uid].get_state(market))


@app.route('/api/trade', methods=['POST'])
def api_trade():
    uid = session.get('user_id')
    if not uid or uid not in portfolios:
        return jsonify({'error': 'no session'}), 400
    data = request.get_json()
    result = portfolios[uid].execute_trade(
        data['symbol'], data['action'], int(data['quantity']), market
    )
    if result['success']:
        portfolio_state = portfolios[uid].get_state(market)
        result['portfolio'] = portfolio_state
    return jsonify(result)


@app.route('/api/reset', methods=['POST'])
def api_reset():
    uid = session.get('user_id')
    if uid:
        portfolios[uid] = Portfolio()
    return jsonify({'success': True})


if __name__ == '__main__':
    app.run(debug=True, port=5000)
