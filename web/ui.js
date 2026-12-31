'use strict';
/* ===== GIAO DIỆN ===== */
let S = null;                       // trạng thái game
const UI = { tab: 'house', modal: null, toast: null, speed: 1, form: null, exportText: '', nameDraft: '', codex: 'recipe', wsq: '', jv: 'day', jshow: 14, jopen: {}, stockTab: 'all', stockQ: '', stockHave: false };
const SAVE_KEY = 'goc-pho-save-v1', OLD_SAVE_KEY = 'quan-chau-save-v2';
/* {ten} trong văn bản = tên nhân vật do người chơi đặt */
const T = s => String(s).replace(/\{ten\}/g, (typeof S !== 'undefined' && S && S.name) || DEFAULT_NAME);
document.title = GAME_TITLE;
const $app = document.getElementById('app');
const U = CONFIG.unit;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const by = (arr, id) => arr.find(x => x.id === id);

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* không lưu được cũng không sao */ }
  if (Workshop.status().mode === 'file') { save.pending = true; clearTimeout(save.t); save.t = setTimeout(flushSave, 400); }
  try { const h = window.claude && window.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ s: S, form: UI.form, tab: UI.tab })); } catch (e) { /* bỏ qua */ }
}
/* ghi file save.json ngay (gọi khi đóng hoặc tải lại trang để không mất thao tác cuối) */
function flushSave() {
  if (!save.pending || !S) return;
  save.pending = false; clearTimeout(save.t);
  fetch('api/save', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S), keepalive: true }).catch(() => {});
}
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
function loadLocal() {
  try { const t = localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}

let toastTimer = 0;
function toast(msg, bad) {
  UI.toast = { msg, bad };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { UI.toast = null; paintToast(); }, 2800);
  if (bad) Snd.play('bad');
  paintToast();
}
function paintToast() {
  let el = document.getElementById('toast');
  if (!UI.toast) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = 'toast' + (UI.toast.bad ? ' bad' : '');
  el.textContent = UI.toast.msg;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}

const seasonOf = () => Game.season(S);
const itemName = id => { const it = Game.item(id); if (!it) return id; return (S && Game.itemLocked(S, id) && !Game.have(S, id)) ? '???' : it.name; };
const itemShown = i => !Game.itemLocked(S, i.id) || Game.have(S, i.id) > 0;
const imgFor = (slot, fallback) => Workshop.img(slot) || fallback || null;
const thumb = id => { const u = imgFor('item:' + id); return u ? '<img class="thumb" src="' + esc(u) + '" alt=""> ' : ''; };
const guestPic = (g, expr) => (expr && imgFor('guest:' + g.id + '__' + expr)) || imgFor('guest:' + g.id, g.img);
const wName = id => Game.weatherInfo(id).name;
const pic = (src, label, cls) => src
  ? '<img class="' + (cls || 'dish-img') + '" src="' + esc(src) + '" alt="' + esc(label) + '">'
  : '<div class="ph">Chỗ cho ảnh<br>' + esc(label) + '</div>';

/* ---------- KHUNG CẢNH (cảnh tạm bằng SVG, thay bằng ảnh qua SCENE_IMAGES) ---------- */
function sceneSvg(se, wid, time, hyg) {
  if (!['nang', 'may', 'mua', 'lanh'].includes(wid)) wid = Game.weatherInfo(wid).rain ? 'mua' : 'may';   // thời tiết bạn thêm: vẽ tạm theo kiểu mưa hoặc nhiều mây
  const SKY = { sang: ['#8fd8ff', '#fff0c2'], chieu: ['#6db6ff', '#ffd28a'], toi: ['#4a3a86', '#ff9a62'], dem: ['#0b1030', '#2b2d72'] }[time];
  const GROUND = { xuan: '#7ccf6a', ha: '#3fae5a', thu: '#c9a24a', dong: '#dfe9ee' }[se];
  const HILL = { xuan: ['#a6dd8f', '#86c872'], ha: ['#5cbd6c', '#3f9f55'], thu: ['#e0b25a', '#c98f3c'], dong: ['#cbd9e2', '#b3c4d0'] }[se];
  const FOL = { xuan: ['#f7b6cf', '#ffd3e2'], ha: ['#2f9a4e', '#46b866'], thu: ['#ff9c3d', '#e0561f'], dong: null }[se];
  const night = time === 'dem' || time === 'toi';
  const gloom = wid === 'may' || wid === 'mua';
  const ink = '#2b1a12';
  let o = '<svg viewBox="0 0 960 240" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Cảnh quán: ' + se + ', ' + wid + ', ' + time + '">';
  o += '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + SKY[0] + '"/><stop offset="1" stop-color="' + SKY[1] + '"/></linearGradient></defs>';
  o += '<rect width="960" height="240" fill="url(#sky)"/>';
  const dim = gloom ? 0.35 : 1;
  if (time === 'sang') o += '<circle cx="170" cy="86" r="32" fill="#ffd84a" opacity="' + dim + '"/>';
  if (time === 'chieu') o += '<circle cx="760" cy="72" r="32" fill="#ffd84a" opacity="' + dim + '"/>';
  if (time === 'toi') o += '<circle cx="850" cy="176" r="38" fill="#ff8a3d" opacity="' + dim + '"/>';
  if (time === 'dem') {
    o += '<circle cx="780" cy="58" r="24" fill="#fff6d0" opacity="' + dim + '"/>';
    if (!gloom) for (let i = 0; i < 16; i++) o += '<circle cx="' + (40 + i * 57 % 900) + '" cy="' + (14 + (i * 37) % 90) + '" r="' + (1 + i % 2) + '" fill="#fff"/>';
  }
  const cloud = (x, y, k, c) => '<g fill="' + c + '" opacity=".92"><ellipse cx="' + x + '" cy="' + y + '" rx="' + 46 * k + '" ry="' + 16 * k + '"/><ellipse cx="' + (x + 30 * k) + '" cy="' + (y - 10 * k) + '" rx="' + 30 * k + '" ry="' + 14 * k + '"/><ellipse cx="' + (x - 28 * k) + '" cy="' + (y - 6 * k) + '" rx="' + 26 * k + '" ry="' + 12 * k + '"/></g>';
  const cc = wid === 'mua' ? '#8b97a6' : night ? '#6c6aa0' : '#ffffff';
  if (wid === 'nang') o += cloud(520, 52, 1, cc);
  if (wid === 'may' || wid === 'mua') o += cloud(120, 50, 1.2, cc) + cloud(380, 36, 1.4, cc) + cloud(650, 58, 1.2, cc) + cloud(860, 34, 1, cc);
  if (wid === 'lanh') o += cloud(300, 44, 1, cc) + cloud(700, 52, 1.1, cc);
  if (wid === 'may') o += '<rect width="960" height="240" fill="#9aa7b4" opacity=".28"/>';
  if (wid === 'mua') o += '<rect width="960" height="240" fill="#4d5a6a" opacity=".42"/>';
  if (wid === 'lanh') o += '<rect width="960" height="240" fill="#dbe9f2" opacity=".3"/>';
  o += '<path d="M0 186 Q150 110 330 182 T700 168 T960 176 L960 240 L0 240Z" fill="' + HILL[0] + '"/>';
  o += '<path d="M0 204 Q220 150 460 200 T960 190 L960 240 L0 240Z" fill="' + HILL[1] + '"/>';
  o += '<rect y="198" width="960" height="42" fill="' + GROUND + '"/>';
  // cây
  o += '<rect x="142" y="118" width="16" height="84" rx="4" fill="#6b4428" stroke="' + ink + '" stroke-width="3"/>';
  if (FOL) o += '<circle cx="150" cy="102" r="44" fill="' + FOL[0] + '" stroke="' + ink + '" stroke-width="3"/><circle cx="116" cy="126" r="30" fill="' + FOL[1] + '" stroke="' + ink + '" stroke-width="3"/><circle cx="186" cy="126" r="30" fill="' + FOL[1] + '" stroke="' + ink + '" stroke-width="3"/>';
  else o += '<g stroke="#6b4428" stroke-width="5" stroke-linecap="round"><line x1="150" y1="130" x2="112" y2="84"/><line x1="150" y1="130" x2="190" y2="80"/><line x1="150" y1="110" x2="150" y2="62"/><line x1="130" y1="108" x2="100" y2="104"/></g>';
  // quán
  o += '<polygon points="385,114 510,52 635,114" fill="#b5523b" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>';
  o += '<rect x="400" y="112" width="220" height="90" fill="#f4dfb0" stroke="' + ink + '" stroke-width="3"/>';
  let stripes = ''; for (let i = 0; i < 10; i++) stripes += '<rect x="' + (400 + i * 22) + '" y="124" width="22" height="22" fill="' + (i % 2 ? '#fff6e3' : '#ff5a45') + '" stroke="' + ink + '" stroke-width="2"/>';
  o += stripes;
  o += '<rect x="470" y="82" width="80" height="26" rx="5" fill="#fff6e3" stroke="' + ink + '" stroke-width="3"/><text x="510" y="101" text-anchor="middle" font-size="15" font-weight="800" fill="' + ink + '" font-family="sans-serif">QUÁN</text>';
  o += '<rect x="490" y="150" width="40" height="52" fill="#8b5a3a" stroke="' + ink + '" stroke-width="3"/>';
  const glow = night ? '#ffd36b' : '#cfeeff';
  o += '<rect x="418" y="156" width="52" height="34" fill="' + glow + '" stroke="' + ink + '" stroke-width="3"/><rect x="552" y="156" width="52" height="34" fill="' + glow + '" stroke="' + ink + '" stroke-width="3"/>';
  if (night) o += '<circle cx="510" cy="150" r="30" fill="#ffd36b" opacity=".22"/>';
  if (hyg < 50) o += '<rect x="400" y="112" width="220" height="90" fill="#5c5446" opacity="' + ((50 - hyg) / 110).toFixed(2) + '"/><path d="M402 114 l22 20 M402 114 l8 30 M618 114 l-22 20 M618 114 l-8 30" stroke="#d8d2c4" stroke-width="2" fill="none" opacity=".8"/>';
  // hàng rào
  let fence = ''; for (let i = 0; i < 9; i++) fence += '<rect x="' + (700 + i * 26) + '" y="170" width="10" height="34" rx="2" fill="#c89b62" stroke="' + ink + '" stroke-width="2"/>';
  o += fence + '<rect x="696" y="182" width="238" height="6" fill="#c89b62" stroke="' + ink + '" stroke-width="2"/>';
  // hạt rơi theo thời tiết/mùa
  const fall = (n, mk, dur) => { let g = ''; for (let i = 0; i < n; i++) g += '<g class="p" style="animation-duration:' + (dur[0] + (i % 5) * dur[1]).toFixed(2) + 's;animation-delay:-' + ((i * 0.37) % 3).toFixed(2) + 's">' + mk((i * 97) % 960, i) + '</g>'; return g; };
  if (wid === 'mua') o += fall(46, x => '<line x1="' + x + '" y1="0" x2="' + (x - 7) + '" y2="16" stroke="#d6ecff" stroke-width="2" stroke-linecap="round"/>', [0.55, 0.08]);
  if (wid === 'lanh') o += '<rect y="150" width="960" height="90" fill="#fff" opacity=".18"/>' + fall(18, x => '<circle cx="' + x + '" cy="0" r="2.4" fill="#fff"/>', [5, 0.8]);
  if (se === 'thu') o += fall(12, (x, i) => '<ellipse cx="' + x + '" cy="0" rx="6" ry="3" fill="' + (i % 2 ? '#ff9c3d' : '#e0561f') + '" transform="rotate(' + (i * 40) + ' ' + x + ' 0)"/>', [6, 1]);
  if (se === 'xuan' && wid !== 'mua') o += fall(10, x => '<circle cx="' + x + '" cy="0" r="3.2" fill="#ffc2d9"/>', [6, 1]);
  return o + '</svg>';
}
/* trang trí mặt tiền: mành noren, đèn lồng. Chỉ là hình phủ lên, không đổi bố cục */
const DECOR = '<div class="noren" aria-hidden="true">' + '<i></i>'.repeat(9) + '</div><span class="lantern l1" aria-hidden="true"></span><span class="lantern l2" aria-hidden="true"></span>';
function sceneHtml() {
  /* đang ở tab Xưởng > Khung cảnh nền: khung cảnh phía trên hiện thử đúng ô đang chọn để canh kích thước */
  const preview = UI.tab === 'workshop' && !UI.form && typeof WS !== 'undefined' && WS.tab === 'scene';
  if (preview) {
    const sc = WS.scene, wid = sc.w === 'all' ? S.weather : sc.w, key = sc.se + '_' + sc.w + '_' + sc.t;
    const img = Workshop.img('scene:' + key) || Workshop.img('scene:' + sc.se + '_all_' + sc.t) || SCENE_IMAGES[sc.se + '_' + wid + '_' + sc.t];
    const own = !!Workshop.img('scene:' + key), tm = (TIMES.find(x => x[0] === sc.t) || [0, sc.t])[1];
    return '<div class="scene' + (img ? ' has-img' : '') + '" data-time="' + sc.t + '" data-wx="' + wid + '">'
      + (img ? '<img class="scene-img" src="' + esc(img) + '" alt="Cảnh xem thử">' : sceneSvg(sc.se, wid, sc.t, S.hygiene))
      + '<div class="scene-tag">Xem thử: ' + (by(SEASONS, sc.se) || { name: sc.se }).name + ' · ' + (sc.w === 'all' ? 'mọi thời tiết' : wName(sc.w)) + ' · ' + tm.toLowerCase() + (own ? '' : img ? ' (đang dùng ảnh dự phòng)' : ' (chưa có ảnh, cảnh vẽ tạm)') + '</div></div>';
  }
  const se = seasonOf().id, time = Game.timeOfDay(S);
  const key = se + '_' + S.weather + '_' + time;
  const clockTxt = Game.clockLabel(S);
  const img = Workshop.img('scene:' + key) || Workshop.img('scene:' + se + '_all_' + time) || SCENE_IMAGES[key];
  return '<div class="scene' + (img ? ' has-img' : '') + '" data-time="' + time + '" data-wx="' + S.weather + '">'
    + (img ? '<img class="scene-img" src="' + esc(img) + '" alt="Cảnh quán">' : sceneSvg(se, S.weather, time, S.hygiene))
    + DECOR + '<div class="scene-tag">' + Game.weekday(S) + ' · ' + clockTxt + ' · ' + wName(S.weather) + ' · ' + Math.round(Game.tempNow(S)) + '°C</div></div>';
}

/* ---------- thanh trên ---------- */
function bar(label, value, extra, text) {
  return '<div class="meter ' + (extra || '') + '"><div class="row between"><span>' + label + '</span><span>' + (text || Math.round(value) + '/100') + '</span></div>'
    + '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, value)) + '%"></i></div></div>';
}
function header() {
  const se = seasonOf();
  const steps = PHASES.map((p, i) => '<li class="' + (i === S.phase ? 'on' : i < S.phase ? 'done' : '') + '"><b>' + (i + 1) + '</b> ' + p.name + '</li>').join('');
  const cw = Game.cleanWare(S);
  let actions = '';
  if (S.phase === 0) actions = '<button class="btn coral" data-act="service">Bắt đầu phục vụ</button><button class="btn ghost" data-act="sleep">Đóng cửa hôm nay, đi ngủ</button>';
  else if (S.phase === 1) actions = '<span class="chip">Đang phục vụ khách...</span>';
  else actions = '<button class="btn plum" data-act="sleep">Đi ngủ, sang ngày mới</button>';
  return '<header class="top">'
    + '<div class="brand"><b>' + esc(GAME_TITLE) + '</b><span>' + esc(S.name || '') + '</span></div>'
    + '<div class="chips">'
    + '<span class="chip">Ngày ' + S.day + ' · ' + Game.weekday(S) + '</span>'
    + '<span class="chip clockchip">' + Game.clockLabel(S) + '</span>'
    + '<span class="chip season-' + se.id + '">' + se.name + ' · ngày ' + Game.dayInSeason(S) + '/' + CONFIG.daysPerSeason + '</span>'
    + '<span class="chip w-' + S.weather + '">' + wName(S.weather) + ' · ' + Math.round(Game.tempNow(S)) + '°C</span>'
    + '<span class="chip ghostchip">Mai: ' + wName(S.forecast) + ' · ' + S.forecastTemp + '°C</span>'
    + '<span class="chip money">' + S.money + ' ' + U + '</span>'
    + '<button class="chip sndbtn" data-act="snd" title="Bấm để đổi: nhạc + tiếng / chỉ tiếng / tắt">♪ ' + Snd.label() + '</button></div>'
    + '<ol class="steps" aria-label="Các giai đoạn trong ngày">' + steps + '</ol>'
    + '<div class="meters">'
    + bar('Chữa lành', S.mood, 'heal')
    + bar('Vệ sinh tiệm', S.hygiene, S.hygiene < 40 ? 'low' : '')
    + bar('Chén bát sạch', S.ware.total ? cw / S.ware.total * 100 : 0, cw < 2 ? 'low' : '', cw + '/' + S.ware.total)
    + '<div class="head-actions">' + actions + '</div></div></header>';
}

function tabs() {
  const list = [['house', 'Nhà'], ['farm', 'Vườn và chuồng'], ['pond', 'Ao câu'], ['market', 'Chợ'], ['stock', 'Kho'], ['kitchen', 'Bếp'], ['shop', 'Tiệm'], ['upgrade', 'Nâng cấp'], ['book', 'Sổ công thức'], ['codex', 'Sổ tay'], ['journal', 'Nhật ký'], ['album', 'Album'], ['ach', 'Thành tựu'], ['workshop', 'Xưởng']];
  return '<nav class="tabs" role="tablist">' + list.map(([id, n]) => {
    let tip = '';
    if (id === 'farm' && S.plots.some(p => p && p.left === 0)) tip = '<span class="tip">chín</span>';
    if (id === 'shop' && S.ware.dirty > 0) tip = '<span class="tip">' + S.ware.dirty + ' chén bẩn</span>';
    return '<button class="tab" role="tab" data-act="tab" data-id="' + id + '" aria-selected="' + (UI.tab === id) + '">' + n + tip + '</button>';
  }).join('') + '</nav>';
}

const prepOnly = () => S.phase !== 0 ? '<p class="warn">Việc này chỉ làm được ở giai đoạn Chuẩn bị.</p>' : '';

/* ---------- các tab ---------- */
function panelHouse() {
  const cards = ROOMS.map(r => {
    const p = S.rooms[r.id] || 0, done = Game.roomDone(S, r.id);
    return '<div class="card click" data-act="detail" data-kind="room" data-id="' + r.id + '">' + pic(imgFor('room:' + r.id, r.img), r.name)
      + '<h3>' + r.name + '</h3><p>Mở khóa: ' + r.unlock + '</p>'
      + '<div class="prog"><i style="width:' + Math.min(100, p / r.steps * 100) + '%"></i></div>'
      + (done ? '<span class="tag ok">Đã dọn xong</span>' : '<button class="btn" data-act="clean" data-id="' + r.id + '">Dọn dẹp (' + p + '/' + r.steps + ')</button>')
      + '</div>';
  }).join('');
  return '<section class="panel"><h2>Ngôi nhà của bà</h2>'
    + '<p class="lead">Bụi phủ dày, nhưng nhà vẫn nhớ người. Dọn từng góc để mở khóa bếp, vườn và gian tiệm.</p>'
    + prepOnly() + '<div class="grid">' + cards
    + '<div class="card click" data-act="detail" data-kind="rest" data-id="rest"><h3>Nghỉ ngơi</h3><p>Pha ấm trà, ngồi nhìn vườn. Mỗi ngày một lần.</p>'
    + (S.restedToday ? '<span class="tag ok">Hôm nay đã nghỉ</span>' : '<div class="row"><span class="tag ok">+3 chữa lành</span></div><button class="btn leaf" data-act="rest">Uống trà nghỉ ngơi</button>')
    + '</div></div></section>';
}

const cropSlot = (id, st) => st >= 3 ? 'item:' + id : 'item:' + id + '__n' + st;
const cropStage = (p, c) => { if (p.left <= 0) return 3; const prog = (c.days - p.left) / c.days; return prog <= 0 ? 0 : prog < 0.6 ? 1 : 2; };
function panelFarm() {
  const se = seasonOf();
  const plots = S.plots.map((p, i) => {
    if (!Game.roomDone(S, 'san')) return '<div class="card plot locked"><h3>Luống ' + (i + 1) + '</h3><p>Dọn xong Sân vườn để dùng.</p></div>';
    if (!p) {
      const opts = CROPS.map(c => c.seasons.includes(se.id) && !Game.itemLocked(S, c.id)
        ? '<button class="btn small" data-act="plant" data-plot="' + i + '" data-id="' + c.id + '">' + c.name + ' · ' + c.seed + ' ' + U + '</button>' : '').join('');
      return '<div class="card plot click" data-act="detail" data-kind="plot" data-id="' + i + '"><h3>Luống ' + (i + 1) + '</h3><p>Đang trống. Trồng gì đây?</p><div class="row">' + opts + '</div></div>';
    }
    const c = by(CROPS, p.crop), st = cropStage(p, c), img = imgFor(cropSlot(c.id, st));
    const dots = [0, 1, 2, 3].map(k => '<i class="' + (k <= st ? 'on' : '') + '"></i>').join('');
    return '<div class="card plot click" data-act="detail" data-kind="plot" data-id="' + i + '"><h3>Luống ' + (i + 1) + ': ' + c.name + '</h3>'
      + (img ? '<img class="stage-img" src="' + esc(img) + '" alt="">' : '')
      + '<div class="stage"><span class="dots">' + dots + '</span> ' + CARE.stages[st] + '</div>'
      + (p.left > 0 ? '<span class="tag in">Còn ' + p.left + ' ngày</span> ' + (p.wet ? '<span class="tag ok">Đã tưới</span>' : '<span class="tag no">Chưa tưới</span>') + (p.fert ? ' <span class="tag ok">Đã bón</span>' : '')
        : '<span class="tag ok">Đã chín, +' + c.yield + '</span>')
      + (p.left > 0 ? '<div class="row">' + (p.wet ? '' : '<button class="btn small" data-act="water" data-plot="' + i + '">Tưới</button>') + (p.fert ? '' : '<button class="btn small ghost" data-act="fert" data-plot="' + i + '">Bón phân · ' + CARE.fertCost + ' ' + U + '</button>') + '</div>' : '')
      + (p.left === 0 ? '<button class="btn leaf" data-act="harvest" data-plot="' + i + '">Thu hoạch</button>' : '') + '</div>';
  }).join('');
  const coop = !Game.roomDone(S, 'san')
    ? '<div class="card locked"><h3>Chuồng gà</h3><p>Dọn xong Sân vườn để dùng.</p></div>'
    : '<div class="card click" data-act="detail" data-kind="coop" data-id="coop"><h3>Chuồng gà</h3><p>Cho ăn hôm nay, sáng mai nhận ' + COOP.eggs + ' quả trứng. Chuồng sạch thì trứng ngon hơn.</p>'
      + (S.coopFed ? '<span class="tag ok">Hôm nay đã cho ăn</span>'
        : '<div class="row"><span class="tag">' + COOP.feedCost + ' ' + U + '</span></div><button class="btn" data-act="feed">Cho gà ăn</button>')
      + (S.coopClean ? ' <span class="tag ok">Chuồng đã dọn</span>' : '<button class="btn small ghost" data-act="cleancoop">Dọn chuồng</button>')
      + ((S.coopStreak || 0) ? ' <span class="tag">Sạch ' + S.coopStreak + ' ngày liền</span>' : '') + '</div>';
  const needWater = S.plots.some(p => p && p.left > 0 && !p.wet) && Game.roomDone(S, 'san') && S.phase === 0;
  return '<section class="panel"><h2>Vườn và chuồng</h2>'
    + '<p class="lead">Mùa ' + se.name + ': ' + se.note + ' Mỗi loại rau chỉ trồng được vào mùa phù hợp. Rau phải được tưới mỗi ngày mới lớn (ngày mưa tự được tưới và lớn nhanh hơn). Chăm kỹ, bón phân và trồng đúng mùa thì rau ngon hơn, bán được giá hơn.</p>'
    + (needWater ? '<div class="row"><button class="btn leaf" data-act="water" data-plot="all">Tưới tất cả</button></div>' : '')
    + prepOnly() + '<div class="grid">' + plots + coop + '</div></section>';
}

function panelPond() {
  const se = seasonOf(), rain = Game.weatherInfo(S.weather).rain, left = CONFIG.fishPerDay - S.fishToday;
  return '<section class="panel"><h2>Ao câu</h2><p class="lead">Mùa ' + se.name + ': ' + se.note + '</p>' + prepOnly()
    + '<div class="grid"><div class="card click" data-act="detail" data-kind="pond" data-id="pond">' + pic(imgFor('pond'), 'ao câu')
    + '<h3>Thả cần</h3><p>Có thể được tôm, cá hoặc không được gì. Mỗi ngày tối đa ' + CONFIG.fishPerDay + ' lần, trời mưa thì không câu được.</p>'
    + '<div class="row"><span class="tag in">Còn ' + left + ' lần hôm nay</span>' + (rain ? '<span class="tag no">Đang mưa</span>' : '') + '</div>'
    + '<button class="btn ' + (rain || left < 1 ? 'dim' : '') + '" style="background:var(--sky);color:#fff" data-act="fish">Câu cá</button></div></div></section>';
}

function panelMarket() {
  const mk = ITEMS.filter(i => i.source === 'market' && !Game.itemLocked(S, i.id)).map(i =>
    '<tr><td class="click" data-act="detail" data-kind="item" data-id="' + i.id + '">' + thumb(i.id) + i.name + ' <span class="tag">có ' + Game.have(S, i.id) + '</span></td><td>' + i.price + ' ' + U
    + ' <button class="btn small" data-act="buy" data-id="' + i.id + '">Mua 1</button></td></tr>').join('')
    + '<tr><td class="click" data-act="detail" data-kind="ware" data-id="ware">Thêm 1 bộ chén bát <span class="tag">tổng ' + S.ware.total + '</span></td><td>' + WARE_PRICE + ' ' + U
    + ' <button class="btn small" data-act="buy" data-id="bo_chen_bat">Mua 1</button></td></tr>';
  const on = ITEMS.filter(i => i.source === 'online' && !Game.itemLocked(S, i.id)).map(i =>
    '<tr><td class="click" data-act="detail" data-kind="item" data-id="' + i.id + '">' + thumb(i.id) + i.name + ' <span class="tag">có ' + Game.have(S, i.id) + '</span></td><td>' + i.price + ' ' + U
    + ' <button class="btn small coral" data-act="buy" data-id="' + i.id + '">Đặt 1</button></td></tr>').join('');
  const pend = S.orders.length ? '<p>Đang chờ: ' + S.orders.map(o => o.n + ' ' + itemName(o.item) + ' (ngày ' + o.arrive + ')').join(', ') + '</p>' : '';
  const books = BOOKS.map(b => '<tr><td class="click" data-act="detail" data-kind="book" data-id="' + b.id + '">' + b.name + '</td><td>' + b.price + ' ' + U + ' '
    + (S.known.includes(b.unlock) ? '<span class="tag ok">đã học</span>' : '<button class="btn small leaf" data-act="book" data-id="' + b.id + '">Mua</button>') + '</td></tr>').join('');
  const sellable = ITEMS.filter(i => i.sell && Game.have(S, i.id) > 0).map(i =>
    '<tr><td class="click" data-act="detail" data-kind="item" data-id="' + i.id + '">' + i.name + ' ×' + Game.have(S, i.id) + '</td><td>' + i.sell + ' ' + U + ' <button class="btn small" data-act="sell" data-id="' + i.id + '">Bán 1</button></td></tr>').join('');
  return '<section class="panel"><h2>Chợ và siêu thị</h2>'
    + '<p class="lead">Mua và bán lúc nào cũng được. Hàng đặt online mất ' + CONFIG.onlineDelayDays + ' ngày mới giao.</p>'
    + '<div class="grid"><div class="card"><h3>Siêu thị (mua ngay)</h3><table class="list">' + mk + '</table></div>'
    + '<div class="card"><h3>Đặt hàng online</h3><p>Hàng nước ngoài, giao sau ' + CONFIG.onlineDelayDays + ' ngày.</p><table class="list">' + on + '</table>' + pend + '</div>'
    + '<div class="card"><h3>Sách nấu ăn</h3><table class="list">' + books + '</table></div>'
    + '<div class="card"><h3>Bán nguyên liệu dư</h3>' + (sellable ? '<table class="list">' + sellable + '</table>' : '<p class="empty">Chưa có gì để bán.</p>') + '</div></div></section>';
}

function needsHtml(r) {
  return Object.keys(r.needs).map(k => {
    const h = Game.have(S, k), n = r.needs[k];
    return '<span class="tag ' + (h >= n ? 'ok' : 'no') + '">' + itemName(k) + ' ' + h + '/' + n + '</span>';
  }).join(' ');
}

function panelKitchen() {
  const se = seasonOf(), menu = Game.menu(S), d = Game.demand(S);
  if (!Game.roomDone(S, 'bep')) return '<section class="panel"><h2>Bếp</h2><div class="card locked"><p>Dọn xong "Bếp của bà" để bắt đầu nấu.</p></div></section>';
  const cards = menu.map(r =>
    '<div class="card click" data-act="detail" data-kind="recipe" data-id="' + r.id + '">' + pic(imgFor('recipe:' + r.id, r.img), r.name) + '<h3>' + r.name + '</h3>'
    + '<div class="row"><span class="tag ' + (r.warm > 0 ? 'no' : 'in') + '">' + (r.warm > 0 ? 'món nóng' : 'món mát') + '</span>'
    + (d.favored.includes(r.name) ? '<span class="tag ok">hôm nay được chuộng</span>' : '') + '</div>'
    + '<div class="row">' + needsHtml(r) + '</div>'
    + '<div class="row"><span class="tag">ra ' + PORTIONS_PER_BATCH + ' phần</span><span class="tag">bán ' + r.price + ' ' + U + '</span></div>'
    + '<button class="btn ' + (Game.canCook(S, r.id) ? 'leaf' : 'dim') + '" data-act="cook" data-id="' + r.id + '">Nấu</button></div>').join('');
  const out = RECIPES.filter(r => S.known.includes(r.id) && !r.seasons.includes(se.id));
  return '<section class="panel"><h2>Bếp</h2>'
    + '<p class="lead">Thực đơn hôm nay theo mùa ' + se.name + ', trời ' + wName(S.weather).toLowerCase() + ', ' + S.temp + '°C. Món nấu hôm nay phải bán trong tối nay, để qua đêm sẽ bỏ.</p>'
    + prepOnly() + '<div class="grid">' + (cards || '<div class="card"><p class="empty">Mùa này chưa có món nào trong thực đơn.</p></div>') + '</div>'
    + (out.length ? '<p class="lead">Không có trong mùa này: ' + out.map(r => r.name).join(', ') + '.</p>' : '') + '</section>';
}

const upPic = u => { const im = imgFor('upgrade:' + u.id); return im ? '<img class="up-img" src="' + esc(im) + '" alt="' + esc(u.name) + '">' : '<div class="ph up-ph">Chỗ cho ảnh<br>' + esc(u.name) + '</div>'; };
function panelUpgrade() {
  const fx = Game.upFx(S), own = UPGRADES.filter(u => S.up && S.up[u.id]).length;
  const sum = upFxText({ fx }), card = u => {
    const has = !!(S.up && S.up[u.id]), why = has ? '' : Game.upLocked(S, u), can = !has && !why && S.money >= u.price;
    return '<div class="card up-card' + (has ? ' own' : why ? ' locked' : '') + '">' + upPic(u) + '<div class="row between"><b>' + esc(u.name) + '</b>' + (has ? '<span class="tag ok">Đã có</span>' : '<span class="chip money">' + u.price + ' ' + U + '</span>') + '</div>'
      + '<p>' + esc(u.desc || '') + '</p><p class="empty2">' + esc(upFxText(u)) + '</p>'
      + (has ? '' : why ? '<p class="empty2 need">' + esc(why) + '</p>' : '')
      + (has ? '' : '<button class="btn ' + (can ? 'leaf' : 'ghost') + '" data-act="buyup" data-id="' + u.id + '"' + (why ? ' disabled' : '') + '>' + (S.money < u.price && !why ? 'Chưa đủ tiền' : 'Mua') + '</button>') + '</div>';
  };
  return '<section class="panel"><h2>Nâng cấp quán</h2><p class="lead">Mua đồ cho quán bằng xu. Đã có ' + own + '/' + UPGRADES.length + '. Tác dụng đang có: ' + esc(sum) + '.</p>'
    + UP_GROUPS.map(g => { const list = UPGRADES.filter(u => u.group === g[0]); return list.length ? '<h3 class="sec">' + esc(g[1]) + '</h3><div class="grid">' + list.map(card).join('') + '</div>' : ''; }).join('')
    + '</section>';
}
function panelShop() {
  if (!Game.roomDone(S, 'tiem')) return '<section class="panel"><h2>Tiệm</h2><div class="card locked"><p>Dọn xong "Gian trước nhà" để mở tiệm.</p></div></section>';
  const menu = Game.menu(S), d = Game.demand(S), cw = Game.cleanWare(S);
  const ports = menu.map(r => '<tr><td>' + r.name + '</td><td>' + (S.portions[r.id] || 0) + ' phần · ' + r.price + ' ' + U + '</td></tr>').join('');
  const total = Object.values(S.portions).reduce((a, b) => a + b, 0);
  const hy = Math.round(S.hygiene);
  const check = (okFlag, text) => '<li class="' + (okFlag ? 'good' : 'bad') + '">' + text + '</li>';
  const list = '<ul class="check">'
    + check(hy >= 60, 'Vệ sinh tiệm ' + hy + '/100' + (hy < 60 ? ' (khách sẽ ít đi' + (hy < 45 ? ', một số quay đi' : '') + ')' : ''))
    + check(cw >= 6, 'Chén bát sạch ' + cw + '/' + S.ware.total + (cw < 6 ? ' (mỗi khách dùng 1 bộ, hết là không phục vụ được)' : ''))
    + check(total >= 6, 'Món đã nấu: ' + total + ' phần')
    + '</ul>';
  const forecast = '<p>Hôm nay trời ' + wName(S.weather).toLowerCase() + ', cao nhất ' + S.temp + '°C: khách dự kiến <b>' + d.label + '</b>'
    + (d.favored.length ? ', khách chuộng món ' + d.hot + ' (' + d.favored.join(', ') + ')' : '') + '.</p>';
  const go = S.phase === 0
    ? '<button class="btn coral big" data-act="service">Bắt đầu phục vụ</button>'
    : S.phase === 2 ? '<span class="tag ok">Hôm nay đã phục vụ xong</span>' : '';
  return '<section class="panel"><h2>Tiệm</h2><p class="lead">Chuẩn bị xong thì bấm bắt đầu phục vụ, rồi xem buổi tối diễn ra. Khách ít hay nhiều tùy thời tiết, độ sạch và danh tiếng (' + S.rep + ').</p>'
    + '<div class="grid"><div class="card"><h3>Kiểm tra trước khi mở</h3>' + list + forecast + go + '</div>'
    + '<div class="card click" data-act="detail" data-kind="hygiene" data-id="hygiene"><h3>Vệ sinh và chén bát</h3><p>Bụi bám thêm mỗi ngày và mỗi khách. Chén bẩn phải rửa mới dùng lại được.</p>'
    + '<div class="row"><span class="tag">Chén bẩn: ' + S.ware.dirty + '</span><span class="tag">Nước rửa chén: ' + Game.have(S, 'nuoc_rua_chen') + '</span><span class="tag">Nước lau sàn: ' + Game.have(S, 'nuoc_lau') + '</span></div>'
    + '<button class="btn leaf" data-act="wash">Rửa chén bát</button><button class="btn" data-act="mop">Lau dọn tiệm (+' + CONFIG.hygiene.mopGain + ' vệ sinh)</button></div>'
    + '<div class="card"><h3>Món đang có</h3><table class="list">' + (ports || '<tr><td class="empty">Chưa có món nào</td></tr>') + '</table></div></div></section>';
}

function panelBook() {
  const cards = RECIPES.map(r => {
    const known = S.known.includes(r.id);
    return '<div class="card click' + (known ? '' : ' locked') + '" data-act="detail" data-kind="recipe" data-id="' + r.id + '">' + (known ? pic(imgFor('recipe:' + r.id, r.img), r.name) : '<div class="ph">Chưa học</div>')
      + '<h3>' + (known ? r.name : '???') + '</h3>'
      + (known
        ? '<div class="row">' + SEASONS.map(s => '<span class="tag ' + (r.seasons.includes(s.id) ? 'ok' : '') + '">' + s.name + '</span>').join('') + '</div>'
          + '<p>' + (r.warm > 0 ? 'Món nóng' : 'Món mát') + '. Nguyên liệu: ' + Object.keys(r.needs).map(k => itemName(k) + ' ×' + r.needs[k]).join(', ') + '. Giá bán ' + r.price + ' ' + U + '.</p>'
        : '<p>' + r.how + '</p>') + '</div>';
  }).join('');
  return '<section class="panel"><h2>Sổ công thức của bà</h2><div class="grid">' + cards + '</div></section>';
}

/* ---------- simulation phục vụ ---------- */
/* ---------- cảnh quán lúc phục vụ ---------- */
/* khách là bóng người mờ như trong tranh: chỉ đổi kiểu tóc, nên không lộ nét vẽ. Sau này có ảnh bạn vẽ thì thay chỗ này */
function patronSvg(av) {
  const k = (av || 0) % 6, hair = [
    '<path d="M10 20 Q12 6 24 6 Q36 6 38 20 Q32 13 24 13 Q16 13 10 20Z"/>',                                  // tóc ngắn
    '<circle cx="24" cy="5" r="5"/><path d="M10 20 Q12 7 24 8 Q36 7 38 20 Q32 13 24 14 Q16 13 10 20Z"/>',    // búi cao
    '<path d="M9 40 Q6 10 24 6 Q42 10 39 40 L34 40 Q36 16 24 14 Q12 16 14 40Z"/>',                            // tóc dài
    '<path d="M8 17 Q24 2 40 17 L44 19 L4 19Z"/>',                                                             // nón
    '<path d="M11 19 Q10 3 24 4 Q38 3 37 19 Q32 11 24 12 Q16 11 11 19Z"/><rect x="21" y="0" width="6" height="6" rx="3"/>', // tóc dựng
    '<path d="M10 20 Q12 6 24 6 Q36 6 38 20 Q32 13 24 13 Q16 13 10 20Z"/><path d="M36 14 Q46 18 42 34 Q40 24 34 20Z"/>' // đuôi ngựa
  ][k];
  return '<svg class="patron" viewBox="0 0 48 60" aria-hidden="true"><g fill="currentColor"><path d="M2 60 Q4 38 24 36 Q44 38 46 60Z"/><circle cx="24" cy="24" r="12"/>' + hair + '</g></svg>';
}
const BOWL = '<svg class="bowl" viewBox="0 0 40 24" aria-hidden="true"><ellipse cx="20" cy="19" rx="17" ry="4.5" fill="#e9dcc0" stroke="#6b4a33" stroke-width="1.2"/><path d="M7 14 Q20 2 33 14 Q20 20 7 14Z" fill="#c98a4b" stroke="#6b4a33" stroke-width="1.2"/></svg>';
const STEAM = '<span class="steam"><i></i><i></i><i></i></span>';
const dishPic = id => { const r = id && Game.recipe(id), im = r && imgFor('recipe:' + r.id, r.img); return im ? '<img class="plate-img" src="' + esc(im) + '" alt="">' : BOWL; };
const dishTag = id => { const r = id && Game.recipe(id); return r ? '<span class="pt-dish">' + esc(r.name) + '</span>' : ''; };
function roomHtml(sim) {
  const bg = imgFor('room:tiem', (by(ROOMS, 'tiem') || {}).img), tod = Game.timeOfDay(S);
  const seats = (sim.seats || Array(CONFIG.service.seats).fill(null)).map(x => '<div class="seat' + (x ? ' on' : '') + '">'
    + (x ? patronSvg(x.av) : '') + '<div class="table">' + (x ? dishPic(x.dish) + STEAM : '<span class="chair">trống</span>') + '</div>' + (x ? dishTag(x.dish) : '') + '</div>').join('');
  return '<div class="room t-' + tod + '" data-time="' + tod + '"' + (bg ? ' style="background-image:url(' + esc(bg) + ')"' : '') + '>' + DECOR + '<div class="room-in">' + seats + '</div></div>';
}
/* mỗi khách vừa đến hoặc bỏ về là một phiếu order giấy kraft */
function patronCards(sim) {
  const L = sim.last || [];
  if (!L.length) return '<p class="empty2">Chưa có khách mới.</p>';
  return '<div class="pcards">' + L.map(c => c.k === 'serve'
    ? '<div class="ticket' + (c.name ? ' vip' : '') + '">' + '<div class="tk-head">' + (c.name ? esc(c.name).toUpperCase() : 'ORDER') + '</div>' + '<div class="tk-body">' + patronSvg(c.av) + '<div><b>' + esc((Game.recipe(c.dish) || { name: '' }).name) + '</b><span class="tk-price">' + c.price + ' ' + U + '</span>' + (c.seat < 0 ? '<span class="tk-note">mang đi</span>' : '') + (c.fav ? '<span class="tk-note fav">món yêu thích ♥</span>' : '') + (c.up ? '<span class="tk-note up">lên mức "' + esc(c.up) + '"</span>' : '') + '</div></div></div>'
    : '<div class="ticket void"><div class="tk-head">' + (c.name ? esc(c.name).toUpperCase() + ' · HỦY' : 'ORDER HỦY') + '</div><div class="tk-body">' + patronSvg(c.av) + '<div><span class="tk-note">' + esc(c.why) + '</span></div></div><span class="stamp-void">BỎ VỀ</span></div>').join('') + '</div>';
}
function panelSim() {
  const sim = S.sim, pct = Math.round(sim.step / CONFIG.service.steps * 100);
  const ev = sim.events.slice(-40).reverse().map(e => '<li class="ev ' + e.k + '"><b>' + e.t + '</b> ' + esc(e.text) + '</li>').join('');
  const d = Game.demand(S);
  return '<section class="panel"><h2>' + (sim.done ? 'Hết giờ mở cửa' : 'Phục vụ khách · ' + Game.clock(sim.step)) + '</h2>'
    + '<div class="card"><div class="prog"><i style="width:' + pct + '%"></i></div>'
    + '<div class="row"><span class="tag ok">Phục vụ ' + sim.served + '</span><span class="tag no">Bỏ về ' + sim.left + '</span><span class="tag">Thu ' + sim.income + ' ' + U + '</span>'
    + '<span class="tag">Chén sạch ' + Game.cleanWare(S) + '</span><span class="tag">Vệ sinh ' + Math.round(S.hygiene) + '</span><span class="tag in">Khách dự kiến: ' + d.label + '</span></div>'
    + (sim.done
      ? '<button class="btn coral big" data-act="simdone">' + 'Xong, sang giai đoạn dọn dẹp' + '</button>'
      : sim.wait ? '<p class="empty2">Có chuyện xảy ra trong tiệm...</p>' : '<div class="row"><button class="btn ' + (UI.speed === 3 ? 'leaf' : 'ghost') + '" data-act="speed">Tua nhanh ×3</button><button class="btn ghost" data-act="skipsim">Bỏ qua tới cuối</button></div>')
    + '<h3 class="sec">Khách ở bước này</h3>' + patronCards(sim) + '<details class="evlog"' + (UI.evlogOpen ? ' open' : '') + '><summary>Nhật ký phục vụ</summary><ul class="events" aria-live="polite">' + ev + '</ul></details></div></section>';
}

function side() {
  const inv = Object.keys(S.inv).filter(k => S.inv[k] > 0).map(k => '<span class="tag">' + thumb(k) + itemName(k) + ' ×' + S.inv[k] + '</span>').join('');
  const ports = Object.keys(S.portions).filter(k => S.portions[k] > 0 && Game.recipe(k)).map(k => '<span class="tag ok">' + Game.recipe(k).name + ' ×' + S.portions[k] + '</span>').join('');
  const lg = S.log.slice(-10).reverse().map(l => '<div>' + esc(T(l)) + '</div>').join('');
  return '<aside class="side">'
    + '<div class="card"><h3>Món đã nấu hôm nay</h3><div class="inv">' + (ports || '<span class="empty">Chưa có</span>') + '</div></div>'
    + '<div class="card"><h3>Kho nguyên liệu</h3><div class="inv">' + (inv || '<span class="empty">Trống</span>') + '</div></div>'
    + '<div class="card"><h3>Nhật ký gần đây</h3><div class="logbox">' + lg + '</div></div>'
    + updSide() + '<button class="btn ghost small" data-act="reset">Chơi lại từ đầu</button></aside>';
}

/* ---------- hộp thoại ---------- */
function modal() {
  const m = UI.modal; if (!m) return '';
  let body = '';
  if (m.type === 'detail') { /* vẽ ở cuối hàm */ }
  else if (m.type === 'intro') {
    body = '<h2>' + esc(GAME_TITLE) + '</h2>' + INTRO.map(t => '<p>' + esc(T(t)) + '</p>').join('')
      + '<p class="empty">Bản thử: đơn vị tiền và thời lượng mùa đều là tạm.</p>'
      + '<button class="btn coral big" data-act="closemodal">Bắt đầu</button>';
  } else if (m.type === 'name') {
    body = '<h2>' + esc(GAME_TITLE) + '</h2><p>Cô gái 25 tuổi trở về căn nhà cũ của bà. Hãy đặt tên cho cô.</p>'
      + '<label class="namebox">Tên nhân vật<input id="nameinput" type="text" maxlength="20" value="' + esc(UI.nameDraft) + '" autocomplete="off" placeholder="Nhập tên, tối đa 20 ký tự"></label>'
      + '<p class="empty">Nhân vật chính là một cô gái. Tên được đặt một lần và dùng cho cả câu chuyện.</p><button class="btn coral big" data-act="setname">Bắt đầu</button>';
  } else if (m.type === 'update') {
    body = updModal();
  } else if (m.type === 'event') {
    const e = by(STORY, m.id) || { title: '' }, node = Game.evFlow(e).nodes[m.node] || { text: '', choices: [] };
    const who = node.who, g = who && who !== 'nv' ? by(GUESTS, who) : null;
    const bg = node.bg ? imgFor('event:' + e.id + '__' + node.bg) : '';
    const paras = String(T(node.text || '')).split(/\n+/).filter(Boolean).map(t => '<p>' + esc(t) + '</p>').join('');
    const head = g ? '<div class="speaker">' + pic(guestPic(g, node.expr), g.name) + '<h2>' + esc(g.name) + '</h2></div>'
      : who === 'nv' ? '<h2 class="ev-who">' + esc(S.name || DEFAULT_NAME) + '</h2>' : '<h2 class="ev-title">' + esc(T(e.title)) + '</h2>';
    const ch = node.chore ? '<p class="empty2">Cảnh: ' + choreName(node.chore).toLowerCase() + '.</p><button class="btn coral big" data-act="evchore">Bắt đầu ' + choreName(node.chore).toLowerCase() + '</button>'
      : node.cook && by(RECIPES, node.cook)
      ? '<p class="empty2">Cảnh nấu: ' + esc(by(RECIPES, node.cook).name) + '.</p><button class="btn coral big" data-act="evcook">Bắt đầu nấu ' + esc(by(RECIPES, node.cook).name) + '</button>'
      : (node.choices || []).length
      ? node.choices.map((c, i) => '<button class="btn choice" data-act="evchoice" data-i="' + i + '">' + esc(T(c.text)) + '</button>').join('')
      : '<button class="btn coral big" data-act="evnext">Tiếp tục</button>';
    body = (m.test ? '<p class="empty2"><span class="tag no">CHƠI THỬ</span> Không ghi gì vào game. <button class="btn small ghost" data-act="evtestexit">Thoát</button></p>' : '') + (bg ? '<img class="ev-bg" src="' + esc(bg) + '" alt="">' : '') + head + paras + ch;
  } else if (m.type === 'evresult') {
    body = (m.mem ? memCard(m.mem, 'Ảnh kỷ niệm mới') : '<h2>' + esc(T(m.title)) + '</h2>')
      + (m.list.length ? '<p>' + m.list.map(g => '<span class="tag ok">' + esc(g) + '</span>').join(' ') + '</p>' : '')
      + (m.test ? '<p class="empty"><span class="tag no">CHƠI THỬ</span> Ảnh chưa được cất vào Album, không ghi gì vào game.</p>' : m.mem ? '<p class="empty">Ảnh đã được cất vào tab Album.</p>' : '') + '<button class="btn coral big" data-act="evok">Tiếp tục</button>';
  } else if (m.type === 'memview') {
    const a = S.album[m.i], e = a && by(STORY, a.e), mm = a && e && memInfo(e, a.k);
    body = mm ? memCard(mm, e.title) + '<p class="empty">' + esc(memDate(a.d)) + '</p><button class="btn coral big" data-act="closemodal">Đóng</button>' : '<button class="btn coral big" data-act="closemodal">Đóng</button>';
  } else if (m.type === 'newday') {
    body = '<h2>Ngày ' + S.day + ' · ' + seasonOf().name + '</h2>' + m.notes.map(n => '<p>' + esc(n) + '</p>').join('')
      + '<button class="btn coral big" data-act="closemodal">Bắt đầu ngày mới</button>';
  } else if (m.type === 'confirm') {
    body = '<h2>Chơi lại từ đầu?</h2><p>Tiến trình hiện tại sẽ mất.</p><div class="row"><button class="btn coral" data-act="resetyes">Chơi lại</button><button class="btn ghost" data-act="closemodal">Giữ nguyên</button></div>';
  } else if (m.type === 'ending') {
    body = '<h2>' + esc(S.name || DEFAULT_NAME) + ' thấy lòng nhẹ hẳn</h2><p>Thanh chữa lành đã đầy. Đây là điểm kết của bản thử. Bạn có thể tiếp tục chơi để thử thêm.</p><button class="btn coral big" data-act="closemodal">Tiếp tục chơi</button>';
  }
  if (m.type === 'detail') return '<div class="veil" data-veil="1"><div class="dialog detail" role="dialog" aria-modal="true">' + detailBody(m) + '</div></div>';
  return '<div class="veil"><div class="dialog' + (/mem-img|ev-bg/.test(body) ? ' wide' : '') + '" role="dialog" aria-modal="true">' + body + '</div></div>';
}

/* ---------- vẽ toàn bộ ---------- */
/* hàng đợi sự kiện: hiện khi không có hộp thoại nào và không đang chạy phục vụ (trừ lúc phục vụ đang chờ sự kiện) */
function popStory() {
  if (UI.modal || (S.sim && !S.sim.wait)) return;
  while (S.storyQueue && S.storyQueue.length && !by(STORY, S.storyQueue[0])) S.storyQueue.shift();
  if (S.storyQueue && S.storyQueue.length) UI.modal = { type: 'event', id: S.storyQueue[0], node: Game.evFlow(by(STORY, S.storyQueue[0])).start, picks: [] };
  else afterEvents();
}
/* hết hàng đợi: cho phục vụ chạy tiếp, hoặc đi ngủ nếu đang chờ sự kiện cuối ngày */
function afterEvents() {
  if (S.storyQueue.length || UI.modal) return;
  if (S.sim && S.sim.wait) { S.sim.wait = false; simLoop(); }
  if (UI.sleepAfter) { UI.sleepAfter = false; doSleep(); }
}

/* ---------- hiệu ứng (V6): chạy sau mỗi lần vẽ lại ---------- */
const FX = { key: '', mk: '', prev: {}, money: null };
function fxAfterRender() {
  const key = (S.sim ? 'sim' : UI.tab) + '|' + S.phase + '|' + S.day;
  const lay = $app.querySelector('.layout');
  if (key !== FX.key && lay) lay.classList.add('fx-in');
  FX.key = key;
  const mk = UI.modal ? UI.modal.type + ':' + (UI.modal.node || UI.modal.id || '') : '';
  const dlg = $app.querySelector('.dialog');
  if (dlg && mk !== FX.mk) dlg.classList.add('pop');
  if (UI.modal && UI.modal.type === 'event' && mk !== FX.mk) Snd.play('chime');
  FX.mk = mk;
  Snd.sync({ rain: S.weather === 'mua', time: Game.timeOfDay(S) });
  const sk = S.sim ? S.day + ':' + S.sim.step : '';
  if (sk && sk !== FX.sim && S.sim.last) S.sim.last.forEach((c, i) => setTimeout(() => { if (c.k === 'serve') { Snd.play('bell'); setTimeout(() => Snd.play('coin'), 220); } else Snd.play('leave'); }, i * 450));
  FX.sim = sk;
  /* thanh chỉ số chạy từ giá trị cũ sang giá trị mới */
  $app.querySelectorAll('.meter .bar i').forEach(el => {
    const k = (el.closest('.meter').querySelector('span') || {}).textContent || '';
    const to = el.style.width, from = FX.prev[k];
    FX.prev[k] = to;
    if (from != null && from !== to) { el.style.width = from; void el.offsetWidth; el.style.width = to; }
  });
  /* tiền nhảy khi đổi */
  const mc = $app.querySelector('.chip.money');
  if (mc) {
    const v = parseInt(mc.textContent, 10);
    if (FX.money != null && v !== FX.money) mc.classList.add(v > FX.money ? 'bump-up' : 'bump-down');
    FX.money = v;
  }
  /* hiệu ứng nền (đèn, mành, mưa...) chạy liền mạch qua các lần vẽ lại */
  const now = performance.now() / 1000;
  $app.querySelectorAll('.lantern, .noren i, .scene .p, .scene').forEach((el, i) => {
    const dur = parseFloat(getComputedStyle(el).animationDuration) || 5;
    const d = '-' + (((now + i * 0.37) % dur)).toFixed(2) + 's';
    el.style.animationDelay = d; el.style.setProperty('--ph', d);
  });
}
function render() {
  popStory();
  const panels = { house: panelHouse, farm: panelFarm, pond: panelPond, market: panelMarket, stock: panelStock, kitchen: panelKitchen, shop: panelShop, book: panelBook, upgrade: panelUpgrade, codex: panelCodex, journal: panelJournal, album: panelAlbum, ach: panelAch, workshop: panelWorkshop };
  document.body.dataset.time = Game.timeOfDay(S);
  const main = S.sim ? panelSim() : panels[UI.tab]();
  $app.innerHTML = header() + sceneHtml() + (S.sim ? '' : tabs()) + tutHtml() + '<div class="layout">' + main + side() + '</div>' + modal();
  fxAfterRender();
  if (UI.tab === 'workshop' && !S.sim) wsApplyFilter();
  if (UI.tab === 'stock' && !S.sim) stockApplyFilter();
  const nm = document.getElementById('nameinput');
  if (nm) nm.focus();
  else { const btn = $app.querySelector('.dialog button'); if (btn) btn.focus(); }
}

/* ---------- vòng lặp simulation ---------- */
let simTimer = 0;
function simLoop() {
  clearTimeout(simTimer);
  if (!S || S.phase !== 1 || !S.sim || S.sim.done || S.sim.wait) return;
  simTimer = setTimeout(() => { Game.simStep(S); achCheck(); save(); render(); simLoop(); }, UI.speed === 3 ? 350 : 1100);
}

/* ---------- xử lý bấm nút ---------- */
function result(r) {
  if (!r) return;
  toast(r.msg, !r.ok);
  if (r.ok && S.ended && !S.flags.__endingShown) { S.flags.__endingShown = true; UI.modal = { type: 'ending' }; }
}
function doSleep() {
  const r = Game.endDay(S);
  if (!r.ok) return toast(r.msg, true);
  UI.modal = { type: 'newday', notes: r.notes };
}
/* sang câu kế tiếp của sự kiện; hết câu thì kết thúc sự kiện */
function evGo(m, e, next, endKey) {
  if (next && Game.evFlow(e).nodes[next]) { m.node = next; return; }
  if (m.test) { const tm = memInfo(e, endKey); if (tm) { UI.modal = { type: 'evresult', title: e.title, list: [], mem: tm, test: true }; } else { UI.modal = null; toast('Đã chơi thử xong. Không ghi gì vào game.'); } return; }   /* chơi thử từ Xưởng: không áp thưởng, cờ, Album */
  const list = Game.finishEvent(S, e, m.picks, endKey);
  const mem = memInfo(e, endKey);
  S.storyQueue.shift();
  let end = false;
  if (S.ended && !S.flags.__endingShown) { S.flags.__endingShown = true; end = true; }
  UI.modal = (list.length || mem) ? { type: 'evresult', title: e.title, list, mem, ending: end } : (end ? { type: 'ending' } : null);
}
const handlers = {
  tab: d => { UI.tab = d.id; },
  clean: d => result(Game.cleanRoom(S, d.id)),
  rest: () => result(Game.rest(S)),
  mop: () => tutResult('mop', Game.mop(S)),
  wash: () => tutResult('wash', Game.wash(S)),
  plant: d => tutResult('plant', Game.plant(S, +d.plot, d.id)),
  harvest: d => result(Game.harvest(S, +d.plot)),
  water: d => result(Game.water(S, d.plot === 'all' ? 'all' : +d.plot)),
  fert: d => result(Game.fertilize(S, +d.plot)),
  cleancoop: () => result(Game.cleanCoop(S)),
  buyup: d => result(Game.buyUpgrade(S, d.id)),
  feed: () => result(Game.feedCoop(S)),
  fish: () => result(Game.fish(S)),
  buy: d => tutResult('buy', Game.buy(S, d.id)),
  book: d => result(Game.buyBook(S, d.id)),
  sell: d => result(Game.sell(S, d.id)),
  service: () => {
    const r = Game.startService(S);
    if (!r.ok) return toast(r.msg, true);
    UI.tab = 'shop'; simLoop();
  },
  snd: () => { Snd.cycle(); Snd.play('click'); },
  speed: () => { UI.speed = UI.speed === 3 ? 1 : 3; simLoop(); },
  skipsim: () => { while (S.sim && !S.sim.done && !S.sim.wait) Game.simStep(S); },
  simdone: () => {
    Game.finishSim(S);
    UI.tab = 'shop';
    toast('Giờ dọn dẹp: rửa chén, lau tiệm rồi đi ngủ.');
  },
  sleep: () => {
    if (S.phase !== 1 && Game.beforeSleep(S).length) { UI.sleepAfter = true; return; }
    doSleep();
  },
  evchoice: d => {
    const m = UI.modal, e = by(STORY, m.id), node = Game.evFlow(e).nodes[m.node], c = node.choices[+d.i];
    if (c.fx) m.picks.push(c.fx);
    evGo(m, e, c.next, m.node + '-c' + (+d.i + 1));
  },
  evcook: () => { const m = UI.modal, e = by(STORY, m.id), node = Game.evFlow(e).nodes[m.node]; if (node && node.cook) cookOpen(node.cook, true); },
  evnext: () => { const m = UI.modal, e = by(STORY, m.id); evGo(m, e, Game.evFlow(e).nodes[m.node].next, m.node); },
  evok: () => { UI.modal = UI.modal && UI.modal.ending ? { type: 'ending' } : null; },
  closemodal: () => { UI.modal = null; },
  reset: () => { UI.modal = { type: 'confirm' }; },
  setname: () => {
    const el = document.getElementById('nameinput');
    const r = Game.setName(S, el ? el.value : UI.nameDraft);
    if (!r.ok) return toast(r.msg, true);
    const m = UI.modal; UI.nameDraft = '';
    UI.modal = null; S.introSeen = true;   /* phần mở đầu do sự kiện "Mở đầu" (đầu ngày 1) đảm nhiệm */
  },
  resetyes: () => { clearTimeout(simTimer); S = Game.newState(); S.introSeen = true; UI.tab = 'house'; UI.nameDraft = ''; UI.modal = { type: 'name' }; }
};
Object.assign(handlers, COOK_HANDLERS, CHORE_HANDLERS, TUT_HANDLERS, ALBUM_HANDLERS, WS_HANDLERS, DETAIL_HANDLERS, CODEX_HANDLERS, JOURNAL_HANDLERS, STOCK_HANDLERS, UPDATE_HANDLERS);
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('evlog')) UI.evlogOpen = e.target.open; }, true);
document.addEventListener('input', e => { if (e.target.id === 'nameinput') UI.nameDraft = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nameinput') { e.preventDefault(); const b = $app.querySelector('[data-act=setname]'); if (b) b.click(); } });
document.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.veil && UI.modal && UI.modal.type === 'detail') { UI.modal = null; render(); } });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || !S) return;
  const fn = handlers[el.dataset.act]; if (!fn) return;
  if (el.dataset.act !== 'snd') Snd.play(el.dataset.act === 'sleep' ? 'sleep' : 'click');
  const r = fn(el.dataset);
  if (r && typeof r.then === 'function') { r.then(() => { achCheck(); save(); render(); }); return; }
  achCheck(); save(); render();
});

function start(data) {
  const st = (data && data.s) || loadLocal();
  Workshop.loadCache();
  S = st && st.v === 2 ? Game.migrate(st) : Game.newState();
  if (data && data.form) UI.form = data.form;
  if (data && data.tab) UI.tab = data.tab;
  Workshop.syncState(S);
  S.introSeen = true;
  render(); save(); simLoop();
  /* chưa có tên thì hiện màn đặt tên (điền sẵn tên gốc); sự kiện Mở đầu xảy ra sau khi đặt tên */
  if (!S.name) { UI.nameDraft = ''; UI.modal = { type: 'name' }; render(); }
  Workshop.connect().then(changed => { if (changed) { Game.migrate(S); Workshop.syncState(S); save(); render(); } if (updFile()) updCheck(true); }).catch(() => {});
}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start);
else if (hot && hot.data) start(hot.data);
else if (/^https?:$/.test(location.protocol)) {
  /* bản chạy trên máy: lấy file save.json từ server rồi vào game */
  fetch('api/save').then(r => r.json()).then(j => start(j && j.data ? { s: j.data } : {})).catch(() => start({}));
} else start({});
