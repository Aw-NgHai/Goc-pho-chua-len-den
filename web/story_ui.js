'use strict';
/* ===== XƯỞNG: tab Cốt truyện =====
   Mỗi sự kiện = điều kiện kích hoạt (tất cả phải đúng) + đoạn văn + phần thưởng (mở khóa món, nguyên liệu, chữa lành, tiền).
   Món hoặc nguyên liệu nào nằm trong phần thưởng của một sự kiện sẽ bị KHÓA cho đến khi sự kiện đó xảy ra. */
const COND_TYPES = [
  ['day', 'Đã đến ngày'], ['room', 'Đã dọn xong'], ['guest', 'Đã gặp khách'], ['mood', 'Chữa lành đạt'],
  ['rep', 'Danh tiếng đạt'], ['served', 'Tổng số khách đã phục vụ (mỗi khách mua một phần) đạt'], ['story', 'Đã xảy ra sự kiện']
];
const newCond = t => ({ t: t || 'day', v: t === 'room' ? ROOMS[0].id : t === 'guest' ? (GUESTS[0] ? GUESTS[0].id : '') : t === 'story' ? '' : 1, f: '' });

function storyFormFrom(e) {
  return { type: 'story', isNew: false, d: { id: e.id, title: e.title, text: e.text || '', when: (e.when || []).map(c => Object.assign({ f: '' }, c)),
    reward: { recipes: (e.reward && e.reward.recipes || []).slice(), items: (e.reward && e.reward.items || []).slice(), mood: e.reward && e.reward.mood || 0, money: e.reward && e.reward.money || 0 } } };
}
const newStoryForm = () => ({ type: 'story', isNew: true, d: { id: Workshop.uid('ct'), title: '', text: '', when: [newCond('day')], reward: { recipes: [], items: [], mood: 0, money: 0 } } });

function condText(c) {
  const g = GUESTS.find(x => x.id === c.v), ev = STORY.find(x => x.id === c.v);
  switch (c.t) {
    case 'day': return 'đến ngày ' + c.v;
    case 'room': return 'dọn xong ' + (by(ROOMS, c.v) ? by(ROOMS, c.v).name : c.v);
    case 'guest': return 'gặp ' + (g ? g.name : c.v) + (c.f ? ' (theo một lối kết cụ thể)' : '');
    case 'mood': return 'chữa lành từ ' + c.v;
    case 'rep': return 'danh tiếng từ ' + c.v;
    case 'served': return 'phục vụ tổng ' + c.v + ' khách';
    case 'story': return 'sau sự kiện "' + (ev ? ev.title : c.v) + '"';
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
    const custom = Workshop.data.story.some(x => x.id === e.id);
    return '<div class="card story-item"><h3>' + esc(e.title) + '</h3><p><b>Khi:</b> ' + esc((e.when || []).map(condText).join(' và ') || 'luôn') + '</p>'
      + '<p><b>Mở khóa:</b> ' + esc(rewardText(e.reward)) + '</p><p class="empty2">' + esc(String(e.text || '').slice(0, 140)) + '</p>'
      + '<div class="row"><button class="btn small" data-act="wsstoryedit" data-id="' + esc(e.id) + '">Sửa</button>'
      + (custom ? '<button class="btn small ghost" data-act="wsstorydel" data-id="' + esc(e.id) + '">Xóa</button>' : '') + '</div></div>';
  }).join('');
  const locked = RECIPES.filter(r => STORY.some(e => e.reward && (e.reward.recipes || []).includes(r.id))).map(r => r.name)
    .concat(ITEMS.filter(i => STORY.some(e => e.reward && (e.reward.items || []).includes(i.id))).map(i => i.name));
  return '<div class="wsbar"><button class="btn leaf" data-act="wsstorynew">Thêm sự kiện cốt truyện</button></div>'
    + '<p class="empty2">Mỗi sự kiện có điều kiện kích hoạt, một đoạn văn hiện lên khi xảy ra và phần thưởng. Món hoặc nguyên liệu nằm trong phần thưởng sẽ bị khóa (hiện "???" trong Sổ tay, không bán ở chợ) cho đến khi sự kiện xảy ra. '
    + (locked.length ? 'Đang khóa theo cốt truyện: ' + esc(locked.join(', ')) + '.' : 'Chưa có món hay nguyên liệu nào bị khóa.') + '</p>'
    + (rows ? '<div class="grid">' + rows + '</div>' : '<p class="empty">Chưa có sự kiện nào.</p>');
}

function condRow(d, c, i) {
  const a = 'data-sc="' + i + '"';
  const type = '<select ' + a + ' data-scf="t">' + COND_TYPES.map(([id, n]) => opt(id, n, c.t)).join('') + '</select>';
  let val;
  if (c.t === 'room') val = '<select ' + a + ' data-scf="v">' + ROOMS.map(r => opt(r.id, r.name, c.v)).join('') + '</select>';
  else if (c.t === 'guest') {
    const g = GUESTS.find(x => x.id === c.v), ends = g && g.end ? Object.keys(g.end) : [];
    val = '<select ' + a + ' data-scf="v">' + GUESTS.map(x => opt(x.id, x.name, c.v)).join('') + '</select>'
      + '<select ' + a + ' data-scf="f">' + opt('', 'Lối kết nào cũng được', c.f) + ends.map(k => opt(k, 'Lối kết: ' + (g.end[k] || k).slice(0, 40), c.f)).join('') + '</select>';
  } else if (c.t === 'story') val = '<select ' + a + ' data-scf="v">' + opt('', 'Chọn sự kiện', c.v) + STORY.filter(x => x.id !== d.id).map(x => opt(x.id, x.title, c.v)).join('') + '</select>';
  else val = '<input type="number" min="0" ' + a + ' data-scf="v" value="' + esc(c.v) + '">';
  return '<div class="cond-row">' + type + val + '<button class="btn small ghost" data-act="wscondel" data-i="' + i + '">Bỏ điều kiện</button></div>';
}

function storyForm(f) {
  const d = f.d, r = d.reward;
  const chk = (kind, list) => '<div class="chk-list">' + list.map(x => '<label class="chk"><input type="checkbox" data-srk="' + kind + '" value="' + esc(x.id) + '"' + (r[kind].includes(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</div>';
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm sự kiện cốt truyện' : 'Sửa sự kiện: ' + esc(d.title)) + '</h2><div class="card form">'
    + '<label>Tên sự kiện<input type="text" data-sf="title" value="' + esc(d.title) + '" maxlength="60"></label>'
    + '<label>Đoạn văn hiện lên khi sự kiện xảy ra (xuống dòng để tách đoạn, gõ {ten} để chèn tên nhân vật)<textarea rows="5" data-sf="text">' + esc(d.text) + '</textarea></label>'
    + '<h3>Điều kiện kích hoạt</h3><p class="empty2">Sự kiện xảy ra khi tất cả điều kiện đều đúng. Game kiểm tra sau khi dọn xong chỗ nào đó, sau buổi phục vụ, sau khi trò chuyện với khách và lúc sang ngày mới.</p>'
    + d.when.map((c, i) => condRow(d, c, i)).join('') + '<button class="btn small" data-act="wscondadd">Thêm điều kiện</button>'
    + '<h3>Phần thưởng khi sự kiện xảy ra</h3><p class="empty2">Món và nguyên liệu được tích bên dưới sẽ bị khóa cho đến khi sự kiện này xảy ra.</p>'
    + '<b>Mở khóa món</b>' + chk('recipes', RECIPES) + '<b>Mở khóa nguyên liệu</b>' + chk('items', ITEMS)
    + '<div class="fxrow"><label>Chữa lành<input type="number" data-sr="mood" value="' + esc(r.mood) + '"></label><label>Tiền (' + U + ')<input type="number" data-sr="money" value="' + esc(r.money) + '"></label></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssavestory">Lưu sự kiện</button><button class="btn ghost" data-act="wscancel">Hủy</button></div></div></section>';
}

async function saveStoryForm() {
  const d = UI.form.d, title = String(d.title || '').trim(), text = String(d.text || '').trim();
  if (!title) return toast('Hãy nhập tên sự kiện.', true);
  if (!text) return toast('Hãy viết đoạn văn cho sự kiện.', true);
  if (!d.when.length) return toast('Cần ít nhất một điều kiện kích hoạt.', true);
  for (const c of d.when) {
    if (['day', 'mood', 'rep', 'served'].includes(c.t) && !(+c.v >= 0 && c.v !== '')) return toast('Điều kiện "' + COND_TYPES.find(x => x[0] === c.t)[1] + '" cần một con số.', true);
    if (['guest', 'story'].includes(c.t) && !c.v) return toast('Hãy chọn ' + (c.t === 'guest' ? 'khách' : 'sự kiện') + ' cho điều kiện.', true);
  }
  const rw = { recipes: d.reward.recipes.slice(), items: d.reward.items.slice() };
  if (+d.reward.mood) rw.mood = Math.round(+d.reward.mood); if (+d.reward.money) rw.money = Math.round(+d.reward.money);
  const when = d.when.map(c => { const o = { t: c.t, v: ['room', 'guest', 'story'].includes(c.t) ? c.v : Math.round(+c.v) }; if (c.t === 'guest' && c.f) o.f = c.f; return o; });
  try { await Workshop.saveStory({ id: d.id, title, text, when, reward: rw }); Workshop.syncState(S); UI.form = null; toast('Đã lưu sự kiện ' + title + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

Object.assign(WS_HANDLERS, {
  wsstorynew: () => { UI.form = newStoryForm(); },
  wsstoryedit: d => { UI.form = storyFormFrom(by(STORY, d.id)); },
  wsstorydel: async d => { try { await Workshop.deleteStory(d.id); toast('Đã xóa sự kiện.'); } catch (e) { toast(e.message, true); } },
  wscondadd: () => { UI.form.d.when.push(newCond('day')); },
  wscondel: d => { UI.form.d.when.splice(+d.i, 1); },
  wssavestory: saveStoryForm
});

document.addEventListener('change', e => {
  const t = e.target; if (!UI || !UI.form || UI.form.type !== 'story') return;
  const d = UI.form.d;
  if (t.dataset.sf) { d[t.dataset.sf] = t.value; save(); return; }
  if (t.dataset.sr) { d.reward[t.dataset.sr] = t.value === '' ? 0 : +t.value; save(); return; }
  if (t.dataset.srk) {
    const arr = d.reward[t.dataset.srk], i = arr.indexOf(t.value);
    if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i >= 0) arr.splice(i, 1);
    save(); return;
  }
  if (t.dataset.sc !== undefined) {
    const c = d.when[+t.dataset.sc], f = t.dataset.scf;
    if (f === 't') { d.when[+t.dataset.sc] = newCond(t.value); }
    else { c[f] = t.value; if (f === 'v' && c.t === 'guest') c.f = ''; }
    render(); save();
  }
});
