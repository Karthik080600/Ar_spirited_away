// Grand reveal: black screen -> three shadow spirits -> the town lights come on -> Chihiro and the pig -> the title lettering.
// The poster picture itself is never altered; it is only uncovered through soft light masks, so the final frame is the original.
// Coordinates below are in the poster's own 1000 x 1425 space.
const PW = 1000, PH = 1425, K = 0.76;   // K scales the whole timeline (about 8 s in total)
const GHOSTS = [   // [x, y, radius, start (s)]  - the three big shadow spirits on the poster
  { x: 155, y: 295, r: 150, t: 0.9, eyes: [[146, 207], [163, 209]] },
  { x: 768, y: 330, r: 190, t: 2.0, eyes: [[752, 292], [787, 296]] },
  { x: 848, y: 140, r: 110, t: 3.1, eyes: [[842, 128], [858, 130]] },
];
const TINY = [[70, 262], [63, 352], [88, 268]];   // little soot-like eyes in the doorway
const LIGHTS = [   // town lights switch on one by one: [x, y, radius, start, rgb]
  { x: 180, y: 168, r: 190, t: 4.0, c: '255,120,170' }, { x: 328, y: 188, r: 170, t: 4.35, c: '255,110,160' },
  { x: 205, y: 300, r: 170, t: 4.7, c: '255,190,90' }, { x: 905, y: 110, r: 230, t: 5.05, c: '255,140,60' },
  { x: 610, y: 120, r: 190, t: 5.4, c: '255,200,120' }, { x: 640, y: 330, r: 240, t: 5.7, c: '255,160,100' },
];
const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
const prog = (t, a, d) => ease((t - a) / d);

export function playReveal({ src = 'assets/poster_target.jpg', isMuted = () => false, onStart = () => {}, onEnd = () => {} } = {}) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000;opacity:1;transition:opacity .9s ease;touch-action:none';
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const skip = document.createElement('button'); skip.textContent = 'Skip ›';
    skip.style.cssText = 'position:absolute;top:14px;right:14px;z-index:2;background:rgba(0,0,0,.5);color:#e8c46a;border:1px solid #e8c46a;border-radius:99px;padding:8px 16px;font:700 14px Georgia,serif;letter-spacing:.12em';
    wrap.append(cv, skip); document.body.append(wrap);
    const ctx = cv.getContext('2d');
    const img = new Image(); img.src = src;
    let done = false, raf = 0, t0 = 0, ac = null;

    // ---- tiny synthesised sound effects (no files): whisper, lamp ping, soft swell
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
    const master = ac && ac.createGain(); if (master) { master.gain.value = 0.5; master.connect(ac.destination); }
    const noiseBuf = ac && (() => { const b = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const sfxDone = new Set();
    const whisper = at => { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3; const g = ac.createGain();
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.16, at + 0.5); g.gain.linearRampToValueAtTime(0, at + 1.3); f.frequency.linearRampToValueAtTime(420, at + 1.3); s.connect(f); f.connect(g); g.connect(master); s.start(at); s.stop(at + 1.4); };
    const ping = (at, hz) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.14, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.9); o.connect(g); g.connect(master); o.start(at); o.stop(at + 1); };
    const swell = at => { if (!ac) return; for (const hz of [196, 294, 392]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.07, at + 1.2); g.gain.linearRampToValueAtTime(0, at + 2.8); o.connect(g); g.connect(master); o.start(at); o.stop(at + 3); } };
    const play = (key, fn) => { if (!sfxDone.has(key) && !isMuted()) { sfxDone.add(key); fn(); } };

    // ---- layout + offscreen layers
    let W = 0, H = 0, px = 0, py = 0, pw = 0, ph = 0, dpr = 1;
    const M = document.createElement('canvas'), mc = M.getContext('2d');     // light mask (poster space)
    const C = document.createElement('canvas'), cc = C.getContext('2d');     // poster uncovered through the mask
    function layout() {
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
      const k = Math.min((W * 0.98) / PW, (H * 0.97) / PH); pw = PW * k; ph = PH * k; px = (W - pw) / 2; py = (H - ph) / 2;
      const sw = Math.min(900, Math.round(pw * dpr)); M.width = C.width = sw; M.height = C.height = Math.round(sw * PH / PW);
    }
    addEventListener('resize', layout);
    const dust = Array.from({ length: 46 }, () => ({ x: Math.random() * PW, y: Math.random() * PH, v: 8 + Math.random() * 22, s: 0.6 + Math.random() * 1.8, ph: Math.random() * 6.28 }));

    function blob(g, x, y, r, a) {   // soft light blob added to the mask
      const s = M.width / PW, gr = mc.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s);
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.75})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      mc.fillStyle = gr; mc.fillRect((x - r) * s, (y - r) * s, 2 * r * s, 2 * r * s);
    }
    function glow(x, y, r, rgb, a) {   // warm additive glow drawn on the main canvas
      const s = pw / PW, X = px + x * s, Y = py + y * s, R = r * s, gr = ctx.createRadialGradient(X, Y, 0, X, Y, R);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = gr; ctx.fillRect(X - R, Y - R, 2 * R, 2 * R);
    }

    function frame(now) {
      if (done) return;
      if (!t0) { t0 = now; if (ac && ac.state === 'suspended') ac.resume(); }
      const t = (now - t0) / 1000 / K, END = 10.6;
      // ----- build the mask
      mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, M.width, M.height); mc.globalCompositeOperation = 'lighter';
      for (const g of GHOSTS) { const p = prog(t, g.t, 1.4); if (p > 0) { blob(mc, g.x, g.y, g.r * (0.25 + 0.75 * p), 0.95 * p * (0.88 + 0.12 * Math.sin(t * 2.5 + g.x))); play('g' + g.t, () => whisper(ac.currentTime)); } }
      for (const l of LIGHTS) { const p = prog(t, l.t, 0.5); if (p > 0) { const fl = 0.9 + 0.1 * Math.sin(t * 13 + l.x); blob(mc, l.x, l.y, l.r * (0.5 + 0.5 * p), p * fl); play('l' + l.t, () => ping(ac.currentTime, 520 + (l.x % 7) * 70)); } }
      const town = prog(t, 6.1, 1.5); if (town > 0) { blob(mc, 520, 330, 640 * town + 40, 1); blob(mc, 480, 140, 520 * town, 1); play('town', () => swell(ac.currentTime)); }
      const lower = prog(t, 7.4, 1.5); const wipeY = 560 + lower * 780;   // Chihiro, the pig and the credits column come up, stopping above the banner
      if (lower > 0) { const gr = mc.createLinearGradient(0, (wipeY - 170) * M.width / PW, 0, wipeY * M.width / PW); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); mc.fillStyle = gr; mc.fillRect(0, 0, M.width, wipeY * M.width / PW); }
      const text = prog(t, 8.7, 1.1);   // banner + the big title lettering sweep in left to right
      if (text > 0) { const x1 = (text * 1.25 - 0.15) * PW, s = M.width / PW; const gr = mc.createLinearGradient((x1 - 260) * s, 0, x1 * s, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); mc.fillStyle = gr; mc.fillRect(0, 1180 * s, Math.max(0, x1) * s, (PH - 1180) * s); }
      if (text >= 1) { mc.fillStyle = '#fff'; mc.fillRect(0, 0, M.width, M.height); }
      mc.globalCompositeOperation = 'source-over';
      // ----- poster through the mask
      cc.globalCompositeOperation = 'source-over'; cc.clearRect(0, 0, C.width, C.height); cc.drawImage(img, 0, 0, C.width, C.height);
      cc.globalCompositeOperation = 'destination-in'; cc.drawImage(M, 0, 0); cc.globalCompositeOperation = 'source-over';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(C, px, py, pw, ph);
      // ----- additive light: eyes, lamp glows, dust, final shine
      ctx.globalCompositeOperation = 'lighter';
      const s = pw / PW;
      for (const g of GHOSTS) { const p = prog(t, g.t + 0.5, 0.6); if (p > 0) { const bl = Math.max(0, Math.sin(t * 1.7 + g.x) > 0.93 ? 0.1 : 1); for (const [ex, ey] of g.eyes) { glow(ex, ey, 22, '255,255,230', 0.75 * p * bl); ctx.fillStyle = `rgba(255,255,240,${0.95 * p * bl})`; ctx.beginPath(); ctx.ellipse(px + ex * s, py + ey * s, 2.6 * s * 1.6, 3.4 * s * 1.6, 0, 0, 6.3); ctx.fill(); } } }
      if (t > 1.2) for (const [ex, ey] of TINY) { const a = prog(t, 1.3, 0.8) * (Math.sin(t * 1.3 + ex) > 0.9 ? 0.1 : 1); ctx.fillStyle = `rgba(255,255,240,${0.8 * a})`; ctx.beginPath(); ctx.arc(px + ex * s, py + ey * s, 1.6 * s * 1.6, 0, 6.3); ctx.fill(); }
      for (const l of LIGHTS) { const p = prog(t, l.t, 0.5); if (p > 0) glow(l.x, l.y, l.r * 0.9, l.c, 0.38 * p * (0.85 + 0.15 * Math.sin(t * 11 + l.y))); }
      for (const d of dust) { const y = (d.y - t * d.v + PH * 4) % PH, x = d.x + Math.sin(t * 0.8 + d.ph) * 14, a = 0.35 * Math.min(1, t / 2) * (0.6 + 0.4 * Math.sin(t * 2 + d.ph)); ctx.fillStyle = `rgba(255,214,150,${a})`; ctx.beginPath(); ctx.arc(px + x * s, py + y * s, d.s * s * 1.3, 0, 6.3); ctx.fill(); }
      const sh = prog(t, 9.4, 0.9); if (sh > 0 && sh < 1) { const X = px + (sh * 1.6 - 0.3) * pw; const g2 = ctx.createLinearGradient(X - 90, py, X + 90, py + ph * 0.35); g2.addColorStop(0, 'rgba(255,240,200,0)'); g2.addColorStop(0.5, 'rgba(255,240,200,0.22)'); g2.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g2; ctx.fillRect(px, py, pw, ph); }
      ctx.globalCompositeOperation = 'source-over';
      if (t >= END) return finish();
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      if (done) return; done = true; cancelAnimationFrame(raf); wrap.style.opacity = '0';
      setTimeout(() => { wrap.remove(); try { ac && ac.close(); } catch {} onEnd(); resolve(); }, 950);
    }
    skip.onclick = e => { e.stopPropagation(); finish(); };
    img.onload = () => { layout(); onStart(); raf = requestAnimationFrame(frame); };
    img.onerror = () => { done = true; wrap.remove(); resolve(); };
  });
}
