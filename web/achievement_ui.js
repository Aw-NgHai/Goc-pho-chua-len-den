'use strict';
/* ===== THÀNH TỰU VÀ MỤC TIÊU THEO MÙA =====
   Tab Thành tựu cho người chơi + tab Thành tựu trong Xưởng để sửa và thêm. Thưởng tự trao khi đạt (Game.checkAch). */
const ACH_METRICS = {
  served: 'Số khách đã phục vụ', income: 'Xu thu từ khách', cook: 'Số lần nấu', fish: 'Số cá câu được', harvest: 'Số lần thu hoạch', plant: 'Số lần gieo hạt',
  rep: 'Danh tiếng', mood: 'Chữa lành', day: 'Ngày trong game', ups: 'Số nâng cấp đã mua', recipes: 'Số món biết nấu', guests: 'Số khách đã gặp',
  bondlv: 'Mức thân thiết cao nhất (1 Quen mặt, 2 Quen thân, 3 Thân thiết, 4 Tri kỷ)', album: 'Số ảnh trong Album'
};
const GOAL_METRIC_KEYS = ['served', 'income', 'cook', 'fish', 'harvest', 'plant'];

/* gọi sau mỗi thao tác: trao thưởng nếu có thành tựu hoặc mục tiêu mới đạt */
function achCheck() {
  if (!S) return;
  const msgs = Game.checkAch(S);
  if (msgs.length) { setTimeout(() => { toast(msgs.join(' ')); Snd.play('chime'); }, 900); }
}

const achRewardText = a => [(+(a.reward || {}).money ? a.reward.money + ' ' + U : ''), (+(a.reward || {}).mood ? 'chữa lành +' + a.reward.mood : '')].filter(Boolean).join(', ') || 'không có thưởng';
function achCard(a) {
  const done = Game.achDone(S, a), v = Game.achVal(S, a), t = +a.target || 1, pct = done ? 100 : Math.min(100, Math.round(v / t * 100));
  return '<div class="card ach-card' + (done ? ' own' : '') + '"><div class="row between"><b>' + esc(a.name) + '</b>' + (done ? '<span class="tag ok">Xong</span>' : '<span class="empty2">' + Math.min(v, t) + '/' + t + '</span>') + '</div>'
    + '<p>' + esc(a.desc || '') + '</p><div class="bondbar"><div class="bar"><i style="width:' + pct + '%"></i></div></div><p class="empty2">Thưởng: ' + esc(achRewardText(a)) + '</p></div>';
}
function panelAch() {
  const se = Game.season(S), goals = ACHS.filter(a => Game.goalActive(S, a)), achs = ACHS.filter(a => a.kind !== 'goal');
  const gDone = goals.filter(a => Game.achDone(S, a)).length, aDone = achs.filter(a => Game.achDone(S, a)).length;
  return '<section class="panel"><h2>Thành tựu</h2><p class="lead">Làm xong việc nào game tự tặng thưởng. Mục tiêu mùa làm lại mỗi khi sang mùa mới.</p>'
    + '<h3 class="sec">Mục tiêu mùa ' + esc(se.name) + ' (' + gDone + '/' + goals.length + ')</h3>' + (goals.length ? '<div class="grid">' + goals.map(achCard).join('') + '</div>' : '<p class="empty2">Mùa này chưa có mục tiêu nào.</p>')
    + '<h3 class="sec">Thành tựu (' + aDone + '/' + achs.length + ')</h3><div class="grid">' + achs.map(achCard).join('') + '</div></section>';
}

/* ----- Xưởng ----- */
const achFormFrom = id => {
  const a = by(ACHS, id);
  return { type: 'ach', isNew: false, d: { id, kind: a.kind || 'ach', name: a.name, desc: a.desc || '', metric: a.metric, target: a.target, se: a.se || 'all', money: (a.reward || {}).money || '', mood: (a.reward || {}).mood || '' } };
};
const newAchForm = kind => ({ type: 'ach', isNew: true, d: { id: (kind === 'goal' ? 'g' : 'a') + Math.random().toString(36).slice(2, 7), kind, name: '', desc: '', metric: 'served', target: 10, se: 'all', money: '', mood: '' } });

function achRow(a) {
  const builtin = Workshop.isBuiltinAch(a.id), custom = Workshop.isCustomAch(a.id);
  const q = wsNorm(a.name + ' ' + a.id), hide = UI.wsq && q.indexOf(wsNorm(UI.wsq)) < 0;
  const se = a.kind === 'goal' ? ', mùa ' + (a.se === 'all' || !a.se ? 'nào cũng có' : ((by(SEASONS, a.se) || {}).name || a.se)) : '';
  return '<div class="entry noimg" data-q="' + esc(q) + '"' + (hide ? ' hidden' : '') + '><div class="entry-main"><div><b>' + esc(a.name) + '</b> <span class="empty">' + esc(a.id) + '</span></div>'
    + '<p class="empty2">' + esc(ACH_METRICS[a.metric] || a.metric) + ' đạt ' + a.target + se + '. Thưởng: ' + esc(achRewardText(a)) + '.</p>'
    + '<div class="row"><button class="btn small" data-act="wsachedit" data-id="' + a.id + '">Sửa</button>'
    + (custom ? '<button class="btn small ghost" data-act="wsachdel" data-id="' + a.id + '">' + (builtin ? 'Khôi phục gốc' : 'Xóa') + '</button>' : '') + '</div></div></div>';
}
function achList() {
  return wsToolbar('<button class="btn leaf" data-act="wsachnew" data-kind="ach">Thêm thành tựu</button><button class="btn leaf" data-act="wsachnew" data-kind="goal">Thêm mục tiêu mùa</button>')
    + '<h3>Thành tựu</h3><div class="entries">' + ACHS.filter(a => a.kind !== 'goal').map(achRow).join('') + '</div>'
    + '<h3>Mục tiêu mùa</h3><div class="entries">' + ACHS.filter(a => a.kind === 'goal').map(achRow).join('') + '</div>';
}
function achForm(f) {
  const d = f.d, goal = d.kind === 'goal', keys = goal ? GOAL_METRIC_KEYS : Object.keys(ACH_METRICS);
  return '<section class="panel"><h2>' + (f.isNew ? 'Thêm ' : 'Sửa ') + (goal ? 'mục tiêu mùa' : 'thành tựu') + (f.isNew ? '' : ': ' + esc(d.name)) + '</h2><div class="card form">'
    + '<label>Tên<input type="text" data-af="name" maxlength="40" value="' + esc(d.name) + '"></label>'
    + '<label>Mô tả<textarea rows="2" data-af="desc" maxlength="200">' + esc(d.desc) + '</textarea></label>'
    + '<label>Đo bằng<select data-af="metric">' + keys.map(k => opt(k, ACH_METRICS[k], d.metric)).join('') + '</select></label>'
    + '<label>Cần đạt' + (goal ? ' (tính trong riêng mùa đó)' : ' (tính từ đầu game)') + '<input type="number" min="1" data-af="target" value="' + esc(d.target) + '"></label>'
    + (goal ? '<label>Mùa<select data-af="se">' + opt('all', 'Mùa nào cũng có', d.se) + SEASONS.map(x => opt(x.id, x.name, d.se)).join('') + '</select></label>' : '')
    + '<div class="fxrow"><label>Thưởng xu<input type="number" min="0" data-af="money" value="' + esc(d.money) + '"></label><label>Thưởng chữa lành<input type="number" min="0" data-af="mood" value="' + esc(d.mood) + '"></label></div>'
    + '<div class="row"><button class="btn leaf" data-act="wssaveach">Lưu</button><button class="btn ghost" data-act="wscancel">Hủy</button></div></div></section>';
}
async function saveAchForm() {
  const d = UI.form.d, name = String(d.name || '').trim();
  if (!name) return toast('Hãy nhập tên.', true);
  if (ACHS.some(x => x.id !== d.id && x.kind === d.kind && x.name.toLowerCase() === name.toLowerCase())) return toast('Đã có mục tên này.', true);
  const target = Math.round(+d.target); if (!(target >= 1)) return toast('Số cần đạt phải từ 1 trở lên.', true);
  const o = { id: d.id, kind: d.kind, name, desc: String(d.desc || '').trim().slice(0, 200), metric: d.metric, target, reward: {} };
  if (d.kind === 'goal') o.se = d.se || 'all';
  if (+d.money > 0) o.reward.money = Math.round(+d.money); if (+d.mood > 0) o.reward.mood = Math.round(+d.mood);
  try { await Workshop.saveAch(o); UI.form = null; toast('Đã lưu ' + name + '.'); } catch (e) { toast(e.message || 'Không lưu được.', true); }
}
Object.assign(WS_HANDLERS, {
  wsachnew: d => { UI.form = newAchForm(d.kind === 'goal' ? 'goal' : 'ach'); },
  wsachedit: d => { UI.form = achFormFrom(d.id); },
  wsachdel: async d => { try { await Workshop.deleteAch(d.id); toast('Đã cập nhật.'); } catch (e) { toast(e.message, true); } },
  wssaveach: saveAchForm
});
document.addEventListener('change', e => {
  const t = e.target; if (!UI || !UI.form || UI.form.type !== 'ach' || !t.dataset.af) return;
  UI.form.d[t.dataset.af] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; save();
});
