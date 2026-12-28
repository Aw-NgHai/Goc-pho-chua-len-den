'use strict';
/* ===== TAB ALBUM: ảnh kỷ niệm của các sự kiện =====
   Mỗi lối kết thúc của một sự kiện có thể có một ảnh và một đoạn mô tả. Khóa lối kết thúc:
   câu cuối không có lựa chọn -> "n3"; lựa chọn kết thúc thẳng -> "n1-c2" (câu 1, lựa chọn thứ 2).
   Ảnh lưu ở ô 'memory:<mã sự kiện>__<khóa>' (thư mục images/ky_niem). */
const memSlot = (eid, k) => 'memory:' + eid + '__' + k;
/* ảnh và mô tả của một lối kết thúc; không có cả hai thì trả null (không vào album) */
function memInfo(e, k) {
  if (!e || !k) return null;
  const img = imgFor(memSlot(e.id, k)), text = e.memories && e.memories[k] ? String(e.memories[k]).trim() : '';
  return img || text ? { img, text, title: e.title } : null;
}
const memDate = d => 'Ngày ' + d + ' · ' + Game.seasonForDay(d).name + ' · Năm ' + Game.yearOf(d);
function memCard(m, head) {
  return '<h2 class="ev-title">' + esc(T(head)) + '</h2>'
    + (m.img ? '<img class="mem-img" src="' + esc(m.img) + '" alt="' + esc(T(m.title)) + '">' : '<div class="ph">Chưa có ảnh</div>')
    + (m.text ? String(T(m.text)).split(/\n+/).filter(Boolean).map(t => '<p>' + esc(t) + '</p>').join('') : '');
}

function panelAlbum() {
  const items = [];
  (S.album || []).forEach((a, i) => { const e = by(STORY, a.e), m = e && memInfo(e, a.k); if (m) items.push({ a, i, e, m }); });
  items.sort((x, y) => y.a.d - x.a.d || y.i - x.i);
  const cards = items.map(({ a, i, e, m }) => '<button class="card mem-card" data-act="albumopen" data-i="' + i + '">'
    + (m.img ? '<img class="mem-thumb" src="' + esc(m.img) + '" alt="">' : '<div class="ph">Chưa có ảnh</div>')
    + '<h3>' + esc(T(e.title)) + '</h3><span class="empty">' + esc(memDate(a.d)) + '</span></button>').join('');
  return '<section class="panel"><h2>Album kỷ niệm</h2><p class="empty2">Mỗi sự kiện khép lại sẽ để lại một bức ảnh ở đây để xem lại.</p>'
    + (cards ? '<div class="grid">' + cards + '</div>' : '<p class="empty2">Chưa có ảnh kỷ niệm nào. Ảnh sẽ xuất hiện sau khi bạn hoàn thành một sự kiện.</p>')
    + '</section>';
}
const ALBUM_HANDLERS = { albumopen: d => { UI.modal = { type: 'memview', i: +d.i }; } };
