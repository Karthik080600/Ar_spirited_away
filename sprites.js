// Soot sprites run in from the screen corners, each carrying a small hoarding. Read left to right, top to bottom:
//   [Click on] [Director] [Spirited Away] [Ghibli Studio] [Voice Actors] [for more info]
// The four middle boards are buttons that open the info pages.
const BOARDS = [
  { text: 'Click on' },
  { text: 'Director', page: 'miyazaki' },
  { text: 'Spirited Away', page: 'film' },
  { text: 'Ghibli Studio', page: 'studio' },
  { text: 'Voice Actors', page: 'voices' },
  { text: 'for more info' },
];
export function createSprites({ onPick = () => {}, blip = () => {} } = {}) {
  const layer = document.createElement('div'); layer.className = 'sprites'; document.body.append(layer);
  let els = [], alive = false, hideT = 0, timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  function slots() {
    const W = innerWidth, H = innerHeight, land = W > H * 1.15, cols = land ? 6 : 3, rows = land ? 1 : 2;
    const bw = Math.max(86, Math.min(150, Math.floor((W - 16) / cols) - 10)), rh = Math.round(bw * 1.12);
    const x0 = (W - cols * (bw + 10) + 10) / 2, y0 = H - rows * rh - (land ? 14 : 26);
    return { bw, pts: BOARDS.map((_, i) => ({ x: x0 + (i % cols) * (bw + 10), y: y0 + Math.floor(i / cols) * rh })) };
  }
  function summon(delay = 0) {
    dismiss(true); alive = true; const { bw, pts } = slots(), W = innerWidth, H = innerHeight;
    const corners = [[-bw - 40, -bw - 40], [W + 40, -bw - 40], [-bw - 40, H + 40], [W + 40, H + 40]];
    els = BOARDS.map((b, i) => {
      const el = document.createElement('div'); el.className = 'sp' + (b.page ? ' tap' : ''); el.style.width = bw + 'px';
      el.innerHTML = `<div class="board"><span>${b.text}</span></div><div class="stick"></div><img class="soot" src="assets/sprite.png" alt="" draggable="false">`;
      const c = corners[i % 4]; el.style.transform = `translate(${c[0]}px,${c[1]}px)`; layer.append(el);
      el.querySelector('.soot').style.setProperty('--f', i % 2 ? -1 : 1);
      el.addEventListener('pointerdown', e => { e.stopPropagation(); blip(); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); if (b.page) { clearTimeout(hideT); timers.push(setTimeout(() => onPick(b.page), 220)); } });
      timers.push(setTimeout(() => {
        el.classList.add('run'); el.style.transitionDuration = (1.7 + Math.random() * 0.8) + 's';
        requestAnimationFrame(() => { el.style.transform = `translate(${pts[i].x}px,${pts[i].y}px) rotate(${(i % 2 ? 1 : -1) * 1.5}deg)`; });
        const done = () => { el.classList.remove('run'); el.classList.add('idle'); el.style.animationDelay = (-i * 0.4) + 's'; };
        el.addEventListener('transitionend', done, { once: true }); timers.push(setTimeout(done, 2800));
      }, delay + i * 240));
      return el;
    });
    hideT = setTimeout(() => dismiss(), delay + 32000);   // they scurry off if nobody taps
  }
  function dismiss(instant) {
    clearTimeout(hideT); clear();
    const old = els; els = []; alive = false; const W = innerWidth, H = innerHeight;
    old.forEach((el, i) => {
      if (instant) return el.remove();
      el.classList.remove('idle'); el.classList.add('run'); el.style.transitionDuration = '1.1s';
      const c = [[-200, -200], [W + 200, -200], [-200, H + 200], [W + 200, H + 200]][i % 4]; el.style.transform = `translate(${c[0]}px,${c[1]}px)`;
      setTimeout(() => el.remove(), 1300);
    });
  }
  addEventListener('resize', () => { if (alive) { const { bw, pts } = slots(); els.forEach((el, i) => { el.style.width = bw + 'px'; el.style.transitionDuration = '.3s'; el.style.transform = `translate(${pts[i].x}px,${pts[i].y}px)`; }); } });
  return { summon, dismiss, isOn: () => alive, hide: () => { layer.style.display = 'none'; }, show: () => { layer.style.display = ''; } };
}
