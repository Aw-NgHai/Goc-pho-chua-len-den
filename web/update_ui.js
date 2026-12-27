'use strict';
/* ===== CẬP NHẬT GAME TỪ GITHUB + XUẤT NỘI DUNG (chỉ bản chạy trên máy) ===== */
const UPD = { busy: false, res: null, done: null, exp: null };
const updFile = () => Workshop.status().mode === 'file';
const updVer = () => (UPD.res && UPD.res.local) || Workshop.versionInfo().version || 'chưa có';

async function updCheck(silent) {
  if (!silent) { UPD.busy = true; UPD.done = null; UI.modal = { type: 'update' }; render(); }
  try { UPD.res = await Workshop.jget('update/check'); } catch (e) { UPD.res = { error: 'Không nối được với máy chủ game.' }; }
  UPD.busy = false; render();
}
async function updApply() {
  UPD.busy = true; render();
  try {
    const r = await Workshop.jpost('update/apply');
    UPD.done = r.ok ? { ok: true, version: r.version, restart: r.restart, backup: r.backup } : { ok: false, error: r.error || 'Cập nhật không thành công.' };
  } catch (e) { UPD.done = { ok: false, error: 'Không nối được với máy chủ game.' }; }
  UPD.busy = false; render();
}

function updSide() {
  if (!updFile()) return '';
  return '<div class="card"><h3>Phiên bản</h3><p>' + esc(updVer()) + (UPD.res && UPD.res.newer ? ' <span class="tag ok">Có bản mới</span>' : '') + '</p>'
    + '<button class="btn small" data-act="updcheck">Kiểm tra cập nhật</button></div>';
}

function updModal() {
  const r = UPD.res || {}, d = UPD.done, close = '<button class="btn ghost" data-act="closemodal">Đóng</button>';
  if (UPD.busy) return '<h2>Cập nhật game</h2><p>Đang làm việc với GitHub, bạn chờ một chút...</p>';
  if (d && d.ok) return '<h2>Đã cập nhật lên bản ' + esc(d.version) + '</h2><p>Save, ảnh và dữ liệu Xưởng của bạn được giữ nguyên. Code bản cũ được sao lưu trong data/backup/.</p>'
    + (d.restart ? '<p class="warn">Lần này có đổi cả phần máy chủ. Hãy đóng cửa sổ đen đang chạy game, mở lại start.bat (hoặc start.command), rồi mới tải lại trang.</p>' : '<button class="btn coral big" data-act="updreload">Tải lại trang để dùng bản mới</button>');
  if (d && !d.ok) return '<h2>Chưa cập nhật được</h2><p>' + esc(d.error) + '</p>' + close;
  if (r.error) return '<h2>Cập nhật game</h2><p>Bản đang dùng: ' + esc(updVer()) + '</p><p class="warn">' + esc(r.error) + '</p>' + close;
  if (r.newer) return '<h2>Có bản mới: ' + esc(r.remote) + '</h2><p>Bản đang dùng: ' + esc(r.local || 'chưa có') + '</p>' + (r.notes ? '<p>' + esc(r.notes) + '</p>' : '')
    + (r.git ? '<p class="warn">Thư mục này là bản git của tác giả. Hãy chạy git pull để lấy bản mới.</p>' + close
      : '<p>Cập nhật sẽ thay code và nội dung game. Save, ảnh và dữ liệu Xưởng của bạn được giữ nguyên, code cũ được sao lưu trong data/backup/.</p><div class="row"><button class="btn coral big" data-act="updapply">Cập nhật ngay</button>' + close + '</div>');
  return '<h2>Cập nhật game</h2><p>Bạn đang dùng bản mới nhất (' + esc(updVer()) + ').</p>' + close;
}

/* tác giả: gom dữ liệu Xưởng và ảnh vào content/ rồi đẩy lên GitHub */
function updExportCard() {
  if (!updFile()) return '';
  const e = UPD.exp;
  const out = !e ? '' : e.ok
    ? '<p class="empty">Đã xuất bản ' + esc(e.version) + ': ' + e.counts.recipes + ' món, ' + e.counts.items + ' nguyên liệu, ' + e.counts.guests + ' khách, ' + e.counts.story + ' sự kiện, ' + e.counts.weather + ' thời tiết, ' + e.images + ' ảnh. '
      + (e.git ? 'Bây giờ bấm đúp push_content.bat (hoặc start push_content.command trên Mac) để đẩy lên GitHub.' : 'Thư mục này chưa là bản git. Muốn đẩy lên GitHub, hãy dùng thư mục bạn đã clone từ repo.') + '</p>'
    : '<p class="warn">' + esc(e.error || 'Xuất không thành công.') + '</p>';
  return '<div class="card form"><h3>Gửi nội dung cho người chơi (dành cho tác giả)</h3><p>Gom món, nguyên liệu, khách, cốt truyện, thời tiết, mô tả và ảnh bạn đã làm vào thư mục content/. Người chơi bấm "Kiểm tra cập nhật" sẽ nhận được. Dữ liệu Xưởng riêng của họ không bị ghi đè.</p>'
    + '<label>Ghi chú bản này (người chơi sẽ đọc được)<input type="text" id="expnotes" maxlength="300" placeholder="Ví dụ: Thêm khách Cô Ba và 3 sự kiện mùa Hạ"></label>'
    + '<div class="row"><button class="btn leaf" data-act="wsexport">Xuất nội dung</button></div>' + out + '</div>';
}

const UPDATE_HANDLERS = {
  updcheck: () => { updCheck(false); },
  updapply: () => { updApply(); },
  updreload: () => { location.reload(); },
  wsexport: async () => {
    const el = document.getElementById('expnotes');
    try { UPD.exp = await Workshop.jpost('content/export', { notes: el ? el.value : '' }); if (UPD.exp.ok) { const j = await Workshop.jget('content'); } } catch (e) { UPD.exp = { ok: false, error: 'Không nối được với máy chủ game.' }; }
    render();
  }
};
