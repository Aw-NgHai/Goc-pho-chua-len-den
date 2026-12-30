'use strict';
/* ===== HƯỚNG DẪN ĐẦU GAME =====
   Chuỗi nhiệm vụ nhỏ: mỗi bước có ghi chú và nút mở đúng tab. Xong bước nào tự tích, hiện bước chưa xong đầu tiên.
   Người chơi ẩn được (còn nút ? ở góc để mở lại). Làm xong hết thì tự ẩn. Trạng thái lưu trong S.tut. */
const TUT_STEPS = [
  { id: 'don', tab: 'house', title: 'Dọn Gian trước nhà', text: 'Vào tab Nhà và bấm dọn Gian trước nhà cho đến khi xong. Có chỗ buôn bán rồi mới mở tiệm được.',
    done: s => Game.roomDone(s, 'tiem') || s.served > 0 },
  { id: 'nau', tab: 'kitchen', title: 'Nấu món đầu tiên', text: 'Vào tab Bếp và nấu một món bằng nguyên liệu có sẵn. Mỗi lần nấu ra vài phần để bán trong buổi phục vụ.',
    done: s => !!(s.tut && s.tut.cook) || s.served > 0 },
  { id: 'phucvu', tab: 'shop', title: 'Mở cửa phục vụ khách', text: 'Vào tab Tiệm hoặc bấm "Bắt đầu phục vụ" ở thanh trên. Buổi phục vụ chạy từ 12:00 đến 21:00 và khách đông nhất lúc trưa và tối.',
    done: s => s.served > 0 || !!s.sim },
  { id: 'dep', tab: 'shop', title: 'Rửa chén và lau tiệm', text: 'Sau buổi phục vụ, vào tab Tiệm rửa chén bát và lau tiệm. Chén bẩn hay tiệm bẩn thì khách sẽ quay đi.',
    done: s => !!(s.tut && (s.tut.wash || s.tut.mop)) || s.day > 1 },
  { id: 'ngu', tab: 'house', title: 'Đi ngủ sang ngày mới', text: 'Bấm "Đi ngủ, sang ngày mới" ở thanh trên. Phần món chưa bán hết sẽ phải bỏ, nên mỗi ngày nấu vừa đủ.',
    done: s => s.day > 1 },
  { id: 'cho', tab: 'market', title: 'Mua nguyên liệu hoặc trồng rau', text: 'Nguyên liệu hết thì mua ở Chợ, hoặc trồng rau ở Vườn và chăm gà ở chuồng. Có khi cần đặt online và chờ giao.',
    done: s => !!(s.tut && (s.tut.buy || s.tut.plant)) },
  { id: 'nangcap', tab: 'upgrade', title: 'Nâng cấp quán', text: 'Có tiền thì vào tab Nâng cấp mua đồ cho quán: thêm khách, giá bán tốt hơn, quán sạch và dễ chịu hơn.',
    done: s => Object.keys(s.up || {}).length > 0 }
];
const TAB_NAMES = { house: 'Nhà', kitchen: 'Bếp', shop: 'Tiệm', market: 'Chợ', upgrade: 'Nâng cấp' };

const tutMark = k => { if (S) { if (!S.tut) S.tut = {}; S.tut[k] = true; } };
const tutResult = (k, r) => { if (r && r.ok) tutMark(k); result(r); };

function tutHtml() {
  if (!S) return '';
  if (!S.tut) S.tut = {};
  const t = S.tut, doneN = TUT_STEPS.filter(x => x.done(S)).length, cur = TUT_STEPS.find(x => !x.done(S));
  if (!cur && !t.hide) { t.hide = true; t.fin = true; toast('Bạn đã làm quen xong. Bấm nút ? ở góc để xem lại hướng dẫn.'); }
  if (t.hide) return S.sim ? '' : '<button class="tut-fab" data-act="tutshow" title="Hướng dẫn" aria-label="Mở hướng dẫn">?</button>';
  if (S.sim) return '';
  const list = t.list ? '<ul class="tut-list">' + TUT_STEPS.map(x => '<li class="' + (x.done(S) ? 'ok' : x === cur ? 'now' : '') + '">' + (x.done(S) ? '✓ ' : '○ ') + esc(x.title) + '</li>').join('') + '</ul>' : '';
  return '<section class="guide" aria-label="Hướng dẫn"><div class="row between"><b>Hướng dẫn · bước ' + (doneN + 1) + '/' + TUT_STEPS.length + ': ' + esc(cur.title) + '</b>'
    + '<span class="row"><button class="btn small ghost" data-act="tutlist">' + (t.list ? 'Gọn lại' : 'Xem các bước') + '</button><button class="btn small ghost" data-act="tuthide">Ẩn</button></span></div>'
    + '<p>' + esc(cur.text) + '</p>' + list
    + (UI.tab !== cur.tab && TAB_NAMES[cur.tab] ? '<button class="btn small leaf" data-act="tab" data-id="' + cur.tab + '">Mở tab ' + TAB_NAMES[cur.tab] + '</button>' : '') + '</section>';
}

const TUT_HANDLERS = {
  tuthide: () => { S.tut.hide = true; },
  tutshow: () => { S.tut.hide = false; S.tut.list = true; },
  tutlist: () => { S.tut.list = !S.tut.list; }
};
