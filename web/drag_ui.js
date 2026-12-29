'use strict';
/* ===== KÉO THẢ ĐỔI VỊ TRÍ =====
   1) Danh sách trong Xưởng (món, nguyên liệu, khách, sự kiện, thời tiết): phần tử có data-dk (loại) và data-did (mã).
      Thứ tự mới lưu bằng Workshop.setOrder và áp cho cả Sổ tay, Kho, Chợ.
   2) Mục trong form (biểu cảm, ảnh nền, câu thoại, lựa chọn): phần tử có data-df (tên mảng) và data-di (số thứ tự). */
const dragHandle = () => '<span class="drag-handle" draggable="true" title="Giữ và kéo để đổi vị trí" aria-label="Kéo để đổi vị trí">⋮⋮</span>';
const DRAG_LISTS = { recipes: () => RECIPES, items: () => ITEMS, guests: () => GUESTS, story: () => STORY, weather: () => WEATHER };
let dragSrc = null;
const dragBox = el => el.closest('[data-dk],[data-df]');
const clearDropMarks = () => document.querySelectorAll('.drop-before,.drop-after,.dragging').forEach(x => x.classList.remove('drop-before', 'drop-after', 'dragging'));
const sameGroup = (a, b) => a && b && (a.dk ? a.dk === b.dk : (a.df && a.df === b.df));
const infoOf = el => ({ dk: el.dataset.dk || '', id: el.dataset.did || '', df: el.dataset.df || '', i: el.dataset.di === undefined ? -1 : +el.dataset.di, el });

document.addEventListener('dragstart', e => {
  const h = e.target.closest && e.target.closest('.drag-handle'); if (!h) return;
  const box = dragBox(h); if (!box) return;
  dragSrc = infoOf(box); box.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'drag');
  try { e.dataTransfer.setDragImage(box, 12, 12); } catch (err) { /* bỏ qua */ }
});
document.addEventListener('dragover', e => {
  if (!dragSrc) return;
  const box = e.target.closest && dragBox(e.target); if (!box) return;
  const t = infoOf(box); if (!sameGroup(dragSrc, t)) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.drop-before,.drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  const r = box.getBoundingClientRect(); box.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
});
document.addEventListener('dragend', () => { dragSrc = null; clearDropMarks(); });

/* chuyển phần tử ở vị trí from tới đứng trước (hoặc sau) phần tử ở vị trí to; trả về hoán vị: perm[vị trí mới] = vị trí cũ */
function moveIndex(len, from, to, after) {
  const idx = Array.from({ length: len }, (_, k) => k).filter(k => k !== from);
  let at = idx.indexOf(to); if (at < 0) at = idx.length; else if (after) at++;
  idx.splice(at, 0, from); return idx;
}
/* sự kiện: mô tả ảnh kỷ niệm gắn theo số câu / số lựa chọn nên đổi theo khi kéo */
function remapMem(d, nodePerm, choiceNode, choicePerm) {
  if (!d.mem) return;
  const inv = a => { const m = {}; a.forEach((oldI, newI) => { m[oldI] = newI; }); return m; };
  const nm = nodePerm ? inv(nodePerm) : null, cm = choicePerm ? inv(choicePerm) : null, out = {};
  Object.keys(d.mem).forEach(k => {
    const m = /^n(\d+)(?:-c(\d+))?$/.exec(k); if (!m) { out[k] = d.mem[k]; return; }
    let n = +m[1] - 1, c = m[2] ? +m[2] - 1 : null;
    if (nm && nm[n] !== undefined) n = nm[n];
    else if (cm && n === choiceNode && c !== null && cm[c] !== undefined) c = cm[c];
    out[c === null ? 'n' + (n + 1) : 'n' + (n + 1) + '-c' + (c + 1)] = d.mem[k];
  });
  d.mem = out;
}

document.addEventListener('drop', async e => {
  if (!dragSrc) return;
  const box = e.target.closest && dragBox(e.target); if (!box) return;
  const t = infoOf(box), s = dragSrc; if (!sameGroup(s, t)) return;
  e.preventDefault();
  const after = box.classList.contains('drop-after'); clearDropMarks(); dragSrc = null;
  if (s.dk) {
    if (s.id === t.id) return;
    const ids = DRAG_LISTS[s.dk]().map(x => x.id), from = ids.indexOf(s.id), to = ids.indexOf(t.id);
    if (from < 0 || to < 0) return;
    const perm = moveIndex(ids.length, from, to, after);
    try { await Workshop.setOrder(s.dk, perm.map(k => ids[k])); toast('Đã đổi vị trí.'); } catch (err) { toast(err.message || 'Không lưu được.', true); }
    render(); return;
  }
  if (!UI.form || s.i === t.i) return;
  const d = UI.form.d; let arr = null, note = '';
  if (s.df === 'exprs') arr = d.exprs;
  else if (s.df === 'bgs') arr = d.bgs;
  else if (s.df === 'nodes') arr = d.nodes;
  else if (s.df.indexOf('choices:') === 0) arr = d.nodes[+s.df.slice(8)].choices;
  if (!arr) return;
  const perm = moveIndex(arr.length, s.i, t.i, after), copy = arr.slice();
  perm.forEach((oldI, newI) => { arr[newI] = copy[oldI]; });
  if (s.df === 'nodes') { remapMem(d, perm); note = ' Ảnh kỷ niệm gắn theo số câu, hãy kiểm tra lại tên file ảnh.'; }
  else if (s.df.indexOf('choices:') === 0) { remapMem(d, null, +s.df.slice(8), perm); note = ' Ảnh kỷ niệm gắn theo số lựa chọn, hãy kiểm tra lại tên file ảnh.'; }
  toast('Đã đổi vị trí.' + note); save(); render();
});
