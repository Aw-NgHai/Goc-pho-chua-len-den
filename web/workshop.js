'use strict';
/* ===== XƯỞNG: thêm món, nguyên liệu, ảnh ngay trong game =====
   Dữ liệu người dùng tạo nằm riêng, được trộn vào RECIPES / ITEMS / CROPS / BOOKS của data.js.
   Lưu: ưu tiên kho dữ liệu của trang (db) + upload ảnh (assets); nếu không có thì lưu trong trình duyệt. */
const clone = o => JSON.parse(JSON.stringify(o));

const Workshop = (() => {
  const BASE = { recipes: clone(RECIPES), items: clone(ITEMS), crops: clone(CROPS), books: clone(BOOKS), guests: clone(GUESTS), story: clone(STORY), weather: clone(WEATHER), upgrades: clone(UPGRADES), achs: clone(ACHS), wbs: clone(WEATHER_BY_SEASON), tw: clone(TEMP.weather) };
  const LKEY = 'goc-pho-workshop-v1', OLD_LKEY = 'quan-chau-workshop-v1';
  const blank = () => ({ recipes: [], items: [], crops: [], guests: [], story: [], weather: [], upgrades: [], achs: [], images: {}, descs: {}, order: {} });
  let data = blank(), dirty = false, mode = 'local', dbDoc = null, assetsApi = null;
  let info = {};
  let content = null;   // nội dung tác giả gửi kèm bản game (content/workshop.json), nằm dưới dữ liệu riêng của người chơi
  let scanned = {};   // ảnh tự nhận từ thư mục images/ (chỉ bản chạy trên máy)

  const Workshop_isBase = id => BASE.recipes.some(r => r.id === id);
  const uid = p => p + '_' + Math.random().toString(36).slice(2, 8);
  /* khách cũ có hội thoại riêng -> chuyển thành sự kiện "sk_<mã khách>"; khách chỉ còn là nhân vật (tên, ảnh, biểu cảm) */
  function guestToEvent(g) {
    const nodes = {}, keys = Object.keys(g.nodes || {});
    keys.forEach(k => { const n = g.nodes[k]; nodes[k] = { who: g.id, text: n.text || '', choices: [] }; if (n.expr) nodes[k].expr = n.expr; });
    keys.forEach(k => (g.nodes[k].choices || []).forEach(c => {
      const ch = { text: c.text || '' }, fx = c.fx ? Object.assign({}, c.fx) : null;
      if (c.next && nodes[c.next]) ch.next = c.next;
      else {
        const flag = fx && fx.flag, et = flag && g.end ? g.end[flag] : '';
        if (et) { const ek = 'e_' + k + '_' + nodes[k].choices.length; nodes[ek] = { who: '', text: et, choices: [] }; if (g.endExpr && g.endExpr[flag]) { nodes[ek].who = g.id; nodes[ek].expr = g.endExpr[flag]; } ch.next = ek; }
      }
      if (fx && Object.keys(fx).length) ch.fx = fx;
      nodes[k].choices.push(ch);
    }));
    return { id: 'sk_' + g.id, title: 'Gặp ' + (g.name || g.id), guest: g.id, time: 'service', when: [{ t: 'day', v: Math.max(1, +g.minDay || 1) }, { t: 'served', v: 1 }], reward: {}, bgs: [], start: nodes[g.start] ? g.start : keys[0], nodes };
  }
  const normalize = d => {
    const o = blank();
    if (d && typeof d === 'object') for (const k of ['recipes', 'items', 'crops', 'guests', 'story', 'weather', 'upgrades', 'achs']) if (Array.isArray(d[k])) o[k] = d[k];
    o.guests = o.guests.map(g => {
      if (!g || !g.nodes) return g;
      if (!o.story.some(e => e.id === 'sk_' + g.id)) o.story.push(guestToEvent(g));
      const c = Object.assign({}, g); ['nodes', 'start', 'end', 'endExpr', 'minDay'].forEach(k => delete c[k]); return c;
    });
    if (d && d.images && typeof d.images === 'object') o.images = d.images;
    if (d && d.descs && typeof d.descs === 'object') o.descs = d.descs;
    if (d && d.order && typeof d.order === 'object') o.order = d.order;
    return o;
  };

  function mix(arr, base, extra) {
    arr.length = 0; clone(base).forEach(x => arr.push(x));
    extra.forEach(x => { const i = arr.findIndex(y => y.id === x.id); if (i >= 0) arr[i] = Object.assign({}, arr[i], x); else arr.push(clone(x)); });
  }
  /* gộp theo mã: mục của người chơi đè mục cùng mã của tác giả */
  const eff = k => { const a = ((content && content[k]) || []).slice(); (data[k] || []).forEach(x => { const i = a.findIndex(y => y.id === x.id); if (i >= 0) a[i] = Object.assign({}, a[i], x); else a.push(x); }); return a; };
  /* thứ tự do người dùng kéo: mã nào chưa có trong danh sách thứ tự thì nằm cuối, giữ nguyên thứ tự cũ với nhau */
  const sortBy = (arr, k) => {
    const o = (data.order && data.order[k]) || (content && content.order && content.order[k]) || [];
    if (!o.length) return;
    const pos = id => { const i = o.indexOf(id); return i < 0 ? 1e9 : i; };
    const tmp = arr.map((x, i) => [x, i]).sort((a, b) => (pos(a[0].id) - pos(b[0].id)) || (a[1] - b[1]));
    arr.length = 0; tmp.forEach(p => arr.push(p[0]));
  };
  async function setOrder(kind, ids) { data.order = Object.assign({}, data.order, { [kind]: ids.slice() }); await persist(); }
  function apply() {
    mix(RECIPES, BASE.recipes, eff('recipes')); mix(ITEMS, BASE.items, eff('items')); mix(CROPS, BASE.crops, eff('crops')); mix(GUESTS, BASE.guests, eff('guests')); mix(STORY, BASE.story, eff('story'));
    mix(WEATHER, BASE.weather, eff('weather')); mix(UPGRADES, BASE.upgrades, eff('upgrades')); mix(ACHS, BASE.achs, eff('achs'));
    sortBy(RECIPES, 'recipes'); sortBy(ITEMS, 'items'); sortBy(GUESTS, 'guests'); sortBy(STORY, 'story'); sortBy(WEATHER, 'weather'); sortBy(UPGRADES, 'upgrades'); sortBy(ACHS, 'achs');
    SEASONS.forEach(se => { WEATHER_BY_SEASON[se.id] = clone(BASE.wbs[se.id] || {}); });
    Object.keys(TEMP.weather).forEach(k => delete TEMP.weather[k]); Object.assign(TEMP.weather, clone(BASE.tw));
    WEATHER.forEach(x => {
      if (x.w) SEASONS.forEach(se => { const v = +x.w[se.id] || 0; if (v > 0) WEATHER_BY_SEASON[se.id][x.id] = v; else delete WEATHER_BY_SEASON[se.id][x.id]; });
      if (x.temp !== undefined) TEMP.weather[x.id] = +x.temp || 0;
    });
    BOOKS.length = 0; clone(BASE.books).forEach(b => BOOKS.push(b));
    eff('recipes').forEach(c => {
      if (c.unlock === 'book') BOOKS.push({ id: 'sach_' + c.id, name: 'Sách "' + c.name + '"', price: c.bookPrice || 50, unlock: c.id });
      const r = RECIPES.find(x => x.id === c.id);
      if (r && c.unlock !== 'keep') { r.how = c.unlock === 'book' ? 'Mua sách ở chợ (' + (c.bookPrice || 50) + ' ' + CONFIG.unit + ').' : c.unlock === 'locked' ? 'Sẽ mở khóa theo cốt truyện.' : 'Có sẵn trong sổ của bà.'; }
    });
  }
  /* món "có sẵn" thì tự vào sổ của người chơi */
  function syncState(s) {
    let changed = false;
    eff('recipes').forEach(c => { if (c.unlock === 'start' && !s.known.includes(c.id) && !Game.recipeGated(s, c.id)) { s.known.push(c.id); changed = true; } });
    return changed;
  }

  /* ---- lưu / tải ---- */
  const toLocal = () => { try { localStorage.setItem(LKEY, JSON.stringify({ data, dirty })); } catch (e) { throw new Error('Trình duyệt hết chỗ lưu. Hãy xóa bớt ảnh.'); } };
  function loadCache() {
    try { const t = JSON.parse(localStorage.getItem(LKEY) || localStorage.getItem(OLD_LKEY) || 'null'); if (t) { data = normalize(t.data); dirty = !!t.dirty; } } catch (e) { /* bỏ qua */ }
    apply();
  }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  /* kết nối kho dữ liệu; trả true nếu dữ liệu game vừa đổi */
  const api = (path, opt) => fetch('api/' + path, opt).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
  /* bản chạy trên máy: server.py lưu vào thư mục data/ và images/ */
  async function connectFile() {
    try {
      if (!/^https?:$/.test(location.protocol)) return false;
      const j = await api('workshop').then(r => r.json());
      if (!j || j.app !== 'goc-pho-chua-len-den') return false;
      mode = 'file';
      await rescan();
      try { const c = await api('content').then(r => r.json()); info = c.info || {}; content = c.data ? normalize(c.data) : null; } catch (e) { content = null; }
      if (j.data) { data = normalize(j.data); toLocal(); apply(); return true; }
      if (content) { apply(); return true; }
      if (data.recipes.length || data.items.length || data.guests.length || data.story.length || data.weather.length || data.upgrades.length || data.achs.length || Object.keys(data.images).length) await persist();
      return true;
    } catch (e) { return false; }
  }
  const jpost = (path, body) => fetch('api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(r => r.json().then(j => Object.assign({ http: r.status }, j)));
  const jget = path => fetch('api/' + path).then(r => r.json());
  async function rescan() {
    try { const j = await api('images').then(r => r.json()); scanned = (j && j.slots) || {}; } catch (e) { scanned = {}; }
  }
  async function connect() {
    try {
      if (!(window.claude && window.claude.use)) return await connectFile();
      const db = await withTimeout(window.claude.use('db'), 8000);
      if (!db) return false;
      try { assetsApi = await withTimeout(window.claude.use('assets'), 4000); } catch (e) { assetsApi = null; }
      dbDoc = db.doc('workshop/main');
      const snap = await withTimeout(dbDoc.get(), 8000);
      mode = 'db';
      if (dirty) { await dbDoc.set(Object.assign({ v: 1 }, data)); dirty = false; toLocal(); return false; }
      if (snap.exists) { data = normalize(snap.data()); toLocal(); apply(); return true; }
      if (data.recipes.length || data.items.length || data.guests.length || data.story.length || data.weather.length || data.upgrades.length || data.achs.length || Object.keys(data.images).length) { await dbDoc.set(Object.assign({ v: 1 }, data)); }
      return false;
    } catch (e) { return false; }
  }
  async function persist() {
    apply();
    dirty = mode === 'local';
    toLocal();
    if (mode === 'db' && dbDoc) { await dbDoc.set(Object.assign({ v: 1 }, data)); }
    if (mode === 'file') { await api('workshop', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ v: 1 }, data)) }); dirty = false; toLocal(); }
  }

  /* ---- món ăn ---- */
  async function saveRecipe(r) {
    const i = data.recipes.findIndex(x => x.id === r.id);
    if (i >= 0) data.recipes[i] = r; else data.recipes.push(r);
    await persist();
  }
  async function deleteRecipe(id) { data.recipes = data.recipes.filter(x => x.id !== id); if (!Workshop_isBase(id)) delete data.descs['recipe:' + id]; await persist(); }

  /* ---- khách đặc biệt ---- */
  async function saveGuest(g) {
    const i = data.guests.findIndex(x => x.id === g.id);
    if (i >= 0) data.guests[i] = g; else data.guests.push(g);
    await persist();
  }
  async function deleteGuest(id) {
    data.guests = data.guests.filter(x => x.id !== id);
    if (!BASE.guests.some(g => g.id === id)) { delete data.descs['guest:' + id]; delete data.images['guest:' + id]; }
    await persist();
  }

  /* ---- thời tiết ---- */
  async function saveWeather(w) {
    const i = data.weather.findIndex(x => x.id === w.id);
    if (i >= 0) data.weather[i] = w; else data.weather.push(w);
    await persist();
  }
  /* ---- nâng cấp quán ---- */
  async function saveUpgrade(u) {
    const i = data.upgrades.findIndex(x => x.id === u.id);
    if (i >= 0) data.upgrades[i] = u; else data.upgrades.push(u);
    await persist();
  }
  async function deleteUpgrade(id) {
    data.upgrades = data.upgrades.filter(x => x.id !== id);
    await persist();
  }
  async function saveAch(a) {
    const i = data.achs.findIndex(x => x.id === a.id);
    if (i >= 0) data.achs[i] = a; else data.achs.push(a);
    await persist();
  }
  async function deleteAch(id) { data.achs = data.achs.filter(x => x.id !== id); await persist(); }
  async function deleteWeather(id) {
    data.weather = data.weather.filter(x => x.id !== id);
    if (!BASE.weather.some(x => x.id === id)) { delete data.descs['weather:' + id]; Object.keys(data.images).filter(k => k.indexOf('scene:') === 0 && k.split('_')[1] === id).forEach(k => delete data.images[k]); }
    await persist();
  }

  /* ---- cốt truyện ---- */
  async function saveStory(e) {
    const i = data.story.findIndex(x => x.id === e.id);
    if (i >= 0) data.story[i] = e; else data.story.push(e);
    await persist();
  }
  async function deleteStory(id) { data.story = data.story.filter(x => x.id !== id); await persist(); }

  /* ---- nguyên liệu ---- */
  async function saveItem(it, crop) {
    const i = data.items.findIndex(x => x.id === it.id);
    if (i >= 0) data.items[i] = it; else data.items.push(it);
    data.crops = data.crops.filter(c => c.id !== it.id);
    if (crop) data.crops.push(crop);
    await persist();
  }
  async function deleteItem(id) {
    const used = RECIPES.filter(r => r.needs && r.needs[id]).map(r => r.name);
    if (used.length) throw new Error('Không xóa được: còn dùng trong ' + used.join(', ') + '.');
    data.items = data.items.filter(x => x.id !== id); data.crops = data.crops.filter(x => x.id !== id);
    delete data.images['item:' + id]; delete data.descs['item:' + id]; await persist();
  }

  /* ---- ảnh ---- */
  function shrink(file, max, q) {
    return createImageBitmap(file).then(bmp => {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Không đọc được ảnh này.'))), 'image/webp', q || 0.9));
    });
  }
  const toDataUrl = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(new Error('Không đọc được ảnh.')); f.readAsDataURL(b); });
  const RAW_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  /* Tên thư mục và tên file ảnh: không dấu, chữ thường, nối bằng gạch dưới (dấu tiếng Việt dễ gây lỗi trên Windows).
     Khách: thư mục và file đặt theo g.file (chốt lúc lưu, đổi tên khách sau này không làm mất ảnh); mã khách bên trong game giữ nguyên.
     Sự kiện: thư mục theo tên sự kiện, tên file vẫn theo mã sự kiện. */
  const asciiSlug = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  const guestFile = g => (g && g.file) || (g && g.id) || '';
  function newGuestFile(g) {   // tên file cho khách: theo tên, không trùng mã hay tên file của khách khác
    const base = asciiSlug(g.name) || g.id; let f = base, n = 2;
    const clash = f => GUESTS.some(o => o.id !== g.id && (o.id === f || guestFile(o) === f));
    while (clash(f)) f = base + '_' + (n++);
    return f;
  }
  function dirNames(list, key) {
    const names = {}, used = {};
    list.forEach(x => { const b = asciiSlug(x[key]) || x.id; names[x.id] = b; used[b] = (used[b] || 0) + 1; });
    list.forEach(x => { if (used[names[x.id]] > 1) names[x.id] = names[x.id] + '_' + x.id; });
    return names;
  }
  /* thư mục cũ có thể đã tạo bởi bản trước: theo mã hoặc theo tên có dấu */
  const oldDirs = (list, key) => { const o = {}; list.forEach(x => { const c = String(x[key] || '').replace(/[\\/:*?"<>|#%\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[. ]+|[. ]+$/g, '').slice(0, 50); o[x.id] = [x.id, c, c + ' - ' + x.id].filter(Boolean); }); return o; };
  const dirMaps = () => {
    const ev = dirNames(STORY, 'title'), kh = {}; GUESTS.forEach(g => { kh[g.id] = guestFile(g); });
    return { khach: kh, su_kien: ev, ky_niem: ev };
  };
  const tidyPlan = () => ({ dirs: dirMaps(), prev: { khach: oldDirs(GUESTS, 'name'), su_kien: oldDirs(STORY, 'title'), ky_niem: oldDirs(STORY, 'title') }, files: (() => { const f = {}; GUESTS.forEach(g => { f[g.id] = guestFile(g); }); return f; })() });
  /* ảnh của khách nằm ở file theo g.file: đổi 'guest:<mã>[__x]' thành 'guest:<file>[__x]' */
  function fileSlot(slot) {
    const m = /^guest:([^_][^]*?)(__.*)?$/.exec(slot); if (!m) return slot;
    const g = GUESTS.find(x => x.id === m[1]); return g && guestFile(g) !== g.id ? 'guest:' + guestFile(g) + (m[2] || '') : slot;
  }
  function imgDirOf(slot) {
    const m = /^(guest|event|memory):(.+)$/.exec(slot); if (!m) return '';
    const id = m[2].split('__')[0], maps = dirMaps();
    return (m[1] === 'guest' ? maps.khach : maps.su_kien)[id] || '';
  }
  async function setImage(slot, file, max) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Hãy chọn một file ảnh.');
    let url;
    if (mode === 'file') {
      /* bản trên máy: lưu nguyên file gốc, không nén, ảnh giữ trọn độ nét */
      let body = file, type = file.type;
      if (!RAW_TYPES.includes(type) || file.size > 20 * 1024 * 1024) { body = await shrink(file, 2400, 0.95); type = 'image/webp'; }
      const fs = fileSlot(slot);
      if (fs !== slot && scanned[slot]) { try { await api('image?slot=' + encodeURIComponent(slot), { method: 'DELETE' }); } catch (e) { /* bỏ qua */ } delete scanned[slot]; }   // bỏ file cũ đặt theo mã
      const j = await api('image?slot=' + encodeURIComponent(fs) + '&dir=' + encodeURIComponent(imgDirOf(slot)), { method: 'POST', headers: { 'Content-Type': type }, body }).then(r => r.json());
      scanned[fs] = j.url; delete data.images[slot]; await persist(); return j.url;
    }
    if (mode === 'db') {
      if (!assetsApi) throw new Error('Tài khoản này chưa có quyền tải ảnh lên.');
      url = (await assetsApi.upload(await shrink(file, Math.min(2400, Math.max(1280, (max || 520) * 3)), 0.95))).url;
    } else url = await toDataUrl(await shrink(file, max || 520, 0.9));   /* trình duyệt chỉ có vài MB chỗ lưu nên phải nhỏ */
    data.images[slot] = url; await persist(); return url;
  }
  async function removeImage(slot) {
    delete data.images[slot];
    if (mode === 'file') for (const s of [slot, fileSlot(slot)]) { try { await api('image?slot=' + encodeURIComponent(s), { method: 'DELETE' }); } catch (e) { /* bỏ qua */ } delete scanned[s]; }
    await persist();
  }

  /* ---- sao lưu ---- */
  const exportJson = () => JSON.stringify({ v: 1, recipes: data.recipes, items: data.items, crops: data.crops, guests: data.guests, story: data.story, weather: data.weather, upgrades: data.upgrades, achs: data.achs, images: data.images, descs: data.descs, order: data.order });
  async function setDesc(slot, text) {
    const t = String(text || '').trim();
    if (t) data.descs[slot] = t.slice(0, 600); else delete data.descs[slot];
    await persist();
  }
  async function importJson(text) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('Nội dung dán vào không phải dữ liệu hợp lệ.'); }
    if (!o || typeof o !== 'object' || !Array.isArray(o.recipes)) throw new Error('Thiếu danh sách món ăn.');
    data = normalize(o); await persist();
  }

  return {
    BASE, uid, setOrder, dirMaps, tidyPlan, guestFile, newGuestFile, fileSlot, loadCache, connect, apply, syncState,
    setDesc, rescan, saveGuest, deleteGuest, saveStory, deleteStory, saveWeather, deleteWeather, saveRecipe, deleteRecipe, saveItem, deleteItem, setImage, removeImage, exportJson, importJson,
    get data() { return data; },
    imageSlots: () => Object.keys(Object.assign({}, mode === 'file' ? scanned : {}, data.images)),
    img: slot => (mode === 'file' ? (scanned[slot] || scanned[fileSlot(slot)] || data.images[slot]) : data.images[slot]) || null,
    versionInfo: () => info, jget, jpost, rescan, reapply: () => { apply(); },
    desc: (slot, fallback) => (data.descs[slot] !== undefined ? data.descs[slot] : content && content.descs && content.descs[slot] !== undefined ? content.descs[slot] : fallback) || '',
    hasCustomDesc: slot => data.descs[slot] !== undefined || !!(content && content.descs && content.descs[slot] !== undefined),
    isBuiltinRecipe: id => BASE.recipes.some(r => r.id === id),
    isCustomRecipe: id => data.recipes.some(r => r.id === id),
    isCustomItem: id => data.items.some(r => r.id === id),
    isBuiltinAch: id => BASE.achs.some(x => x.id === id),
    isCustomAch: id => data.achs.some(x => x.id === id),
    saveAch, deleteAch,
    isBuiltinUpgrade: id => BASE.upgrades.some(x => x.id === id),
    isCustomUpgrade: id => data.upgrades.some(x => x.id === id),
    saveUpgrade, deleteUpgrade,
    isBuiltinWeather: id => BASE.weather.some(x => x.id === id),
    isCustomWeather: id => data.weather.some(x => x.id === id),
    isBuiltinGuest: id => BASE.guests.some(g => g.id === id),
    isCustomGuest: id => data.guests.some(g => g.id === id),
    status: () => ({ mode, canUpload: mode !== 'db' || !!assetsApi })
  };
})();
