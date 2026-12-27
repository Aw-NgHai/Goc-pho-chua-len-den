'use strict';
/* ===== TAB NHẬT KÝ: xem lại theo ngày, mùa, năm =====
   Mỗi ngày có một thẻ tóm tắt (thời tiết, khách, thu chi, món bán chạy) và danh sách việc đã làm. */
const J_VIEWS = [['day', 'Theo ngày'], ['season', 'Theo mùa'], ['year', 'Theo năm']];
const jOpen = (key, def) => (UI.jopen[key] === undefined ? def : UI.jopen[key]);
const money = n => n + ' ' + U;
const topDishes = (sold, n) => Object.keys(sold).filter(k => Game.recipe(k)).sort((a, b) => sold[b] - sold[a]).slice(0, n).map(k => Game.recipe(k).name + ' ×' + sold[k]);

/* dữ liệu một ngày: ngày đã qua lấy từ bản ghi, ngày hôm nay lấy trực tiếp */
function jDay(d) {
  if (d === S.day) { const t = S.today; return { live: true, w: S.weather, tp: S.temp, hyg: Math.round(S.hygiene), mood: S.mood, rep: S.rep, m0: t.m0, m1: S.money, served: t.served, left: t.left, income: t.income, sold: t.sold, spent: t.spent, sales: t.sales }; }
  return S.days[d] || null;
}
const jSeason = d => Game.seasonForDay(d);

function jSummary(x) {
  if (!x) return '<p class="empty2">Ngày này không có bản tóm tắt.</p>';
  const w = by(WEATHER, x.w), top = topDishes(x.sold || {}, 3), delta = x.m1 - x.m0;
  return '<div class="jsum">' + (w ? '<span class="tag in">' + esc(w.name) + ', ' + x.tp + '°C</span>' : '')
    + '<span class="tag ok">Phục vụ ' + x.served + ' khách</span>' + (x.left ? '<span class="tag no">' + x.left + ' khách bỏ về</span>' : '')
    + '<span class="tag">Thu quán ' + money(x.income) + '</span>' + (x.sales ? '<span class="tag">Bán lẻ ' + money(x.sales) + '</span>' : '') + (x.spent ? '<span class="tag">Chi ' + money(x.spent) + '</span>' : '')
    + '<span class="tag ' + (delta >= 0 ? 'ok' : 'no') + '">Tiền ' + x.m0 + ' → ' + x.m1 + ' (' + (delta >= 0 ? '+' : '') + delta + ')</span>'
    + '<span class="tag">Chữa lành ' + x.mood + '</span><span class="tag">Vệ sinh ' + x.hyg + '</span><span class="tag">Danh tiếng ' + x.rep + '</span>'
    + (top.length ? '<span class="tag">Bán chạy: ' + esc(top.join(', ')) + '</span>' : '') + '</div>';
}

function jDayBlock(d, byDay) {
  const key = 'd' + d, x = jDay(d), se = jSeason(d), ents = byDay[d] || [];
  return '<details class="jday" data-jk="' + key + '"' + (jOpen(key, d === S.day) ? ' open' : '') + '><summary><b>Ngày ' + d + '</b> · ' + Game.weekdayOf(d) + (x && x.served ? ' · ' + x.served + ' khách, thu ' + money(x.income) : '') + (d === S.day ? ' · hôm nay' : '') + '</summary>'
    + jSummary(x) + (ents.length ? '<ul class="jlog">' + ents.map(e => '<li>' + esc(T(e.t)) + '</li>').join('') + '</ul>' : '<p class="empty2">Không có việc nào được ghi.</p>') + '</details>';
}

/* gom số liệu của nhiều ngày */
function jAgg(days) {
  const a = { n: 0, served: 0, left: 0, income: 0, spent: 0, sales: 0, sold: {}, m0: null, m1: null, mood: null };
  days.forEach(d => {
    const x = jDay(d); if (!x) return;
    a.n++; a.served += x.served; a.left += x.left; a.income += x.income; a.spent += x.spent; a.sales += x.sales;
    Object.keys(x.sold || {}).forEach(k => { a.sold[k] = (a.sold[k] || 0) + x.sold[k]; });
    if (a.m0 === null) a.m0 = x.m0; a.m1 = x.m1; a.mood = x.mood;
  });
  return a;
}
function jAggHtml(a) {
  if (!a.n) return '<p class="empty2">Chưa có số liệu.</p>';
  const top = topDishes(a.sold, 3);
  return '<div class="jsum"><span class="tag">' + a.n + ' ngày</span><span class="tag ok">Phục vụ ' + a.served + ' khách</span>' + (a.left ? '<span class="tag no">' + a.left + ' khách bỏ về</span>' : '')
    + '<span class="tag">Thu quán ' + money(a.income) + '</span>' + (a.sales ? '<span class="tag">Bán lẻ ' + money(a.sales) + '</span>' : '') + (a.spent ? '<span class="tag">Chi ' + money(a.spent) + '</span>' : '')
    + '<span class="tag">Tiền ' + a.m0 + ' → ' + a.m1 + '</span><span class="tag">Chữa lành cuối kỳ ' + a.mood + '</span>' + (top.length ? '<span class="tag">Bán chạy: ' + esc(top.join(', ')) + '</span>' : '') + '</div>';
}
/* nhóm các ngày theo mùa (mùa thứ n) hoặc năm */
function jGroups(kind) {
  const g = {}, order = [];
  for (let d = S.day; d >= 1; d--) {
    const k = kind === 'year' ? Game.yearOf(d) : Game.seasonNo(d);
    if (!g[k]) { g[k] = []; order.push(k); }
    g[k].push(d);
  }
  return order.map(k => ({ k, days: g[k].slice().reverse() }));
}

function panelJournal() {
  const v = UI.jv, byDay = {};
  S.journal.forEach(e => { (byDay[e.d] = byDay[e.d] || []).push(e); });
  const sub = '<div class="subtabs" role="tablist">' + J_VIEWS.map(([id, n]) => '<button class="btn small ' + (v === id ? 'coral' : 'ghost') + '" role="tab" aria-selected="' + (v === id) + '" data-act="jview" data-id="' + id + '">' + n + '</button>').join('') + '</div>';
  let body = '';
  if (v === 'day') {
    const from = Math.max(1, S.day - UI.jshow + 1); let lastGroup = '';
    for (let d = S.day; d >= from; d--) {
      const se = jSeason(d), grp = 'Năm ' + Game.yearOf(d) + ' · ' + se.name + ' (mùa ' + (Game.seasonNo(d) + 1) + ')';
      if (grp !== lastGroup) { body += '<h3 class="jhead">' + esc(grp) + '</h3>'; lastGroup = grp; }
      body += jDayBlock(d, byDay);
    }
    if (from > 1) body += '<button class="btn small" data-act="jmore">Xem thêm ngày cũ hơn (còn ' + (from - 1) + ' ngày)</button>';
  } else if (v === 'season') {
    body = jGroups('season').map(({ k, days }) => {
      const key = 's' + k, se = jSeason(days[0]);
      return '<details class="jday" data-jk="' + key + '"' + (jOpen(key, k === Game.seasonNo(S.day)) ? ' open' : '') + '><summary><b>Năm ' + Game.yearOf(days[0]) + ' · ' + esc(se.name) + '</b> · ngày ' + days[0] + ' đến ' + days[days.length - 1] + (k === Game.seasonNo(S.day) ? ' · đang diễn ra' : '') + '</summary>'
        + jAggHtml(jAgg(days)) + '</details>';
    }).join('');
  } else {
    body = jGroups('year').map(({ k, days }) => {
      const key = 'y' + k, seasons = jGroups('season').filter(s => Game.yearOf(s.days[0]) === k);
      return '<details class="jday" data-jk="' + key + '"' + (jOpen(key, k === Game.yearOf(S.day)) ? ' open' : '') + '><summary><b>Năm ' + k + '</b> · ngày ' + days[0] + ' đến ' + days[days.length - 1] + (k === Game.yearOf(S.day) ? ' · đang diễn ra' : '') + '</summary>'
        + jAggHtml(jAgg(days)) + '<h4>Từng mùa trong năm</h4>' + seasons.map(s => '<div class="jsea"><b>' + esc(jSeason(s.days[0]).name) + '</b> (ngày ' + s.days[0] + ' đến ' + s.days[s.days.length - 1] + ')' + jAggHtml(jAgg(s.days)) + '</div>').join('') + '</details>';
    }).join('');
  }
  return '<section class="panel"><h2>Nhật ký</h2><p class="lead">Xem lại mọi việc đã làm. Một năm có ' + SEASONS.length + ' mùa, một mùa ' + CONFIG.daysPerSeason + ' ngày. Bản tóm tắt chỉ có từ khi bản game này bắt đầu ghi lại.</p>' + sub + body + '</section>';
}

const JOURNAL_HANDLERS = {
  jview: d => { UI.jv = d.id; },
  jmore: () => { UI.jshow += 14; }
};
