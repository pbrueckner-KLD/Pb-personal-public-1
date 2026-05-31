/* ===== GLOBALS ===== */
const market    = new Market();
let portfolio   = Portfolio.load() || new Portfolio();
let selected    = null;
let priceChart  = null;
let tickTimer   = null;
let tickMs      = 2000;
let activeTab   = 'market';

/* ===== HELPERS ===== */
const $ = id => document.getElementById(id);
const fmt  = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtP = n => (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
const cls  = n => n > 0 ? 'green' : n < 0 ? 'red' : 'neutral';
const arr  = n => n > 0 ? '▲' : n < 0 ? '▼' : '—';

function movingAvg(data, period) {
  return data.map((_, i) => {
    if (i < period - 1) return null;
    return data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
  });
}

/* ===== TAB NAVIGATION ===== */
function switchTab(name, btn) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  $('tab-' + name).classList.add('active');
  btn.classList.add('active');
  activeTab = name;
  if (name === 'trade' && selected) renderChart(selected);
}

/* ===== CHART ===== */
function initChart() {
  const ctx = $('priceChart').getContext('2d');
  priceChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Price',
          data: [],
          borderColor: '#58a6ff',
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          backgroundColor: 'rgba(88,166,255,0.07)',
          tension: 0.25,
        },
        {
          label: 'MA-20',
          data: [],
          borderColor: '#e3b341',
          borderWidth: 1.5,
          borderDash: [4, 3],
          pointRadius: 0,
          fill: false,
          tension: 0.25,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1c2333',
          titleColor: '#8b949e',
          bodyColor: '#e6edf3',
          borderColor: '#30363d',
          borderWidth: 1,
          callbacks: {
            label: ctx => `${ctx.dataset.label}: $${ctx.parsed.y.toFixed(2)}`,
          },
        },
      },
      scales: {
        x: {
          display: false,
        },
        y: {
          position: 'right',
          ticks: {
            color: '#8b949e',
            font: { size: 10, family: 'monospace' },
            maxTicksLimit: 5,
            callback: v => '$' + v.toFixed(0),
          },
          grid: { color: '#21262d' },
        },
      },
    },
  });
}

function renderChart(symbol) {
  if (!priceChart) return;
  const hist = market.history[symbol];
  if (!hist) return;
  priceChart.data.labels           = hist.map(() => '');
  priceChart.data.datasets[0].data = hist;
  priceChart.data.datasets[1].data = movingAvg(hist, 20);
  const min = Math.min(...hist), max = Math.max(...hist);
  const pad = (max - min) * 0.1 || 1;
  priceChart.options.scales.y.min = min - pad;
  priceChart.options.scales.y.max = max + pad;
  priceChart.update();
}

/* ===== SELECT STOCK ===== */
function selectStock(symbol) {
  selected = symbol;
  const s = market.stocks[symbol];

  // Update trade tab header
  $('sel-symbol').textContent = s.symbol;
  $('sel-name').textContent   = s.name + ' · ' + s.sector;
  $('sel-price').textContent  = '$' + fmt(s.price);
  $('sel-chg').textContent    = arr(s.changePct) + ' ' + fmtP(s.changePct);
  $('sel-chg').className      = 'sel-chg ' + cls(s.changePct);

  renderChart(symbol);
  updateOrderMeta();

  // Highlight active row
  document.querySelectorAll('.stock-row').forEach(r => r.classList.remove('active'));
  const row = $('srow-' + symbol);
  if (row) row.classList.add('active');
}

function updateOrderMeta() {
  if (!selected) return;
  const s   = market.stocks[selected];
  const pos = portfolio.positions[selected];
  $('holding-info').innerHTML = `Holding: <b>${pos ? pos.qty : 0} shares</b>`;
  $('maxbuy-info').innerHTML  = `Max buy: <b>${Math.floor(portfolio.cash / s.price)} shares</b>`;
}

/* ===== RENDER: MARKET LIST ===== */
function renderMarket() {
  const list   = $('stock-list');
  const stocks = Object.values(market.stocks);

  stocks.forEach(s => {
    let row = $('srow-' + s.symbol);
    if (!row) {
      row = document.createElement('div');
      row.id        = 'srow-' + s.symbol;
      row.className = 'stock-row';
      row.onclick   = () => {
        selectStock(s.symbol);
        switchTab('trade', document.querySelector('[data-tab="trade"]'));
      };
      row.innerHTML = `
        <div class="sr-left">
          <span class="sr-symbol">${s.symbol}</span>
          <span class="sr-name">${s.name}</span>
        </div>
        <div class="sr-right">
          <span class="sr-price" id="srp-${s.symbol}">$${fmt(s.price)}</span>
          <span class="sr-chg ${cls(s.changePct)}" id="src-${s.symbol}">${arr(s.changePct)} ${fmtP(s.changePct)}</span>
        </div>`;
      list.appendChild(row);
    } else {
      const priceEl = $('srp-' + s.symbol);
      const chgEl   = $('src-' + s.symbol);
      const prev    = parseFloat(priceEl.dataset.prev || s.price);

      priceEl.textContent  = '$' + fmt(s.price);
      priceEl.dataset.prev = s.price;
      chgEl.textContent    = arr(s.changePct) + ' ' + fmtP(s.changePct);
      chgEl.className      = 'sr-chg ' + cls(s.changePct);

      if (s.price > prev) {
        row.classList.remove('flash-down'); row.classList.add('flash-up');
        setTimeout(() => row.classList.remove('flash-up'), 700);
      } else if (s.price < prev) {
        row.classList.remove('flash-up'); row.classList.add('flash-down');
        setTimeout(() => row.classList.remove('flash-down'), 700);
      }
    }

    if (s.symbol === selected) row.classList.add('active');
    else row.classList.remove('active');
  });
}

/* ===== RENDER: HEADER ===== */
function renderHeader(state) {
  $('market-time').textContent  = market.getTime();
  $('hdr-value').textContent    = '$' + fmt(state.totalValue);
  $('hdr-pnl').textContent      = (state.pnl >= 0 ? '+$' : '-$') + fmt(Math.abs(state.pnl));
  $('hdr-pnl').className        = 'header-pnl ' + cls(state.pnl);
}

/* ===== RENDER: PORTFOLIO TAB ===== */
function renderPortfolio(state) {
  $('p-total').textContent     = '$' + fmt(state.totalValue);
  $('p-cash').textContent      = '$' + fmt(state.cash);
  $('p-pnl').textContent       = (state.pnl >= 0 ? '+$' : '-$') + fmt(Math.abs(state.pnl)) + ' (' + fmtP(state.pnlPct) + ')';
  $('p-pnl').className         = cls(state.pnl);

  // Positions
  const posList = $('positions-list');
  if (!state.positions.length) {
    posList.innerHTML = '<div class="empty-state">No open positions</div>';
  } else {
    posList.innerHTML = state.positions.map(p => `
      <div class="pos-card" onclick="selectAndTrade('${p.symbol}')">
        <div class="pos-left">
          <span class="pos-symbol">${p.symbol}</span>
          <span class="pos-detail">${p.qty} shares · avg $${p.avgCost.toFixed(2)}</span>
        </div>
        <div class="pos-right">
          <span class="pos-value">$${fmt(p.value)}</span>
          <span class="pos-pnl ${cls(p.unrealized)}">${p.unrealized >= 0 ? '+' : ''}$${fmt(p.unrealized)} (${fmtP(p.unrealizedPct)})</span>
        </div>
      </div>`).join('');
  }

  // Trade history
  const tradeList = $('trades-list');
  if (!state.trades.length) {
    tradeList.innerHTML = '<div class="empty-state">No trades yet</div>';
  } else {
    tradeList.innerHTML = state.trades.map(t => `
      <div class="trade-card ${t.action.toLowerCase()}">
        <span class="tc-type">${t.action}</span>
        <span class="tc-sym">${t.symbol}</span>
        <span class="tc-qty">${t.quantity}×</span>
        <span class="tc-price">$${fmt(t.price)}</span>
        <span class="tc-total ${t.action === 'BUY' ? 'red' : 'green'}">${t.action === 'BUY' ? '-' : '+'}$${fmt(t.total)}</span>
      </div>`).join('');
  }
}

/* ===== RENDER: NEWS ===== */
function renderNews() {
  const feed = $('news-feed');
  if (!market.news.length) return;
  feed.innerHTML = market.news.map(n => `
    <div class="news-item ${n.impact >= 0 ? 'up' : 'down'}">
      <span class="news-sym ${cls(n.impact)}">${n.symbol}</span>
      <span class="news-text">${n.headline}</span>
      <span class="news-time">${n.time}</span>
    </div>`).join('');
}

/* ===== TRADE ===== */
function adjustQty(delta) {
  const inp = $('qty-input');
  inp.value = Math.max(1, (parseInt(inp.value) || 1) + delta);
}

function submitOrder(action) {
  if (!selected) { showMsg('Tap a stock from the Market tab first', 'err'); return; }
  const qty = parseInt($('qty-input').value);
  const result = portfolio.executeTrade(selected, action, qty, market);

  if (result.success) {
    portfolio.save();
    const t = result.trade;
    showMsg(`${t.action} ${t.quantity} ${t.symbol} @ $${fmt(t.price)}`, 'ok');
    const state = portfolio.getState(market);
    renderHeader(state);
    renderPortfolio(state);
    updateOrderMeta();
  } else {
    showMsg(result.error, 'err');
  }
}

function showMsg(text, type) {
  const el = $('order-msg');
  el.textContent = text;
  el.className   = 'order-msg ' + type;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.textContent = ''; el.className = 'order-msg'; }, 4000);
}

function selectAndTrade(symbol) {
  selectStock(symbol);
  switchTab('trade', document.querySelector('[data-tab="trade"]'));
}

/* ===== RESET ===== */
function resetAccount() {
  if (!confirm('Reset to $10,000? All positions and history will be lost.')) return;
  portfolio = new Portfolio();
  portfolio.save();
  const state = portfolio.getState(market);
  renderHeader(state);
  renderPortfolio(state);
  updateOrderMeta();
}

/* ===== SELECTED STOCK LIVE UPDATE ===== */
function updateTradeTab() {
  if (!selected) return;
  const s = market.stocks[selected];
  $('sel-price').textContent = '$' + fmt(s.price);
  $('sel-chg').textContent   = arr(s.changePct) + ' ' + fmtP(s.changePct);
  $('sel-chg').className     = 'sel-chg ' + cls(s.changePct);
  if (activeTab === 'trade') renderChart(selected);
  updateOrderMeta();
}

/* ===== TICK LOOP ===== */
function tick() {
  market.tick();
  const state = portfolio.getState(market);
  renderMarket();
  renderHeader(state);
  renderNews();
  if (activeTab === 'trade') updateTradeTab();
  if (activeTab === 'portfolio') renderPortfolio(state);
}

function startTicker() {
  clearInterval(tickTimer);
  tickTimer = setInterval(tick, tickMs);
}

/* ===== SPEED CONTROL ===== */
function setSpeed(val) {
  tickMs = parseInt(val);
  startTicker();
}

/* ===== PAGE VISIBILITY: pause when app is backgrounded ===== */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInterval(tickTimer);
  else startTicker();
});

/* ===== INIT ===== */
window.addEventListener('DOMContentLoaded', () => {
  initChart();
  tick();
  startTicker();

  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
