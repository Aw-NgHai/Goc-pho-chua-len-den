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
    cookText: (src.cook && src.cook.length ? src.cook : COOK_DEFAULT).map(x => x.a + '|' + x.t).join('\n'),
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
    + '<label><b>Các bước nấu</b> (mỗi dòng một bước: loại|mô tả. Loại gồm ' + Object.keys(COOK_ACTS).map(k => k + ' = ' + COOK_ACTS[k].n.toLowerCase()).join(', ') + ')<textarea rows="5" data-f="cookText">' + esc(d.cookText || '') + '</textarea></label>'
    + '<div><b>Ảnh món</b>' + pic(imgFor('recipe:' + d.id, base && base.img), d.name || 'món') + '<div class="row">' + upBtn('recipe:' + d.id) + '</div></div>'
    + '<div><b>Ảnh món nấu hỏng</b>' + pic(imgFor('recipe:' + d.id + '__hong'), 'món hỏng') + '<div class="row">' + upBtn('recipe:' + d.id + '__hong') + '</div></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssaverecipe">Lưu món</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

/* ---------- form khách đặc biệt ---------- */
let gKey = 0;
const nextKey = () => 'k' + (++gKey);
function guestFormFrom(g) {
  return { type: 'guest', isNew: false, d: { id: g.id, file: g.file || '', name: g.name, alias: g.alias || '', age: g.age || '', job: g.job || '', traits: g.traits || '', fav: g.fav || '', notes: Object.assign({}, g.notes || {}), gifts: JSON.parse(JSON.stringify(g.gifts || {})),
    intro: Workshop.desc('guest:' + g.id, defaultDesc('guest:' + g.id)), exprs: (g.exprs || []).map(x => ({ id: x.id, name: x.name })) } };
}
function newGuestForm() { return { type: 'guest', isNew: true, d: { id: Workshop.uid('khach'), name: '', alias: '', age: '', job: '', traits: '', fav: '', notes: {}, gifts: {}, intro: '', exprs: [] } }; }
const exprSel = (d, attrs, cur) => '<select ' + attrs + '>' + opt('', 'Ảnh mặc định', cur) + d.exprs.map(x => opt(x.id, x.name, cur)).join('') + '</select>';
const EXPR_QUICK = ['Bình thường', 'Vui', 'Buồn', 'Ngạc nhiên', 'Giận', 'Ngại ngùng'];
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
function exprBlock(d) {
  const rows = d.exprs.map((x, i) => {
    const slot = 'guest:' + d.id + '__' + x.id, cur = imgFor(slot);
    return '<div class="expr-row" data-df="exprs" data-di="' + i + '">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '<div>' + dragHandle()
      + '<label>Tên biểu cảm<input type="text" data-xn="' + i + '" value="' + esc(x.name) + '"></label>'
      + '<span class="empty">tên file ảnh: ' + esc(d.file || Workshop.guestFile(by(GUESTS, d.id)) || d.id) + '__' + esc(x.id) + '.png</span><div class="row">' + upBtn(slot, 520)
      + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '')
      + '<button class="btn small ghost" data-act="wsexprdel" data-i="' + i + '">Bỏ biểu cảm</button></div></div></div>';
  }).join('');
  const quick = EXPR_QUICK.filter(n => !d.exprs.some(x => x.id === slug(n))).map(n => '<button class="btn small ghost" data-act="wsexpradd" data-n="' + esc(n) + '">' + esc(n) + '</button>').join('');
  return '<h3>Biểu cảm của khách</h3><p class="empty2">Mỗi biểu cảm là một ảnh. Sau đó chọn biểu cảm cho từng câu khách nói trong tab Sự kiện. Câu nào để "Ảnh mặc định" thì dùng ảnh khách ở trên.</p>'
    + rows + '<div class="row">' + quick + '<input type="text" id="exprname" placeholder="Tên biểu cảm khác" maxlength="20"><button class="btn small" data-act="wsexpradd">Thêm</button></div>';
}
/* độ thân thiết: mỗi mức có một đoạn mô tả mở trong Sổ tay và (tùy chọn) quà khách tặng khi đạt mức */
function bondBlock(d) {
  const lv = CONFIG.bond.levels, b = CONFIG.bond;
  return '<div class="bondform"><b>Độ thân thiết</b><p class="empty2">Khách đã gặp sẽ ghé tiệm theo thời gian. Mỗi lần ghé +' + b.visit + ' điểm, gọi đúng món yêu thích +' + b.fav + ' điểm nữa. Mốc điểm: '
    + lv.slice(1).map(l => l[0] + ' từ ' + l[1]).join(', ') + '. Khi đạt mức, phần mô tả được mở trong Sổ tay và khách tặng quà (nếu bạn đặt). Nguyên liệu tặng mỗi lần ' + b.giftQty + ' phần.</p>'
    + lv.slice(1).map((l, k) => { const L = k + 1, gf = (d.gifts || {})[L] || {};
      return '<div class="bondlv"><b>Mức "' + esc(l[0]) + '"</b>'
        + '<label>Mô tả mở trong Sổ tay (gõ {ten} để chèn tên nhân vật)<textarea rows="2" data-gl="' + L + '" data-glf="note" maxlength="400">' + esc((d.notes || {})[L] || '') + '</textarea></label>'
        + '<div class="fxrow"><label>Quà: tiền (' + U + ')<input type="number" min="0" data-gl="' + L + '" data-glf="money" value="' + esc(gf.money || '') + '"></label>'
        + '<label>Quà: dạy món<select data-gl="' + L + '" data-glf="recipe">' + opt('', 'Không', gf.recipe || '') + RECIPES.map(r => opt(r.id, r.name, gf.recipe || '')).join('') + '</select></label>'
        + '<label>Quà: nguyên liệu<select data-gl="' + L + '" data-glf="item">' + opt('', 'Không', gf.item || '') + ITEMS.map(r => opt(r.id, r.name, gf.item || '')).join('') + '</select></label></div></div>'; }).join('')
    + '</div>';
}
function guestForm(f) {
  const d = f.d;
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm khách mới' : 'Sửa khách: ' + esc(d.name)) + '</h2><div class="card form">'
    + '<label>Tên khách<input type="text" data-f="name" value="' + esc(d.name) + '" maxlength="40"></label>'
    + '<label>Tên khi chưa gặp (hiện trong Sổ tay, để trống thì hiện ???)<input type="text" data-f="alias" value="' + esc(d.alias) + '" maxlength="30"></label>'
    + '<p class="empty2">Khách là một nhân vật. Việc khách xuất hiện khi nào và nói những gì được soạn trong tab Sự kiện. Thông tin dưới đây chỉ hiện trong Sổ tay sau khi người chơi đã gặp khách.</p>'
    + '<div class="fxrow"><label>Tuổi<input type="text" data-f="age" value="' + esc(d.age) + '" maxlength="20" placeholder="ví dụ: 34 tuổi"></label>'
    + '<label>Nghề nghiệp<input type="text" data-f="job" value="' + esc(d.job) + '" maxlength="40" placeholder="ví dụ: thợ may"></label></div>'
    + '<label>Giới thiệu ngắn (hiện trong Sổ tay, gõ {ten} để chèn tên nhân vật)<textarea rows="3" data-f="intro" maxlength="600">' + esc(d.intro) + '</textarea></label>'
    + '<label>Tính cách và sở thích<textarea rows="2" data-f="traits" maxlength="200">' + esc(d.traits) + '</textarea></label>'
    + '<label>Món yêu thích<select data-f="fav">' + opt('', 'Chưa chọn', d.fav) + RECIPES.map(r => opt(r.id, r.name, d.fav)).join('') + '</select></label>'
    + bondBlock(d)
    + '<div><b>Ảnh khách</b>' + pic(imgFor('guest:' + d.id), d.name || 'khách') + '<div class="row">' + upBtn('guest:' + d.id) + '</div></div>'
    + exprBlock(d)
    + '<div class="row"><button class="btn leaf" data-act="wssaveguest">Lưu khách</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

async function saveGuestForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên khách.', true);
  if (d.exprs.some(x => !String(x.name || '').trim())) return toast('Có biểu cảm chưa có tên.', true);
  const g = { id: d.id, name, alias: String(d.alias || '').trim().slice(0, 30), exprs: d.exprs.map(x => ({ id: x.id, name: String(x.name).trim() })) };
  [['age', 40], ['job', 40], ['traits', 200]].forEach(([k, n]) => { const v = String(d[k] || '').trim().slice(0, n); if (v) g[k] = v; });
  if (d.fav && by(RECIPES, d.fav)) g.fav = d.fav;
  const notes = {}, gifts = {};
  Object.keys(d.notes || {}).forEach(L => { const v = String(d.notes[L] || '').trim().slice(0, 400); if (v) notes[L] = v; });
  Object.keys(d.gifts || {}).forEach(L => { const x = d.gifts[L] || {}, o = {}; if (+x.money > 0) o.money = Math.round(+x.money); if (x.recipe && by(RECIPES, x.recipe)) o.recipe = x.recipe; if (x.item && by(ITEMS, x.item)) o.item = x.item; if (Object.keys(o).length) gifts[L] = o; });
  if (Object.keys(notes).length) g.notes = notes;
  if (Object.keys(gifts).length) g.gifts = gifts;
  g.file = d.file || Workshop.newGuestFile(g);   // tên file ảnh không dấu, chốt từ lần lưu đầu
  try { await Workshop.setDesc('guest:' + d.id, d.intro); await Workshop.saveGuest(g); UI.form = null; toast('Đã lưu khách ' + name + '.'); }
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
    + (d.kind === 'garden' ? '<div><b>Ảnh các giai đoạn cây</b><p class="empty2">Ảnh nguyên liệu ở trên là giai đoạn Chín. Thêm 3 ảnh còn lại (tùy chọn).</p><div class="row">' + CARE.stages.slice(0, 3).map((nm, k) => '<div>' + pic(imgFor('item:' + d.id + '__n' + k), nm) + '<div class="empty2">' + nm + '</div>' + upBtn('item:' + d.id + '__n' + k, 256) + '</div>').join('') + '</div></div>' : '')
    + '<div class="row"><button class="btn leaf" data-act="wssaveitem">Lưu nguyên liệu</button><button class="btn ghost" data-act="wscancel">Hủy</button></div>'
    + '</div></section>';
}

/* ---------- tab Xưởng: chia mục con + tìm kiếm ---------- */
const WS_TABS = [['recipe', 'Món ăn'], ['item', 'Nguyên liệu'], ['guest', 'Khách'], ['story', 'Sự kiện'], ['weather', 'Thời tiết'], ['upgrade', 'Nâng cấp quán'], ['ach', 'Thành tựu'], ['place', 'Địa điểm và mùa'], ['scene', 'Khung cảnh nền'], ['backup', 'Sao lưu']];
const WS_SEARCHABLE = ['recipe', 'item', 'guest', 'place', 'weather', 'upgrade', 'ach'];
/* bỏ dấu tiếng Việt để gõ "xoi" vẫn tìm ra "Xôi" */
const wsNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/* một dòng ảnh + mô tả; actions là các nút phụ (Sửa, Xóa...) */
function entryRow(slot, name, id, fallbackImg, max, actions, noImage, dk) {
  const cur = imgFor(slot, fallbackImg), desc = Workshop.desc(slot, defaultDesc(slot));
  const q = wsNorm(name + ' ' + id + ' ' + desc), hide = UI.wsq && q.indexOf(wsNorm(UI.wsq)) < 0;
  return '<div class="entry' + (noImage ? ' noimg' : '') + '" data-q="' + esc(q) + '"' + (hide ? ' hidden' : '') + (dk ? ' data-dk="' + dk + '" data-did="' + esc(id) + '"' : '') + '>'
    + (noImage ? '' : '<div class="entry-img">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '</div>')
    + '<div class="entry-main"><div>' + (dk ? dragHandle() : '') + '<b>' + esc(name) + '</b> <span class="empty">' + (noImage ? '' : 'tên file ảnh: ') + esc(id) + (noImage ? '' : '.png') + '</span></div>'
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
        + (custom ? '<button class="btn small ghost" data-act="wsrecipedel" data-id="' + r.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa món') + '</button>' : ''), false, 'recipes');
    }).join('');
    return wsToolbar('<button class="btn leaf" data-act="wsrecipenew">Thêm món mới</button>') + '<div class="entries">' + rows + '</div>';
  }
  if (t === 'item') {
    const rows = ITEMS.map(i => entryRow('item:' + i.id, i.name, i.id, null, 256,
      Workshop.isCustomItem(i.id) ? '<button class="btn small" data-act="wsitemedit" data-id="' + i.id + '">Sửa</button><button class="btn small ghost" data-act="wsitemdel" data-id="' + i.id + '">Xóa</button>' : '', false, 'items')).join('');
    return wsToolbar('<button class="btn leaf" data-act="wsitemnew">Thêm nguyên liệu mới</button>') + '<div class="entries">' + rows + '</div>';
  }
  if (t === 'story') return storyList();
  if (t === 'weather') return weatherList();
  if (t === 'upgrade') return upgradeList();
  if (t === 'ach') return achList();
  if (t === 'guest') {
    const rows = GUESTS.map(g => {
      const builtin = Workshop.isBuiltinGuest(g.id), custom = Workshop.isCustomGuest(g.id);
      return entryRow('guest:' + g.id, g.name, Workshop.guestFile(g), g.img, 520,
        '<button class="btn small" data-act="wsguestedit" data-id="' + g.id + '">Sửa</button>'
        + (custom ? '<button class="btn small ghost" data-act="wsguestdel" data-id="' + g.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa khách') + '</button>' : ''), false, 'guests');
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
    const all = Workshop.imageSlots().filter(k => k.indexOf('scene:') === 0 && Workshop.img(k));
    const seOf = k => k.slice(6).split('_')[0], cnt = id => all.filter(k => seOf(k) === id).length;
    const wOrder = w => w === 'all' ? -1 : WEATHER.findIndex(x => x.id === w), tOrder = tt => TIMES.findIndex(x => x[0] === tt);
    const keys = all.filter(k => seOf(k) === sc.se).sort((x, y) => {
      const [, w1, t1] = x.slice(6).split('_'), [, w2, t2] = y.slice(6).split('_');
      return (wOrder(w1) - wOrder(w2)) || (tOrder(t1) - tOrder(t2));
    });
    const seTabs = '<div class="subtabs" role="tablist">' + SEASONS.map(x => '<button class="btn small ' + (sc.se === x.id ? 'coral' : 'ghost') + '" role="tab" aria-selected="' + (sc.se === x.id) + '" data-act="wsscenese" data-id="' + x.id + '">' + esc(x.name) + ' (' + cnt(x.id) + ')</button>').join('') + '</div>';
    const scenes = keys.map(k => {
      const [se, w, tt] = k.slice(6).split('_');
      const wn = w === 'all' ? 'mọi thời tiết' : (Game.weatherInfo(w) || { name: w }).name.toLowerCase();
      return '<div class="card scene-card' + (k === scKey ? ' on' : '') + '" data-act="wsscenepick" data-slot="' + esc(k) + '" title="Bấm để xem thử ở khung cảnh phía trên"><img class="scene-thumb" src="' + esc(Workshop.img(k)) + '" alt="Cảnh">'
        + '<p>' + wn + ' · ' + ((TIMES.find(x => x[0] === tt) || [0, tt])[1]).toLowerCase()
        + '</p><button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(k) + '">Xóa ảnh cảnh</button></div>';
    }).join('');
    return '<p class="lead">Chọn mùa ở các nút bên dưới, rồi chọn thời tiết và buổi để tải ảnh; khung cảnh ở trên cùng sẽ hiện thử đúng ô bạn chọn để canh kích thước. "Mọi thời tiết" dùng cho các ngày chưa có ảnh riêng. Chưa có ảnh thì game dùng cảnh vẽ tạm. Bấm vào một ảnh đã tải để xem nó ở khung đó.'
      + (st.mode === 'file' ? ' Ảnh cũng có thể chép thẳng vào images/canh_nen/.' : '') + '</p>'
      + seTabs
      + '<div class="card form"><div class="row">'
      + '<select data-scene="w" aria-label="Thời tiết">' + opt('all', 'Mọi thời tiết', sc.w) + WEATHER.map(x => opt(x.id, x.name, sc.w)).join('') + '</select>'
      + '<select data-scene="t" aria-label="Buổi">' + TIMES.map(x => opt(x[0], x[1], sc.t)).join('') + '</select>'
      + upBtn('scene', 1400, 'Tải ảnh cho ô này') + '</div>'
      + (Workshop.img(scKey) ? '<p class="empty">Ô này đã có ảnh, tải ảnh mới sẽ thay thế.</p><img class="scene-thumb" src="' + esc(Workshop.img(scKey)) + '" alt="Cảnh">' : '') + '</div>'
      + '<h3>Ảnh đã tải cho mùa ' + esc((by(SEASONS, sc.se) || { name: sc.se }).name.toLowerCase()) + '</h3>'
      + (scenes ? '<div class="grid">' + scenes + '</div>' : '<p class="empty">Mùa này chưa có ảnh nào.</p>');
  }
  return updExportCard() + tidyCard() + '<div class="card form"><p>Sao chép toàn bộ món, nguyên liệu, mô tả và ảnh đã thêm để cất đi, hoặc dán dữ liệu cũ vào để khôi phục.</p>'
    + '<div class="row"><button class="btn" data-act="wscopy">Sao chép dữ liệu</button></div>'
    + (UI.exportText ? '<label>Dữ liệu (chọn hết và sao chép)<textarea readonly rows="4">' + esc(UI.exportText) + '</textarea></label>' : '')
    + '<label>Dán dữ liệu để khôi phục<textarea id="importbox" rows="3"></textarea></label>'
    + '<div class="row"><button class="btn ghost" data-act="wsimport">Khôi phục từ dữ liệu đã dán</button></div></div>';
}

/* chỉ bản chạy trên máy (file mode): xếp ảnh vào thư mục con cho gọn */
function tidyCard() {
  if (Workshop.status().mode !== 'file') return '';
  return '<div class="card form"><h3>Sắp xếp lại ảnh</h3><p>Ảnh mới tải lên đã tự vào thư mục con (cảnh nền theo mùa; khách và sự kiện theo tên không dấu). Bấm nút dưới đây để chuyển nốt các ảnh cũ đang nằm lẫn trong thư mục chung và đổi thư mục và file ảnh của khách (ví dụ khach_la) thành tên không dấu (ví dụ lao_phat_gia), thư mục sự kiện thành tên sự kiện không dấu. Ảnh bạn đã tự xếp vào thư mục con sẽ không bị đụng tới.</p>'
    + '<div class="row"><button class="btn" data-act="wstidy">Sắp xếp lại ảnh</button></div></div>';
}

/* sắp xếp lại ảnh: chốt tên file không dấu cho từng khách (nếu chưa có) rồi nhờ máy chủ đổi tên và chuyển file */
async function tidyAll() {
  for (const g of GUESTS.slice()) {
    if (!g.file) { const f = Workshop.newGuestFile(g); await Workshop.saveGuest(Object.assign({}, g, { file: f })); }
  }
  return Workshop.jpost('images/tidy', Workshop.tidyPlan());
}

function panelWorkshop() {
  if (UI.form) return UI.form.type === 'recipe' ? recipeForm(UI.form) : UI.form.type === 'guest' ? guestForm(UI.form) : UI.form.type === 'story' ? storyForm(UI.form) : UI.form.type === 'upgrade' ? upgradeForm(UI.form) : UI.form.type === 'ach' ? achForm(UI.form) : UI.form.type === 'weather' ? weatherForm(UI.form) : itemForm(UI.form);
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
const newRecipeForm = () => ({ type: 'recipe', isNew: true, d: { id: Workshop.uid('mon'), name: '', price: 30, warm: 1, seasons: ['xuan', 'ha', 'thu', 'dong'], needs: [{ item: ITEMS[0].id, qty: 1 }], cookText: COOK_DEFAULT.map(x => x.a + '|' + x.t).join('\n'), unlock: 'start', bookPrice: 50 } });
const newItemForm = () => ({ type: 'item', isNew: true, d: { id: Workshop.uid('nl'), name: '', kind: 'market', price: 5, seasons: ['xuan', 'ha', 'thu', 'dong'], days: 3, yield: 2, seed: 3 } });

async function saveRecipeForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên món.', true);
  if (!(+d.price > 0)) return toast('Giá bán phải lớn hơn 0.', true);
  if (!d.seasons.length) return toast('Hãy chọn ít nhất một mùa.', true);
  const needs = {}; d.needs.forEach(n => { if (n.item && +n.qty > 0) needs[n.item] = (needs[n.item] || 0) + Math.round(+n.qty); });
  if (!Object.keys(needs).length) return toast('Món cần ít nhất một nguyên liệu.', true);
  const rec = { id: d.id, name, price: Math.round(+d.price), warm: +d.warm, seasons: d.seasons.slice(), needs, unlock: d.unlock, bookPrice: Math.round(+d.bookPrice || 50) };
  const cook = String(d.cookText || '').split('\n').map(l => { const i = l.indexOf('|'); return i > 0 ? { a: l.slice(0, i).trim().toLowerCase(), t: l.slice(i + 1).trim().slice(0, 80) } : null; }).filter(x => x && COOK_ACTS[x.a] && x.t).slice(0, 8);
  if (cook.length) rec.cook = cook;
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
  wsscenepick: d => { const [se, w, tt] = String(d.slot).slice(6).split('_'); WS.scene = { se, w, t: tt }; window.scrollTo({ top: 0, behavior: 'smooth' }); },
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
  wssaveguest: saveGuestForm,
  wsexpradd: d => {
    const el = document.getElementById('exprname'), name = String(d.n || (el && el.value) || '').trim(), id = slug(name), ex = UI.form.d.exprs;
    if (!id) return toast('Hãy gõ tên biểu cảm (chữ hoặc số).', true);
    if (ex.some(x => x.id === id)) return toast('Biểu cảm này đã có.', true);
    ex.push({ id, name });
  },
  wsexprdel: d => {
    const f = UI.form.d, x = f.exprs.splice(+d.i, 1)[0];
  },
  wstab: d => { WS.tab = d.id; UI.wsq = ''; },
  wsscenese: d => { WS.scene.se = d.id; },
  wstidy: async () => {
    try { const r = await tidyAll(); await Workshop.rescan(); toast(r.ok ? 'Đã chuyển ' + r.moved + ' ảnh vào thư mục con' + (r.renamed ? ', đổi tên ' + r.renamed + ' thư mục theo tên khách hoặc sự kiện' : '') + (r.skipped ? ', bỏ qua ' + r.skipped + ' ảnh trùng tên.' : '.') : 'Không sắp xếp được.', !r.ok); }
    catch (e) { toast(e instanceof SyntaxError ? 'Máy chủ game đang chạy bản cũ. Hãy tắt cửa sổ đen, bấm lại start.bat rồi thử lại.' : (e.message || 'Không sắp xếp được.'), true); }
  },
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
  if (t.dataset.gl !== undefined) {
    const L = t.dataset.gl, k = t.dataset.glf;
    if (k === 'note') { if (!d.notes) d.notes = {}; d.notes[L] = t.value; }
    else { if (!d.gifts) d.gifts = {}; if (!d.gifts[L]) d.gifts[L] = {}; d.gifts[L][k] = t.value; }
    save(); return;
  }
  if (t.dataset.xn !== undefined) { d.exprs[+t.dataset.xn].name = t.value; save(); return; }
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
