'use strict';
/* ===== NẤU NƯỚNG: mỗi món có các bước (cắt, xào, hấp, luộc, nướng, trộn), mỗi bước một thao tác nhỏ =====
   Màn nấu là lớp phủ riêng (#cookov) nằm ngoài khung vẽ chính, nên không bị vẽ lại khi game render. */
const cookSteps = r => (Array.isArray(r.cook) && r.cook.length ? r.cook : COOK_DEFAULT).filter(x => COOK_ACTS[x.a]);
const cookVerdict = s => (s >= 0.9 ? 'Tuyệt' : s >= 0.7 ? 'Tốt' : s >= 0.35 ? 'Tạm được' : 'Hỏng');
const COOK = { id: null, i: 0, res: [], raf: 0, key: null, ev: false };

/* ev = true: cảnh nấu trong sự kiện (không tốn nguyên liệu, không ra phần, kết quả rẽ nhánh cốt truyện) */
function cookOpen(id, ev) {
  if (!ev) { const chk = Game.cookCheck(S, id); if (chk) return result(chk); }
  Object.assign(COOK, { id, i: 0, res: [], ev: !!ev }); cookStep();
}
function cookClose() {
  cancelAnimationFrame(COOK.raf); COOK.raf = 0;
  if (COOK.key) { document.removeEventListener('keydown', COOK.key); COOK.key = null; }
  const el = document.getElementById('cookov'); if (el) el.remove(); COOK.id = null;
}
function cookShell(inner) {
  let el = document.getElementById('cookov');
  if (!el) { el = document.createElement('div'); el.id = 'cookov'; document.body.appendChild(el); }
  el.innerHTML = '<div class="veil"><div class="dialog cookbox" role="dialog" aria-modal="true">' + inner + '</div></div>'; return el;
}
function cookStep() {
  cancelAnimationFrame(COOK.raf);
  const r = by(RECIPES, COOK.id), steps = cookSteps(r);
  if (COOK.i >= steps.length) return cookEnd(r);
  const st = steps[COOK.i], act = COOK_ACTS[st.a];
  const done = steps.map((x, k) => '<i class="' + (k < COOK.i ? 'ok' : k === COOK.i ? 'cur' : '') + '"></i>').join('');
  const g = act.g, tip = g === 'cut' ? 'Bấm đúng lúc dao rơi vào vạch xanh. Cắt 5 lần.' : g === 'stir' ? 'Bấm liên tục để đảo, giữ lửa trong vùng vàng, không để cháy hay nguội.' : g === 'heat' ? 'Chờ chín tới rồi bấm Lấy ra khi thanh vào vùng xanh. Để lâu sẽ cháy.' : 'Bấm để làm.';
  const btn = g === 'cut' ? 'Cắt' : g === 'stir' ? 'Đảo' : g === 'heat' ? 'Lấy ra' : 'Làm xong';
  const el = cookShell('<h2>' + esc(r.name) + '</h2><div class="cook-steps">' + done + '</div>'
    + '<p class="cook-act"><b>' + esc(act.n) + '</b>: ' + esc(st.t) + '</p><p class="empty2">' + tip + '</p>'
    + '<div class="cook-stage"><div class="cook-track"><div class="cook-zone" id="cz"></div><div class="cook-mark" id="cm"></div></div><div class="cook-info" id="ci"></div></div>'
    + '<button class="btn coral big" id="cb">' + btn + ' (Space)</button>' + (COOK.ev ? '' : '<button class="btn ghost small" id="cx">Hủy, không nấu</button>'));
  if (el.querySelector('#cx')) el.querySelector('#cx').onclick = cookClose;
  const zone = el.querySelector('#cz'), mark = el.querySelector('#cm'), info = el.querySelector('#ci'), button = el.querySelector('#cb');
  const finish = sc => { cancelAnimationFrame(COOK.raf); COOK.res.push(sc); Snd.play(sc >= 0.7 ? 'coin' : sc >= 0.35 ? 'click' : 'bad'); button.disabled = true;
    info.innerHTML = '<b class="cv v' + (sc >= 0.9 ? 3 : sc >= 0.7 ? 2 : sc >= 0.35 ? 1 : 0) + '">' + cookVerdict(sc) + '</b>'; setTimeout(() => { COOK.i++; if (COOK.id) cookStep(); }, 700); };
  const press = fn => { if (COOK.key) document.removeEventListener('keydown', COOK.key); COOK.key = e => { if (e.code === 'Space') { e.preventDefault(); if (!button.disabled && !e.repeat) fn(); } }; document.addEventListener('keydown', COOK.key); button.onclick = () => { if (!button.disabled) fn(); }; };
  const set = (el2, a, b) => { el2.style.left = (a * 100) + '%'; if (b !== undefined) el2.style.width = (b * 100) + '%'; };
  const t0 = performance.now();
  if (g === 'prep') { zone.style.display = 'none'; mark.style.display = 'none'; info.textContent = ''; press(() => finish(1)); return; }
  if (g === 'cut') {
    let cuts = 0, sum = 0; const tri = t => { const p = (t / 1000 * 0.9) % 2; return p < 1 ? p : 2 - p; };
    set(zone, 0.42, 0.16); info.textContent = 'Đã cắt 0/5';
    const loop = now => { mark.style.left = (tri(now - t0) * 100) + '%'; COOK.raf = requestAnimationFrame(loop); }; COOK.raf = requestAnimationFrame(loop);
    press(() => { const x = tri(performance.now() - t0), d = Math.abs(x - 0.5); sum += d < 0.08 ? 1 : d < 0.2 ? 0.6 : 0.1; cuts++; info.textContent = 'Đã cắt ' + cuts + '/5'; Snd.play('click'); if (cuts >= 5) finish(sum / 5); });
  } else if (g === 'stir') {
    let v = 0.5, last = t0, inZone = 0, total = 0; const lo = 0.45, hi = 0.75, dur = 5200; set(zone, lo, hi - lo);
    const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; v = Math.max(0, Math.min(1.05, v - 0.32 * dt)); mark.style.left = Math.min(100, v * 100) + '%';
      const el2 = now - t0; if (el2 > 600) { total += dt; if (v >= lo && v <= hi) inZone += dt; } info.textContent = 'Còn ' + Math.max(0, (dur - el2) / 1000).toFixed(1) + ' giây';
      if (v >= 1.04) return finish(0.1);   // cháy
      if (el2 >= dur) return finish(total ? inZone / total : 0);
      COOK.raf = requestAnimationFrame(loop); }; COOK.raf = requestAnimationFrame(loop);
    press(() => { v = Math.min(1.05, v + 0.13); Snd.play('click'); });
  } else {   // heat: hấp, luộc, nướng
    const z = act.zone, c = 0.72, secs = act.secs; set(zone, c - z / 2, z); info.textContent = 'Đang nấu...';
    const loop = now => { const p = (now - t0) / 1000 / secs; mark.style.left = Math.min(100, p * 100) + '%'; if (p >= 1) { info.textContent = 'Cháy rồi!'; return finish(0); } COOK.raf = requestAnimationFrame(loop); }; COOK.raf = requestAnimationFrame(loop);
    press(() => { const p = (performance.now() - t0) / 1000 / secs, d = Math.abs(p - c); finish(d <= z / 4 ? 1 : d <= z / 2 ? 0.75 : d <= z ? 0.4 : 0.1); });
  }
}
function cookEndEvent(r) {
  const res = COOK.res.slice(), avg = res.reduce((a, b) => a + b, 0) / (res.length || 1), bad = res.filter(x => x < 0.35).length;
  const flop = bad >= 2 || avg < 0.4, pass = !flop && avg >= COOK_PASS;
  cancelAnimationFrame(COOK.raf); if (COOK.key) { document.removeEventListener('keydown', COOK.key); COOK.key = null; }
  const src = flop ? imgFor('recipe:' + r.id + '__hong') : imgFor('recipe:' + r.id, r.img);
  cookShell('<h2>' + esc(r.name) + '</h2>' + (src ? '<img class="' + D_IMG + '" src="' + esc(src) + '" alt="">' : '<div class="ph big">' + (flop ? 'Chỗ cho ảnh món hỏng<br>' : 'Chỗ cho ảnh<br>') + esc(r.name) + '</div>')
    + '<p class="cook-act"><span class="tag ' + (pass ? 'ok' : 'no') + '">' + (flop ? 'Món dở' : pass ? 'Nấu tốt' : 'Nấu chưa tới') + '</span> ' + res.map(x => '<span class="tag">' + cookVerdict(x) + '</span>').join(' ') + '</p>'
    + '<button class="btn coral big" id="cd">Tiếp tục</button>');
  document.getElementById('cd').onclick = () => {
    const m = UI.modal, e = m && by(STORY, m.id), node = e && Game.evFlow(e).nodes[m.node];
    cookClose();
    if (node && node.cook && node.choices && node.choices.length === 2) {
      const idx = pass ? 0 : 1, c = node.choices[idx]; if (c.fx) m.picks.push(c.fx);
      evGo(m, e, c.next, m.node + '-c' + (idx + 1));
    }
    save(); render();
  };
}
function cookEnd(r) {
  if (COOK.ev) return cookEndEvent(r);
  const out = tutResult('cook', Game.cook(S, COOK.id, { res: COOK.res })), res = COOK.res.slice();
  save(); const inf = out || {};
  cancelAnimationFrame(COOK.raf);
  if (COOK.key) { document.removeEventListener('keydown', COOK.key); COOK.key = null; }
  const last = S.log && S.log[0];
  cookShell('<h2>' + esc(r.name) + '</h2>' + '<div id="cookres"></div><button class="btn coral big" id="cd">Xong</button>');
  document.getElementById('cd').onclick = () => { cookClose(); render(); };
  cookResultFill(r, res);
}
function cookResultFill(r, res) {
  const flop = S.lastCook && S.lastCook.flop, qa = S.lastCook ? S.lastCook.qa : 0;
  const src = flop ? imgFor('recipe:' + r.id + '__hong') : imgFor('recipe:' + r.id, r.img);
  const tag = flop ? 'Món dở' : qa >= 1.5 ? 'Tuyệt hảo' : qa >= 0.5 ? 'Ngon' : 'Thường';
  document.getElementById('cookres').innerHTML = (src ? '<img class="' + D_IMG + '" src="' + esc(src) + '" alt="">' : '<div class="ph big">' + (flop ? 'Chỗ cho ảnh món hỏng<br>' + esc(r.name) : 'Chỗ cho ảnh<br>' + esc(r.name)) + '</div>')
    + '<p class="cook-act"><span class="tag ' + (flop ? 'no' : 'ok') + '">' + tag + '</span> ' + res.map(x => '<span class="tag">' + cookVerdict(x) + '</span>').join(' ') + '</p>'
    + '<p>' + esc(S.lastCook ? S.lastCook.msg : '') + '</p>';
}
const COOK_HANDLERS = {
  cook: d => tutResult('cook', Game.cook(S, d.id)),
  cookquick: d => tutResult('cook', Game.cook(S, d.id))
};
