/* ===== STATE ===== */
let marketState   = null;
let portfolioState = null;
let selectedSymbol = null;
let priceChart    = null;
let pollTimer     = null;
let pollInterval  = 2000;

/* ===== CHART SETUP ===== */
function initChart() {
  const ctx = document.getElementById('priceChart').getContext('2d');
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
          backgroundColor: 'rgba(88,166,255,0.06)',
          tension: 0.2,
          yAxisID: 'y',
        },
        {
          label: 'MA-20',
          data: [],
          borderColor: '#e3b341',
          borderWidth: 1.5,
          borderDash: [4, 3],
          pointRadius: 0,
          fill: false,
          tension: 0.2,
          yAxisID: 'y',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 0 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { color: '#8b949e', font: { family: 'monospace', size: 11 }, boxWidth: 20 }
        },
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
          ticks: { color: '#484f58', maxTicksLimit: 8, font: { size: 10, family: 'monospace' } },
          grid:  { color: '#21262d' },
        },
        y: {
          position: 'right',
          ticks: {
            color: '#8b949e',
            font: { size: 11, family: 'monospace' },
            callback: v => '$' + v.toFixed(2),
          },
          grid: { color: '#21262d' },
        },
      },
    },
  });
}

/* ===== HELPERS ===== */
function fmt(n)      { return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmtP(n)     { return (n >= 0 ? '+' : '') + n.toFixed(2) + '%'; }
function cls(n)      { return n > 0 ? 'green' : n < 0 ? 'red' : 'neutral'; }
function arrow(n)    { return n > 0 ? '▲' : n < 0 ? '▼' : '—'; }

function movingAverage(data, period) {
  return data.map((_, i) => {
    if (i < period - 1) return null;
    const slice = data.slice(i - period + 1, i + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
  });
}

/* ===== RENDER: WATCHLIST ===== */
function renderWatchlist(stocks) {
  const tbody = document.getElementById('watchlist-body');
  stocks.forEach(s => {
    let row = document.getElementById('wrow-' + s.symbol);
    if (!row) {
      row = document.createElement('tr');
      row.id = 'wrow-' + s.symbol;
      row.className = 'watch-row';
      row.onclick = () => selectStock(s.symbol);
      row.innerHTML = `
        <td>
          <div class="ws-symbol">${s.symbol}</div>
          <div class="ws-name">${s.name}</div>
        </td>
        <td class="right ws-price" id="wp-${s.symbol}">$${fmt(s.price)}</td>
        <td class="right ws-chg ${cls(s.change_pct)}" id="wc-${s.symbol}">${arrow(s.change_pct)} ${fmtP(s.change_pct)}</td>`;
      tbody.appendChild(row);
    } else {
      const priceEl = document.getElementById('wp-' + s.symbol);
      const chgEl   = document.getElementById('wc-' + s.symbol);
      const prevPrice = parseFloat(priceEl.dataset.prev || s.price);

      priceEl.textContent = '$' + fmt(s.price);
      priceEl.dataset.prev = s.price;

      chgEl.textContent = arrow(s.change_pct) + ' ' + fmtP(s.change_pct);
      chgEl.className = `right ws-chg ${cls(s.change_pct)}`;

      if (s.price > prevPrice) {
        row.classList.remove('flash-down');
        row.classList.add('flash-up');
        setTimeout(() => row.classList.remove('flash-up'), 700);
      } else if (s.price < prevPrice) {
        row.classList.remove('flash-up');
        row.classList.add('flash-down');
        setTimeout(() => row.classList.remove('flash-down'), 700);
      }
    }

    if (s.symbol === selectedSymbol) row.classList.add('active');
    else row.classList.remove('active');
  });
}

/* ===== RENDER: CHART ===== */
function updateChart(symbol) {
  if (!marketState || !priceChart) return;
  const hist = marketState.history[symbol];
  if (!hist) return;

  const labels = hist.map((_, i) => {
    const mins = i - hist.length + 1;
    return mins === 0 ? 'now' : '';
  });
  const ma20 = movingAverage(hist, 20);

  priceChart.data.labels        = labels;
  priceChart.data.datasets[0].data = hist;
  priceChart.data.datasets[1].data = ma20;

  // Dynamic Y axis padding
  const min = Math.min(...hist);
  const max = Math.max(...hist);
  const pad = (max - min) * 0.1 || 0.5;
  priceChart.options.scales.y.min = min - pad;
  priceChart.options.scales.y.max = max + pad;

  priceChart.update();
}

/* ===== SELECT STOCK ===== */
function selectStock(symbol) {
  selectedSymbol = symbol;

  document.querySelectorAll('.watch-row').forEach(r => r.classList.remove('active'));
  const row = document.getElementById('wrow-' + symbol);
  if (row) row.classList.add('active');

  if (!marketState) return;
  const s = marketState.stocks.find(x => x.symbol === symbol);
  if (!s) return;

  document.getElementById('sel-symbol').textContent = s.symbol;
  document.getElementById('sel-name').textContent   = s.name;
  document.getElementById('sel-sector').textContent = s.sector;

  const priceEl = document.getElementById('sel-price');
  const chgEl   = document.getElementById('sel-chg');
  priceEl.textContent = '$' + fmt(s.price);
  chgEl.textContent   = arrow(s.change_pct) + ' ' + fmtP(s.change_pct) + ' ($' + fmt(s.change) + ')';
  chgEl.className     = 'big-chg ' + cls(s.change_pct);

  updateChart(symbol);
  updateOrderInfo(s);
}

function updateOrderInfo(stock) {
  if (!portfolioState || !stock) return;
  const pos = portfolioState.positions.find(p => p.symbol === stock.symbol);
  const held = pos ? pos.qty : 0;
  const maxBuy = Math.floor(portfolioState.cash / stock.price);
  document.getElementById('order-holding').innerHTML = `Holding: <strong>${held} shares</strong>`;
  document.getElementById('order-max-buy').innerHTML = `Max buy: <strong>${maxBuy} shares</strong>`;
}

/* ===== RENDER: PORTFOLIO HEADER ===== */
function renderHeader(p) {
  document.getElementById('hdr-total').textContent = '$' + fmt(p.total_value);
  document.getElementById('hdr-cash').textContent  = '$' + fmt(p.cash);

  const pnlEl = document.getElementById('hdr-pnl');
  pnlEl.textContent = (p.pnl >= 0 ? '+$' : '-$') + fmt(Math.abs(p.pnl)) + ' (' + fmtP(p.pnl_pct) + ')';
  pnlEl.className   = 'stat-value ' + cls(p.pnl);
}

/* ===== RENDER: POSITIONS ===== */
function renderPositions(positions) {
  const tbody = document.getElementById('pos-body');
  if (!positions.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">No open positions</td></tr>';
    return;
  }
  tbody.innerHTML = positions.map(p => `
    <tr>
      <td class="pos-sym" onclick="selectStock('${p.symbol}')">${p.symbol}</td>
      <td class="right">${p.qty}</td>
      <td class="right">$${fmt(p.current_price)}</td>
      <td class="right ${cls(p.unrealized)}">
        ${p.unrealized >= 0 ? '+' : ''}$${fmt(p.unrealized)}<br>
        <span style="font-size:10px;color:var(--text2)">${fmtP(p.unrealized_pct)}</span>
      </td>
    </tr>`).join('');
}

/* ===== RENDER: NEWS ===== */
function renderNews(news) {
  const feed = document.getElementById('news-feed');
  if (!news.length) {
    feed.innerHTML = '<div class="news-empty">No news yet</div>';
    return;
  }
  feed.innerHTML = news.map(n => `
    <div class="news-item ${n.impact >= 0 ? 'up' : 'down'}">
      <span class="news-time">${n.time}</span>
      <span class="news-symbol ${n.impact >= 0 ? 'green' : 'red'}">${n.symbol}</span>
      ${n.headline}
    </div>`).join('');
}

/* ===== RENDER: TRADE LOG ===== */
function renderTrades(trades) {
  const el = document.getElementById('trade-log');
  if (!trades.length) {
    el.innerHTML = '<div class="trade-empty">No trades yet</div>';
    return;
  }
  el.innerHTML = trades.map(t => `
    <div class="trade-item ${t.action.toLowerCase()}">
      <span class="t-type">${t.action}</span>
      <span class="t-sym">${t.symbol}</span>
      <span class="t-qty">${t.quantity}×</span>
      <span class="t-price">$${fmt(t.price)}</span>
      <span class="t-total ${t.action === 'BUY' ? 'red' : 'green'}">
        ${t.action === 'BUY' ? '-' : '+'}$${fmt(t.total)}
      </span>
    </div>`).join('');
}

/* ===== TRADE SUBMISSION ===== */
async function submitOrder(action) {
  if (!selectedSymbol) {
    showMsg('Select a stock first', 'err');
    return;
  }
  const qty = parseInt(document.getElementById('qty-input').value);
  if (!qty || qty < 1) {
    showMsg('Enter a valid quantity', 'err');
    return;
  }

  const res = await fetch('/api/trade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: selectedSymbol, action, quantity: qty }),
  });
  const data = await res.json();

  if (data.success) {
    const t = data.trade;
    showMsg(`${t.action} ${t.quantity} ${t.symbol} @ $${fmt(t.price)}`, 'ok');
    if (data.portfolio) {
      portfolioState = data.portfolio;
      renderHeader(portfolioState);
      renderPositions(portfolioState.positions);
      renderTrades(portfolioState.trades);
      const stock = marketState && marketState.stocks.find(s => s.symbol === selectedSymbol);
      if (stock) updateOrderInfo(stock);
    }
  } else {
    showMsg(data.error, 'err');
  }
}

function showMsg(text, type) {
  const el = document.getElementById('order-msg');
  el.textContent = text;
  el.className   = 'order-msg ' + type;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.textContent = ''; el.className = 'order-msg'; }, 4000);
}

/* ===== RESET ===== */
async function resetAccount() {
  if (!confirm('Reset your account to $10,000? All positions and trades will be lost.')) return;
  await fetch('/api/reset', { method: 'POST' });
  const p = await (await fetch('/api/portfolio')).json();
  portfolioState = p;
  renderHeader(p);
  renderPositions(p.positions);
  renderTrades(p.trades);
  showMsg('Account reset to $10,000', 'ok');
}

/* ===== SPEED CONTROL ===== */
function setSpeed(val) {
  pollInterval = parseInt(val);
  clearInterval(pollTimer);
  startPoll();
}

/* ===== POLL LOOP ===== */
async function poll() {
  try {
    const [mRes, pRes] = await Promise.all([
      fetch('/api/market'),
      fetch('/api/portfolio'),
    ]);
    marketState    = await mRes.json();
    portfolioState = await pRes.json();

    document.getElementById('market-time').textContent = marketState.time;

    renderWatchlist(marketState.stocks);
    renderHeader(portfolioState);
    renderPositions(portfolioState.positions);
    renderNews(marketState.news);
    renderTrades(portfolioState.trades);

    if (selectedSymbol) {
      const s = marketState.stocks.find(x => x.symbol === selectedSymbol);
      if (s) {
        selectStock(selectedSymbol);
      }
    }
  } catch (e) {
    console.error('Poll error', e);
  }
}

function startPoll() {
  poll();
  pollTimer = setInterval(poll, pollInterval);
}

/* ===== KEYBOARD SHORTCUTS ===== */
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'b' || e.key === 'B') submitOrder('buy');
  if (e.key === 's' || e.key === 'S') submitOrder('sell');
  if (e.key === '+' || e.key === '=') {
    const q = document.getElementById('qty-input');
    q.value = parseInt(q.value) + (e.shiftKey ? 10 : 1);
  }
  if (e.key === '-' || e.key === '_') {
    const q = document.getElementById('qty-input');
    q.value = Math.max(1, parseInt(q.value) - (e.shiftKey ? 10 : 1));
  }
});

/* ===== INIT ===== */
initChart();
startPoll();
