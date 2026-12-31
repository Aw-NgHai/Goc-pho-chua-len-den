'use strict';
/* ===== XƯỞNG: tab Nâng cấp quán =====
   Thêm hoặc sửa nâng cấp: tên, nhóm, giá, điều kiện mở (danh tiếng, sự kiện), tác dụng, mô tả.
   Mục của tác giả sửa xong thì "Khôi phục gốc" được; mục mới thêm thì xóa được. */
const UP_FX = [['cust', 'Khách thêm mỗi ngày (%)'], ['price', 'Giá bán thêm (%)'], ['mood', 'Chữa lành cộng mỗi đêm'], ['ware', 'Bộ chén bát thêm (một lần khi mua)'], ['hyg', 'Giảm độ bẩn do khách (%)']];
const upFxText = u => UP_FX.map(([k]) => {
  const v = +((u.fx || {})[k]) || 0; if (!v) return '';
  return { cust: '+' + v + '% khách', price: '+' + v + '% giá bán', mood: '+' + v + ' chữa lành mỗi đêm', ware: '+' + v + ' bộ chén bát', hyg: 'quán bẩn chậm hơn ' + v + '%' }[k];
}).filter(Boolean).join(', ') || 'chưa có tác dụng';
const upGroupName = id => (UP_GROUPS.find(g => g[0] === id) || [id, id])[1];

const upgradeFormFrom = id => {
  const u = by(UPGRADES, id), fx = u.fx || {};
  return { type: 'upgrade', isNew: false, d: { id, name: u.name, group: u.group || 'trangtri', price: u.price || 0, rep: u.rep || '', story: u.story || '', desc: u.desc || '',
    fx: Object.fromEntries(UP_FX.map(([k]) => [k, fx[k] || ''])) } };
};
const newUpgradeForm = () => ({ type: 'upgrade', isNew: true, d: { id: 'up' + Math.random().toString(36).slice(2, 7), name: '', group: 'trangtri', price: 100, rep: '', story: '', desc: '', fx: Object.fromEntries(UP_FX.map(([k]) => [k, ''])) } });

function upgradeList() {
  const rows = UPGRADES.map(u => {
    const builtin = Workshop.isBuiltinUpgrade(u.id), custom = Workshop.isCustomUpgrade(u.id);
    const need = [(+u.rep > 0 ? 'danh tiếng ' + u.rep : ''), (u.story ? 'sau sự kiện "' + ((by(STORY, u.story) || {}).title || u.story) + '"' : '')].filter(Boolean).join(', ');
    const q = wsNorm(u.name + ' ' + u.id + ' ' + upGroupName(u.group)), hide = UI.wsq && q.indexOf(wsNorm(UI.wsq)) < 0;
    const im = imgFor('upgrade:' + u.id);
    return '<div class="entry" data-q="' + esc(q) + '"' + (hide ? ' hidden' : '') + '><div class="entry-img">' + (im ? '<img src="' + esc(im) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>') + '</div><div class="entry-main"><div><b>' + esc(u.name) + '</b> <span class="empty">tên file ảnh: ' + esc(u.id) + '.png</span></div>'
      + '<p class="empty2">' + esc(upGroupName(u.group)) + ', giá ' + u.price + ' ' + U + (need ? ', cần ' + esc(need) : '') + '. Tác dụng: ' + esc(upFxText(u)) + '.</p>'
      + (u.desc ? '<p class="empty2">' + esc(u.desc) + '</p>' : '')
      + '<div class="row">' + upBtn('upgrade:' + u.id, 600) + (Workshop.img('upgrade:' + u.id) ? '<button class="btn small ghost" data-act="wsdelimg" data-slot="upgrade:' + esc(u.id) + '">' + (Workshop.status().mode === 'file' ? 'Xóa file ảnh' : 'Dùng ảnh gốc') + '</button>' : '') + '<button class="btn small" data-act="wsupedit" data-id="' + u.id + '">Sửa</button>'
      + (custom ? '<button class="btn small ghost" data-act="wsupdel" data-id="' + u.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa') + '</button>' : '') + '</div></div></div>';
  }).join('');
  return wsToolbar('<button class="btn leaf" data-act="wsupnew">Thêm nâng cấp mới</button>') + '<div class="entries">' + rows + '</div>';
}

function upgradeForm(f) {
  const d = f.d;
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm nâng cấp' : 'Sửa nâng cấp: ' + esc(d.name)) + '</h2><div class="card form">'
    + '<label>Tên nâng cấp<input type="text" data-uf="name" maxlength="40" value="' + esc(d.name) + '"></label>'
    + '<label>Nhóm<select data-uf="group">' + UP_GROUPS.map(g => opt(g[0], g[1], d.group)).join('') + '</select></label>'
    + '<div><b>Ảnh nâng cấp</b>' + pic(imgFor('upgrade:' + d.id), d.name || 'nâng cấp') + '<div class="row">' + upBtn('upgrade:' + d.id, 600) + '</div><p class="empty2">Tên file ảnh: ' + esc(d.id) + '.png' + (f.isNew ? '. Nâng cấp mới nên lưu trước rồi hẵng thêm ảnh cũng được, ảnh gắn theo mã.' : '') + '</p></div>'
    + '<label>Mô tả (hiện trên thẻ nâng cấp)<textarea rows="2" data-uf="desc" maxlength="200">' + esc(d.desc) + '</textarea></label>'
    + '<div class="fxrow"><label>Giá (' + U + ')<input type="number" min="0" data-uf="price" value="' + esc(d.price) + '"></label>'
    + '<label>Cần danh tiếng (bỏ trống nếu không cần)<input type="number" min="0" data-uf="rep" value="' + esc(d.rep) + '"></label></div>'
    + '<label>Cần xảy ra sự kiện (bỏ trống nếu không cần)<select data-uf="story">' + opt('', 'Không cần', d.story) + STORY.map(e => opt(e.id, e.title, d.story)).join('') + '</select></label>'
    + '<h3>Tác dụng (bỏ trống là không có)</h3>'
    + '<div class="fxrow">' + UP_FX.map(([k, n]) => '<label>' + n + '<input type="number" min="0" data-ufx="' + k + '" value="' + esc(d.fx[k]) + '"></label>').join('') + '</div>'
    + '<p class="empty2">Khách thêm và giá bán thêm cộng dồn giữa các nâng cấp. Giảm độ bẩn tối đa 80%.</p>'
    + '<div class="row"><button class="btn leaf" data-act="wssaveup">Lưu nâng cấp</button><button class="btn ghost" data-act="wscancel">Hủy</button></div></div></section>';
}

async function saveUpgradeForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên nâng cấp.', true);
  if (UPGRADES.some(x => x.id !== d.id && x.name.toLowerCase() === name.toLowerCase())) return toast('Đã có nâng cấp tên này.', true);
  const price = Math.round(+d.price); if (!(price >= 0)) return toast('Giá phải là một số từ 0 trở lên.', true);
  const fx = {}; UP_FX.forEach(([k]) => { const v = Math.round(+d.fx[k] || 0); if (v > 0) fx[k] = v; });
  const o = { id: d.id, name, group: d.group, price, desc: String(d.desc || '').trim().slice(0, 200), fx };
  if (+d.rep > 0) o.rep = Math.round(+d.rep); if (d.story && by(STORY, d.story)) o.story = d.story;
  try { await Workshop.saveUpgrade(o); UI.form = null; toast('Đã lưu nâng cấp ' + name + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

Object.assign(WS_HANDLERS, {
  wsupnew: () => { UI.form = newUpgradeForm(); },
  wsupedit: d => { UI.form = upgradeFormFrom(d.id); },
  wsupdel: async d => { try { await Workshop.deleteUpgrade(d.id); toast('Đã cập nhật.'); } catch (e) { toast(e.message, true); } },
  wssaveup: saveUpgradeForm
});

document.addEventListener('change', e => {
  const t = e.target; if (!UI || !UI.form || UI.form.type !== 'upgrade') return;
  const d = UI.form.d;
  if (t.dataset.uf) { d[t.dataset.uf] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; save(); return; }
  if (t.dataset.ufx) { d.fx[t.dataset.ufx] = t.value === '' ? '' : +t.value; save(); }
});
