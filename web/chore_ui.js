'use strict';
/* ===== CẢNH DỌN NHÀ VÀ RỬA BÁT TRONG SỰ KIỆN =====
   node.chore = 'clean' | 'wash'; node.bgB / node.bgA = ảnh nền (của sự kiện) trước và sau khi làm.
   Không đổi trạng thái nhà thật; kết quả rẽ nhánh như cảnh nấu: lựa chọn 1 khi tốt, lựa chọn 2 khi dở. */
const CHORE = { raf: 0, timer: 0 };
const choreName = k => (k === 'wash' ? 'Rửa bát' : 'Dọn nhà');
function choreClose() { cancelAnimationFrame(CHORE.raf); clearInterval(CHORE.timer); const el = document.getElementById('choreov'); if (el) el.remove(); }
function choreShell(inner) {
  let el = document.getElementById('choreov');
  if (!el) { el = document.createElement('div'); el.id = 'choreov'; document.body.appendChild(el); }
  el.innerHTML = '<div class="veil"><div class="dialog cookbox chorebox" role="dialog" aria-modal="true">' + inner + '</div></div>'; return el;
}
const choreImg = (e, id) => (id ? imgFor('event:' + e.id + '__' + id) : '');
function choreOpen() {
  const m = UI.modal, e = m && by(STORY, m.id), node = e && Game.evFlow(e).nodes[m.node];
  if (!node || !node.chore) return;
  const kind = node.chore, before = choreImg(e, node.bgB), after = choreImg(e, node.bgA);
  const bgStyle = before ? ' style="background-image:url(\'' + esc(before) + '\')"' : '';
  const tip = kind === 'clean' ? 'Rê chuột hoặc bấm liên tục lên từng vết bẩn để lau cho sạch. Có 12 giây.' : 'Bấm vào cái bát để cọ. Bấm nhịp nhàng, bấm dồn quá nhanh sẽ trượt tay và sót bẩn. Có 20 giây.';
  const el = choreShell('<h2>' + choreName(kind) + '</h2><p class="empty2">' + tip + '</p><div class="chore-stage' + (before ? ' img' : '') + '" id="cs"' + bgStyle + '></div>'
    + '<div class="cook-info" id="ci"></div><button class="btn ghost small" id="cx">Hủy, chưa làm</button>');
  el.querySelector('#cx').onclick = choreClose;
  const stage = el.querySelector('#cs'), info = el.querySelector('#ci'), t0 = performance.now();
  let finished = false, scoreFn;
  const finish = () => {
    if (finished) return; finished = true; cancelAnimationFrame(CHORE.raf); clearInterval(CHORE.timer);
    const score = Math.max(0, Math.min(1, scoreFn())), flop = score < 0.4, pass = !flop && score >= COOK_PASS;
    Snd.play(pass ? 'coin' : 'bad');
    const src = pass && after ? after : before;
    choreShell('<h2>' + choreName(kind) + '</h2>' + (src ? '<img class="' + D_IMG + '" src="' + esc(src) + '" alt="">' : '<div class="ph big">' + (pass ? 'Chỗ cho ảnh sau khi làm' : 'Chỗ cho ảnh trước khi làm') + '</div>')
      + '<p class="cook-act"><span class="tag ' + (pass ? 'ok' : 'no') + '">' + (pass ? 'Làm xong, sạch sẽ' : flop ? 'Còn rất bẩn' : 'Chưa sạch hẳn') + '</span> <span class="tag">' + Math.round(score * 100) + '% sạch</span></p>'
      + '<button class="btn coral big" id="cd">Tiếp tục</button>');
    document.getElementById('cd').onclick = () => {
      const m2 = UI.modal, e2 = m2 && by(STORY, m2.id), node2 = e2 && Game.evFlow(e2).nodes[m2.node];
      choreClose();
      if (node2 && node2.chore && node2.choices && node2.choices.length === 2) {
        const idx = pass ? 0 : 1, c = node2.choices[idx]; if (c.fx) m2.picks.push(c.fx);
        evGo(m2, e2, c.next, m2.node + '-c' + (idx + 1));
      }
      save(); render();
    };
  };
  if (kind === 'clean') {
    const N = 5, dirt = [], pos = [[12, 30], [66, 20], [38, 56], [78, 62], [20, 74]];
    pos.forEach(([x, y], i) => { const d = document.createElement('div'); d.className = 'dirt'; d.style.left = x + '%'; d.style.top = y + '%'; stage.appendChild(d); dirt.push({ el: d, v: 1 }); });
    const scrub = (d, amt) => { if (finished || d.v <= 0) return; d.v = Math.max(0, d.v - amt); d.el.style.opacity = d.v; d.el.style.transform = 'scale(' + (0.6 + d.v * 0.4) + ')'; if (d.v <= 0) { d.el.classList.add('gone'); Snd.play('click'); } if (dirt.every(q => q.v <= 0)) finish(); };
    dirt.forEach(d => { d.el.addEventListener('pointermove', () => scrub(d, 0.04)); d.el.addEventListener('pointerdown', () => scrub(d, 0.22)); });
    scoreFn = () => dirt.reduce((a, d) => a + (1 - d.v), 0) / N;
    CHORE.timer = setInterval(() => { const left = 12 - (performance.now() - t0) / 1000; info.textContent = 'Còn ' + Math.max(0, left).toFixed(0) + ' giây'; if (left <= 0) finish(); }, 200);
  } else {
    const N = 4, plates = Array.from({ length: N }, () => ({ foam: 1, sloppy: 0, clicks: 0 })); let cur = 0, last = 0;
    stage.innerHTML = '<div class="plates">' + plates.map((p, i) => '<div class="plate" data-i="' + i + '"><div class="foam"></div></div>').join('') + '</div>';
    const els = Array.from(stage.querySelectorAll('.plate')), draw = () => els.forEach((e, i) => { e.classList.toggle('cur', i === cur && cur < N); e.classList.toggle('done', i < cur); e.firstChild.style.opacity = plates[i].foam; });
    draw();
    stage.addEventListener('pointerdown', () => {
      if (finished || cur >= N) return; const now = performance.now(), p = plates[cur];
      p.clicks++; if (now - last < 150) { p.sloppy++; info.textContent = 'Trượt tay! Bấm chậm lại.'; Snd.play('bad'); } else { p.foam = Math.max(0, p.foam - 0.14); info.textContent = ''; Snd.play('click'); }
      last = now; if (p.foam <= 0) { cur++; if (cur >= N) { draw(); return finish(); } } draw();
    });
    scoreFn = () => plates.reduce((a, p, i) => a + (i < cur ? Math.max(0, 1 - p.sloppy / Math.max(1, p.clicks) * 1.5) : (1 - p.foam) * 0.5), 0) / N;
    CHORE.timer = setInterval(() => { const left = 20 - (performance.now() - t0) / 1000; if (!info.textContent) info.textContent = 'Còn ' + Math.max(0, left).toFixed(0) + ' giây'; if (left <= 0) finish(); }, 200);
  }
}
const CHORE_HANDLERS = { evchore: () => choreOpen() };
