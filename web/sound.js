/* Âm thanh tạm, tạo bằng code (Web Audio), không cần file. Sau này có file thật thì thay trong hàm play(). */
const Snd = (() => {
  const KEY = 'goc-pho-snd';
  let ctx = null, master = null, rainG = null, rainOn = false, musicTimer = 0, tod = 'sang', mode = 2; // 2 = nhạc + tiếng, 1 = chỉ tiếng, 0 = tắt
  try { const v = localStorage.getItem(KEY); if (v !== null) mode = +v; } catch (e) {}
  const label = () => ['Tắt', 'Chỉ tiếng', 'Nhạc + tiếng'][mode];
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return !!ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // tiếng mưa: nhiễu lọc thấp, lặp
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.06 * w) / 1.06; d[i] = last * 6; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    rainG = ctx.createGain(); rainG.gain.value = 0; src.connect(f); f.connect(rainG); rainG.connect(master); src.start();
    applyRain(); startMusic(); return true;
  }
  function tone(freq, t0, dur, vol, type, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function play(name) {
    if (mode < 1 || !init()) return;
    const t = ctx.currentTime;
    if (name === 'click') tone(620, t, 0.06, 0.07, 'triangle', 420);
    else if (name === 'bell') { tone(1318, t, 0.9, 0.14, 'sine'); tone(1976, t + 0.02, 0.7, 0.07, 'sine'); tone(2637, t + 0.03, 0.5, 0.03, 'sine'); }
    else if (name === 'coin') { tone(988, t, 0.09, 0.09, 'square'); tone(1319, t + 0.08, 0.28, 0.09, 'square'); }
    else if (name === 'leave') { tone(300, t, 0.28, 0.1, 'triangle', 190); }
    else if (name === 'chime') { [659, 784, 988].forEach((f, i) => tone(f, t + i * 0.11, 0.6, 0.09, 'sine')); }
    else if (name === 'bad') { tone(180, t, 0.2, 0.1, 'sawtooth', 140); }
    else if (name === 'sleep') { [523, 392, 330, 262].forEach((f, i) => tone(f, t + i * 0.22, 0.9, 0.08, 'sine')); }
  }
  /* nhạc nền tự sinh: vài nốt ngũ cung thưa thớt, thấp và chậm hơn về tối */
  const SCALE = [0, 2, 4, 7, 9];
  function startMusic() {
    clearTimeout(musicTimer);
    if (!ctx || mode < 2) return;
    const night = tod === 'toi' || tod === 'dem';
    const base = night ? 196 : 262;
    const n = SCALE[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0);
    const f = base * Math.pow(2, n / 12), t = ctx.currentTime + 0.05;
    tone(f, t, night ? 3.2 : 2.4, 0.035, 'sine');
    if (Math.random() < 0.45) tone(f * 1.5, t + 0.35, 2, 0.018, 'sine');
    musicTimer = setTimeout(startMusic, (night ? 3200 : 2300) + Math.random() * 1800);
  }
  function applyRain() { if (rainG) rainG.gain.setTargetAtTime(mode >= 1 && rainOn ? 0.18 : 0, ctx.currentTime, 0.6); }
  return {
    play, label, get mode() { return mode; },
    sync(o) { tod = o.time || tod; const r = !!o.rain; if (r !== rainOn) { rainOn = r; applyRain(); } },
    cycle() { mode = (mode + 1) % 3; try { localStorage.setItem(KEY, mode); } catch (e) {} if (init()) { applyRain(); startMusic(); } },
    unlock() { if (mode > 0) { if (init()) { applyRain(); } } }
  };
})();
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => Snd.unlock(), { once: true }));
