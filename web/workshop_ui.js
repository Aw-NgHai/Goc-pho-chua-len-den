'use strict';
/* ===== GIAO DIỆN XƯỞNG (tab "Xưởng") =====
   Dùng chung S, UI, esc, pic, imgFor, toast, render, save của ui.js (gọi lúc chạy nên thứ tự nạp không quan trọng). */
const WS = { tab: 'recipe', scene: { se: 'xuan', w: 'all', t: 'sang' } };
const TIMES = [['sang', 'Sáng'], ['chieu', 'Chiều'], ['toi', 'Tối'], ['dem', 'Đêm']];

const opt = (v, label, sel) => '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(label) + '</option>';
const numIn = (f, v, min) => '<input type="number" min="' + (min || 0) + '" data-f="' + f + '" value="' + esc(v === undefined ? '' : v) + '">';
const seasonBoxes = d => '<div class="row">' + SEASONS.map(s => '<label class="chk"><input type="checkbox" data-season="' + s.id + '"' + (d.seasons.includes(s.id) ? ' checked' : '') + '> ' + s.name + '</label>').join('') + '</div>';
const upBtn = (slot, max, text) => '<label class="btn small filebtn">' + (text || 'Chọn ảnh') + '<input class="sr" type="file" accept="image/*" data-up="' + esc(slot) + '" data-max="' + (max || 520) + '"></label>';

function uploadCard(slot, label, fallback) {
  const cur = imgFor(slot, fallback);
  return '<div class="card"><h3>' + esc(label) + '</h3>' + pic(cur, label)
    + '<div class="row">' + upBtn(slot) + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">Dùng ảnh gốc</button>' : '') + '</div></div>';
}

/* ---------- form món ăn ---------- */
function recipeFormFrom(r) {
  const custom = Workshop.data.recipes.find(x => x.id === r.id), src = custom || r;
  return { type: 'recipe', isNew: false, d: {
    id: r.id, name: src.name, price: src.price, warm: src.warm, seasons: src.seasons.slice(),
    needs: Object.keys(src.needs).map(k => ({ item: k, qty: src.needs[k] })),
    unlock: custom ? custom.unlock : (Workshop.isBuiltinRecipe(r.id) ? 'keep' : 'start'), bookPrice: custom && custom.bookPrice ? custom.bookPrice : 50 } };
}
function recipeForm(f) {
  const d = f.d, builtin = Workshop.isBuiltinRecipe(d.id);
  const base = by(Workshop.BASE.recipes, d.id);
  const itemOpts = sel => ITEMS.map(i => opt(i.id, i.name, sel)).join('');
  const needs = d.needs.map((n, i) => '<div class="need-row"><select data-ni="' + i + '">' + itemOpts(n.item) + '</select>'
    + '<input type="number" min="1" data-nq="' + i + '" value="' + esc(n.qty) + '"><button class="btn small ghost" data-act="wsneeddel" data-i="' + i + '" aria-label="Bỏ nguyên liệu này">Bỏ</button></div>').join('');
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm món mới' : 'Sửa món: ' + esc(d.name)) + '</h2>'
    + '<div class="card form">'
    + '<label>Tên món<input type="text" data-f="name" value="' + esc(d.name) + '"></label>'
    + '<label>Giá bán (' + U + ')' + numIn('price', d.price, 1) + '</label>'
    + '<label>Loại<select data-f="warm">' + opt(1, 'Món nóng', d.warm) + opt(-1, 'Món mát', d.warm) + '</select></label>'
    + '<div><b>Có trong thực đơn vào mùa</b>' + seasonBoxes(d) + '</div>'
    + '<div><b>Nguyên liệu cho mỗi mẻ (ra ' + PORTIONS_PER_BATCH + ' phần)</b>' + needs
    + '<button class="btn small" data-act="wsneedadd">Thêm nguyên liệu</button></div>'
    + (builtin ? '<p class="empty">Món có sẵn của game: cách mở khóa giữ nguyên.</p>'
      : '<label>Cách mở khóa<select data-f="unlock">' + opt('start', 'Có sẵn trong sổ của bà', d.unlock) + opt('book', 'Mua sách ở chợ', d.unlock) + opt('locked', 'Chưa mở (gắn cốt truyện sau)', d.unlock) + '</select></label>'
        + (d.unlock === 'book' ? '<label>Giá sách (' + U + ')' + numIn('bookPrice', d.bookPrice, 1) + '</label>' : ''))
    + '<div><b>Ảnh món</b>' + pic(imgFor('recipe:' + d.id, base && base.img), d.name || 'món') + '<div class="row">' + upBtn('recipe:' + d.id) + '</div></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssaverecipe">Lưu món</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

/* ---------- form khách đặc biệt ---------- */
let gKey = 0;
const nextKey = () => 'k' + (++gKey);
function guestFormFrom(g) {
  const keys = Object.keys(g.nodes), order = [g.start].concat(keys.filter(k => k !== g.start)), map = {};
  order.forEach(k => { map[k] = nextKey(); });
  return { type: 'guest', isNew: false, d: { id: g.id, name: g.name, alias: g.alias || '', minDay: g.minDay, exprs: (g.exprs || []).map(x => ({ id: x.id, name: x.name })), nodes: order.map(k => ({ key: map[k], text: g.nodes[k].text, expr: g.nodes[k].expr || '',
    choices: g.nodes[k].choices.map(c => { const fx = c.fx || {};
      return { text: c.text, next: c.next ? map[c.next] || '' : '', mood: fx.mood || 0, money: fx.money || 0, rep: fx.rep || 0, unlock: fx.unlock || '', endText: fx.flag && g.end ? (g.end[fx.flag] || '') : '', endExpr: fx.flag && g.endExpr ? (g.endExpr[fx.flag] || '') : '' }; }) })) } };
}
function newGuestForm() {
  return { type: 'guest', isNew: true, d: { id: Workshop.uid('khach'), name: '', alias: '', minDay: 3, exprs: [], nodes: [{ key: nextKey(), text: '', expr: '', choices: [{ text: '', next: '', mood: 5, money: 0, rep: 0, unlock: '', endText: '', endExpr: '' }] }] } };
}
const exprSel = (d, attrs, cur) => '<select ' + attrs + '>' + opt('', 'Ảnh mặc định', cur) + d.exprs.map(x => opt(x.id, x.name, cur)).join('') + '</select>';
const EXPR_QUICK = ['Bình thường', 'Vui', 'Buồn', 'Ngạc nhiên', 'Giận', 'Ngại ngùng'];
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
function exprBlock(d) {
  const rows = d.exprs.map((x, i) => {
    const slot = 'guest:' + d.id + '__' + x.id, cur = imgFor(slot);
    return '<div class="expr-row">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '<div>'
      + '<label>Tên biểu cảm<input type="text" data-xn="' + i + '" value="' + esc(x.name) + '"></label>'
      + '<span class="empty">tên file ảnh: ' + esc(d.id) + '__' + esc(x.id) + '.png</span><div class="row">' + upBtn(slot, 520)
      + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '')
      + '<button class="btn small ghost" data-act="wsexprdel" data-i="' + i + '">Bỏ biểu cảm</button></div></div></div>';
  }).join('');
  const quick = EXPR_QUICK.filter(n => !d.exprs.some(x => x.id === slug(n))).map(n => '<button class="btn small ghost" data-act="wsexpradd" data-n="' + esc(n) + '">' + esc(n) + '</button>').join('');
  return '<h3>Biểu cảm của khách</h3><p class="empty2">Mỗi biểu cảm là một ảnh. Sau đó chọn biểu cảm cho từng câu khách nói và từng lời kết ở phần Hội thoại bên dưới. Câu nào để "Ảnh mặc định" thì dùng ảnh khách ở trên.</p>'
    + rows + '<div class="row">' + quick + '<input type="text" id="exprname" placeholder="Tên biểu cảm khác" maxlength="20"><button class="btn small" data-act="wsexpradd">Thêm</button></div>';
}
function guestForm(f) {
  const d = f.d, label = k => 'Câu số ' + (d.nodes.findIndex(n => n.key === k) + 1);
  const nodes = d.nodes.map((n, i) => {
    const choices = n.choices.map((c, j) => {
      const id = i + '.' + j, end = !c.next;
      return '<div class="choice-edit"><label>Lựa chọn của người chơi<input type="text" data-gc="' + id + '" data-gcf="text" value="' + esc(c.text) + '"></label>'
        + '<label>Sau lựa chọn này<select data-gc="' + id + '" data-gcf="next">' + opt('', 'Kết thúc cuộc trò chuyện', c.next) + d.nodes.filter(x => x.key !== n.key).map(x => opt(x.key, 'Sang ' + label(x.key).toLowerCase(), c.next)).join('') + '</select></label>'
        + (end ? '<div class="fxrow"><label>Chữa lành' + '<input type="number" data-gc="' + id + '" data-gcf="mood" value="' + esc(c.mood) + '"></label>'
          + '<label>Tiền (' + U + ')<input type="number" data-gc="' + id + '" data-gcf="money" value="' + esc(c.money) + '"></label>'
          + '<label>Danh tiếng<input type="number" data-gc="' + id + '" data-gcf="rep" value="' + esc(c.rep) + '"></label>'
          + '<label>Dạy món<select data-gc="' + id + '" data-gcf="unlock">' + opt('', 'Không dạy món nào', c.unlock) + RECIPES.map(r => opt(r.id, r.name, c.unlock)).join('') + '</select></label></div>'
          + '<label>Lời kết (hiện sau khi chọn)<textarea rows="2" data-gc="' + id + '" data-gcf="endText">' + esc(c.endText) + '</textarea></label>'
          + (d.exprs.length ? '<label>Biểu cảm ở lời kết' + exprSel(d, 'data-gc="' + id + '" data-gcf="endExpr"', c.endExpr) + '</label>' : '') : '')
        + (n.choices.length > 1 ? '<button class="btn small ghost" data-act="wschoicedel" data-i="' + i + '" data-j="' + j + '">Bỏ lựa chọn này</button>' : '') + '</div>';
    }).join('');
    return '<div class="node-edit"><h3>' + label(n.key) + (i === 0 ? ' (mở đầu)' : '') + '</h3>'
      + '<label>Khách nói<textarea rows="2" data-gn="' + i + '" data-gnf="text">' + esc(n.text) + '</textarea></label>'
      + (d.exprs.length ? '<label>Biểu cảm khi nói câu này' + exprSel(d, 'data-gn="' + i + '" data-gnf="expr"', n.expr) + '</label>' : '') + choices
      + '<div class="row"><button class="btn small" data-act="wschoiceadd" data-i="' + i + '">Thêm lựa chọn</button>' + (i > 0 ? '<button class="btn small ghost" data-act="wsnodedel" data-i="' + i + '">Xóa câu này</button>' : '') + '</div></div>';
  }).join('');
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm khách đặc biệt' : 'Sửa khách: ' + esc(d.name)) + '</h2><div class="card form">'
    + '<label>Tên khách<input type="text" data-f="name" value="' + esc(d.name) + '"></label>'
    + '<label>Tên khi chưa gặp (hiện trong Sổ tay cho đến khi gặp, để trống thì hiện ???)<input type="text" data-f="alias" maxlength="30" value="' + esc(d.alias) + '" placeholder="Ví dụ: Vị khách bí ẩn"></label>'
    + '<label>Xuất hiện từ ngày' + numIn('minDay', d.minDay, 1) + '</label>'
    + '<p class="empty2">Khách xuất hiện sau buổi phục vụ có khách, mỗi ngày tối đa một vị, theo thứ tự trong danh sách. Gõ {ten} để chèn tên nhân vật. Mô tả khách điền ở dòng của khách sau khi lưu.</p>'
    + '<div><b>Ảnh khách</b>' + pic(imgFor('guest:' + d.id), d.name || 'khách') + '<div class="row">' + upBtn('guest:' + d.id) + '</div></div>'
    + exprBlock(d)
    + '<h3>Hội thoại</h3>' + nodes
    + '<button class="btn" data-act="wsnodeadd">Thêm câu nói mới</button>'
    + '<div class="row"><button class="btn leaf" data-act="wssaveguest">Lưu khách</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

async function saveGuestForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên khách.', true);
  if (!(+d.minDay >= 1)) return toast('Ngày xuất hiện phải từ 1 trở lên.', true);
  const keys = d.nodes.map(n => n.key), remap = {}; keys.forEach((k, i) => { remap[k] = 'n' + (i + 1); });
  const nodes = {}, end = {}, endExpr = {}, exprIds = d.exprs.map(x => x.id);
  if (d.exprs.some(x => !String(x.name || '').trim())) return toast('Có biểu cảm chưa có tên.', true);
  for (let i = 0; i < d.nodes.length; i++) {
    const n = d.nodes[i], text = String(n.text || '').trim();
    if (!text) return toast('Câu số ' + (i + 1) + ' chưa có lời của khách.', true);
    if (!n.choices.length) return toast('Câu số ' + (i + 1) + ' cần ít nhất một lựa chọn.', true);
    const choices = [];
    for (let j = 0; j < n.choices.length; j++) {
      const c = n.choices[j], ct = String(c.text || '').trim();
      if (!ct) return toast('Câu số ' + (i + 1) + ', lựa chọn ' + (j + 1) + ' chưa có chữ.', true);
      const ch = { text: ct, next: c.next && remap[c.next] ? remap[c.next] : null };
      if (!ch.next) {
        const fx = {};
        if (+c.mood) fx.mood = Math.round(+c.mood); if (+c.money) fx.money = Math.round(+c.money); if (+c.rep) fx.rep = Math.round(+c.rep);
        if (c.unlock) fx.unlock = c.unlock;
        const et = String(c.endText || '').trim();
        const ee = exprIds.includes(c.endExpr) ? c.endExpr : '';
        if (et || ee) { const flag = 'e_' + (i + 1) + '_' + (j + 1); fx.flag = flag; end[flag] = et; if (ee) endExpr[flag] = ee; }
        ch.fx = fx;
      }
      choices.push(ch);
    }
    nodes['n' + (i + 1)] = { text, choices };
    if (exprIds.includes(n.expr)) nodes['n' + (i + 1)].expr = n.expr;
  }
  /* mỗi câu phải dẫn được tới một lối kết thúc, nếu không người chơi sẽ bị kẹt */
  const canEnd = {}; let changed = true;
  while (changed) { changed = false; Object.keys(nodes).forEach(k => { if (!canEnd[k] && nodes[k].choices.some(c => !c.next || canEnd[c.next])) { canEnd[k] = true; changed = true; } }); }
  const stuck = Object.keys(nodes).find(k => !canEnd[k]);
  if (stuck) return toast('Câu số ' + stuck.slice(1) + ' không dẫn được tới lối kết thúc. Hãy cho một lựa chọn "Kết thúc cuộc trò chuyện".', true);
  const g = { id: d.id, name, minDay: Math.round(+d.minDay), start: 'n1', nodes, end, endExpr, alias: String(d.alias || '').trim().slice(0, 30), exprs: d.exprs.map(x => ({ id: x.id, name: String(x.name).trim() })) };
  try { await Workshop.saveGuest(g); UI.form = null; toast('Đã lưu khách ' + name + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

/* ---------- form nguyên liệu ---------- */
function itemFormFrom(it) {
  const crop = by(CROPS, it.id);
  return { type: 'item', isNew: false, d: { id: it.id, name: it.name, kind: it.source, price: it.price || 5,
    seasons: crop ? crop.seasons.slice() : ['xuan', 'ha', 'thu', 'dong'], days: crop ? crop.days : 3, yield: crop ? crop.yield : 2, seed: crop ? crop.seed : 3 } };
}
function itemForm(f) {
  const d = f.d;
  const kindFields = d.kind === 'garden'
    ? '<div><b>Trồng được vào mùa</b>' + seasonBoxes(d) + '</div><label>Số ngày chín' + numIn('days', d.days, 1) + '</label><label>Sản lượng mỗi lần thu' + numIn('yield', d.yield, 1) + '</label><label>Giá hạt giống (' + U + ')' + numIn('seed', d.seed, 0) + '</label>'
    : '<label>Giá mua (' + U + ')' + numIn('price', d.price, 1) + '</label>';
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm nguyên liệu mới' : 'Sửa nguyên liệu: ' + esc(d.name)) + '</h2>'
    + '<div class="card form">'
    + '<label>Tên nguyên liệu<input type="text" data-f="name" value="' + esc(d.name) + '"></label>'
    + '<label>Lấy từ đâu<select data-f="kind">' + opt('market', 'Mua ở siêu thị (có ngay)', d.kind) + opt('online', 'Đặt online (giao sau ' + CONFIG.onlineDelayDays + ' ngày)', d.kind) + opt('garden', 'Tự trồng ở vườn', d.kind) + '</select></label>'
    + kindFields
    + '<div><b>Ảnh nguyên liệu</b>' + pic(imgFor('item:' + d.id), d.name || 'nguyên liệu') + '<div class="row">' + upBtn('item:' + d.id, 256) + '</div></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssaveitem">Lưu nguyên liệu</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

/* ---------- tab Xưởng: chia mục con + tìm kiếm ---------- */
const WS_TABS = [['recipe', 'Món ăn'], ['item', 'Nguyên liệu'], ['guest', 'Khách'], ['story', 'Cốt truyện'], ['weather', 'Thời tiết'], ['place', 'Địa điểm và mùa'], ['scene', 'Khung cảnh nền'], ['backup', 'Sao lưu']];
const WS_SEARCHABLE = ['recipe', 'item', 'guest', 'place', 'weather'];
/* bỏ dấu tiếng Việt để gõ "xoi" vẫn tìm ra "Xôi" */
const wsNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/* một dòng ảnh + mô tả; actions là các nút phụ (Sửa, Xóa...) */
function entryRow(slot, name, id, fallbackImg, max, actions, noImage) {
  const cur = imgFor(slot, fallbackImg), desc = Workshop.desc(slot, defaultDesc(slot));
  const q = wsNorm(name + ' ' + id + ' ' + desc), hide = UI.wsq && q.indexOf(wsNorm(UI.wsq)) < 0;
  return '<div class="entry' + (noImage ? ' noimg' : '') + '" data-q="' + esc(q) + '"' + (hide ? ' hidden' : '') + '>'
    + (noImage ? '' : '<div class="entry-img">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '</div>')
    + '<div class="entry-main"><div><b>' + esc(name) + '</b> <span class="empty">' + (noImage ? '' : 'tên file ảnh: ') + esc(id) + (noImage ? '' : '.png') + '</span></div>'
    + '<textarea rows="2" data-desc="' + esc(slot) + '" placeholder="Chưa có mô tả" aria-label="Mô tả ' + esc(name) + '">' + esc(desc) + '</textarea>'
    + '<div class="row">' + (noImage ? '' : upBtn(slot, max) + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '')) + (actions || '') + '</div></div></div>';
}

function wsToolbar(addBtn) {
  return '<div class="wsbar">' + (addBtn || '') + '<input type="search" id="wssearch" class="search" placeholder="Tìm theo tên, mã hoặc mô tả..." value="' + esc(UI.wsq) + '" aria-label="Tìm kiếm">'
    + '<span class="empty" id="wscount"></span></div>';
}

function wsList() {
  const t = WS.tab, st = Workshop.status();
  if (t === 'recipe') {
    const rows = RECIPES.map(r => {
      const builtin = Workshop.isBuiltinRecipe(r.id), custom = Workshop.isCustomRecipe(r.id);
      return entryRow('recipe:' + r.id, r.name, r.id, r.img, 520,
        '<button class="btn small" data-act="wsrecipeedit" data-id="' + r.id + '">Sửa công thức</button>'
        + (custom ? '<button class="btn small ghost" data-act="wsrecipedel" data-id="' + r.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa món') + '</button>' : ''));
    }).join('');
    return wsToolbar('<button class="btn leaf" data-act="wsrecipenew">Thêm món mới</button>') + '<div class="entries">' + rows + '</div>';
  }
  if (t === 'item') {
    const rows = ITEMS.map(i => entryRow('item:' + i.id, i.name, i.id, null, 256,
      Workshop.isCustomItem(i.id) ? '<button class="btn small" data-act="wsitemedit" data-id="' + i.id + '">Sửa</button><button class="btn small ghost" data-act="wsitemdel" data-id="' + i.id + '">Xóa</button>' : '')).join('');
    return wsToolbar('<button class="btn leaf" data-act="wsitemnew">Thêm nguyên liệu mới</button>') + '<div class="entries">' + rows + '</div>';
  }
  if (t === 'story') return storyList();
  if (t === 'weather') return weatherList();
  if (t === 'guest') {
    const rows = GUESTS.map(g => {
      const builtin = Workshop.isBuiltinGuest(g.id), custom = Workshop.isCustomGuest(g.id);
      return entryRow('guest:' + g.id, g.name, g.id, g.img, 520,
        '<button class="btn small" data-act="wsguestedit" data-id="' + g.id + '">Sửa hội thoại</button>'
        + (custom ? '<button class="btn small ghost" data-act="wsguestdel" data-id="' + g.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa khách') + '</button>' : ''));
    }).join('');
    return wsToolbar('<button class="btn leaf" data-act="wsguestnew">Thêm khách mới</button>') + '<div class="entries">' + rows + '</div>';
  }
  if (t === 'place') {
    return wsToolbar() + '<div class="entries">' + ROOMS.map(r => entryRow('room:' + r.id, r.name, r.id, r.img, 520)).join('') + entryRow('pond', 'Ao câu', 'ao_cau', null, 520)
      + SEASONS.map(s => entryRow('season:' + s.id, 'Mùa ' + s.name, 'season_' + s.id, null, 0, '', true)).join('')
      + WEATHER.map(w => entryRow('weather:' + w.id, 'Thời tiết ' + w.name, 'weather_' + w.id, null, 0, '', true)).join('') + '</div>';
  }
  if (t === 'scene') {
    const sc = WS.scene, scKey = 'scene:' + sc.se + '_' + sc.w + '_' + sc.t;
    const keys = Object.keys(Workshop.data.images).filter(k => k.indexOf('scene:') === 0);
    const scenes = keys.map(k => {
      const [se, w, tt] = k.slice(6).split('_');
      const wn = w === 'all' ? 'mọi thời tiết' : (Game.weatherInfo(w) || { name: w }).name.toLowerCase();
      return '<div class="card"><img class="dish-img" src="' + esc(Workshop.img(k)) + '" alt="Cảnh"><p>' + (by(SEASONS, se) || { name: se }).name + ' · ' + wn + ' · ' + ((TIMES.find(x => x[0] === tt) || [0, tt])[1]).toLowerCase()
        + '</p><button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(k) + '">Xóa ảnh cảnh</button></div>';
    }).join('');
    return '<p class="lead">Chọn mùa, thời tiết và buổi rồi tải ảnh. "Mọi thời tiết" dùng cho các ngày chưa có ảnh riêng. Chưa có ảnh thì game dùng cảnh vẽ tạm.'
      + (st.mode === 'file' ? ' Ảnh cũng có thể chép thẳng vào images/canh_nen/.' : '') + '</p>'
      + '<div class="card form"><div class="row">'
      + '<select data-scene="se" aria-label="Mùa">' + SEASONS.map(s => opt(s.id, s.name, sc.se)).join('') + '</select>'
      + '<select data-scene="w" aria-label="Thời tiết">' + opt('all', 'Mọi thời tiết', sc.w) + WEATHER.map(x => opt(x.id, x.name, sc.w)).join('') + '</select>'
      + '<select data-scene="t" aria-label="Buổi">' + TIMES.map(x => opt(x[0], x[1], sc.t)).join('') + '</select>'
      + upBtn('scene', 1400, 'Tải ảnh cho ô này') + '</div>'
      + (Workshop.img(scKey) ? '<p class="empty">Ô này đã có ảnh, tải ảnh mới sẽ thay thế.</p>' : '') + '</div>'
      + (scenes ? '<div class="grid">' + scenes + '</div>' : '');
  }
  return updExportCard() + '<div class="card form"><p>Sao chép toàn bộ món, nguyên liệu, mô tả và ảnh đã thêm để cất đi, hoặc dán dữ liệu cũ vào để khôi phục.</p>'
    + '<div class="row"><button class="btn" data-act="wscopy">Sao chép dữ liệu</button></div>'
    + (UI.exportText ? '<label>Dữ liệu (chọn hết và sao chép)<textarea readonly rows="4">' + esc(UI.exportText) + '</textarea></label>' : '')
    + '<label>Dán dữ liệu để khôi phục<textarea id="importbox" rows="3"></textarea></label>'
    + '<div class="row"><button class="btn ghost" data-act="wsimport">Khôi phục từ dữ liệu đã dán</button></div></div>';
}

function panelWorkshop() {
  if (UI.form) return UI.form.type === 'recipe' ? recipeForm(UI.form) : UI.form.type === 'guest' ? guestForm(UI.form) : UI.form.type === 'story' ? storyForm(UI.form) : UI.form.type === 'weather' ? weatherForm(UI.form) : itemForm(UI.form);
  const st = Workshop.status();
  const sub = '<div class="subtabs" role="tablist">' + WS_TABS.map(([id, n]) => '<button class="btn small ' + (WS.tab === id ? 'coral' : 'ghost') + '" role="tab" aria-selected="' + (WS.tab === id) + '" data-act="wstab" data-id="' + id + '">' + n + '</button>').join('') + '</div>';
  return '<section class="panel"><h2>Xưởng</h2>'
    + '<p class="lead">Thêm món, nguyên liệu, ảnh và mô tả mà không cần nhờ Claude. ' + (st.mode === 'file' ? 'Dữ liệu được lưu thành file trong thư mục game trên máy bạn (data/ và images/, ảnh chia theo loại).' : st.mode === 'db' ? 'Dữ liệu được lưu cùng trang game, giữ nguyên khi game cập nhật.' : 'Dữ liệu đang lưu trong trình duyệt này. Hãy dùng mục Sao lưu để cất một bản.')
    + (WS_SEARCHABLE.includes(WS.tab) ? ' Gõ {ten} trong mô tả để chèn tên nhân vật.' : '') + '</p>'
    + sub + wsList() + '</section>';
}

/* lọc dòng theo ô tìm kiếm mà không vẽ lại trang (giữ nguyên con trỏ khi gõ) */
function wsApplyFilter() {
  const rows = document.querySelectorAll('.entries .entry[data-q]'), q = wsNorm(UI.wsq || '');
  let shown = 0;
  rows.forEach(r => { const ok = !q || r.dataset.q.indexOf(q) >= 0; r.hidden = !ok; if (ok) shown++; });
  const c = document.getElementById('wscount'); if (c) c.textContent = rows.length ? (q ? shown + '/' + rows.length + ' mục' : rows.length + ' mục') : '';
  let none = document.getElementById('wsnone');
  if (rows.length && !shown) { if (!none) { none = document.createElement('p'); none.id = 'wsnone'; none.className = 'empty'; none.textContent = 'Không tìm thấy mục nào.'; document.querySelector('.entries').after(none); } }
  else if (none) none.remove();
}
document.addEventListener('input', e => { if (e.target.id === 'wssearch') { UI.wsq = e.target.value; wsApplyFilter(); } });

/* ---------- thao tác ---------- */
const newRecipeForm = () => ({ type: 'recipe', isNew: true, d: { id: Workshop.uid('mon'), name: '', price: 30, warm: 1, seasons: ['xuan', 'ha', 'thu', 'dong'], needs: [{ item: ITEMS[0].id, qty: 1 }], unlock: 'start', bookPrice: 50 } });
const newItemForm = () => ({ type: 'item', isNew: true, d: { id: Workshop.uid('nl'), name: '', kind: 'market', price: 5, seasons: ['xuan', 'ha', 'thu', 'dong'], days: 3, yield: 2, seed: 3 } });

async function saveRecipeForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên món.', true);
  if (!(+d.price > 0)) return toast('Giá bán phải lớn hơn 0.', true);
  if (!d.seasons.length) return toast('Hãy chọn ít nhất một mùa.', true);
  const needs = {}; d.needs.forEach(n => { if (n.item && +n.qty > 0) needs[n.item] = (needs[n.item] || 0) + Math.round(+n.qty); });
  if (!Object.keys(needs).length) return toast('Món cần ít nhất một nguyên liệu.', true);
  const rec = { id: d.id, name, price: Math.round(+d.price), warm: +d.warm, seasons: d.seasons.slice(), needs, unlock: d.unlock, bookPrice: Math.round(+d.bookPrice || 50) };
  try { await Workshop.saveRecipe(rec); if (Workshop.syncState(S)) save(); UI.form = null; toast('Đã lưu món ' + name + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}
async function saveItemForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên nguyên liệu.', true);
  const it = { id: d.id, name, source: d.kind }; let crop = null;
  if (d.kind === 'garden') {
    if (!d.seasons.length) return toast('Hãy chọn ít nhất một mùa trồng.', true);
    crop = { id: d.id, name, seasons: d.seasons.slice(), days: Math.max(1, Math.round(+d.days || 1)), yield: Math.max(1, Math.round(+d.yield || 1)), seed: Math.max(0, Math.round(+d.seed || 0)) };
  } else { if (!(+d.price > 0)) return toast('Giá mua phải lớn hơn 0.', true); it.price = Math.round(+d.price); }
  try { await Workshop.saveItem(it, crop); UI.form = null; toast('Đã lưu ' + name + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

const WS_HANDLERS = {
  wsrecipenew: () => { UI.form = newRecipeForm(); },
  wsrecipeedit: d => { UI.form = recipeFormFrom(by(RECIPES, d.id)); },
  wsrecipedel: async d => { try { await Workshop.deleteRecipe(d.id); toast('Đã cập nhật.'); } catch (e) { toast(e.message, true); } },
  wsitemnew: () => { UI.form = newItemForm(); },
  wsitemedit: d => { UI.form = itemFormFrom(by(ITEMS, d.id)); },
  wsitemdel: async d => { try { await Workshop.deleteItem(d.id); toast('Đã xóa nguyên liệu.'); } catch (e) { toast(e.message, true); } },
  wsneedadd: () => { UI.form.d.needs.push({ item: ITEMS[0].id, qty: 1 }); },
  wsneeddel: d => { UI.form.d.needs.splice(+d.i, 1); },
  wssaverecipe: saveRecipeForm,
  wssaveitem: saveItemForm,
  wscancel: () => { UI.form = null; },
  wsguestnew: () => { UI.form = newGuestForm(); },
  wsguestedit: d => { UI.form = guestFormFrom(by(GUESTS, d.id)); },
  wsguestdel: async d => { try { await Workshop.deleteGuest(d.id); toast('Đã cập nhật.'); } catch (e) { toast(e.message, true); } },
  wsnodeadd: () => { UI.form.d.nodes.push({ key: nextKey(), text: '', expr: '', choices: [{ text: '', next: '', mood: 0, money: 0, rep: 0, unlock: '', endText: '', endExpr: '' }] }); },
  wsnodedel: d => { const n = UI.form.d.nodes.splice(+d.i, 1)[0]; UI.form.d.nodes.forEach(x => x.choices.forEach(c => { if (c.next === n.key) c.next = ''; })); },
  wschoiceadd: d => { UI.form.d.nodes[+d.i].choices.push({ text: '', next: '', mood: 0, money: 0, rep: 0, unlock: '', endText: '', endExpr: '' }); },
  wschoicedel: d => { UI.form.d.nodes[+d.i].choices.splice(+d.j, 1); },
  wssaveguest: saveGuestForm,
  wsexpradd: d => {
    const el = document.getElementById('exprname'), name = String(d.n || (el && el.value) || '').trim(), id = slug(name), ex = UI.form.d.exprs;
    if (!id) return toast('Hãy gõ tên biểu cảm (chữ hoặc số).', true);
    if (ex.some(x => x.id === id)) return toast('Biểu cảm này đã có.', true);
    ex.push({ id, name });
  },
  wsexprdel: d => {
    const f = UI.form.d, x = f.exprs.splice(+d.i, 1)[0];
    f.nodes.forEach(n => { if (n.expr === x.id) n.expr = ''; n.choices.forEach(c => { if (c.endExpr === x.id) c.endExpr = ''; }); });
  },
  wstab: d => { WS.tab = d.id; UI.wsq = ''; },
  wsdelimg: async d => { try { await Workshop.removeImage(d.slot); toast('Đã bỏ ảnh.'); } catch (e) { toast(e.message, true); } },
  wscopy: async () => {
    const text = Workshop.exportJson();
    try { await navigator.clipboard.writeText(text); UI.exportText = ''; toast('Đã sao chép dữ liệu.'); }
    catch (e) { UI.exportText = text; toast('Trình duyệt chặn sao chép tự động. Hãy chọn và sao chép ô dữ liệu bên dưới.', true); }
  },
  wsimport: async () => {
    const box = document.getElementById('importbox');
    try { await Workshop.importJson(box ? box.value : ''); Workshop.syncState(S); toast('Đã khôi phục dữ liệu.'); }
    catch (e) { toast(e.message, true); }
  }
};

/* ô nhập trong form: ghi vào UI.form, chỉ vẽ lại khi giao diện phụ thuộc vào giá trị */
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.up) {
    const file = t.files && t.files[0]; if (!file) return;
    let slot = t.dataset.up;
    if (slot === 'scene') slot = 'scene:' + WS.scene.se + '_' + WS.scene.w + '_' + WS.scene.t;
    toast('Đang tải ảnh...');
    try { await Workshop.setImage(slot, file, +t.dataset.max || 520); toast('Đã lưu ảnh.'); }
    catch (err) { toast(err.message || 'Không tải được ảnh.', true); }
    render(); return;
  }
  if (t.dataset.desc) { try { await Workshop.setDesc(t.dataset.desc, t.value); toast('Đã lưu mô tả.'); } catch (err) { toast(err.message || 'Không lưu được.', true); } return; }
  if (t.dataset.scene) { WS.scene[t.dataset.scene] = t.value; render(); return; }
  if (!UI.form) return;
  const d = UI.form.d;
  if (t.dataset.xn !== undefined) { d.exprs[+t.dataset.xn].name = t.value; save(); return; }
  if (t.dataset.gn !== undefined) { d.nodes[+t.dataset.gn][t.dataset.gnf] = t.value; save(); return; }
  if (t.dataset.gc !== undefined) {
    const [i, j] = t.dataset.gc.split('.').map(Number), f = t.dataset.gcf;
    d.nodes[i].choices[j][f] = t.type === 'number' ? (t.value === '' ? 0 : +t.value) : t.value;
    if (f === 'next') render();
    save(); return;
  }
  if (t.dataset.f) {
    const f = t.dataset.f;
    d[f] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : (f === 'warm' ? +t.value : t.value);
    if (f === 'unlock' || f === 'kind') render();
  } else if (t.dataset.season) {
    const i = d.seasons.indexOf(t.dataset.season);
    if (t.checked && i < 0) d.seasons.push(t.dataset.season); else if (!t.checked && i >= 0) d.seasons.splice(i, 1);
  } else if (t.dataset.ni !== undefined) d.needs[+t.dataset.ni].item = t.value;
  else if (t.dataset.nq !== undefined) d.needs[+t.dataset.nq].qty = +t.value;
  save();
});
