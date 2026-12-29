'use strict';
/* ===== XƯỞNG: tab Thời tiết =====
   Thêm hoặc sửa thời tiết: tên, lượng khách, có mưa không, chênh nhiệt độ, tỉ lệ xuất hiện theo mùa.
   Ảnh cảnh của từng thời tiết tải ở tab "Khung cảnh nền", mô tả sửa ngay ở dòng của nó. */
const weatherFormFrom = id => {
  const w = by(WEATHER, id);
  return { type: 'weather', isNew: false, d: { id, name: w.name, customers: w.customers, rain: !!w.rain, temp: TEMP.weather[id] || 0,
    w: Object.fromEntries(SEASONS.map(se => [se.id, (WEATHER_BY_SEASON[se.id] || {})[id] || 0])) } };
};
const newWeatherForm = () => ({ type: 'weather', isNew: true, d: { id: 'tt' + Math.random().toString(36).slice(2, 7), name: '', customers: 1, rain: false, temp: 0, w: Object.fromEntries(SEASONS.map(se => [se.id, 10])) } });

function weatherList() {
  const rows = WEATHER.map(w => {
    const builtin = Workshop.isBuiltinWeather(w.id), custom = Workshop.isCustomWeather(w.id);
    const seas = SEASONS.filter(se => (WEATHER_BY_SEASON[se.id] || {})[w.id] > 0).map(se => se.name).join(', ') || 'chưa mùa nào';
    return entryRow('weather:' + w.id, w.name, w.id, null, 0,
      '<span class="empty2">Khách ×' + w.customers + (w.rain ? ', có mưa' : '') + ', nhiệt độ ' + ((TEMP.weather[w.id] || 0) > 0 ? '+' : '') + (TEMP.weather[w.id] || 0) + '°C, hay gặp vào: ' + esc(seas) + '.</span>'
      + '<button class="btn small" data-act="wsweatheredit" data-id="' + w.id + '">Sửa</button>'
      + (custom ? '<button class="btn small ghost" data-act="wsweatherdel" data-id="' + w.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa') + '</button>' : ''), true, 'weather');
  }).join('');
  return wsToolbar('<button class="btn leaf" data-act="wsweathernew">Thêm thời tiết mới</button>') + '<div class="entries">' + rows + '</div>'
    + '<p class="empty2">Ảnh cảnh cho từng thời tiết tải ở tab "Khung cảnh nền". Thời tiết bạn thêm chưa có ảnh thì game vẽ tạm như trời mưa (nếu có mưa) hoặc nhiều mây.</p>';
}

function weatherForm(f) {
  const d = f.d;
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm thời tiết' : 'Sửa thời tiết: ' + esc(d.name)) + '</h2><div class="card form">'
    + '<label>Tên thời tiết<input type="text" data-wf="name" maxlength="20" value="' + esc(d.name) + '"></label>'
    + '<label>Lượng khách (1 là bình thường, 1.2 là đông, 0.6 là vắng)<input type="number" step="0.1" min="0.1" max="2" data-wf="customers" value="' + esc(d.customers) + '"></label>'
    + '<label class="chk"><input type="checkbox" data-wf="rain"' + (d.rain ? ' checked' : '') + '> Có mưa (không câu cá được, vườn lớn nhanh hơn)</label>'
    + '<label>Chênh nhiệt độ so với mức nền của mùa (°C, âm là lạnh hơn)<input type="number" step="1" min="-20" max="20" data-wf="temp" value="' + esc(d.temp) + '"></label>'
    + '<h3>Tỉ lệ xuất hiện theo mùa</h3><p class="empty2">Số càng lớn càng hay gặp, 0 là không bao giờ gặp trong mùa đó. Mỗi mùa phải còn ít nhất một thời tiết có thể xảy ra.</p>'
    + '<div class="fxrow">' + SEASONS.map(se => '<label>' + se.name + '<input type="number" min="0" max="100" data-ww="' + se.id + '" value="' + esc(d.w[se.id]) + '"></label>').join('') + '</div>'
    + '<div class="row"><button class="btn leaf" data-act="wssaveweather">Lưu thời tiết</button><button class="btn ghost" data-act="wscancel">Hủy</button></div></div></section>';
}

async function saveWeatherForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên thời tiết.', true);
  if (WEATHER.some(x => x.id !== d.id && x.name.toLowerCase() === name.toLowerCase())) return toast('Đã có thời tiết tên này.', true);
  const cu = +d.customers; if (!(cu >= 0.1 && cu <= 2)) return toast('Lượng khách phải từ 0.1 đến 2.', true);
  const w = {}; SEASONS.forEach(se => { w[se.id] = Math.max(0, Math.round(+d.w[se.id] || 0)); });
  const bad = SEASONS.find(se => !(w[se.id] > 0) && !WEATHER.some(x => x.id !== d.id && ((WEATHER_BY_SEASON[se.id] || {})[x.id] > 0)));
  if (bad) return toast('Mùa ' + bad.name + ' sẽ không còn thời tiết nào. Hãy cho thời tiết này một tỉ lệ lớn hơn 0 ở mùa đó.', true);
  const o = { id: d.id, name, customers: Math.round(cu * 100) / 100, temp: Math.round(+d.temp || 0), w }; if (d.rain) o.rain = true;
  try { await Workshop.saveWeather(o); UI.form = null; toast('Đã lưu thời tiết ' + name + '.'); }
  catch (e) { toast(e.message || 'Không lưu được.', true); }
}

Object.assign(WS_HANDLERS, {
  wsweathernew: () => { UI.form = newWeatherForm(); },
  wsweatheredit: d => { UI.form = weatherFormFrom(d.id); },
  wsweatherdel: async d => {
    const used = [S.weather, S.forecast].includes(d.id);
    try { await Workshop.deleteWeather(d.id); toast(used ? 'Đã xóa. Hôm nay hoặc ngày mai đang có thời tiết này nên game tạm hiện thời tiết đầu tiên.' : 'Đã cập nhật.'); }
    catch (e) { toast(e.message, true); }
  },
  wssaveweather: saveWeatherForm
});

document.addEventListener('change', e => {
  const t = e.target; if (!UI || !UI.form || UI.form.type !== 'weather') return;
  const d = UI.form.d;
  if (t.dataset.wf) { d[t.dataset.wf] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; save(); return; }
  if (t.dataset.ww) { d.w[t.dataset.ww] = t.value === '' ? 0 : +t.value; save(); }
});
