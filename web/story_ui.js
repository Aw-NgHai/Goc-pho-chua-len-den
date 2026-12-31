'use strict';
/* ===== XƯỞNG: tab Sự kiện =====
   Một sự kiện = điều kiện kích hoạt + thời điểm xảy ra + một cảnh nhiều câu thoại (có lựa chọn rẽ nhánh, đổi ảnh nền, ghi nhớ lựa chọn) + phần thưởng.
   Gặp khách cũng là một sự kiện (chọn khách trong sự kiện). Món hoặc nguyên liệu nằm trong phần thưởng sẽ bị KHÓA cho đến khi sự kiện xảy ra. */
const COND_TYPES = [
  ['day', 'Đã đến ngày'], ['room', 'Đã dọn xong'], ['guest', 'Đã gặp khách'], ['mood', 'Chữa lành đạt'],
  ['bond', 'Độ thân thiết với khách đạt mức'], ['rep', 'Danh tiếng đạt'], ['served', 'Tổng số khách đã phục vụ (mỗi khách mua một phần) đạt'], ['story', 'Đã xảy ra sự kiện']
];
const EV_TIMES = [
  ['any', 'Ngay khi đủ điều kiện'], ['start', 'Đầu ngày, trước khi chuẩn bị'], ['service', 'Giữa lúc phục vụ khách'], ['end', 'Cuối ngày, khi bấm đi ngủ']
];
const EV_TIME_NOTE = {
  any: 'Hiện ngay sau khi bạn dọn xong một chỗ, xong buổi phục vụ hoặc vừa sang ngày mới, tùy lúc điều kiện đúng.',
  start: 'Điều kiện đúng trong ngày thì sáng hôm sau mới hiện (ngay lúc vừa sang ngày mới).',
  service: 'Hiện ở giữa buổi phục vụ, tiệm tạm dừng chờ bạn xem xong. Điều kiện phải đúng trước thời điểm đó.',
  end: 'Hiện khi bạn bấm "Đóng cửa hôm nay, đi ngủ", xem xong mới sang ngày mới.'
};
const newCond = t => ({ t: t || 'day', v: t === 'room' ? ROOMS[0].id : (t === 'guest' || t === 'bond') ? (GUESTS[0] ? GUESTS[0].id : '') : t === 'story' ? '' : 1, f: t === 'bond' ? '1' : '' });

/* các tên "ghi nhớ lựa chọn" có trong một sự kiện, để chọn làm điều kiện cho sự kiện khác */
function evFlags(e) {
  const o = [];
  if (!e) return o;
  const nodes = Game.evFlow(e).nodes;
  Object.keys(nodes).forEach(k => (nodes[k].choices || []).forEach(c => { if (c.fx && c.fx.flag && !o.includes(c.fx.flag)) o.push(c.fx.flag); }));
  return o;
}
const evFirstText = e => { const f = Game.evFlow(e); return String((f.nodes[f.start] || {}).text || ''); };

function storyFormFrom(e) {
  const flow = Game.evFlow(e), keys = Object.keys(flow.nodes), order = [flow.start].concat(keys.filter(k => k !== flow.start)), map = {};
  order.forEach(k => { map[k] = nextKey(); });
  const nodes = order.map(k => {
    const n = flow.nodes[k];
    return { key: map[k], who: n.who || '', expr: n.expr || '', bg: n.bg || '', cookR: n.cook || (n.chore ? 'chore:' + n.chore : ''), bgB: n.bgB || '', bgA: n.bgA || '', text: n.text || '', next: n.next ? map[n.next] || '' : '',
      choices: (n.choices || []).map(c => { const fx = c.fx || {};
        return { text: c.text || '', next: c.next ? map[c.next] || '' : '', mood: fx.mood || 0, money: fx.money || 0, rep: fx.rep || 0, unlock: fx.unlock || '', flag: fx.flag || '', bondG: fx.bondG || '', bondN: fx.bondN || 0 }; }) };
  });
  return { type: 'story', isNew: false, d: { id: e.id, title: e.title, guest: e.guest || '', time: e.time || 'any', when: (e.when || []).map(c => Object.assign({ f: '' }, c)),
    bgs: (e.bgs || []).map(x => ({ id: x.id, name: x.name })), nodes, mem: Object.assign({}, e.memories || {}),
    reward: { recipes: (e.reward && e.reward.recipes || []).slice(), items: (e.reward && e.reward.items || []).slice(), mood: e.reward && e.reward.mood || 0, money: e.reward && e.reward.money || 0 } } };
}
const blankNode = who => ({ key: nextKey(), who: who || '', expr: '', bg: '', cookR: '', bgB: '', bgA: '', text: '', next: '', choices: [] });
const cookChoices = () => [Object.assign(blankChoice(), { text: 'Nấu tốt' }), Object.assign(blankChoice(), { text: 'Nấu dở' })];
const blankChoice = () => ({ text: '', next: '', mood: 0, money: 0, rep: 0, unlock: '', flag: '', bondG: '', bondN: 0 });
const newStoryForm = () => ({ type: 'story', isNew: true, d: { id: Workshop.uid('sk'), title: '', guest: '', time: 'any', when: [newCond('day')], bgs: [], mem: {}, nodes: [blankNode()], reward: { recipes: [], items: [], mood: 0, money: 0 } } });

function condText(c) {
  const g = GUESTS.find(x => x.id === c.v), ev = STORY.find(x => x.id === c.v);
  switch (c.t) {
    case 'day': return 'đến ngày ' + c.v;
    case 'room': return 'dọn xong ' + (by(ROOMS, c.v) ? by(ROOMS, c.v).name : c.v);
    case 'guest': return 'gặp ' + (g ? g.name : c.v) + (c.f ? ' (theo một lối kết cụ thể)' : '');
    case 'bond': return 'thân thiết với ' + (g ? g.name : c.v) + ' đạt mức "' + ((CONFIG.bond.levels[+c.f] || [])[0] || c.f) + '"';
    case 'mood': return 'chữa lành từ ' + c.v;
    case 'rep': return 'danh tiếng từ ' + c.v;
    case 'served': return 'phục vụ tổng ' + c.v + ' khách';
    case 'story': return 'sau sự kiện "' + (ev ? ev.title : c.v) + '"' + (c.f ? ' khi đã chọn "' + c.f + '"' : '');
  }
  return c.t;
}
function rewardText(r) {
  r = r || {}; const o = [];
  (r.recipes || []).forEach(id => { const x = by(RECIPES, id); if (x) o.push('món ' + x.name); });
  (r.items || []).forEach(id => { const x = by(ITEMS, id); if (x) o.push('nguyên liệu ' + x.name); });
  if (r.mood) o.push('chữa lành ' + (r.mood > 0 ? '+' : '') + r.mood); if (r.money) o.push((r.money > 0 ? '+' : '') + r.money + ' ' + U);
  return o.join(', ') || 'không có phần thưởng';
}

function storyList() {
  const rows = STORY.map(e => {
    const custom = Workshop.data.story.some(x => x.id === e.id), g = e.guest ? by(GUESTS, e.guest) : null;
    const nn = Object.keys(Game.evFlow(e).nodes).length, tm = EV_TIMES.find(x => x[0] === (e.time || 'any'));
    return '<div class="card story-item" data-dk="story" data-did="' + esc(e.id) + '"><h3>' + dragHandle() + esc(e.title) + '</h3>'
      + '<p class="empty">mã: ' + esc(e.id) + ' · ' + nn + ' câu' + (g ? ' · khách: ' + esc(g.name) : '') + '</p>'
      + '<p><b>Khi:</b> ' + esc((e.when || []).map(condText).join(' và ') || 'luôn') + '</p>'
      + '<p><b>Lúc nào:</b> ' + esc(tm ? tm[1] : '') + '</p>'
      + '<p><b>Thưởng:</b> ' + esc(rewardText(e.reward)) + '</p><p class="empty2">' + esc(evFirstText(e).slice(0, 140)) + '</p>'
      + '<div class="row"><button class="btn small leaf" data-act="wsstorytest" data-id="' + esc(e.id) + '">Chơi thử</button><button class="btn small" data-act="wsstoryedit" data-id="' + esc(e.id) + '">Sửa</button>'
      + (custom ? '<button class="btn small ghost" data-act="wsstorydel" data-id="' + esc(e.id) + '">Xóa</button>' : '') + '</div></div>';
  }).join('');
  const locked = RECIPES.filter(r => STORY.some(e => e.reward && (e.reward.recipes || []).includes(r.id))).map(r => r.name)
    .concat(ITEMS.filter(i => STORY.some(e => e.reward && (e.reward.items || []).includes(i.id))).map(i => i.name));
  return '<div class="wsbar"><button class="btn leaf" data-act="wsstorynew">Thêm sự kiện</button><button class="btn" data-act="wsstoryintro">Tạo sự kiện Mở đầu</button></div>'
    + '<p class="empty2">Mỗi sự kiện là một cảnh nhiều câu thoại: có điều kiện kích hoạt, thời điểm xảy ra, lựa chọn rẽ nhánh, ảnh nền riêng và phần thưởng. Gặp khách cũng là một sự kiện. Món hoặc nguyên liệu nằm trong phần thưởng sẽ bị khóa (hiện "???" trong Sổ tay, không bán ở chợ) cho đến khi sự kiện xảy ra. '
    + (locked.length ? 'Đang khóa theo sự kiện: ' + esc(locked.join(', ')) + '.' : 'Chưa có món hay nguyên liệu nào bị khóa.') + '</p>'
    + (rows ? '<div class="grid">' + rows + '</div>' : '<p class="empty">Chưa có sự kiện nào.</p>');
}

function condRow(d, c, i) {
  const a = 'data-sc="' + i + '"';
  const type = '<select ' + a + ' data-scf="t">' + COND_TYPES.map(([id, n]) => opt(id, n, c.t)).join('') + '</select>';
  let val;
  if (c.t === 'room') val = '<select ' + a + ' data-scf="v">' + ROOMS.map(r => opt(r.id, r.name, c.v)).join('') + '</select>';
  else if (c.t === 'bond') {
    val = '<select ' + a + ' data-scf="v">' + GUESTS.map(x => opt(x.id, x.name, c.v)).join('') + '</select><select ' + a + ' data-scf="f">' + CONFIG.bond.levels.slice(1).map((l, k) => opt(String(k + 1), l[0], String(c.f))).join('') + '</select>';
  } else if (c.t === 'guest') {
    val = '<select ' + a + ' data-scf="v">' + GUESTS.map(x => opt(x.id, x.name, c.v)).join('') + '</select>';
  } else if (c.t === 'story') {
    const ev = STORY.find(x => x.id === c.v), flags = evFlags(ev);
    val = '<select ' + a + ' data-scf="v">' + opt('', 'Chọn sự kiện', c.v) + STORY.filter(x => x.id !== d.id).map(x => opt(x.id, x.title, c.v)).join('') + '</select>'
      + (flags.length ? '<select ' + a + ' data-scf="f">' + opt('', 'Lựa chọn nào cũng được', c.f) + flags.map(k => opt(k, 'Đã chọn: ' + k, c.f)).join('') + '</select>' : '');
  } else val = '<input type="number" min="0" ' + a + ' data-scf="v" value="' + esc(c.v) + '">';
  return '<div class="cond-row">' + type + val + '<button class="btn small ghost" data-act="wscondel" data-i="' + i + '">Bỏ điều kiện</button></div>';
}

/* ảnh nền của sự kiện */
function bgBlock(d) {
  const rows = d.bgs.map((x, i) => {
    const slot = 'event:' + d.id + '__' + x.id, cur = imgFor(slot);
    return '<div class="expr-row" data-df="bgs" data-di="' + i + '">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '<div>' + dragHandle()
      + '<label>Tên ảnh nền<input type="text" data-eb="' + i + '" value="' + esc(x.name) + '"></label>'
      + '<span class="empty">tên file ảnh: ' + esc(d.id) + '__' + esc(x.id) + '.png</span><div class="row">' + upBtn(slot, 1600)
      + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '')
      + '<button class="btn small ghost" data-act="wsevbgdel" data-i="' + i + '">Bỏ ảnh nền</button></div></div></div>';
  }).join('');
  return '<h3>Ảnh nền của sự kiện</h3><p class="empty2">Thêm các ảnh nền riêng cho sự kiện (ví dụ "Bếp đêm mưa"). Sau đó chọn ảnh nền cho từng câu thoại bên dưới. Ảnh hiện phía trên khung thoại.</p>'
    + rows + '<div class="row"><input type="text" id="evbgname" placeholder="Tên ảnh nền mới" maxlength="20"><button class="btn small" data-act="wsevbgadd">Thêm ảnh nền</button></div>';
}

function nodeEdit(d, n, i) {
  const label = k => 'Câu số ' + (d.nodes.findIndex(x => x.key === k) + 1);
  const g = n.who && n.who !== 'nv' ? by(GUESTS, n.who) : null, gx = g && g.exprs ? g.exprs : [];
  const others = d.nodes.filter(x => x.key !== n.key);
  const nextSel = (attrs, cur, endLabel) => '<select ' + attrs + '>' + opt('', endLabel, cur) + others.map(x => opt(x.key, 'Sang ' + label(x.key).toLowerCase(), cur)).join('') + '</select>';
  const whoSel = '<select data-en="' + i + '" data-enf="who">' + opt('', 'Lời kể (không có người nói)', n.who) + opt('nv', 'Nhân vật chính', n.who) + GUESTS.map(x => opt(x.id, x.name, n.who)).join('') + '</select>';
  const choices = n.choices.map((c, j) => {
    const id = i + '.' + j;
    const head = n.cookR ? '<div class="choice-edit" data-cookrow="1"><h4>' + (j === 0 ? 'Khi làm tốt' : 'Khi làm dở') + '</h4>'
      : '<div class="choice-edit" data-df="choices:' + i + '" data-di="' + j + '">' + dragHandle() + '<label>Lựa chọn của người chơi<input type="text" data-ec="' + id + '" data-ecf="text" value="' + esc(c.text) + '"></label>';
    return head
      + '<label>Sau lựa chọn này<select data-ec="' + id + '" data-ecf="next">' + opt('', 'Kết thúc sự kiện', c.next) + others.map(x => opt(x.key, 'Sang ' + label(x.key).toLowerCase(), c.next)).join('') + '</select></label>'
      + '<div class="fxrow"><label>Chữa lành<input type="number" data-ec="' + id + '" data-ecf="mood" value="' + esc(c.mood) + '"></label>'
      + '<label>Tiền (' + U + ')<input type="number" data-ec="' + id + '" data-ecf="money" value="' + esc(c.money) + '"></label>'
      + '<label>Danh tiếng<input type="number" data-ec="' + id + '" data-ecf="rep" value="' + esc(c.rep) + '"></label>'
      + '<label>Dạy món<select data-ec="' + id + '" data-ecf="unlock">' + opt('', 'Không dạy món nào', c.unlock) + RECIPES.map(r => opt(r.id, r.name, c.unlock)).join('') + '</select></label></div>'
      + '<div class="fxrow"><label>Tăng/giảm thân thiết với khách<select data-ec="' + id + '" data-ecf="bondG">' + opt('', 'Không đổi', c.bondG) + GUESTS.map(x => opt(x.id, x.name, c.bondG)).join('') + '</select></label>'
      + '<label>Số điểm (âm là giảm)<input type="number" data-ec="' + id + '" data-ecf="bondN" value="' + esc(c.bondN) + '"></label></div>'
      + '<label>Ghi nhớ lựa chọn này (tên ngắn, để làm điều kiện cho sự kiện sau, có thể bỏ trống)<input type="text" data-ec="' + id + '" data-ecf="flag" maxlength="30" value="' + esc(c.flag) + '"></label>'
      + (n.cookR ? '' : '<button class="btn small ghost" data-act="wsevchoicedel" data-i="' + i + '" data-j="' + j + '">Bỏ lựa chọn này</button>') + '</div>';
  }).join('');
  const kindSel = '<label>Loại câu<select data-en="' + i + '" data-enf="cookR">' + opt('', 'Câu thoại thường', n.cookR) + opt('chore:clean', 'Cảnh dọn nhà', n.cookR) + opt('chore:wash', 'Cảnh rửa bát', n.cookR) + RECIPES.map(r => opt(r.id, 'Cảnh nấu: ' + r.name, n.cookR)).join('') + '</select></label>'
    + (/^chore:/.test(n.cookR || '') ? '<p class="empty2">Người chơi tự tay ' + (n.cookR === 'chore:wash' ? 'rửa bát' : 'dọn nhà') + ', không đổi trạng thái nhà thật. Làm sạch tốt đi theo đường thứ nhất, làm dở đi theo đường thứ hai. Ảnh trước và sau chọn từ các ảnh nền của sự kiện.</p>'
      + '<label>Ảnh trước khi làm<select data-en="' + i + '" data-enf="bgB">' + opt('', 'Không có ảnh', n.bgB) + d.bgs.map(x => opt(x.id, x.name, n.bgB)).join('') + '</select></label>'
      + '<label>Ảnh sau khi làm<select data-en="' + i + '" data-enf="bgA">' + opt('', 'Không có ảnh', n.bgA) + d.bgs.map(x => opt(x.id, x.name, n.bgA)).join('') + '</select></label>' : '')
    + (n.cookR && !/^chore:/.test(n.cookR) ? '<p class="empty2">Người chơi tự tay nấu món này (cắt, xào, hấp...) không tốn nguyên liệu và không ra phần bán. Nấu tốt đi theo đường thứ nhất, nấu dở đi theo đường thứ hai. Điểm tính là tốt khi trung bình các bước từ ' + Math.round(COOK_PASS * 100) + '% trở lên.</p>' : '');
  return '<div class="node-edit" data-df="nodes" data-di="' + i + '"><h3>' + dragHandle() + label(n.key) + (i === 0 ? ' (mở đầu)' : '') + '</h3>'
    + '<label>Ai nói' + whoSel + '</label>'
    + kindSel
    + (gx.length ? '<label>Biểu cảm của khách khi nói câu này<select data-en="' + i + '" data-enf="expr">' + opt('', 'Ảnh mặc định', n.expr) + gx.map(x => opt(x.id, x.name, n.expr)).join('') + '</select></label>' : '')
    + (d.bgs.length ? '<label>Ảnh nền<select data-en="' + i + '" data-enf="bg">' + opt('', 'Không có ảnh nền', n.bg) + d.bgs.map(x => opt(x.id, x.name, n.bg)).join('') + '</select></label>' : '')
    + '<label>Lời thoại (gõ {ten} để chèn tên nhân vật, xuống dòng để tách đoạn)<textarea rows="3" data-en="' + i + '" data-enf="text">' + esc(n.text) + '</textarea></label>'
    + choices
    + (n.choices.length || n.cookR ? '' : '<label>Sau câu này<select data-en="' + i + '" data-enf="next">' + opt('', 'Kết thúc sự kiện', n.next) + others.map(x => opt(x.key, 'Sang ' + label(x.key).toLowerCase(), n.next)).join('') + '</select></label>')
    + '<div class="row">' + (n.cookR ? '' : '<button class="btn small" data-act="wsevchoiceadd" data-i="' + i + '">Thêm lựa chọn</button>') + (i > 0 ? '<button class="btn small ghost" data-act="wsevnodedel" data-i="' + i + '">Xóa câu này</button>' : '') + '</div></div>';
}

/* các lối kết thúc của sự kiện đang sửa: câu cuối không có lựa chọn, hoặc lựa chọn kết thúc thẳng */
function formEndings(d) {
  const ids = d.nodes.map(n => n.key), out = [];
  d.nodes.forEach((n, i) => {
    const k = 'n' + (i + 1);
    if (!n.choices.length) { if (!n.next || !ids.includes(n.next)) out.push({ key: k, label: 'Kết thúc sau câu số ' + (i + 1) }); }
    else n.choices.forEach((c, j) => { if (!c.next || !ids.includes(c.next)) out.push({ key: k + '-c' + (j + 1), label: 'Kết thúc khi chọn "' + (String(c.text || '').trim() || 'lựa chọn ' + (j + 1)) + '" (câu số ' + (i + 1) + ')' }); });
  });
  return out;
}
function memBlock(d) {
  const ends = formEndings(d);
  const rows = ends.map(x => {
    const slot = memSlot(d.id, x.key), cur = imgFor(slot);
    return '<div class="expr-row">' + (cur ? '<img src="' + esc(cur) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '<div><b>' + esc(x.label) + '</b>'
      + '<label>Mô tả ảnh kỷ niệm (gõ {ten} để chèn tên nhân vật)<textarea rows="2" data-mem="' + esc(x.key) + '">' + esc((d.mem && d.mem[x.key]) || '') + '</textarea></label>'
      + '<span class="empty">tên file ảnh: ' + esc(d.id) + '__' + esc(x.key) + '.png</span><div class="row">' + upBtn(slot, 1600)
      + (Workshop.img(slot) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="' + esc(slot) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '') + '</div></div></div>';
  }).join('');
  return '<h3>Ảnh kỷ niệm</h3><p class="empty2">Mỗi lối kết thúc có một ảnh riêng, hiện ra khi sự kiện kết thúc ở lối đó rồi được cất vào tab Album. Lối nào không có ảnh và không có mô tả thì không vào Album. Ảnh gắn với số câu, nên nếu bạn xóa một câu ở giữa thì hãy kiểm tra lại ảnh.</p>'
    + (rows || '<p class="empty2">Chưa có lối kết thúc nào.</p>');
}

function storyForm(f) {
  const d = f.d, r = d.reward;
  const chk = (kind, list) => '<div class="chk-list">' + list.map(x => '<label class="chk"><input type="checkbox" data-srk="' + kind + '" value="' + esc(x.id) + '"' + (r[kind].includes(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</div>';
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm sự kiện' : 'Sửa sự kiện: ' + esc(d.title)) + '</h2><div class="card form">'
    + '<label>Tên sự kiện<input type="text" data-sf="title" value="' + esc(d.title) + '" maxlength="60"></label>'
    + '<label>Khách trong sự kiện (chọn nếu đây là lần gặp khách; sau sự kiện khách được tính là đã gặp)<select data-sf="guest">' + opt('', 'Không có khách', d.guest) + GUESTS.map(x => opt(x.id, x.name, d.guest)).join('') + '</select></label>'
    + '<label>Xảy ra lúc nào<select data-sf="time">' + EV_TIMES.map(([id, n]) => opt(id, n, d.time)).join('') + '</select></label><p class="empty2">' + esc(EV_TIME_NOTE[d.time] || '') + '</p>'
    + '<h3>Điều kiện kích hoạt</h3><p class="empty2">Sự kiện xảy ra khi tất cả điều kiện đều đúng và tới đúng thời điểm đã chọn ở trên.</p>'
    + d.when.map((c, i) => condRow(d, c, i)).join('') + '<button class="btn small" data-act="wscondadd">Thêm điều kiện</button>'
    + bgBlock(d)
    + '<h3>Hội thoại</h3><p class="empty2">Câu đầu tiên là câu mở đầu. Câu có lựa chọn thì người chơi chọn để đi tiếp; câu không có lựa chọn thì hiện nút "Tiếp tục".</p>'
    + d.nodes.map((n, i) => nodeEdit(d, n, i)).join('')
    + '<button class="btn" data-act="wsevnodeadd">Thêm câu mới</button>'
    + memBlock(d)
    + '<h3>Phần thưởng khi sự kiện xảy ra</h3><p class="empty2">Món và nguyên liệu được tích bên dưới sẽ bị khóa cho đến khi sự kiện này xảy ra.</p>'
    + '<b>Mở khóa món</b>' + chk('recipes', RECIPES) + '<b>Mở khóa nguyên liệu</b>' + chk('items', ITEMS)
    + '<div class="fxrow"><label>Chữa lành<input type="number" data-sr="mood" value="' + esc(r.mood) + '"></label><label>Tiền (' + U + ')<input type="number" data-sr="money" value="' + esc(r.money) + '"></label></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssavestory">Lưu sự kiện</button><button class="btn ghost" data-act="wscancel">Hủy</button></div></div></section>';
}

async function saveStoryForm() {
  const d = UI.form.d, title = String(d.title || '').trim();
  if (!title) return toast('Hãy nhập tên sự kiện.', true);
  if (!d.when.length) return toast('Cần ít nhất một điều kiện kích hoạt.', true);
  for (const c of d.when) {
    if (['day', 'mood', 'rep', 'served'].includes(c.t) && !(+c.v >= 0 && c.v !== '')) return toast('Điều kiện "' + COND_TYPES.find(x => x[0] === c.t)[1] + '" cần một con số.', true);
    if (['guest', 'story', 'bond'].includes(c.t) && !c.v) return toast('Hãy chọn ' + (c.t === 'story' ? 'sự kiện' : 'khách') + ' cho điều kiện.', true);
  }
  if (d.bgs.some(x => !String(x.name || '').trim())) return toast('Có ảnh nền chưa có tên.', true);
  const remap = {}; d.nodes.forEach((n, i) => { remap[n.key] = 'n' + (i + 1); });
  const nodes = {}, bgIds = d.bgs.map(x => x.id), gexp = who => { const g = who && who !== 'nv' ? by(GUESTS, who) : null; return g && g.exprs ? g.exprs.map(x => x.id) : []; };
  for (let i = 0; i < d.nodes.length; i++) {
    const n = d.nodes[i], text = String(n.text || '').trim(), k = 'n' + (i + 1);
    if (!text) return toast('Câu số ' + (i + 1) + ' chưa có lời thoại.', true);
    const o = { who: n.who || '', text, choices: [] };
    if (n.cookR && by(RECIPES, n.cookR) && n.choices.length === 2) o.cook = n.cookR;
    if (/^chore:(clean|wash)$/.test(n.cookR || '') && n.choices.length === 2) { o.chore = n.cookR.slice(6); if (n.bgB && bgIds.includes(n.bgB)) o.bgB = n.bgB; if (n.bgA && bgIds.includes(n.bgA)) o.bgA = n.bgA; }
    if (n.expr && gexp(n.who).includes(n.expr)) o.expr = n.expr;
    if (n.bg && bgIds.includes(n.bg)) o.bg = n.bg;
    if (!n.choices.length) { if (n.next && remap[n.next]) o.next = remap[n.next]; }
    for (let j = 0; j < n.choices.length; j++) {
      const c = n.choices[j], ct = String(c.text || '').trim();
      if (!ct && !o.cook && !o.chore) return toast('Câu số ' + (i + 1) + ', lựa chọn ' + (j + 1) + ' chưa có chữ.', true);
      const ch = { text: ct || (j === 0 ? 'Nấu tốt' : 'Nấu dở') }; if (c.next && remap[c.next]) ch.next = remap[c.next];
      const fx = {};
      if (+c.mood) fx.mood = Math.round(+c.mood); if (+c.money) fx.money = Math.round(+c.money); if (+c.rep) fx.rep = Math.round(+c.rep);
      if (c.unlock) fx.unlock = c.unlock;
      if (c.bondG && +c.bondN) { fx.bondG = c.bondG; fx.bondN = Math.round(+c.bondN); }
      const fl = String(c.flag || '').trim(); if (fl) fx.flag = fl;
      if (Object.keys(fx).length) ch.fx = fx;
      o.choices.push(ch);
    }
    nodes[k] = o;
  }
  /* mỗi câu phải dẫn được tới một lối kết thúc, nếu không người chơi sẽ bị kẹt */
  const canEnd = {}; let changed = true;
  while (changed) {
    changed = false;
    Object.keys(nodes).forEach(k => {
      const n = nodes[k], ends = n.choices.length ? n.choices.some(c => !c.next || canEnd[c.next]) : (!n.next || canEnd[n.next]);
      if (!canEnd[k] && ends) { canEnd[k] = true; changed = true; }
    });
  }
  const stuck = Object.keys(nodes).find(k => !canEnd[k]);
  if (stuck) return toast('Câu số ' + stuck.slice(1) + ' không dẫn được tới lối kết thúc. Hãy cho một lựa chọn hoặc nút tiếp tục "Kết thúc sự kiện".', true);
  const rw = { recipes: d.reward.recipes.slice(), items: d.reward.items.slice() };
  if (+d.reward.mood) rw.mood = Math.round(+d.reward.mood); if (+d.reward.money) rw.money = Math.round(+d.reward.money);
  const when = d.when.map(c => { const o = { t: c.t, v: ['room', 'guest', 'story', 'bond'].includes(c.t) ? c.v : Math.round(+c.v) }; if (c.t === 'story' && c.f) o.f = c.f; if (c.t === 'bond') o.f = Math.max(1, Math.round(+c.f) || 1); return o; });
  const ev = { id: d.id, title, time: d.time || 'any', when, reward: rw, bgs: d.bgs.map(x => ({ id: x.id, name: String(x.name).trim() })), start: 'n1', nodes };
  const mm = {}; formEndings(d).forEach(x => { const t = String((d.mem || {})[x.key] || '').trim(); if (t) mm[x.key] = t; });
  if (Object.keys(mm).length) ev.memories = mm;
  if (d.guest) ev.guest = d.guest;
  try { await Workshop.saveStory(ev); Workshop.syncState(S); UI.form = null; toast('Đã lưu sự kiện ' + title + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

Object.assign(WS_HANDLERS, {
  wsstorynew: () => { UI.form = newStoryForm(); },
  /* phần mở đầu của game: sự kiện xảy ra ngay sau khi đặt tên, ở đầu ngày 1 */
  wsstoryintro: () => { const f = newStoryForm(); f.d.title = 'Mở đầu'; f.d.time = 'start'; f.d.when = [newCond('day')]; f.d.when[0].v = 1; UI.form = f; toast('Đã điền sẵn: xảy ra đầu ngày 1, ngay sau khi đặt tên. Bạn chỉ cần soạn lời thoại.'); },
  wsstorytest: d => { const e = by(STORY, d.id); if (!e) return; UI.modal = { type: 'event', id: e.id, node: Game.evFlow(e).start, picks: [], test: true }; },
  evtestexit: () => { UI.modal = null; },
  wsstoryedit: d => { UI.form = storyFormFrom(by(STORY, d.id)); },
  wsstorydel: async d => { try { await Workshop.deleteStory(d.id); toast('Đã xóa sự kiện.'); } catch (e) { toast(e.message, true); } },
  wscondadd: () => { UI.form.d.when.push(newCond('day')); },
  wscondel: d => { UI.form.d.when.splice(+d.i, 1); },
  wsevnodeadd: () => { const f = UI.form.d; f.nodes.push(blankNode(f.guest)); },
  wsevnodedel: d => { const f = UI.form.d, n = f.nodes.splice(+d.i, 1)[0]; f.nodes.forEach(x => { if (x.next === n.key) x.next = ''; x.choices.forEach(c => { if (c.next === n.key) c.next = ''; }); }); },
  wsevchoiceadd: d => { UI.form.d.nodes[+d.i].choices.push(blankChoice()); },
  wsevchoicedel: d => { UI.form.d.nodes[+d.i].choices.splice(+d.j, 1); },
  wsevbgadd: () => {
    const el = document.getElementById('evbgname'), name = String((el && el.value) || '').trim(), id = slug(name), bgs = UI.form.d.bgs;
    if (!id) return toast('Hãy gõ tên ảnh nền (chữ hoặc số).', true);
    if (bgs.some(x => x.id === id)) return toast('Ảnh nền này đã có.', true);
    bgs.push({ id, name });
  },
  wsevbgdel: d => { const f = UI.form.d, x = f.bgs.splice(+d.i, 1)[0]; f.nodes.forEach(n => { if (n.bg === x.id) n.bg = ''; }); },
  wssavestory: saveStoryForm
});

document.addEventListener('change', e => {
  const t = e.target; if (!UI || !UI.form || UI.form.type !== 'story') return;
  const d = UI.form.d;
  if (t.dataset.sf) { d[t.dataset.sf] = t.value; if (t.dataset.sf === 'time') render(); save(); return; }
  if (t.dataset.sr) { d.reward[t.dataset.sr] = t.value === '' ? 0 : +t.value; save(); return; }
  if (t.dataset.mem !== undefined) { if (!d.mem) d.mem = {}; d.mem[t.dataset.mem] = t.value; save(); return; }
  if (t.dataset.eb !== undefined) { d.bgs[+t.dataset.eb].name = t.value; save(); return; }
  if (t.dataset.en !== undefined) {
    const n = d.nodes[+t.dataset.en], f = t.dataset.enf; n[f] = t.value;
    if (f === 'who') n.expr = '';
    if (f === 'cookR') { if (t.value) { n.choices = cookChoices(); n.next = ''; } else n.choices = []; }
    if (f === 'who' || f === 'next' || f === 'cookR') render();
    save(); return;
  }
  if (t.dataset.ec !== undefined) {
    const [i, j] = t.dataset.ec.split('.').map(Number), f = t.dataset.ecf;
    d.nodes[i].choices[j][f] = t.type === 'number' ? (t.value === '' ? 0 : +t.value) : t.value;
    if (f === 'next') render();
    save(); return;
  }
  if (t.dataset.srk) {
    const arr = d.reward[t.dataset.srk], i = arr.indexOf(t.value);
    if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i >= 0) arr.splice(i, 1);
    save(); return;
  }
  if (t.dataset.sc !== undefined) {
    const c = d.when[+t.dataset.sc], f = t.dataset.scf;
    if (f === 't') { d.when[+t.dataset.sc] = newCond(t.value); }
    else { c[f] = t.value; if (f === 'v' && c.t === 'story') c.f = ''; }
    render(); save();
  }
});
