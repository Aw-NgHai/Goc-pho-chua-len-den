/* Cửa sổ chi tiết: bấm vào một thẻ để xem to và đầy đủ thông tin. */
const D_IMG = 'detail-img';
const dPic = (src, label) => src ? '<img class="' + D_IMG + '" src="' + esc(src) + '" alt="' + esc(label) + '">' : '<div class="ph big">Chỗ cho ảnh<br>' + esc(label) + '</div>';
const dRow = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>';
const dClose = '<button class="btn ghost" data-act="closemodal">Đóng</button>';
const srcName = { market: 'siêu thị (mua ngay)', online: 'đặt online (giao sau ' + CONFIG.onlineDelayDays + ' ngày)', garden: 'tự trồng ở vườn', coop: 'chuồng gà', pond: 'câu ở ao' };

function recipesUsing(id) { return RECIPES.filter(r => r.needs && r.needs[id]).map(r => r.name); }

/* chi phí nguyên liệu mua được; nguyên liệu tự làm không tính tiền */
function recipeCost(r) {
  let cost = 0, free = [];
  Object.keys(r.needs).forEach(k => { const it = Game.item(k); if (it && it.price) cost += it.price * r.needs[k]; else free.push(itemName(k)); });
  return { cost, free };
}

function detailRecipe(id, fromBook) {
  const r = by(RECIPES, id); if (!r) return '';
  const known = S.known.includes(id);
  const bk = fromBook ? by(BOOKS, fromBook) : null;
  if (!known) {
    return '<h2>???</h2><div class="ph big">Chưa học</div><p class="lead2">' + esc(r.how || 'Chưa biết cách mở khóa.') + '</p>'
      + (bk ? '<p><b>Giá sách:</b> ' + bk.price + ' ' + U + '</p><button class="btn leaf" data-act="book" data-id="' + bk.id + '">Mua sách (' + bk.price + ' ' + U + ')</button>' : '') + dClose;
  }
  const d = Game.demand(S), t = Game.tempScore(S);
  const inMenu = r.seasons.includes(seasonOf().id);
  const lines = Object.keys(r.needs).map(k => {
    const h = Game.have(S, k), n = r.needs[k], lack = Math.max(0, n - h);
    return '<tr class="' + (lack ? 'miss' : '') + '"><td>' + thumb(k) + itemName(k) + '</td><td>cần ' + n + '</td><td>có ' + h + '</td><td>' + (lack ? '<b>thiếu ' + lack + '</b>' : 'đủ') + '</td></tr>';
  }).join('');
  const c = recipeCost(r), income = r.price * PORTIONS_PER_BATCH, profit = income - c.cost;
  const fav = d.favored.includes(r.name);
  const hot = r.warm > 0 ? 'món nóng' : 'món mát';
  let today;
  if (!inMenu) today = '<span class="tag no">Không có trong thực đơn mùa ' + seasonOf().name + '</span>';
  else if (fav) today = '<span class="tag ok">Hôm nay được chuộng</span> trời ' + S.temp + '°C, khách thích ' + hot + '.';
  else if (Math.abs(t) < 0.2) today = '<span class="tag">Bình thường</span> ' + S.temp + '°C, không nghiêng về món nóng hay mát.';
  else today = '<span class="tag no">Hôm nay ít người gọi</span> trời ' + S.temp + '°C, khách đang chuộng món ' + (t > 0 ? 'nóng' : 'mát') + '.';
  const can = Game.canCook(S, id);
  return '<h2>' + esc(r.name) + '</h2>' + dPic(imgFor('recipe:' + id, r.img), r.name)
    + '<div class="row"><span class="tag ' + (r.warm > 0 ? 'no' : 'in') + '">' + hot + '</span>' + SEASONS.map(s => '<span class="tag ' + (r.seasons.includes(s.id) ? 'ok' : '') + '">' + s.name + '</span>').join('') + '</div>'
    + '<table class="info">' + dRow('Hôm nay', today) + dRow('Mỗi mẻ', 'ra ' + PORTIONS_PER_BATCH + ' phần, bán ' + r.price + ' ' + U + '/phần (thu ' + income + ' ' + U + ')')
    + dRow('Chi phí nguyên liệu', c.cost + ' ' + U + (c.free.length ? ' <span class="empty">(chưa tính ' + c.free.join(', ') + ' tự làm ra)</span>' : ''))
    + dRow('Lãi dự kiến mỗi mẻ', '<b>' + (profit >= 0 ? '+' : '') + profit + ' ' + U + '</b>' + (c.free.length ? ' <span class="empty">(nếu mua đủ)</span>' : ''))
    + dRow('Đang có', (S.portions[id] || 0) + ' phần đã nấu hôm nay') + '</table>'
    + '<h3>Nguyên liệu mỗi mẻ</h3><table class="info need">' + lines + '</table>'
    + (inMenu ? '<button class="btn ' + (can ? 'leaf' : 'dim') + ' big" data-act="cook" data-id="' + id + '">Nấu 1 mẻ</button>' : '') + dClose;
}

function detailRoom(id) {
  const r = by(ROOMS, id), p = S.rooms[id] || 0, done = Game.roomDone(S, id);
  return '<h2>' + esc(r.name) + '</h2>' + dPic(imgFor('room:' + id, r.img), r.name)
    + '<div class="prog"><i style="width:' + Math.min(100, p / r.steps * 100) + '%"></i></div>'
    + '<table class="info">' + dRow('Tiến độ', done ? 'Đã dọn xong' : p + '/' + r.steps + ' lần dọn') + dRow('Mở khóa', esc(r.unlock))
    + (r.reward ? dRow('Phần thưởng', done ? esc(r.reward.text) : 'Dọn xong sẽ biết. Cộng ' + r.reward.mood + ' chữa lành.') : '') + '</table>'
    + (done ? '' : '<button class="btn big" data-act="clean" data-id="' + id + '">Dọn dẹp (' + p + '/' + r.steps + ')</button>') + dClose;
}

function detailItem(id) {
  const it = Game.item(id); if (!it) return '';
  const crop = by(CROPS, id), have = Game.have(S, id), used = recipesUsing(id);
  let acts = '';
  if (it.source === 'market') acts = '<button class="btn" data-act="buy" data-id="' + id + '">Mua 1 (' + it.price + ' ' + U + ')</button>';
  if (it.source === 'online') acts = '<button class="btn coral" data-act="buy" data-id="' + id + '">Đặt 1 (' + it.price + ' ' + U + ')</button>';
  if (it.sell && have > 0) acts += '<button class="btn" data-act="sell" data-id="' + id + '">Bán 1 (' + it.sell + ' ' + U + ')</button>';
  const pend = S.orders.filter(o => o.item === id).map(o => o.n + ' cái, ngày ' + o.arrive);
  return '<h2>' + esc(it.name) + '</h2>' + dPic(imgFor('item:' + id), it.name)
    + '<table class="info">' + dRow('Nguồn', srcName[it.source] || it.source)
    + (it.price ? dRow('Giá mua', it.price + ' ' + U) : '') + (it.sell ? dRow('Giá bán lại', it.sell + ' ' + U) : '')
    + dRow('Đang có', have)
    + (pend.length ? dRow('Đang giao', pend.join('; ')) : '')
    + (crop ? dRow('Trồng được vào', crop.seasons.map(s => by(SEASONS, s).name).join(', ')) + dRow('Thời gian lớn', crop.days + ' ngày (mưa thì nhanh hơn)') + dRow('Thu được', crop.yield + ' mỗi luống') + dRow('Giá hạt giống', crop.seed + ' ' + U) : '')
    + (it.source === 'coop' ? dRow('Cách có', 'Cho gà ăn hôm nay, sáng mai nhận ' + COOP.eggs + ' quả') : '')
    + (it.source === 'pond' ? dRow('Tỉ lệ câu được mùa ' + seasonOf().name, ['tom', 'ca'].map(k => itemName(k) + ' ' + POND[seasonOf().id][k] + '%').join(', ')) : '')
    + dRow('Dùng cho món', used.length ? used.map(esc).join(', ') : 'chưa món nào') + '</table>' + (acts ? '<div class="row">' + acts + '</div>' : '') + dClose;
}

function detailPlot(i) {
  const se = seasonOf(), p = S.plots[i];
  if (!Game.roomDone(S, 'san')) return '<h2>Luống ' + (i + 1) + '</h2><p>Dọn xong Sân vườn để dùng.</p>' + dClose;
  if (!p) {
    const opts = CROPS.map(c => '<tr class="' + (c.seasons.includes(se.id) ? '' : 'miss') + '"><td>' + esc(c.name) + '</td><td>' + c.days + ' ngày, thu ' + c.yield + '</td><td>' + c.seed + ' ' + U + '</td><td>'
      + (c.seasons.includes(se.id) ? '<button class="btn small" data-act="plant" data-plot="' + i + '" data-id="' + c.id + '">Trồng</button>' : 'không hợp mùa ' + se.name) + '</td></tr>').join('');
    return '<h2>Luống ' + (i + 1) + '</h2><p class="lead2">Đang trống. Mùa ' + se.name + ': ' + esc(se.note) + '</p><table class="info need">' + opts + '</table>' + dClose;
  }
  const c = by(CROPS, p.crop), st = cropStage(p, c), ratio = p.age ? Math.round((p.wd || 0) / p.age * 100) : 100;
  const stages = [0, 1, 2, 3].map(k => { const im = imgFor(cropSlot(c.id, k)); return '<div class="stg' + (k === st ? ' cur' : '') + '">' + (im ? '<img src="' + esc(im) + '" alt="">' : '<div class="ph mini">' + (k + 1) + '</div>') + '<span>' + CARE.stages[k] + '</span></div>'; }).join('');
  return '<h2>Luống ' + (i + 1) + ': ' + esc(c.name) + '</h2><div class="stages">' + stages + '</div>'
    + '<table class="info">' + dRow('Tình trạng', (p.left > 0 ? 'Còn ' + p.left + ' ngày nữa chín' : 'Đã chín') + ', ' + CARE.stages[st].toLowerCase()) + dRow('Thu được', c.yield) + dRow('Trồng được vào', c.seasons.map(s => by(SEASONS, s).name).join(', '))
    + dRow('Mùa hợp nhất', (c.best || []).length ? c.best.map(s => by(SEASONS, s).name).join(', ') : 'không có')
    + dRow('Đã tưới', p.age ? ratio + '% số ngày' : 'chưa tính ngày nào') + dRow('Bón phân', p.fert ? 'Rồi' : 'Chưa') + '</table>'
    + (p.left > 0 ? '<div class="row">' + (p.wet ? '<span class="tag ok">Hôm nay đã tưới</span>' : '<button class="btn" data-act="water" data-plot="' + i + '">Tưới nước</button>') + (p.fert ? '' : '<button class="btn ghost" data-act="fert" data-plot="' + i + '">Bón phân (' + CARE.fertCost + ' ' + U + ')</button>') + '</div>' : '')
    + (p.left === 0 ? '<button class="btn leaf big" data-act="harvest" data-plot="' + i + '">Thu hoạch</button>' : '') + dClose;
}

function detailCoop() {
  if (!Game.roomDone(S, 'san')) return '<h2>Chuồng gà</h2><p>Dọn xong Sân vườn để dùng.</p>' + dClose;
  return '<h2>Chuồng gà</h2><table class="info">' + dRow('Hôm nay', S.coopFed ? 'Đã cho ăn' : 'Chưa cho ăn') + dRow('Chi phí', COOP.feedCost + ' ' + U) + dRow('Nhận được', COOP.eggs + ' quả trứng vào sáng mai') + dRow('Trứng đang có', Game.have(S, 'trung')) + dRow('Chuồng', (S.coopClean ? 'Đã dọn hôm nay' : 'Chưa dọn') + (S.coopStreak ? ', sạch ' + S.coopStreak + ' ngày liền' : '')) + dRow('Chất lượng trứng', 'Chuồng dọn hôm nay: ngon. Dọn ' + COOP.streak + ' ngày liền: tuyệt hảo.') + '</table>'
    + (S.coopClean ? '' : '<button class="btn ghost big" data-act="cleancoop">Dọn chuồng</button>')
    + (S.coopFed ? '' : '<button class="btn big" data-act="feed">Cho gà ăn (' + COOP.feedCost + ' ' + U + ')</button>') + dClose;
}

function detailPond() {
  const se = seasonOf(), rain = Game.weatherInfo(S.weather).rain, left = CONFIG.fishPerDay - S.fishToday, w = POND[se.id], tot = w.tom + w.ca + w.none;
  const pc = k => Math.round(w[k] / tot * 100) + '%';
  return '<h2>Ao câu</h2>' + dPic(imgFor('pond'), 'ao câu')
    + '<table class="info">' + dRow('Còn lại hôm nay', left + '/' + CONFIG.fishPerDay + ' lần' + (rain ? ' (đang mưa, không câu được)' : ''))
    + dRow('Mùa ' + se.name, 'Tôm ' + pc('tom') + ', cá ' + pc('ca') + ', không được gì ' + pc('none')) + dRow('Giá bán lại', 'Tôm ' + by(ITEMS, 'tom').sell + ' ' + U + ', cá ' + by(ITEMS, 'ca').sell + ' ' + U)
    + dRow('Đang có', 'Tôm ' + Game.have(S, 'tom') + ', cá ' + Game.have(S, 'ca')) + '</table>'
    + '<button class="btn big ' + (rain || left < 1 ? 'dim' : '') + '" style="background:var(--sky);color:#fff" data-act="fish">Câu cá</button>' + dClose;
}

function detailRest() {
  return '<h2>Nghỉ ngơi</h2><p class="lead2">Pha ấm trà, ngồi nhìn vườn.</p><table class="info">' + dRow('Hiệu quả', '+3 chữa lành') + dRow('Giới hạn', 'Mỗi ngày một lần') + dRow('Hôm nay', S.restedToday ? 'Đã nghỉ' : 'Chưa nghỉ') + '</table>'
    + (S.restedToday ? '' : '<button class="btn leaf big" data-act="rest">Uống trà nghỉ ngơi</button>') + dClose;
}

function detailBody(m) {
  switch (m.kind) {
    case 'cx': return codexDetail(m.id);
    case 'recipe': return detailRecipe(m.id);
    case 'book': { const b = by(BOOKS, m.id); return b ? detailRecipe(b.unlock, b.id) : ''; }
    case 'room': return detailRoom(m.id);
    case 'item': return detailItem(m.id);
    case 'plot': return detailPlot(+m.id);
    case 'coop': return detailCoop();
    case 'pond': return detailPond();
    case 'rest': return detailRest();
    case 'ware': return '<h2>Bộ chén bát</h2><table class="info">' + dRow('Tổng số bộ', S.ware.total) + dRow('Đang bẩn', S.ware.dirty) + dRow('Sạch dùng được', Game.cleanWare(S)) + dRow('Giá thêm 1 bộ', WARE_PRICE + ' ' + U) + dRow('Nước rửa chén có', Game.have(S, 'nuoc_rua_chen')) + '</table>'
      + '<div class="row"><button class="btn" data-act="buy" data-id="bo_chen_bat">Mua 1 bộ</button><button class="btn leaf" data-act="wash">Rửa chén bát</button></div>' + dClose;
    case 'hygiene': return '<h2>Vệ sinh và chén bát</h2><table class="info">' + dRow('Vệ sinh tiệm', Math.round(S.hygiene) + '/100') + dRow('Chén bẩn', S.ware.dirty) + dRow('Chén sạch', Game.cleanWare(S) + '/' + S.ware.total)
      + dRow('Nước rửa chén', Game.have(S, 'nuoc_rua_chen')) + dRow('Nước lau sàn', Game.have(S, 'nuoc_lau')) + '</table><div class="row"><button class="btn leaf" data-act="wash">Rửa chén bát</button><button class="btn" data-act="mop">Lau dọn tiệm (+' + CONFIG.hygiene.mopGain + ')</button></div>' + dClose;
  }
  return '';
}

const DETAIL_HANDLERS = { detail: d => { UI.modal = { type: 'detail', kind: d.kind, id: d.id }; } };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.modal && UI.modal.type === 'detail') { UI.modal = null; render(); } });
