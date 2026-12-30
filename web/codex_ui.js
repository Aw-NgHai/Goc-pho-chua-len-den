'use strict';
/* ===== SỔ TAY: xem ảnh và mô tả chi tiết của món ăn, nguyên liệu, khách, khung cảnh ===== */
/* độ thân thiết: tên mức, thanh tiến độ, các đoạn mô tả đã mở */
function bondHtml(g) {
  if (!g) return '';
  const lv = CONFIG.bond.levels, p = Game.bondPts(S, g.id), L = Game.bondLevel(S, g.id), nx = lv[L + 1];
  const pct = nx ? Math.round((p - lv[L][1]) / (nx[1] - lv[L][1]) * 100) : 100;
  let h = '<h3>Độ thân thiết</h3><div class="bondbar"><div class="row between"><b>' + esc(lv[L][0]) + '</b><span>' + (nx ? p + '/' + nx[1] + ' để lên "' + esc(nx[0]) + '"' : p + ' điểm, đã đạt mức cao nhất') + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
  const notes = lv.slice(1).map((l, k) => { const n = (g.notes || {})[k + 1]; if (!n) return ''; return k + 1 <= L ? '<p class="bondnote"><b>' + esc(l[0]) + '.</b> ' + esc(T(n)) + '</p>' : '<p class="bondnote lock"><b>' + esc(l[0]) + '.</b> ??? (mở khi đạt mức này)</p>'; }).join('');
  return h + notes;
}
const CX_TABS = [['recipe', 'Món ăn'], ['item', 'Nguyên liệu'], ['guest', 'Khách'], ['place', 'Khung cảnh']];

function defaultDesc(slot) {
  const i = slot.indexOf(':'), k = i < 0 ? slot : slot.slice(0, i), id = i < 0 ? '' : slot.slice(i + 1);
  const src = { recipe: RECIPES, item: ITEMS, guest: GUESTS, room: ROOMS, season: SEASONS, weather: WEATHER }[k];
  if (k === 'pond') return POND_DESC;
  const o = src && src.find(x => x.id === id);
  return o ? o.desc || '' : '';
}
const descText = slot => T(Workshop.desc(slot, defaultDesc(slot))) || 'Chưa có mô tả.';
const shortText = s => s.length > 90 ? s.slice(0, 88).trim() + '...' : s;

function cxEntries(tab) {
  if (tab === 'recipe') return RECIPES.map(r => {
    const known = S.known.includes(r.id);
    return { kind: 'recipe', id: r.id, slot: 'recipe:' + r.id, name: known ? r.name : '???', img: known ? imgFor('recipe:' + r.id, r.img) : null, locked: !known, text: known ? descText('recipe:' + r.id) : 'Chưa học món này.' };
  });
  if (tab === 'item') return ITEMS.map(i => {
    const lk = !itemShown(i);
    return { kind: 'item', id: i.id, slot: 'item:' + i.id, name: lk ? '???' : i.name, img: lk ? null : imgFor('item:' + i.id), locked: lk, text: lk ? 'Chưa tìm thấy nguyên liệu này.' : descText('item:' + i.id) };
  });
  if (tab === 'guest') return GUESTS.map(g => {
    const met = !!S.guestsDone[g.id];
    return { kind: 'guest', id: g.id, slot: 'guest:' + g.id, name: met ? g.name : (g.alias || '???'), img: met ? imgFor('guest:' + g.id, g.img) : null, locked: !met, text: met ? descText('guest:' + g.id) : 'Chưa gặp vị khách này.' };
  });
  return ROOMS.map(r => ({ kind: 'room', id: r.id, slot: 'room:' + r.id, name: r.name, img: imgFor('room:' + r.id, r.img), text: descText('room:' + r.id) }))
    .concat([{ kind: 'pond', id: 'pond', slot: 'pond', name: 'Ao câu', img: imgFor('pond'), text: descText('pond') }])
    .concat(WEATHER.map(w => ({ kind: 'weather', id: w.id, slot: 'weather:' + w.id, name: 'Thời tiết: ' + w.name, img: weatherAny(w.id), text: descText('weather:' + w.id) })))
    .concat(SEASONS.map(s => ({ kind: 'season', id: s.id, slot: 'season:' + s.id, name: 'Cảnh mùa ' + s.name, img: Workshop.img('scene:' + s.id + '_all_sang') || sceneAny(s.id), text: descText('season:' + s.id) })));
}
function weatherAny(w) {
  for (const se of SEASONS) for (const t of TIMES) { const u = Workshop.img('scene:' + se.id + '_' + w + '_' + t[0]); if (u) return u; }
  return null;
}
/* một ảnh cảnh bất kỳ của mùa, để làm ảnh đại diện */
function sceneAny(se) {
  for (const w of ['all'].concat(WEATHER.map(x => x.id))) for (const t of TIMES) { const u = Workshop.img('scene:' + se + '_' + w + '_' + t[0]); if (u) return u; }
  return null;
}

function panelCodex() {
  const tab = UI.codex, list = cxEntries(tab);
  const sub = '<div class="subtabs" role="tablist">' + CX_TABS.map(([id, n]) => '<button class="btn small ' + (tab === id ? 'coral' : 'ghost') + '" role="tab" aria-selected="' + (tab === id) + '" data-act="cxtab" data-id="' + id + '">' + n + '</button>').join('') + '</div>';
  const cards = list.map(e => '<div class="card click' + (e.locked ? ' locked' : '') + '" data-act="cxopen" data-kind="' + e.kind + '" data-id="' + e.id + '">'
    + (e.img ? pic(e.img, e.name) : '<div class="ph">' + (e.locked ? 'Chưa mở' : 'Chỗ cho ảnh') + '</div>') + '<h3>' + esc(e.name) + '</h3><p>' + esc(shortText(e.text)) + '</p></div>').join('');
  return '<section class="panel"><h2>Sổ tay</h2><p class="lead">Bấm vào một mục để xem ảnh to và mô tả đầy đủ.</p>' + sub
    + '<div class="grid">' + (cards || '<div class="card"><p class="empty">Chưa có gì.</p></div>') + '</div></section>';
}

/* ---------- cửa sổ chi tiết của Sổ tay (vẽ bằng khung dialog của detail_ui.js) ---------- */
function codexDetail(key) {
  const [kind, id] = key.split('|');
  const e = cxEntries(kind === 'room' || kind === 'pond' || kind === 'season' || kind === 'weather' ? 'place' : kind).find(x => x.kind === kind && x.id === id);
  if (!e) return '';
  const head = '<h2>' + esc(e.name) + '</h2>' + (e.img ? dPic(e.img, e.name) : '<div class="ph big">' + (e.locked ? 'Chưa mở' : 'Chỗ cho ảnh<br>' + esc(e.name)) + '</div>');
  const desc = '<p class="lead2">' + esc(e.text) + '</p>';
  let facts = '';
  if (kind === 'recipe' && !e.locked) {
    const r = by(RECIPES, id);
    facts = '<div class="row"><span class="tag ' + (r.warm > 0 ? 'no' : 'in') + '">' + (r.warm > 0 ? 'món nóng' : 'món mát') + '</span>' + SEASONS.map(s => '<span class="tag ' + (r.seasons.includes(s.id) ? 'ok' : '') + '">' + s.name + '</span>').join('') + '</div>'
      + '<table class="info">' + dRow('Nguyên liệu', Object.keys(r.needs).map(k => esc(itemName(k)) + ' ×' + r.needs[k]).join(', ')) + dRow('Giá bán', r.price + ' ' + U + '/phần') + '</table>';
  } else if (kind === 'recipe') {
    const r = by(RECIPES, id); facts = '<table class="info">' + dRow('Cách mở khóa', esc(r.how || '')) + '</table>';
  } else if (kind === 'item' && !e.locked) {
    const it = by(ITEMS, id), used = recipesUsing(id);
    facts = '<table class="info">' + dRow('Nguồn', srcName[it.source] || it.source) + (it.price ? dRow('Giá mua', it.price + ' ' + U) : '') + (it.sell ? dRow('Giá bán lại', it.sell + ' ' + U) : '')
      + dRow('Đang có', Game.have(S, id)) + dRow('Dùng cho món', used.length ? used.map(esc).join(', ') : 'chưa món nào') + '</table>';
  } else if (kind === 'guest' && !e.locked) {
    const g = by(GUESTS, id), fav = g && g.fav && by(RECIPES, g.fav);
    facts = '<table class="info">' + (g && g.age ? dRow('Tuổi', esc(g.age)) : '') + (g && g.job ? dRow('Nghề nghiệp', esc(g.job)) : '')
      + (g && g.traits ? dRow('Tính cách, sở thích', esc(T(g.traits))) : '') + (fav ? dRow('Món yêu thích', esc(fav.name)) : '') + dRow('Đã gặp', 'Rồi') + '</table>' + bondHtml(g);
  } else if (kind === 'room') {
    const r = by(ROOMS, id); facts = '<table class="info">' + dRow('Mở khóa', esc(r.unlock)) + dRow('Tình trạng', Game.roomDone(S, id) ? 'Đã dọn xong' : (S.rooms[id] || 0) + '/' + r.steps + ' lần dọn') + '</table>';
  } else if (kind === 'weather') {
    const w = by(WEATHER, id), seas = SEASONS.filter(se => (WEATHER_BY_SEASON[se.id] || {})[id] > 0).map(se => se.name), tp = TEMP.weather[id] || 0;
    const cells = [];
    SEASONS.forEach(se => TIMES.forEach(t => { const u = Workshop.img('scene:' + se.id + '_' + id + '_' + t[0]); if (u) cells.push('<figure><img class="cx-scene" src="' + esc(u) + '" alt=""><figcaption>' + se.name + ' · ' + t[1] + '</figcaption></figure>'); }));
    facts = '<table class="info">' + dRow('Lượng khách', w.customers >= 1.1 ? 'đông' : w.customers >= 0.8 ? 'bình thường' : 'vắng') + dRow('Mưa', w.rain ? 'Có, không câu cá được, vườn lớn nhanh hơn' : 'Không')
      + dRow('Nhiệt độ', (tp > 0 ? '+' : '') + tp + '°C so với mức nền của mùa') + dRow('Hay gặp vào mùa', seas.length ? seas.join(', ') : 'chưa mùa nào') + '</table>'
      + (cells.length ? '<h3>Ảnh cảnh khi trời như vậy</h3><div class="cx-scenes">' + cells.join('') + '</div>' : '<p class="empty">Chưa có ảnh cảnh nào cho thời tiết này. Tải ảnh ở Xưởng, tab Khung cảnh nền.</p>');
  } else if (kind === 'season') {
    const cells = [];
    ['all'].concat(WEATHER.map(x => x.id)).forEach(w => TIMES.forEach(t => {
      const u = Workshop.img('scene:' + id + '_' + w + '_' + t[0]);
      if (u) cells.push('<figure><img class="cx-scene" src="' + esc(u) + '" alt=""><figcaption>' + (w === 'all' ? 'Mọi thời tiết' : esc(by(WEATHER, w).name)) + ' · ' + t[1] + '</figcaption></figure>');
    }));
    facts = cells.length ? '<h3>Các ảnh cảnh của mùa</h3><div class="cx-scenes">' + cells.join('') + '</div>' : '<p class="empty">Chưa có ảnh cảnh nào cho mùa này. Tải ảnh trong tab Xưởng, hoặc chép file vào images/canh_nen/.</p>';
  }
  return head + desc + facts + dClose;
}

const CODEX_HANDLERS = {
  cxtab: d => { UI.codex = d.id; },
  cxopen: d => { UI.modal = { type: 'detail', kind: 'cx', id: d.kind + '|' + d.id }; }
};
