'use strict';
/* ===== LOGIC GAME (không đụng tới giao diện) =====
   Một ngày: 0 Chuẩn bị -> 1 Phục vụ (simulation, tự chạy theo nửa giờ) -> 2 Dọn dẹp -> ngủ. */
const Game = (() => {
  const rnd = n => Math.floor(Math.random() * n);
  const by = (arr, id) => arr.find(x => x.id === id);
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const item = id => by(ITEMS, id);
  const recipe = id => by(RECIPES, id);
  const room = id => by(ROOMS, id);
  const weatherInfo = id => by(WEATHER, id) || WEATHER[0];

  const seasonForDay = d => SEASONS[(Math.floor((d - 1) / CONFIG.daysPerSeason) + CONFIG.startSeason) % SEASONS.length];
  const season = s => seasonForDay(s.day);
  const dayInSeason = s => (s.day - 1) % CONFIG.daysPerSeason + 1;

  function rollWeather(seasonId) {
    const w = WEATHER_BY_SEASON[seasonId]; const keys = Object.keys(w); if (!keys.length) return WEATHER[0].id;
    let r = rnd(keys.reduce((a, k) => a + w[k], 0));
    for (const k of keys) { if (r < w[k]) return k; r -= w[k]; }
    return keys[0];
  }

  const rollTemp = (seasonId, wid) => TEMP.base[seasonId] + (TEMP.weather[wid] || 0) + rnd(2 * TEMP.swing + 1) - TEMP.swing;


  /* ===== CỐT TRUYỆN: sự kiện mở khóa món và nguyên liệu ===== */
  const rewardIds = (kind, id) => STORY.filter(e => e.reward && (e.reward[kind] || []).includes(id));
  const gated = (s, kind, id) => { const ev = rewardIds(kind, id); return ev.length > 0 && !ev.some(e => s.storyDone[e.id]); };
  const recipeGated = (s, id) => gated(s, 'recipes', id);
  const itemLocked = (s, id) => gated(s, 'items', id);
  /* một sự kiện = các câu thoại nối nhau (nodes); sự kiện cũ chỉ có đoạn văn thì coi như một câu kể */
  const evFlow = e => (e && e.nodes && Object.keys(e.nodes).length)
    ? { start: e.nodes[e.start] ? e.start : Object.keys(e.nodes)[0], nodes: e.nodes }
    : { start: 'n1', nodes: { n1: { who: '', text: (e && e.text) || '', choices: [] } } };
  /* ===== THÀNH TỰU VÀ MỤC TIÊU MÙA ===== */
  const cntOf = (s, k) => (s.cnt && s.cnt[k]) || 0;
  const bump = (s, k, n) => { if (!s.cnt) s.cnt = {}; s.cnt[k] = cntOf(s, k) + (n === undefined ? 1 : n); };
  const CUM = {
    served: s => s.served || 0, income: s => cntOf(s, 'income'), cook: s => cntOf(s, 'cook'), fish: s => cntOf(s, 'fish'), harvest: s => cntOf(s, 'harvest'), plant: s => cntOf(s, 'plant'),
    rep: s => s.rep, mood: s => s.mood, day: s => s.day, ups: s => Object.keys(s.up || {}).length, recipes: s => s.known.length, guests: s => Object.keys(s.guestsDone || {}).length,
    bondlv: s => GUESTS.reduce((m, g) => Math.max(m, bondLevel(s, g.id)), 0), album: s => (s.album || []).length
  };
  const BASE_KEYS = ['served', 'income', 'cook', 'fish', 'harvest', 'plant'];
  const snapBase = s => { s.sbase = { no: seasonNo(s.day) }; BASE_KEYS.forEach(k => { s.sbase[k] = CUM[k](s); }); };
  const achVal = (s, a) => { const f = CUM[a.metric]; if (!f) return 0; return a.kind === 'goal' ? f(s) - ((s.sbase || {})[a.metric] || 0) : f(s); };
  const goalActive = (s, a) => a.kind === 'goal' && (a.se === 'all' || !a.se || a.se === season(s).id);
  const goalKey = (s, a) => seasonNo(s.day) + ':' + a.id;
  const achDone = (s, a) => a.kind === 'goal' ? !!(s.goalDone && s.goalDone[goalKey(s, a)]) : !!(s.ach && s.ach[a.id]);
  /* xét mọi thành tựu và mục tiêu mùa, cái nào đạt thì tặng thưởng một lần; trả về danh sách thông báo */
  function checkAch(s) {
    if (!s.ach) s.ach = {}; if (!s.goalDone) s.goalDone = {};
    if (!s.sbase) snapBase(s);
    const msgs = [];
    ACHS.forEach(a => {
      if (a.kind === 'goal' && !goalActive(s, a)) return;
      if (achDone(s, a) || !(+a.target > 0) || achVal(s, a) < +a.target) return;
      if (a.kind === 'goal') s.goalDone[goalKey(s, a)] = s.day; else s.ach[a.id] = s.day;
      const r = a.reward || [], parts = [];
      if (+(a.reward || {}).money) { s.money += +a.reward.money; parts.push('+' + a.reward.money + ' ' + CONFIG.unit); }
      if (+(a.reward || {}).mood) { gain(s, +a.reward.mood); parts.push('chữa lành +' + a.reward.mood); }
      const m = (a.kind === 'goal' ? 'Xong mục tiêu mùa: ' : 'Thành tựu: ') + a.name + (parts.length ? ' (' + parts.join(', ') + ')' : '') + '.';
      log(s, m); msgs.push(m);
    });
    return msgs;
  }

  /* ===== NÂNG CẤP QUÁN ===== */
  const upFx = s => {
    const r = { cust: 0, price: 0, mood: 0, ware: 0, hyg: 0 };
    UPGRADES.forEach(u => { if (s.up && s.up[u.id]) Object.keys(r).forEach(k => { r[k] += +((u.fx || {})[k]) || 0; }); });
    r.hyg = Math.min(80, r.hyg); return r;
  };
  const upLocked = (s, u) => {
    if (+u.rep > 0 && s.rep < +u.rep) return 'Cần danh tiếng ' + u.rep + ' (hiện ' + s.rep + ').';
    if (u.story) { const e = by(STORY, u.story); if (!s.storyDone[u.story]) return 'Cần xảy ra sự kiện "' + (e ? e.title : u.story) + '" trước.'; }
    return '';
  };
  function buyUpgrade(s, id) {
    const u = by(UPGRADES, id); if (!u) return fail('Không có nâng cấp này.');
    if (!s.up) s.up = {};
    if (!s.cnt) s.cnt = {};
    if (!s.ach) s.ach = {};
    if (!s.goalDone) s.goalDone = {};
    if (!s.sbase) snapBase(s);
    if (!s.tut) s.tut = (s.day > 1 || s.served > 0) ? { hide: true } : {};   // save cũ đã chơi thì không ép hiện hướng dẫn
    if (s.up[id]) return fail('Đã có nâng cấp này rồi.');
    const why = upLocked(s, u); if (why) return fail(why);
    if (s.money < u.price) return fail('Không đủ tiền (cần ' + u.price + ' ' + CONFIG.unit + ').');
    s.money -= u.price; s.today.spent += u.price; s.up[id] = s.day;
    if (+(u.fx || {}).ware > 0) s.ware.total += +u.fx.ware;
    const m = 'Mua nâng cấp "' + u.name + '" (-' + u.price + ' ' + CONFIG.unit + ').'; log(s, m); return ok(m);
  }

  /* ===== ĐỘ THÂN THIẾT với khách quen ===== */
  const bondPts = (s, id) => (s.bond && s.bond[id]) || 0;
  const bondLevel = (s, id) => { const p = bondPts(s, id); let l = 0; CONFIG.bond.levels.forEach((x, i) => { if (p >= x[1]) l = i; }); return l; };
  function addBond(s, id, n) {
    const g = by(GUESTS, id); if (!g || !n) return [];
    if (!s.bond) s.bond = {}; if (!s.bondGot) s.bondGot = {};
    const before = bondLevel(s, id); s.bond[id] = Math.max(0, bondPts(s, id) + Math.round(n));
    const after = bondLevel(s, id), msgs = [];
    for (let L = before + 1; L <= after; L++) {
      if (s.bondGot[id + ':' + L]) continue; s.bondGot[id + ':' + L] = true;
      let m = g.name + ' giờ là "' + CONFIG.bond.levels[L][0] + '" với bạn.';
      const gf = (g.gifts || {})[L] || {}, parts = [];
      if (+gf.money) { s.money += +gf.money; parts.push(gf.money + ' ' + CONFIG.unit); }
      if (gf.recipe && by(RECIPES, gf.recipe) && !s.known.includes(gf.recipe)) { s.known.push(gf.recipe); parts.push('công thức ' + by(RECIPES, gf.recipe).name); }
      if (gf.item && by(ITEMS, gf.item)) { if (!s.unlockedItems.includes(gf.item)) s.unlockedItems.push(gf.item); s.inv[gf.item] = (s.inv[gf.item] || 0) + CONFIG.bond.giftQty; parts.push(by(ITEMS, gf.item).name + ' ×' + CONFIG.bond.giftQty); }
      if (parts.length) m += ' Quà: ' + parts.join(', ') + '.';
      msgs.push(m); log(s, m);
    }
    return msgs;
  }
  const picked = (s, id, f) => !f || ((s.picks && s.picks[id]) || []).includes(f);
  const condOk = (s, c) => {
    switch (c.t) {
      case 'day': return s.day >= +c.v;
      case 'room': return !!by(ROOMS, c.v) && (s.rooms[c.v] || 0) >= by(ROOMS, c.v).steps;
      case 'guest': return !!s.guestsDone[c.v] && (!c.f || s.guestsDone[c.v] === c.f);
      case 'bond': return !!s.guestsDone[c.v] && bondLevel(s, c.v) >= (+c.f || 1);
      case 'mood': return s.mood >= +c.v;
      case 'rep': return s.rep >= +c.v;
      case 'served': return (s.served || 0) >= +c.v;
      case 'story': return !!s.storyDone[c.v] && picked(s, c.v, c.f);
      default: return false;
    }
  };
  function fireStory(s, e) {
    s.storyDone[e.id] = s.day;
    const r = e.reward || {};
    (r.recipes || []).forEach(id => { if (by(RECIPES, id) && !s.known.includes(id)) s.known.push(id); });
    (r.items || []).forEach(id => { if (by(ITEMS, id) && !s.unlockedItems.includes(id)) s.unlockedItems.push(id); });
    if (r.mood) gain(s, +r.mood);
    if (r.money) s.money += +r.money;
    log(s, 'Sự kiện: ' + e.title + '.');
    s.storyQueue.push(e.id);
  }
  /* kiểm tra các sự kiện chưa xảy ra. ph = thời điểm đang xét: 'any' (ngay khi đủ điều kiện), 'start' (đầu ngày), 'service' (giữa lúc phục vụ), 'end' (cuối ngày).
     Sự kiện thuộc "ngay khi đủ điều kiện" luôn được xét; sự kiện thuộc thời điểm khác chỉ xảy ra khi tới đúng thời điểm đó. */
  function checkStory(s, ph) {
    const fired = []; let again = true;
    while (again) {
      again = false;
      STORY.forEach(e => {
        if (s.storyDone[e.id]) return;
        const tm = e.time || 'any';
        if (tm !== 'any' && tm !== ph) return;
        if (!(e.when || []).every(c => condOk(s, c))) return;
        fireStory(s, e); fired.push(e); again = true;
      });
    }
    return fired;
  }
  /* xong một sự kiện: áp các lựa chọn đã bấm, ghi nhớ lựa chọn, đánh dấu đã gặp khách. Trả về danh sách điều người chơi nhận được. */
  function finishEvent(s, e, picks, endKey) {
    const sum = [], r = e.reward || {}, flags = [];
    (r.recipes || []).forEach(id => { const x = by(RECIPES, id); if (x) sum.push('Học được món: ' + x.name); });
    (r.items || []).forEach(id => { const x = by(ITEMS, id); if (x) sum.push('Có thêm nguyên liệu: ' + x.name); });
    if (r.mood) sum.push('Chữa lành ' + (r.mood > 0 ? '+' : '') + r.mood);
    if (r.money) sum.push('Tiền ' + (r.money > 0 ? '+' : '') + r.money + ' ' + CONFIG.unit);
    (picks || []).forEach(fx => {
      if (!fx) return;
      const had = fx.unlock && s.known.includes(fx.unlock);
      applyFx(s, fx);
      if (fx.unlock && by(RECIPES, fx.unlock) && !had) sum.push('Học được món: ' + by(RECIPES, fx.unlock).name);
      if (fx.mood) sum.push('Chữa lành ' + (fx.mood > 0 ? '+' : '') + fx.mood);
      if (fx.money) sum.push('Tiền ' + (fx.money > 0 ? '+' : '') + fx.money + ' ' + CONFIG.unit);
      if (fx.rep) sum.push('Danh tiếng ' + (fx.rep > 0 ? '+' : '') + fx.rep);
      if (fx.bondG && +fx.bondN) { const bg = by(GUESTS, fx.bondG); if (bg) { sum.push('Thân thiết với ' + bg.name + ' ' + (fx.bondN > 0 ? '+' : '') + fx.bondN); addBond(s, fx.bondG, +fx.bondN).forEach(m => sum.push(m)); } }
      if (fx.flag) flags.push(fx.flag);
    });
    s.picks[e.id] = flags;
    if (!s.album) s.album = [];
    if (endKey && !s.album.some(a => a.e === e.id && a.k === endKey)) s.album.push({ e: e.id, k: endKey, d: s.day });
    const flow = evFlow(e), met = new Set(); if (e.guest) met.add(e.guest);
    Object.keys(flow.nodes).forEach(k => { const w = flow.nodes[k].who; if (w && w !== 'nv' && by(GUESTS, w)) met.add(w); });
    met.forEach(id => { s.guestsDone[id] = flags.length ? flags[flags.length - 1] : (s.guestsDone[id] || true); });
    checkStory(s, 'any');
    return sum;
  }

  const freshToday = s => ({ m0: s.money, served: 0, left: 0, income: 0, sold: {}, spent: 0, sales: 0 });
  /* nhật ký xem lại: năm = 4 mùa; mùa thứ n tính từ ngày 1 */
  const seasonNo = d => Math.floor((d - 1) / CONFIG.daysPerSeason);
  const yearOf = d => Math.floor((seasonNo(d) + CONFIG.startSeason) / SEASONS.length) + 1;
  function newState() {
    const s = {
      v: 2, day: 1, phase: 0, money: CONFIG.startMoney, mood: CONFIG.startMood, rep: 0,
      hygiene: CONFIG.startHygiene, ware: { total: CONFIG.startWare, dirty: 0 },
      inv: Object.assign({}, START_INV), portions: {}, rooms: {},
      plots: Array(CONFIG.plots).fill(null), coopFed: false, coopClean: false, coopStreak: 0, q: {}, pq: {}, fishToday: 0, restedToday: false,
      orders: [], known: START_RECIPES.slice(), flags: {}, guestsDone: {}, bond: {}, bondGot: {}, up: {}, tut: {}, cnt: {}, ach: {}, goalDone: {}, sbase: null,
      servedToday: false, sim: null, ended: false, introSeen: false,
      weather: null, forecast: null, temp: 0, forecastTemp: 0,
      name: '', album: [], log: [], storyDone: {}, picks: {}, storyQueue: [], unlockedItems: [], served: 0, journal: [], days: {}, today: null
    };
    s.today = freshToday(s);
    s.known = s.known.filter(id => !recipeGated(s, id));
    s.weather = rollWeather(season(s).id);
    s.forecast = rollWeather(seasonForDay(2).id);
    s.temp = rollTemp(season(s).id, s.weather); s.forecastTemp = rollTemp(seasonForDay(2).id, s.forecast);
    return s;
  }

  const roomDone = (s, id) => (s.rooms[id] || 0) >= room(id).steps;
  const have = (s, id) => s.inv[id] || 0;
  /* chất lượng nguyên liệu: s.q[id] = [số đơn vị ngon, số đơn vị tuyệt hảo] nằm trong tổng s.inv[id] */
  const qOf = (s, id) => { const q = (s.q && s.q[id]) || [0, 0]; return [Math.min(q[0] || 0, have(s, id)), q[1] || 0]; };
  function addQ(s, id, n, tier) {
    s.inv[id] = have(s, id) + n;
    if (tier > 0) { if (!s.q) s.q = {}; const q = s.q[id] || (s.q[id] = [0, 0]); q[tier - 1] += n; }
  }
  function takeQ(s, id, n) {   // lấy bậc cao trước; trả về tổng điểm bậc
    if (!s.q) s.q = {}; const q = s.q[id] || (s.q[id] = [0, 0]); let pts = 0, left = n;
    const t2 = Math.min(q[1], left); q[1] -= t2; left -= t2; pts += t2 * 2;
    const t1 = Math.min(q[0], left); q[0] -= t1; left -= t1; pts += t1;
    s.inv[id] = have(s, id) - n; return pts;
  }
  function trimQ(s, id) { const q = s.q && s.q[id]; if (!q) return; let h = have(s, id); q[1] = Math.min(q[1], h); h -= q[1]; q[0] = Math.min(q[0], h); }
  const cleanWare = s => s.ware.total - s.ware.dirty;
  const nm = s => s.name || DEFAULT_NAME;
  const log = (s, m) => { s.log.push(m); if (s.log.length > 40) s.log.shift(); s.journal.push({ d: s.day, t: m }); if (s.journal.length > 4000) s.journal.splice(0, s.journal.length - 4000); };
  const fail = msg => ({ ok: false, msg });
  const ok = msg => ({ ok: true, msg });
  const menu = s => RECIPES.filter(r => s.known.includes(r.id) && r.seasons.includes(season(s).id));
  const gain = (s, n) => { s.mood = clamp(s.mood + n); if (s.mood >= 100) s.ended = true; };

  /* nhiệt độ trong ngày -> độ lạnh (-1 nóng ... +1 lạnh); 21°C là mức dễ chịu */
  const tempScore = s => clamp((21 - s.temp) / 9, -1, 1);
  const weekday = s => WEEKDAYS[(CONFIG.startWeekday + s.day - 1) % 7];
  const weekdayOf = d => WEEKDAYS[(CONFIG.startWeekday + d - 1) % 7];
  const tempNow = s => s.temp + TEMP.timeOffset[timeOfDay(s)];
  const clockLabel = s => (s.phase === 0 ? 'Sáng' : s.phase === 1 ? clock(s.sim ? s.sim.step : 0) : 'Đêm');
  /* đặt tên nhân vật lúc đầu game (bắt buộc, không đổi sau đó) */
  function setName(s, raw) {
    const name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) return fail('Hãy nhập tên nhân vật.');
    if (s.name) return fail('Đã đặt tên rồi.');
    s.name = name;
    log(s, 'Ngày 1: ' + name + ' đặt chân vào ngôi nhà cũ. Trong tủ bếp còn vài thứ bà để lại.');
    checkStory(s, 'start');
    return ok('Xin chào ' + name + '.');
  }

  /* nâng cấp save cũ thiếu trường mới */
  function migrate(s) {
    if (s.name === undefined) s.name = '';
    if (!s.storyDone) s.storyDone = {};
    if (!s.storyQueue) s.storyQueue = [];
    if (!s.unlockedItems) s.unlockedItems = [];
    if (!s.picks) s.picks = {};
    if (!s.album) s.album = [];
    if (!s.bond) s.bond = {};
    if (!s.up) s.up = {};
    if (!s.bondGot) s.bondGot = {};
    if (!s.q) s.q = {};
    if (!s.pq) s.pq = {};
    /* khách cũ đã gặp -> sự kiện tương ứng coi như đã xảy ra */
    Object.keys(s.guestsDone || {}).forEach(g => {
      const id = 'sk_' + g;
      if (by(STORY, id) && !s.storyDone[id]) { s.storyDone[id] = s.day; const f = s.guestsDone[g]; s.picks[id] = typeof f === 'string' ? [f] : []; }
    });
    if (s.served === undefined) s.served = 0;
    if (!s.journal) s.journal = [];
    if (!s.days) s.days = {};
    if (!s.today) s.today = freshToday(s);
    if (s.temp === undefined) {
      s.temp = rollTemp(season(s).id, s.weather); s.forecastTemp = rollTemp(seasonForDay(s.day + 1).id, s.forecast);
    }
    return s;
  }
  const dishWeight = (s, r) => Math.max(0.3, 1 + 0.6 * tempScore(s) * r.warm);
  const hygieneMult = h => (h >= 60 ? 1 : h >= 40 ? 0.85 : h >= 25 ? 0.6 : 0.4);
  const walkAwayChance = h => (h < 25 ? 0.7 : h < 45 ? 0.25 : 0);

  /* thông tin cho giao diện */
  function demand(s) {
    const w = weatherInfo(s.weather);
    const m = w.customers * hygieneMult(s.hygiene);
    const label = m >= 1.1 ? 'đông' : m >= 0.8 ? 'bình thường' : m >= 0.5 ? 'vắng' : 'rất vắng';
    const dishes = menu(s).slice().sort((a, b) => dishWeight(s, b) - dishWeight(s, a));
    const t = tempScore(s);
    const favored = Math.abs(t) < 0.2 ? [] : dishes.filter(r => r.warm * t > 0).map(r => r.name);
    return { mult: m, label, favored, hot: t > 0.2 ? 'nóng' : t < -0.2 ? 'mát' : '' };
  }

  /* kiểm tra điều kiện chung: phases là các giai đoạn được làm */
  function guard(s, phases, needRoom) {
    if (s.phase === 1) return fail('Đang phục vụ khách, chờ xong đã.');
    if (!phases.includes(s.phase)) return fail('Việc này phải làm ở giai đoạn Chuẩn bị (buổi sáng).');
    if (needRoom && !roomDone(s, needRoom)) return fail('Cần dọn xong "' + room(needRoom).name + '" trước.');
    return null;
  }

  function cleanRoom(s, id) {
    const g = guard(s, [0]); if (g) return g;
    const r = room(id); if (roomDone(s, id)) return fail('Chỗ này đã sạch rồi.');
    s.rooms[id] = (s.rooms[id] || 0) + 1;
    let msg = nm(s) + ' dọn ' + r.name + '.';
    if (roomDone(s, id)) {
      msg = r.name + ' đã sạch. Mở khóa: ' + r.unlock + '.';
      if (id === 'tiem') s.hygiene = Math.max(s.hygiene, CONFIG.hygiene.afterRoom);
      if (r.reward) {
        if (r.reward.unlock && !s.known.includes(r.reward.unlock)) s.known.push(r.reward.unlock);
        if (r.reward.mood) gain(s, r.reward.mood);
        msg += ' ' + r.reward.text;
      }
    }
    log(s, msg); checkStory(s, 'any'); return ok(msg);
  }

  function rest(s) {
    const g = guard(s, [0, 2]); if (g) return g;
    if (s.restedToday) return fail('Hôm nay ' + nm(s) + ' đã nghỉ một lần rồi.');
    s.restedToday = true; gain(s, 3);
    const m = nm(s) + ' pha ấm trà, ngồi nhìn vườn một lúc. Chữa lành +3.';
    log(s, m); return ok(m);
  }

  /* --- vệ sinh tiệm và chén bát --- */
  function mop(s) {
    const g = guard(s, [0, 2], 'tiem'); if (g) return g;
    if (s.hygiene >= 95) return fail('Tiệm đã rất sạch rồi.');
    if (have(s, 'nuoc_lau') < 1) return fail('Hết nước lau sàn. Mua thêm ở chợ.');
    s.inv.nuoc_lau -= 1; s.hygiene = clamp(s.hygiene + CONFIG.hygiene.mopGain);
    const m = 'Lau dọn gian tiệm. Vệ sinh lên ' + Math.round(s.hygiene) + '.'; log(s, m); return ok(m);
  }
  function wash(s) {
    const g = guard(s, [0, 2]); if (g) return g;
    if (s.ware.dirty < 1) return fail('Không có chén bát nào cần rửa.');
    if (have(s, 'nuoc_rua_chen') < 1) return fail('Hết nước rửa chén. Mua thêm ở chợ.');
    s.inv.nuoc_rua_chen -= 1; const n = s.ware.dirty; s.ware.dirty = 0;
    const m = 'Rửa xong ' + n + ' bộ chén bát.'; log(s, m); return ok(m);
  }

  function plant(s, plot, cropId) {
    const g = guard(s, [0], 'san'); if (g) return g;
    const c = by(CROPS, cropId);
    if (itemLocked(s, cropId)) return fail('Chưa có hạt giống này.');
    if (s.plots[plot]) return fail('Luống này đang có cây.');
    if (!c.seasons.includes(season(s).id)) return fail(c.name + ' không trồng được vào mùa ' + season(s).name + '.');
    if (s.money < c.seed) return fail('Không đủ tiền mua hạt.');
    s.money -= c.seed; s.today.spent += c.seed; s.plots[plot] = { crop: cropId, left: c.days, wet: false, fert: false, wd: 0, age: 0 };
    const m = 'Gieo ' + c.name + ' (chín sau ' + c.days + ' ngày).'; log(s, m); return ok(m);
  }
  function cropTier(s, p, c) {
    const ratio = p.age ? (p.wd || 0) / p.age : 1;
    const sc = (ratio >= 1 ? 2 : ratio >= 0.6 ? 1 : 0) + (p.fert ? 1 : 0) + ((c.best || []).includes(season(s).id) ? 1 : 0);
    return sc >= 4 ? 2 : sc >= 2 ? 1 : 0;
  }
  function harvest(s, plot) {
    const p = s.plots[plot]; if (!p) return fail('Luống trống.');
    if (p.left > 0) return fail('Chưa chín, còn ' + p.left + ' ngày.');
    const g = guard(s, [0]); if (g) return g;
    const c = by(CROPS, p.crop), tier = cropTier(s, p, c);
    addQ(s, p.crop, c.yield, tier); s.plots[plot] = null; gain(s, 1);
    const m = 'Thu hoạch ' + c.yield + ' ' + c.name + (tier ? ' (' + CARE.tiers[tier].toLowerCase() + ')' : '') + '.'; log(s, m); return ok(m);
  }
  function water(s, plot) {
    const g = guard(s, [0], 'san'); if (g) return g;
    const list = plot === 'all' ? s.plots.map((p, i) => i) : [plot], done = [];
    list.forEach(i => { const p = s.plots[i]; if (p && p.left > 0 && !p.wet) { p.wet = true; done.push(i); } });
    if (!done.length) return fail(plot === 'all' ? 'Không có luống nào cần tưới.' : 'Luống này không cần tưới.');
    const m = 'Tưới nước ' + done.length + ' luống.'; log(s, m); return ok(m);
  }
  function fertilize(s, plot) {
    const g = guard(s, [0], 'san'); if (g) return g;
    const p = s.plots[plot]; if (!p) return fail('Luống trống.');
    if (p.fert) return fail('Luống này đã bón phân.');
    if (p.left <= 0) return fail('Cây đã chín, không cần bón nữa.');
    if (s.money < CARE.fertCost) return fail('Không đủ tiền mua phân.');
    s.money -= CARE.fertCost; s.today.spent += CARE.fertCost; p.fert = true;
    const m = 'Bón phân cho luống ' + (plot + 1) + '. Rau sẽ ngon hơn.'; log(s, m); return ok(m);
  }
  function cleanCoop(s) {
    const g = guard(s, [0], 'san'); if (g) return g;
    if (s.coopClean) return fail('Hôm nay đã dọn chuồng rồi.');
    s.coopClean = true; gain(s, 1);
    const m = 'Dọn chuồng gà sạch sẽ.'; log(s, m); return ok(m);
  }
  function feedCoop(s) {
    const g = guard(s, [0], 'san'); if (g) return g;
    if (s.coopFed) return fail('Gà đã ăn rồi, mai sẽ có trứng.');
    if (s.money < COOP.feedCost) return fail('Không đủ tiền mua thóc.');
    s.money -= COOP.feedCost; s.today.spent += COOP.feedCost; s.coopFed = true;
    const m = 'Cho gà ăn. Sáng mai sẽ có ' + COOP.eggs + ' quả trứng' + (s.coopClean ? ' (chuồng sạch nên trứng ngon hơn)' : '') + '.'; log(s, m); return ok(m);
  }

  function fish(s) {
    const g = guard(s, [0]); if (g) return g;
    if (weatherInfo(s.weather).rain) return fail('Trời đang mưa, không ra ao câu được.');
    if (s.fishToday >= CONFIG.fishPerDay) return fail('Hôm nay đã câu ' + CONFIG.fishPerDay + ' lần, cá không còn cắn nữa.');
    s.fishToday += 1;
    const w = POND[season(s).id]; let roll = rnd(100), pick = 'none';
    for (const k of ['tom', 'ca', 'none']) { if (roll < w[k]) { pick = k; break; } roll -= w[k]; }
    if (pick === 'none') { const m = 'Ngồi bên ao một lúc, cá không cắn câu.'; gain(s, 1); log(s, m); return ok(m); }
    const n = 1 + (Math.random() < 0.3 ? 1 : 0);
    addQ(s, pick, n, 0); gain(s, 1);
    const m = 'Câu được ' + n + ' ' + item(pick).name + '.'; log(s, m); return ok(m);
  }

  function buy(s, id, n = 1) {
    if (id === 'bo_chen_bat') {
      if (s.money < WARE_PRICE * n) return fail('Không đủ tiền.');
      s.money -= WARE_PRICE * n; s.ware.total += n; s.today.spent += WARE_PRICE * n;
      const m = 'Mua thêm ' + n + ' bộ chén bát (-' + WARE_PRICE * n + ' ' + CONFIG.unit + '). Tổng ' + s.ware.total + ' bộ.'; log(s, m); return ok(m);
    }
    const it = item(id); if (itemLocked(s, id)) return fail('Món hàng này chưa có bán.');
    const cost = it.price * n;
    if (s.money < cost) return fail('Không đủ tiền.');
    s.money -= cost; s.today.spent += cost;
    if (it.source === 'online') {
      s.orders.push({ item: id, n, arrive: s.day + CONFIG.onlineDelayDays });
      const m = 'Đặt ' + n + ' ' + it.name + ' (-' + cost + ' ' + CONFIG.unit + '), giao ngày ' + (s.day + CONFIG.onlineDelayDays) + '.'; log(s, m); return ok(m);
    }
    s.inv[id] = have(s, id) + n;
    const m = 'Mua ' + n + ' ' + it.name + ' (-' + cost + ' ' + CONFIG.unit + ').'; log(s, m); return ok(m);
  }
  function buyBook(s, id) {
    const b = by(BOOKS, id);
    if (s.known.includes(b.unlock)) return fail('Đã học món này rồi.');
    if (s.money < b.price) return fail('Không đủ tiền.');
    s.money -= b.price; s.today.spent += b.price; s.known.push(b.unlock); gain(s, 3);
    const m = 'Học xong ' + recipe(b.unlock).name + ' từ sách.'; log(s, m); return ok(m);
  }
  function sell(s, id) {
    const it = item(id);
    if (!it.sell || have(s, id) < 1) return fail('Không có gì để bán.');
    s.inv[id] -= 1; trimQ(s, id); s.money += it.sell; s.today.sales += it.sell;
    const m = 'Bán 1 ' + it.name + ' được ' + it.sell + ' ' + CONFIG.unit + '.'; log(s, m); return ok(m);
  }

  function canCook(s, id) {
    const r = recipe(id);
    return Object.keys(r.needs).every(k => have(s, k) >= r.needs[k]);
  }
  function cookCheck(s, id) {
    const g = guard(s, [0], 'bep'); if (g) return g;
    const r = recipe(id);
    if (!s.known.includes(id)) return fail('Chưa học món này.');
    if (!r.seasons.includes(season(s).id)) return fail(r.name + ' không có trong thực đơn mùa ' + season(s).name + '.');
    if (!canCook(s, id)) return fail('Thiếu nguyên liệu.');
    return null;
  }
  /* opts.res: điểm từng bước (0 đến 1) khi tự tay nấu; không có thì là nấu nhanh (chất lượng thường, không hỏng) */
  function cook(s, id, opts) {
    const g = guard(s, [0], 'bep'); if (g) return g;
    const r = recipe(id);
    if (!s.known.includes(id)) return fail('Chưa học món này.');
    if (!r.seasons.includes(season(s).id)) return fail(r.name + ' không có trong thực đơn mùa ' + season(s).name + '.');
    if (!canCook(s, id)) return fail('Thiếu nguyên liệu.');
    let pts = 0, units = 0; for (const k in r.needs) { pts += takeQ(s, k, r.needs[k]); units += r.needs[k]; }
    const ing = units ? pts / units : 0; if (!s.pq) s.pq = {};
    const res = opts && Array.isArray(opts.res) && opts.res.length ? opts.res : null;
    let flop = false, avg = ing;
    if (res) {
      const sa = res.reduce((a, b) => a + b, 0) / res.length, bad = res.filter(x => x < 0.35).length;
      flop = bad >= 2 || sa < 0.4 || (res.length === 1 && sa < 0.35);
      avg = flop ? -CARE.flopPct / CARE.priceUp : Math.min(2, ing + (sa >= 0.9 ? 1 : sa >= 0.7 ? 0.5 : 0));
    }
    s.portions[id] = (s.portions[id] || 0) + PORTIONS_PER_BATCH; s.pq[id] = (s.pq[id] || 0) + avg * PORTIONS_PER_BATCH; gain(s, 1);
    const m = (flop ? 'Món bị hỏng, ' + PORTIONS_PER_BATCH + ' phần ' + r.name + ' dở, chỉ bán được giá rẻ' : 'Nấu xong ' + PORTIONS_PER_BATCH + ' phần ' + r.name + (avg >= 1.5 ? ' tuyệt hảo' : avg >= 0.5 ? ' ngon hơn thường' : '')) + ' (dùng ' + Object.keys(r.needs).map(k => r.needs[k] + ' ' + item(k).name.toLowerCase()).join(', ') + ').'; s.lastCook = { id, qa: avg, flop, msg: m }; log(s, m); return Object.assign(ok(m), { qa: avg, flop, ing });
  }

  /* ===== SIMULATION PHỤC VỤ ===== */
  const clock = step => {
    const mins = CONFIG.service.startHour * 60 + step * 30;
    return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  };

  function startService(s) {
    if (s.phase !== 0) return fail('Chỉ bắt đầu phục vụ được ở giai đoạn Chuẩn bị.');
    if (!roomDone(s, 'tiem')) return fail('Cần dọn xong Gian trước nhà để mở tiệm.');
    if (s.servedToday) return fail('Hôm nay đã phục vụ rồi.');
    s.phase = 1; s.servedToday = true;
    s.sim = { step: 0, events: [], served: 0, left: 0, income: 0, done: false, guest: null, seats: Array(CONFIG.service.seats).fill(null), last: [],
      startHygiene: Math.round(s.hygiene) };
    /* khách quen đã gặp: hôm nay ai ghé, vào bước nào */
    s.sim.visitors = GUESTS.filter(g => s.guestsDone[g.id] && Math.random() < CONFIG.bond.visitChance).map(g => ({ id: g.id, step: 1 + Math.floor(Math.random() * (CONFIG.service.steps - 3)) }));
    const w = weatherInfo(s.weather);
    s.sim.events.push({ t: clock(0), k: 'info', text: 'Mở cửa tiệm. Hôm nay ' + w.name.toLowerCase() + '.' });
    log(s, 'Bắt đầu phục vụ khách.');
    return ok('Mở tiệm.');
  }

  function leave(s, sim, t, who, why, name) {
    sim.left += 1; s.today.left += 1; s.rep = Math.max(0, s.rep - 1);
    sim.events.push({ t, k: 'leave', text: who + ' ' + why });
    (sim.last = sim.last || []).push({ k: 'leave', why, av: Math.floor(Math.random() * 6), name: name || '' });
  }

  function simStep(s) {
    const sim = s.sim; if (!sim || sim.done) return null;
    const t = clock(sim.step), W = weatherInfo(s.weather), C = CONFIG.service;
    const rate = (C.baseRate + s.rep / C.repDiv) * W.customers * hygieneMult(s.hygiene) * C.rush[sim.step] * (C.rushScale || 1) * (1 + upFx(s).cust / 100);
    const n = Math.floor(rate + Math.random());
    const dishes = menu(s);
    /* chỗ ngồi: khách ăn xong thì rời bàn; sim.last là các khách mới đến hoặc bỏ về ở bước này, để màn hình vẽ thẻ */
    if (!sim.seats) sim.seats = Array(C.seats).fill(null);
    sim.seats = sim.seats.map(x => (x && x.until > sim.step ? x : null)); sim.last = [];
    const customer = (who, vid) => {
      const vg = vid ? by(GUESTS, vid) : null, nm = vg ? vg.name : '';
      if (Math.random() < walkAwayChance(s.hygiene)) { leave(s, sim, t, who, 'nhìn quanh thấy tiệm bẩn, quay đi.', nm); return; }
      if (cleanWare(s) < 1) { leave(s, sim, t, who, 'chờ mãi vì hết chén bát sạch, bỏ về.', nm); return; }
      const avail = dishes.filter(d => (s.portions[d.id] || 0) > 0);
      if (!avail.length) { leave(s, sim, t, who, 'hỏi món nhưng đã hết sạch, bỏ về.', nm); return; }
      const pickW = list => {
        let r = Math.random() * list.reduce((a, d) => a + dishWeight(s, d), 0);
        for (const d of list) { r -= dishWeight(s, d); if (r <= 0) return d; }
        return list[list.length - 1];
      };
      let want = vg && vg.fav && avail.some(d => d.id === vg.fav) && Math.random() < CONFIG.bond.favChance ? avail.find(d => d.id === vg.fav) : pickW(dishes);
      if (!(s.portions[want.id] > 0)) {
        if (Math.random() < 0.5) { const alt = pickW(avail); sim.events.push({ t, k: 'info', text: 'Hết ' + want.name + ', khách đổi sang ' + alt.name + '.' }); want = alt; }
        else { leave(s, sim, t, who, 'muốn ' + want.name + ' nhưng đã hết, bỏ về.', nm); return; }
      }
      const uf = upFx(s), pcs = s.portions[want.id] || 1, qa = s.pq ? (s.pq[want.id] || 0) / pcs : 0, pr = Math.round(want.price * (1 + uf.price / 100) * (1 + qa * CARE.priceUp / 100));
      if (s.pq) s.pq[want.id] = Math.max(0, (s.pq[want.id] || 0) - qa);
      s.portions[want.id] -= 1; s.ware.dirty += 1;
      s.money += pr; bump(s, 'income', pr); sim.income += pr; sim.served += 1; s.served = (s.served || 0) + 1;
      s.today.served += 1; s.today.income += pr; s.today.sold[want.id] = (s.today.sold[want.id] || 0) + 1;
      s.rep += 1; gain(s, 1);
      let isFav = false, up = '';
      if (vg) { isFav = want.id === vg.fav; const msgs = addBond(s, vg.id, CONFIG.bond.visit + (isFav ? CONFIG.bond.fav : 0)); msgs.forEach(m => sim.events.push({ t, k: 'info', text: m })); if (msgs.length) up = CONFIG.bond.levels[bondLevel(s, vg.id)][0]; }
      s.hygiene = clamp(s.hygiene - CONFIG.hygiene.perCustomer * (1 - uf.hyg / 100));
      sim.events.push({ t, k: 'serve', text: who + ' gọi ' + want.name + ' (+' + pr + ' ' + CONFIG.unit + ').' });
      const av = Math.floor(Math.random() * 6), free = sim.seats.map((x, j) => (x ? -1 : j)).filter(j => j >= 0);
      const seat = free.length ? free[Math.floor(Math.random() * free.length)] : -1;   // hết chỗ thì mua mang đi, không đổi tiền hay số khách
      if (seat >= 0) sim.seats[seat] = { av, dish: want.id, until: sim.step + 2 + Math.floor(Math.random() * 2) };
      sim.last.push({ k: 'serve', dish: want.id, price: pr, av, seat, name: nm, fav: isFav, up });
    };
    for (let i = 1; i <= n; i++) customer('Khách', null);
    (sim.visitors || []).forEach(v => { if (v.step === sim.step && !v.done) { v.done = true; const vgx = by(GUESTS, v.id); if (vgx) customer(vgx.name, v.id); } });
    if (n === 0 && sim.step > 0 && sim.step % 3 === 0) sim.events.push({ t, k: 'info', text: 'Quán vắng, ngoài đường ' + (W.rain ? 'mưa rả rích.' : 'ít người qua lại.') });
    sim.step += 1;
    if (!sim.done && sim.step === Math.floor(C.steps / 2)) {
      const f = checkStory(s, 'service');
      if (f.length) { sim.wait = true; sim.events.push({ t, k: 'info', text: f.some(x => x.guest) ? 'Có người bước vào tiệm...' : 'Có chuyện xảy ra trong tiệm...' }); }
    }
    if (sim.step >= C.steps) {
      sim.done = true; s.phase = 2;
      sim.events.push({ t: clock(sim.step), k: 'info', text: 'Hết giờ mở cửa. Phục vụ ' + sim.served + ' khách, ' + sim.left + ' khách bỏ về.' });
      log(s, 'Phục vụ xong: ' + sim.served + ' khách, thu ' + sim.income + ' ' + CONFIG.unit + '.');
    }
    return sim;
  }
  function finishSim(s) { s.sim = null; checkStory(s, 'any'); }
  /* bấm "đi ngủ": các sự kiện cuối ngày xảy ra trước khi sang ngày mới */
  const beforeSleep = s => checkStory(s, 'end');

  function applyFx(s, fx) {
    if (!fx) return;
    if (fx.mood) gain(s, fx.mood);
    if (fx.money) s.money += fx.money;
    if (fx.rep) s.rep = Math.max(0, s.rep + fx.rep);
    if (fx.unlock && !s.known.includes(fx.unlock)) s.known.push(fx.unlock);
  }
  /* ===== SANG NGÀY MỚI ===== */
  function endDay(s) {
    if (s.phase === 1) return fail('Đang phục vụ khách, chờ xong đã.');
    s.days[s.day] = { w: s.weather, tp: s.temp, hyg: Math.round(s.hygiene), mood: s.mood, rep: s.rep, m1: s.money, served: s.today.served, left: s.today.left, income: s.today.income,
      sold: Object.assign({}, s.today.sold), spent: s.today.spent, sales: s.today.sales, m0: s.today.m0 };
    const notes = [];
    const umood = upFx(s).mood; if (umood) { gain(s, umood); notes.push('Quán được chăm chút, chữa lành +' + umood + '.'); }
    const waste = Object.values(s.portions).reduce((a, b) => a + b, 0);
    if (waste) notes.push('Còn ' + waste + ' phần chưa bán, để qua đêm không giữ được nên phải bỏ.');
    s.portions = {}; s.pq = {};
    const rain = weatherInfo(s.weather).rain; let dry = 0;
    s.plots.forEach(p => {
      if (!p || p.left <= 0) return;
      p.age = (p.age || 0) + 1;
      if (p.wet || rain) { p.wd = (p.wd || 0) + 1; p.left = Math.max(0, p.left - (rain ? 2 : 1)); } else dry++;
      p.wet = false;
    });
    if (rain && s.plots.some(p => p && p.age)) notes.push('Mưa tưới vườn, rau lớn nhanh hơn.');
    if (dry) notes.push(dry + ' luống chưa được tưới nên hôm nay rau không lớn thêm.');
    s.coopStreak = s.coopClean ? (s.coopStreak || 0) + 1 : 0;
    if (s.coopFed) {
      const et = s.coopStreak >= COOP.streak ? 2 : s.coopClean ? 1 : 0;
      addQ(s, 'trung', COOP.eggs, et); notes.push('Gà đẻ ' + COOP.eggs + ' quả trứng' + (et ? ' (' + CARE.tiers[et].toLowerCase() + ')' : '') + '.'); s.coopFed = false;
    }
    s.coopClean = false;
    const arrived = s.orders.filter(o => o.arrive <= s.day + 1);
    arrived.forEach(o => { addQ(s, o.item, o.n, 0); notes.push('Hàng đặt đã tới: ' + o.n + ' ' + item(o.item).name + '.'); });
    s.orders = s.orders.filter(o => o.arrive > s.day + 1);
    const before = season(s).id;
    s.day += 1; if (!s.sbase || s.sbase.no !== seasonNo(s.day)) { snapBase(s); notes.push('Sang mùa mới, mục tiêu mùa được làm mới.'); }
    s.today = freshToday(s); s.phase = 0; s.servedToday = false; s.fishToday = 0; s.restedToday = false; s.sim = null;
    if (roomDone(s, 'tiem')) {
      s.hygiene = clamp(s.hygiene - CONFIG.hygiene.perDay);
      notes.push(s.hygiene < 40 ? 'Bụi bám dày, tiệm đã khá bẩn.' : 'Bụi bám thêm một lớp mỏng.');
    }
    if (s.ware.dirty > 0) notes.push('Còn ' + s.ware.dirty + ' bộ chén bát chưa rửa.');
    s.weather = s.forecast; s.forecast = rollWeather(seasonForDay(s.day + 1).id);
    s.temp = s.forecastTemp; s.forecastTemp = rollTemp(seasonForDay(s.day + 1).id, s.forecast);
    if (season(s).id !== before) notes.push('Sang mùa ' + season(s).name + '. ' + season(s).note);
    notes.push(weekday(s) + ': trời ' + weatherInfo(s.weather).name.toLowerCase() + ', cao nhất ' + s.temp + '°C.');
    checkStory(s, 'start');
    notes.push('Thực đơn hôm nay: ' + (menu(s).map(r => r.name).join(', ') || 'chưa có món nào'));
    log(s, 'Ngày ' + s.day + ' (' + weekday(s) + ') bắt đầu: ' + weatherInfo(s.weather).name.toLowerCase() + ', ' + s.temp + '°C.');
    return { ok: true, notes };
  }

  /* buổi trong ngày để vẽ cảnh */
  function timeOfDay(s) {
    if (s.phase === 0) return 'sang';
    if (s.phase === 1) return s.sim && s.sim.step < 12 ? 'chieu' : 'toi';   // trước 18:00 là chiều, từ 18:00 là tối
    return 'dem';
  }

  const counted = (k, fn) => (s, ...a) => { const r = fn(s, ...a); if (r && r.ok) bump(s, k); return r; };
  return { setName, newState, season, seasonForDay, dayInSeason, roomDone, have, cleanWare, menu, canCook, item, recipe, room, weatherInfo,
    demand, tempScore, timeOfDay, clock, weekday, tempNow, clockLabel, migrate,
    recipeGated, itemLocked, checkStory, finishEvent, beforeSleep, evFlow, yearOf, seasonNo, weekdayOf,
    cleanRoom, rest, mop, wash, plant: counted('plant', plant), harvest: counted('harvest', harvest), water, fertilize, cleanCoop, qOf, feedCoop, fish: counted('fish', fish), buy, buyBook, sell, cook: counted('cook', cook), cookCheck, checkAch, achVal, achDone, goalActive, snapBase,
    upFx, upLocked, buyUpgrade, bondLevel, bondPts, addBond, startService, simStep, finishSim, endDay };
})();
if (typeof module !== 'undefined') module.exports = Game;
