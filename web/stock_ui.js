'use strict';
/* ===== TAB KHO: quản lý nguyên liệu theo nhóm nguồn ===== */
const STOCK_GROUPS = [
  ['market', 'Siêu thị', 'Mua ngay, lúc nào cũng được.'],
  ['online', 'Đặt online', 'Giao sau ' + CONFIG.onlineDelayDays + ' ngày.'],
  ['garden', 'Vườn', 'Tự trồng ở tab Vườn và chuồng.'],
  ['coop', 'Chuồng gà', 'Cho gà ăn hôm nay, sáng mai có trứng.'],
  ['pond', 'Ao câu', 'Câu ở tab Ao câu, cũng bán lại được.']
];

/* nguyên liệu còn thiếu cho từng món trong thực đơn hôm nay */
function stockMissing() {
  return Game.menu(S).map(r => ({ r, miss: Object.keys(r.needs).map(k => ({ id: k, lack: Math.max(0, r.needs[k] - Game.have(S, k)) })).filter(x => x.lack > 0) }));
}

const qTag = id => { const q = Game.qOf(S, id); return q[0] + q[1] ? '<span class="tag in">' + (q[1] ? q[1] + ' tuyệt hảo' : '') + (q[1] && q[0] ? ', ' : '') + (q[0] ? q[0] + ' ngon' : '') + '</span>' : ''; };
const stockTile = i => {
  const have = Game.have(S, i.id), u = imgFor('item:' + i.id), q = wsNorm(i.name + ' ' + i.id);
  return '<div class="stile click' + (have ? '' : ' zero') + '" data-q="' + esc(q) + '" data-have="' + (have > 0 ? 1 : 0) + '" data-act="detail" data-kind="item" data-id="' + i.id + '" tabindex="0">'
    + (u ? '<img src="' + esc(u) + '" alt="">' : '<div class="ph mini">' + esc(i.name.charAt(0)) + '</div>') + '<b>' + esc(i.name) + '</b><span class="tag ' + (have ? 'ok' : 'no') + '">có ' + have + '</span>' + qTag(i.id) + '</div>';
};
const stockOpen = (key, def) => (UI.jopen[key] === undefined ? def : UI.jopen[key]);

function panelStock() {
  const miss = stockMissing(), anyMiss = miss.some(m => m.miss.length);
  const warn = !Game.roomDone(S, 'bep') ? '<p class="empty">Dọn xong Bếp của bà thì mục này sẽ báo món nào còn thiếu nguyên liệu.</p>'
    : miss.map(m => '<div class="stock-warn ' + (m.miss.length ? 'bad' : 'good') + '"><b>' + esc(m.r.name) + '</b>: '
      + (m.miss.length ? m.miss.map(x => '<span class="tag no">' + esc(itemName(x.id)) + ' thiếu ' + x.lack + '</span>').join(' ') : '<span class="tag ok">đủ nguyên liệu cho 1 mẻ</span>') + '</div>').join('')
      || '<p class="empty">Mùa này chưa có món nào trong thực đơn.</p>';
  const orders = S.orders.length
    ? '<table class="list">' + S.orders.map(o => '<tr><td>' + thumb(o.item) + esc(itemName(o.item)) + ' ×' + o.n + '</td><td>đến ngày ' + o.arrive + ' (còn ' + Math.max(0, o.arrive - S.day) + ' ngày)</td></tr>').join('') + '</table>'
    : '<p class="empty">Không có đơn nào đang giao.</p>';
  const groups = STOCK_GROUPS.map(([src, name, hint]) => ({ src, name, hint, items: ITEMS.filter(i => i.source === src && itemShown(i)) })).filter(g => g.items.length);
  const sub = '<div class="subtabs" role="tablist"><button class="btn small ' + (UI.stockTab === 'all' ? 'coral' : 'ghost') + '" role="tab" data-act="stocktab" data-id="all">Tất cả</button>'
    + groups.map(g => '<button class="btn small ' + (UI.stockTab === g.src ? 'coral' : 'ghost') + '" role="tab" data-act="stocktab" data-id="' + g.src + '">' + g.name + ' (' + g.items.length + ')</button>').join('') + '</div>';
  const shown = groups.filter(g => UI.stockTab === 'all' || UI.stockTab === g.src);
  const grid = shown.map(g => '<details class="sgroup" data-jk="k_' + g.src + '"' + (stockOpen('k_' + g.src, true) ? ' open' : '') + '><summary><b>' + g.name + '</b> · ' + g.items.length + ' loại <span class="empty2">' + g.hint + '</span></summary>'
    + '<div class="sgrid">' + g.items.map(stockTile).join('') + '</div></details>').join('') || '<p class="empty">Chưa có nguyên liệu nào.</p>';
  const total = ITEMS.reduce((a, i) => a + Game.have(S, i.id), 0);
  return '<section class="panel"><h2>Kho nguyên liệu</h2><p class="lead">Tổng ' + total + ' nguyên liệu trong kho. Bấm vào một ô để xem chi tiết, mua hoặc bán.</p>'
    + '<details class="sgroup" data-jk="k_miss"' + (stockOpen('k_miss', anyMiss) ? ' open' : '') + '><summary><b>Món hôm nay còn thiếu gì</b>' + (anyMiss ? ' <span class="tag no">có món thiếu</span>' : '') + '</summary>' + warn + '</details>'
    + '<details class="sgroup" data-jk="k_orders"' + (stockOpen('k_orders', S.orders.length > 0) ? ' open' : '') + '><summary><b>Đơn online đang giao</b> · ' + S.orders.length + ' đơn</summary>' + orders + '</details>'
    + sub + '<div class="wsbar"><input type="search" id="stocksearch" class="search" placeholder="Tìm nguyên liệu..." value="' + esc(UI.stockQ) + '" aria-label="Tìm nguyên liệu">'
    + '<label class="chk"><input type="checkbox" id="stockhave"' + (UI.stockHave ? ' checked' : '') + '> Chỉ món đang có</label><span class="empty" id="stockcount"></span></div>'
    + grid + '<p class="empty" id="stocknone" hidden>Không có nguyên liệu nào khớp.</p></section>';
}

/* lọc ô theo ô tìm kiếm và nút "chỉ món đang có" mà không vẽ lại trang */
function stockApplyFilter() {
  const q = wsNorm(UI.stockQ || ''), tiles = document.querySelectorAll('.stile');
  let shown = 0;
  tiles.forEach(t => { const ok = (!q || t.dataset.q.indexOf(q) >= 0) && (!UI.stockHave || t.dataset.have === '1'); t.hidden = !ok; if (ok) shown++; });
  document.querySelectorAll('.sgroup .sgrid').forEach(g => { g.parentElement.hidden = !g.querySelector('.stile:not([hidden])') && (!!q || UI.stockHave); });
  const c = document.getElementById('stockcount'); if (c) c.textContent = shown + '/' + tiles.length + ' ô';
  const n = document.getElementById('stocknone'); if (n) n.hidden = shown > 0 || !tiles.length;
}
document.addEventListener('input', e => { if (e.target.id === 'stocksearch') { UI.stockQ = e.target.value; stockApplyFilter(); } });
document.addEventListener('change', e => { if (e.target.id === 'stockhave') { UI.stockHave = e.target.checked; stockApplyFilter(); } });
/* nhớ nhóm nào đang gập hay mở (Kho và Nhật ký) */
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.jk; if (k) UI.jopen[k] = e.target.open; }, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('stile')) e.target.click(); });
const STOCK_HANDLERS = { stocktab: d => { UI.stockTab = d.id; } };
