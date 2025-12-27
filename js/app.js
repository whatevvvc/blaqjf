// Purple Wallet PWA — single-file app logic (vanilla JS)
//
// Live prices:
// - CoinGecko: simple/price with 24h change.
// - No API key required.
//
// This is a UI recreation/demo.
// It does NOT connect to real wallets and does NOT sign transactions.

const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));

const ROUTES = ["wallet","swap","portfolio"];

const COINS = [
  // portfolio coins (with balances)
  { id:"tether", symbol:"USDT", name:"Tether USD", badge:"usdt", balance: 0.000154 },
  { id:"polygon-ecosystem-token", symbol:"POL", name:"Polygon", badge:"pol", balance: 0.000565 },
  { id:"bitcoin", symbol:"BTC", name:"Bitcoin", badge:"btc", balance: 0.0 },
  { id:"ethereum", symbol:"ETH", name:"Ethereum", badge:"eth", balance: 0.0 },
];

const WALLET_LIST = [
  { id:"cardano", symbol:"ADA", name:"Cardano", badge:"ada" },
  { id:"zcash", symbol:"ZEC", name:"Zcash", badge:"zec" },
  { id:"litecoin", symbol:"LTC", name:"Litecoin", badge:"ltc" },
  { id:"pax-gold", symbol:"PAXG", name:"PAX Gold", badge:"paxg" },
  { id:"dash", symbol:"DASH", name:"Dash", badge:"dash" },
  { id:"session", symbol:"SESH", name:"Session Token", badge:"sesh" },
];

const state = {
  route: "portfolio",
  prices: new Map(),   // id -> {usd, change24h}
  lastUpdated: 0,
  ui: { portfolioAnim: true }
};

function formatUSD(x){
  if (!Number.isFinite(x)) return "$0";
  if (x < 0.01) return "$" + x.toFixed(4);
  if (x < 1) return "$" + x.toFixed(4);
  if (x < 1000) return "$" + x.toFixed(2);
  return "$" + x.toLocaleString(undefined, {maximumFractionDigits: 2});
}

function formatSmall(x){
  if (!Number.isFinite(x)) return "0";
  if (x === 0) return "0";
  if (x < 1) return x.toFixed(6).replace(/0+$/,'').replace(/\.$/,'');
  return x.toLocaleString(undefined,{maximumFractionDigits: 6});
}

function changeClass(pct){
  if (!Number.isFinite(pct)) return "change";
  return pct >= 0 ? "change pos" : "change neg";
}
function formatChange(pct){
  if (!Number.isFinite(pct)) return "";
  const v = Math.abs(pct);
  return (pct >= 0 ? "+" : "-") + v.toFixed(v < 10 ? 1 : 0) + "%";
}

async function fetchPrices(){
  const ids = [...new Set([...COINS.map(c=>c.id), ...WALLET_LIST.map(c=>c.id)])].join(",");
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`;
  const res = await fetch(url, { cache:"no-store" });
  if (!res.ok) throw new Error(`Price fetch failed (${res.status})`);
  const data = await res.json();
  for (const [id, v] of Object.entries(data)){
    state.prices.set(id, { usd: v.usd ?? 0, change24h: v.usd_24h_change ?? 0 });
  }
  state.lastUpdated = Date.now();
}

function portfolioTotal(){
  let total = 0;
  for (const c of COINS){
    const p = state.prices.get(c.id)?.usd ?? 0;
    total += c.balance * p;
  }
  return total;
}

function render(){
  renderTabs();
  renderView(state.route);
}

function renderTabs(){
  $$(".tab").forEach(btn=>{
    const r = btn.dataset.route;
    btn.classList.toggle("active", r === state.route);
    btn.setAttribute("aria-selected", r === state.route ? "true" : "false");
  });
}

function mountPage(html){
  const view = $("#view");
  const prev = view.firstElementChild;
  if (prev){
    prev.classList.add("page-exit");
    setTimeout(()=>prev.remove(), 180);
  }
  const el = document.createElement("div");
  el.className = "page page-enter";
  el.innerHTML = html;
  view.appendChild(el);
  return el;
}

function renderView(route){
  if (route === "portfolio") return renderPortfolio();
  if (route === "wallet") return renderWallet();
  if (route === "swap") return renderSwap();
}

function renderPortfolio(){
  const total = portfolioTotal();
  const totalText = formatUSD(total);

  const el = mountPage(`
    <div class="ring-wrap">
      <div class="ring ${state.ui.portfolioAnim ? "ring-animate" : ""}">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="bg" cx="60" cy="60" r="48"></circle>
          <circle class="seg1" cx="60" cy="60" r="48"></circle>
          <circle class="seg2" cx="60" cy="60" r="48"></circle>
        </svg>
        <div class="ring-value" id="ringValue">${totalText}</div>
      </div>
    </div>

    <div class="cards" id="portfolioCards"></div>
  `);

  const C = 2 * Math.PI * 48;
  const gap = 4.5;
  const seg = (C - gap) / 2;

  const seg1 = el.querySelector(".seg1");
  const seg2 = el.querySelector(".seg2");
  seg1.style.strokeDasharray = `${seg} ${C}`;
  seg1.style.strokeDashoffset = `${0}`;
  seg2.style.strokeDasharray = `${seg} ${C}`;
  seg2.style.strokeDashoffset = `${-(seg + gap)}`;

  const cards = $("#portfolioCards", el);
  COINS.forEach((c, idx)=>{
    const p = state.prices.get(c.id)?.usd ?? 0;
    const ch = state.prices.get(c.id)?.change24h ?? 0;
    const usdVal = c.balance * p;

    const color = c.symbol==="POL" ? "rgba(178,101,255,.95)"
                : c.symbol==="BTC" ? "rgba(243,201,76,.95)"
                : c.symbol==="USDT" ? "rgba(62,227,181,.95)"
                : "rgba(255,255,255,.8)";

    const card = document.createElement("div");
    card.className = "card";
    card.style.animationDelay = `${Math.min(120, idx*35)}ms`;
    card.innerHTML = `
      <div class="coin">
        <div class="coin-ic"><div class="badge ${c.badge}">${c.symbol}</div></div>
        <div>
          <div class="coin-name">${c.name}</div>
          <div class="coin-sub">${formatUSD(p)} <span class="${changeClass(ch)}">${formatChange(ch)}</span></div>
        </div>
      </div>
      <div class="right">
        <div class="amt" style="color:${color}">${formatSmall(c.balance)} ${c.symbol}</div>
        <div class="val">${formatUSD(usdVal)}</div>
      </div>
    `;
    card.addEventListener("click", ()=> openAssetModal(c));
    cards.appendChild(card);
  });

  animateNumber($("#ringValue", el), total);
}

function renderWallet(){
  const el = mountPage(`
    <div class="header-space"></div>
    <div class="cards" id="walletCards"></div>
    <button class="add-more" id="btnAddMore">Add More</button>
  `);

  const cards = $("#walletCards", el);
  WALLET_LIST.forEach((c, idx)=>{
    const p = state.prices.get(c.id)?.usd ?? 0;
    const ch = state.prices.get(c.id)?.change24h ?? 0;

    const card = document.createElement("div");
    card.className = "card";
    card.style.animationDelay = `${Math.min(140, idx*28)}ms`;
    card.innerHTML = `
      <div class="coin">
        <div class="coin-ic"><div class="badge ${c.badge}">${c.symbol}</div></div>
        <div>
          <div class="coin-name">${c.name}</div>
          <div class="coin-sub">${formatUSD(p)} <span class="${changeClass(ch)}">${formatChange(ch)}</span></div>
        </div>
      </div>
      <div class="right">
        <div class="amt" style="color:rgba(255,255,255,.55)">${c.symbol}</div>
      </div>
    `;
    card.addEventListener("click", ()=> openAssetModal({...c, balance: 0}));
    cards.appendChild(card);
  });

  $("#btnAddMore", el).addEventListener("click", ()=> toast("Demo: Add tokens"));
}

function renderSwap(){
  const topCoin = COINS.find(c=>c.symbol==="BTC") ?? COINS[2];
  const bottomCoin = COINS.find(c=>c.symbol==="ETH") ?? COINS[3];

  const el = mountPage(`
    <div class="swap-wrap">
      <div class="swap-card">
        <div class="swap-row">
          <div class="swap-left">
            <div>
              <div class="small">I have <span class="muted">${formatSmall(topCoin.balance)}</span> ${topCoin.symbol}</div>
              <div class="sel"><span class="badge ${topCoin.badge}" style="width:26px;height:26px;border-radius:10px;display:grid;place-items:center;font-size:12px">${topCoin.symbol}</span> ${topCoin.symbol} <span class="caret">›</span></div>
            </div>
          </div>
          <input class="amt-input" id="swapHave" inputmode="decimal" placeholder="$0" value="$0" />
        </div>

        <div class="swap-mid">
          <button class="swap-swapbtn" id="btnSwapFlip" aria-label="Flip">
            <svg viewBox="0 0 24 24" class="i">
              <path d="M8 7h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M16 4l4 3-4 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M16 17H4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M8 20l-4-3 4-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>

        <div class="swap-row">
          <div class="swap-left">
            <div>
              <div class="small">I want <span class="muted">0</span> ${bottomCoin.symbol}</div>
              <div class="sel"><span class="badge ${bottomCoin.badge}" style="width:26px;height:26px;border-radius:10px;display:grid;place-items:center;font-size:12px">${bottomCoin.symbol}</span> ${bottomCoin.symbol} <span class="caret">›</span></div>
            </div>
          </div>
          <div style="text-align:right">
            <div class="amt-input" style="font-size:40px; opacity:.35; width:auto">$0</div>
          </div>
        </div>
      </div>

      <div class="quickbar">
        <button data-q="min">MIN</button>
        <button data-q="half">HALF</button>
        <button data-q="max">MAX</button>
      </div>

      <div class="notice">Live prices update automatically. This screen is a UI demo (no real swaps).</div>
    </div>
  `);

  const input = $("#swapHave", el);
  input.addEventListener("focus", ()=> input.value = input.value === "$0" ? "$" : input.value);
  input.addEventListener("input", ()=>{
    if (!input.value.startsWith("$")) input.value = "$" + input.value.replace(/\$/g,"");
  });
  $$(".quickbar button", el).forEach(b=> b.addEventListener("click", ()=> toast(`Demo: ${b.textContent}`)));
  $("#btnSwapFlip", el).addEventListener("click", ()=> toast("Demo: flip tokens"));
}

function animateNumber(node, target){
  const start = 0;
  const dur = 520;
  const t0 = performance.now();
  const tick = (t)=>{
    const p = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1-p, 3);
    const v = start + (target - start) * eased;
    node.textContent = formatUSD(v);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* -------- Asset modal (Activity / About) -------- */
function openAssetModal(coin){
  const modalBackdrop = $("#modalBackdrop");
  const modalBody = $("#modalBody");
  $("#modalTitle").textContent = "";

  modalBody.innerHTML = renderAssetDetailHTML(coin, "activity");
  modalBackdrop.classList.remove("hidden");

  const close = ()=> modalBackdrop.classList.add("hidden");
  $("#modalBack").onclick = close;
  $("#modalShare").onclick = ()=> toast("Demo: share");

  $$(".tablink", modalBody).forEach(btn=>{
    btn.addEventListener("click", ()=>{
      $$(".tablink", modalBody).forEach(x=>x.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset.mode;
      $("#assetDetailInner", modalBody).innerHTML = mode === "activity"
        ? renderAssetActivityHTML(coin)
        : renderAssetAboutHTML(coin);
      hookActivityLinks(modalBody, coin);
    });
  });

  hookActivityLinks(modalBody, coin);
}

function renderAssetDetailHTML(coin, active){
  const p = state.prices.get(coin.id)?.usd ?? 0;
  const value = (coin.balance ?? 0) * p;
  const ch = state.prices.get(coin.id)?.change24h ?? 0;
  return `
    <div class="swap-card" style="padding:14px 14px 12px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:36px;font-weight:850;letter-spacing:.2px;color:rgba(62,227,181,.95)">${formatSmall(coin.balance ?? 0)}</div>
          <div class="muted" style="margin-top:-4px;font-weight:800; letter-spacing:.4px;">${coin.symbol}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:28px;font-weight:850;">${formatUSD(value)}</div>
          <div class="${changeClass(ch)}" style="margin-top:2px">${formatChange(ch)}</div>
        </div>
      </div>
      <div style="margin-top:10px; border-top:1px solid rgba(255,255,255,.06); padding-top:10px; text-align:center; color:rgba(255,255,255,.72); font-weight:700;">
        Balance by Network <span style="opacity:.7">›</span>
      </div>
    </div>

    <div class="tabs">
      <button class="tablink ${active==="activity" ? "active":""}" data-mode="activity">ACTIVITY</button>
      <button class="tablink ${active==="about" ? "active":""}" data-mode="about">ABOUT</button>
    </div>

    <div id="assetDetailInner">${active==="activity" ? renderAssetActivityHTML(coin) : renderAssetAboutHTML(coin)}</div>
  `;
}

function renderAssetActivityHTML(coin){
  const sym = coin.symbol;
  return `
    <div class="group-title">August 6, 2025</div>
    ${activityRow("Received", "9:32 AM", `+0.000014`, sym)}
    ${activityRow("Received", "3:31 AM", `+0.00014`, sym)}
    ${activityRow("Sent to Wallet", "2:48 AM", `14`, sym, true)}
    <div class="group-title">July 20, 2025</div>
    ${activityRow("Received", "8:01 PM", `+14`, sym)}
  `;
}

function activityRow(title, time, amt, sym, sent=false){
  const amtColor = sent ? "rgba(255,255,255,.92)" : "rgba(62,227,181,.95)";
  const dir = sent ? "↗" : "↙";
  const extra = sent ? `<div class="muted">$14.00</div>` : "";
  return `
    <div class="activity-row">
      <div class="activity-left">
        <div class="dir">${dir}</div>
        <div>
          <div class="muted" style="font-weight:750">${title}</div>
          <div class="muted2">${time}</div>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <div style="text-align:right;">
          <div style="font-weight:850;color:${amtColor}">${amt} ${sym}</div>
          ${extra}
        </div>
        <button class="linkbtn" data-open-tx="1" aria-label="Open transaction">🔗</button>
      </div>
    </div>
  `;
}

function renderAssetAboutHTML(coin){
  const p = state.prices.get(coin.id)?.usd ?? 0;
  const ch = state.prices.get(coin.id)?.change24h ?? 0;
  return `
    <div class="swap-card">
      <div style="display:flex; justify-content:space-between;">
        <div class="muted">Price</div>
        <div style="font-weight:850">${formatUSD(p)}</div>
      </div>
      <div style="display:flex; justify-content:space-between; margin-top:10px;">
        <div class="muted">24h change</div>
        <div class="${changeClass(ch)}" style="font-weight:850">${formatChange(ch)}</div>
      </div>
      <div style="margin-top:14px; color:rgba(255,255,255,.65); line-height:1.35;">
        ${coin.name} price data is pulled live from CoinGecko. This is a demo UI and does not connect to real wallets.
      </div>
    </div>
  `;
}

function hookActivityLinks(modalBody, coin){
  $$(".linkbtn[data-open-tx]", modalBody).forEach(btn=>{
    btn.onclick = ()=> openTxDetails(coin);
  });
}

function openTxDetails(coin){
  const modalBody = $("#modalBody");
  $("#modalTitle").textContent = "TRANSACTION DETAILS";
  modalBody.innerHTML = `
    <div style="text-align:center; padding: 10px 0 6px;">
      <div class="muted">Received</div>
      <div style="font-size:18px; font-weight:850; color:rgba(62,227,181,.95); margin-top:6px;">+14 ${coin.symbol}</div>
    </div>

    <div class="swap-card" style="margin-top:12px;">
      <div class="muted" style="text-align:center;">Network</div>
      <div style="display:flex; justify-content:center; gap:8px; align-items:center; margin-top:6px; font-weight:850;">
        <span class="badge pol" style="width:20px;height:20px;border-radius:8px;display:grid;place-items:center;font-size:10px;">⛓</span>
        Polygon
      </div>
    </div>

    <div class="swap-card" style="margin-top:12px;">
      <div class="muted" style="text-align:center;">Personal Note</div>
      <div class="purple-link" style="text-align:center; font-weight:850; margin-top:6px;">Add Note</div>
    </div>

    <div class="swap-card" style="margin-top:12px;">
      <div class="muted" style="text-align:center;">Timestamp</div>
      <div style="text-align:center; font-weight:850; margin-top:6px;">Jul 20, 2025, 8:01 PM</div>
    </div>

    <div class="swap-card" style="margin-top:12px;">
      <div class="muted" style="text-align:center;">Received from</div>
      <div class="purple-link" style="text-align:center; word-break:break-all; margin-top:6px;">0x1580f2081ab8161BDEF7caa98BB8A9625c4C66a5</div>
    </div>

    <div class="swap-card" style="margin-top:12px;">
      <div class="muted" style="text-align:center;">Transaction ID</div>
      <div class="purple-link" style="text-align:center; word-break:break-all; margin-top:6px;">0xd619d4a24713a9ca7cba0a3156bc571ab71c3316a7c95261a7937cf61dd48ccb</div>
    </div>
  `;

  $("#modalBack").onclick = ()=>{
    openAssetModal(coin);
    $("#modalTitle").textContent = "";
  };
}

/* -------- Settings sheet -------- */
function openSettings(){ $("#sheetBackdrop").classList.remove("hidden"); }
function closeSettings(){ $("#sheetBackdrop").classList.add("hidden"); }

/* -------- Toast -------- */
let toastT = null;
function toast(msg){
  clearTimeout(toastT);
  let t = $("#toast");
  if (!t){
    t = document.createElement("div");
    t.id = "toast";
    Object.assign(t.style, {
      position:"fixed",
      left:"50%",
      bottom:"110px",
      transform:"translateX(-50%)",
      background:"rgba(20,20,34,.92)",
      border:"1px solid rgba(255,255,255,.08)",
      color:"rgba(255,255,255,.92)",
      padding:"10px 12px",
      borderRadius:"14px",
      backdropFilter:"blur(16px)",
      boxShadow:"0 18px 34px rgba(0,0,0,.35)",
      zIndex:9999,
      maxWidth:"88vw",
      fontWeight:"700",
      opacity:"0",
      transition:"opacity .18s var(--ease)"
    });
    document.body.appendChild(t);
  }
  t.textContent = msg;
  requestAnimationFrame(()=> t.style.opacity = "1");
  toastT = setTimeout(()=> t.style.opacity = "0", 1100);
}

/* -------- Events / init -------- */
function setRoute(r){
  if (!ROUTES.includes(r)) r = "portfolio";
  state.route = r;
  render();
}

function initNav(){
  $$(".tab").forEach(btn=> btn.addEventListener("click", ()=> setRoute(btn.dataset.route)));
}

function initButtons(){
  $("#btnSettings").addEventListener("click", openSettings);
  $("#btnCloseSheet").addEventListener("click", closeSettings);
  $("#sheetBackdrop").addEventListener("click", (e)=>{ if (e.target.id === "sheetBackdrop") closeSettings(); });

  $("#modalBackdrop").addEventListener("click", (e)=>{ if (e.target.id === "modalBackdrop") $("#modalBackdrop").classList.add("hidden"); });

  $("#btnRefresh").addEventListener("click", async ()=>{ await refreshPrices(true); });
  $("#btnSearch").addEventListener("click", ()=> toast("Demo: search"));

  $("#togglePortfolioAnim").addEventListener("change", (e)=>{
    state.ui.portfolioAnim = !!e.target.checked;
    if (state.route === "portfolio") renderView("portfolio");
  });

  $("#rowReset").addEventListener("click", ()=>{
    localStorage.removeItem("purpleWalletDemo");
    toast("Cleared local data");
  });
  $("#rowNotifications").addEventListener("click", ()=> toast("Demo: notifications"));
}

async function refreshPrices(showToast=false){
  try{
    await fetchPrices();
    if (showToast) toast("Prices updated");
    renderView(state.route);
  }catch(err){
    console.error(err);
    toast("Couldn't fetch prices");
  }
}

function loadPrefs(){
  try{
    const s = JSON.parse(localStorage.getItem("purpleWalletDemo") || "{}");
    if (typeof s.portfolioAnim === "boolean") state.ui.portfolioAnim = s.portfolioAnim;
    $("#togglePortfolioAnim").checked = state.ui.portfolioAnim;
  }catch{}
}
function savePrefs(){
  localStorage.setItem("purpleWalletDemo", JSON.stringify({ portfolioAnim: state.ui.portfolioAnim }));
}

function initPWA(){
  if ("serviceWorker" in navigator){
    navigator.serviceWorker.register("service-worker.js").catch(()=>{});
  }
}

function startAutoRefresh(){
  setInterval(()=> refreshPrices(false), 45_000);
}

window.addEventListener("beforeunload", savePrefs);

(async function main(){
  initNav();
  initButtons();
  initPWA();
  loadPrefs();

  setRoute("portfolio");
  await refreshPrices(false);
  startAutoRefresh();
})();
