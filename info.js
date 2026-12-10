// Info pages: four "theatre" pages (film, Miyazaki, voice actors, studio). Each page = three screens
// (left / middle / right). Wide = angled screens side by side; tall = one scrolling column.
// Tap a screen = zoom it full; double-tap = back. Rotate button turns the layout sideways for portrait phones.
const VIDEOS = {
  film: 'videos/behind_the_scenes.mp4', trailer: 'videos/trailer.mp4', miyazaki: 'videos/miyazaki.mp4',
  voices: 'videos/voice_acting.mp4', studio: 'videos/studio_ghibli.mp4',
};
const FILMS = {
  miyazaki: [
    { t: 'My Neighbor Totoro', y: 1988, img: 'assets/info/posters/totoro.jpg', yt: 'https://youtu.be/S19k5S0GlNo' },
    { t: 'Spirited Away', y: 2001, img: 'assets/info/posters/spirited.jpg', yt: 'https://youtu.be/fDUFP7EeXLE' },
    { t: "Howl's Moving Castle", y: 2004, img: 'assets/info/posters/howl.jpg', yt: 'https://youtu.be/iwROgK94zcM' },
    { t: 'Princess Mononoke', y: 1997, img: 'assets/info/posters/mononoke.jpg', yt: 'https://youtu.be/vf6c6n35wr4' },
  ],
  takahata: [
    { t: 'Grave of the Fireflies', y: 1988, img: 'assets/info/posters/fireflies.jpg', yt: 'https://youtu.be/4vPeTSRd580' },
    { t: 'Only Yesterday', y: 1991, img: 'assets/info/posters/yesterday.jpg', yt: 'https://youtu.be/5gSKk-wwLsY' },
    { t: 'Pom Poko', y: 1994, img: 'assets/info/posters/pompoko.jpg', yt: 'https://youtu.be/_7cowIHjCD4' },
    { t: 'The Tale of the Princess Kaguya', y: 2013, img: 'assets/info/posters/kaguya.jpg', yt: 'https://youtu.be/PZK2y9NAaNo' },
  ],
};
const TITLES = { film: 'Spirited Away', miyazaki: 'Hayao Miyazaki', voices: 'Voice Actors', studio: 'Studio Ghibli' };

let DATA = null, root = null, th = null, hooks = {}, current = null;
const playing = new Set();
const $ = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v); }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const P = (txt, cls) => $('p', { class: cls || '', text: txt });
const H3 = txt => $('h3', { text: txt });
const IMG = (src, cls = 'wide', alt = '') => $('img', { src, class: cls, alt, loading: 'lazy' });

// ---------------------------------------------------------------- content builders
function filmLeft() {
  const f = DATA.film, el = $('div');
  el.append($('div', { class: 'facts' }, f.facts.flatMap(([a, b]) => [$('b', { text: a }), $('span', { text: b })])));
  el.append(IMG('assets/info/film/image1.jpg'));
  const S = (title, arr) => { el.append(H3(title)); arr.forEach(x => el.append(P(x))); };
  S('Introduction', f.intro); S('Synopsis', f.synopsis); S('Themes and meaning', f.themes);
  S('Animation and world-building', f.animation); S('Awards and recognition', f.awards); S('Influence on anime and world cinema', f.influence);
  el.append(IMG('assets/info/film/image2.jpg')); el.append(P('A press conference with director Hayao Miyazaki and members of the production and distribution team.', 'fine'));
  return el;
}
function filmMid() {
  const el = $('div');
  for (const c of DATA.film.chars) {
    el.append($('div', { class: 'row' }, $('div', { class: 'ph', style: `background-image:url(${c.img})` }),
      $('div', { class: 'tx' }, $('div', { class: 'nm', text: c.name }), P(c.text),
        c.name === 'Zeniba' ? P('The picture supplied for this entry shows Yubaba, not Zeniba.', 'fine') : null)));
    el.append($('div', { class: 'hr' }));
  }
  return el;
}
function miyLeft() {
  const p = DATA.miyazaki.paras, el = $('div');
  const after = { 0: ['assets/info/people/dir1.jpg', 'assets/info/people/dir2.jpg'], 1: ['assets/info/people/dir3.jpg'], 2: ['assets/info/people/dir7.jpg', 'assets/info/people/dir8.jpg'], 3: ['assets/info/people/dir9.jpg', 'assets/info/people/dir10.jpg'], 4: ['assets/info/people/dir12.jpg', 'assets/info/people/dir13.jpg', 'assets/info/people/dir14.jpg'] };
  el.append(H3('Hayao Miyazaki'));
  p.forEach((t, i) => { el.append(P(t)); (after[i] || []).forEach(s => el.append(IMG(s))); });
  return el;
}
function posterGrid(list) {
  return $('div', { class: 'grid' }, list.map(f => $('div', { class: 'pcard' }, IMG(f.img, '', f.t),
    $('h4', { text: f.t }), $('small', { text: String(f.y) }),
    $('a', { class: 'tbtn', href: f.yt, target: '_blank', rel: 'noopener' }, '▶ Trailer'))));
}
function miyMid() {
  const el = $('div');
  el.append(H3('Famous films'), posterGrid(FILMS.miyazaki));
  el.append($('div', { class: 'hr' }), H3('More of his world'), IMG('assets/info/people/dir6.jpg'),
    P("Also among his best-known works: Kiki's Delivery Service and Ponyo.", 'fine'));
  return el;
}
function actorRow(a, withPosters) {
  const works = $('div', { class: 'chips' }, (a.works || []).map(w => $('span', { text: w })));
  const folder = withPosters ? 'jp' : 'en';
  const row = $('div', { class: 'row' }, $('div', { class: 'ph', style: `background-image:url(assets/info/${folder}/${a.portrait})` }),
    $('div', { class: 'tx' }, $('div', { class: 'nm', text: a.name }), $('div', { class: 'ch', text: 'Voice of ' + a.char }),
      P(a.help), withPosters ? P(a.pop) : null, works));
  const out = $('div', {}, row);
  if (withPosters && a.posters && a.posters.length)
    out.append($('div', { class: 'minis' }, a.posters.map((s, i) => $('figure', {}, IMG('assets/info/jp/' + s, '', a.captions[i] || ''), $('figcaption', { text: a.captions[i] || '' })))));
  out.append($('div', { class: 'hr' }));
  return out;
}
function voicesLeft() { const el = $('div'); el.append(P('The original Japanese voice cast.', 'fine')); DATA.jp.forEach(a => el.append(actorRow(a, true))); return el; }
function voicesMid() { const el = $('div'); el.append(P('The English-language version features a different group of performers from the Japanese original.', 'fine')); DATA.en.forEach(a => el.append(actorRow(a, false))); return el; }
function studioLeft() {
  const s = DATA.studio, el = $('div');
  el.append(H3('Studio Ghibli')); s.intro.forEach(t => el.append(P(t)));
  el.append(H3('The founders'), IMG(s.group));
  for (const f of s.founders) {
    el.append($('div', { class: 'row' }, $('div', { class: 'ph', style: `background-image:url(${f.img})` }),
      $('div', { class: 'tx' }, $('div', { class: 'nm', text: f.name }), $('div', { class: 'ch', text: f.role }))));
    f.paras.forEach(t => el.append(P(t)));
    if (f.works) el.append($('div', { class: 'chips' }, f.works.map(w => $('span', { text: w }))));
    el.append($('div', { class: 'hr' }));
  }
  el.append(P(s.closing));
  return el;
}
function studioMid() {
  const el = $('div');
  el.append(H3('Hayao Miyazaki'), posterGrid(FILMS.miyazaki), $('div', { class: 'hr' }), H3('Isao Takahata'), posterGrid(FILMS.takahata));
  return el;
}

// ---------------------------------------------------------------- video screen
function videoScreen(key, withTrailer) {
  const wrap = $('div', { class: 'vwrap' });
  const head = $('div', { class: 'vhead' });
  const vbox = $('div', { class: 'vbox' });
  const v = $('video', { controls: '', playsinline: '', preload: 'metadata' });
  const miss = $('div', { class: 'vmiss', text: 'Video not found — upload it to the videos folder.' });
  vbox.append(v, miss); wrap.append(head, vbox);
  const track = el => {
    el.addEventListener('play', () => { playing.add(el); hooks.duck && hooks.duck(true); });
    const off = () => { playing.delete(el); if (!playing.size) hooks.duck && hooks.duck(false); };
    el.addEventListener('pause', off); el.addEventListener('ended', off);
    el.addEventListener('error', () => { miss.style.display = 'flex'; off(); });
  };
  track(v);
  const set = (src, title) => { v.pause(); v.src = src; v.load(); head.textContent = title; miss.style.display = 'none'; };
  const titles = { film: 'About Spirited Away', miyazaki: 'About Miyazaki', voices: 'Voice Dubbing: Japanese to English', studio: 'About Studio Ghibli' };
  set(VIDEOS[key], titles[key]);
  if (withTrailer) {
    const bar = $('div', { class: 'vbtns' });
    const go = $('button', { class: 'tbtn', text: '▶ Watch the trailer' });
    const back = $('button', { class: 'tbtn ghost', text: '‹ Back to About Spirited Away' }); back.style.display = 'none';
    go.onclick = () => { set(VIDEOS.trailer, 'Trailer'); v.play().catch(() => {}); go.style.display = 'none'; back.style.display = ''; };
    back.onclick = () => { set(VIDEOS[key], titles[key]); back.style.display = 'none'; go.style.display = ''; };
    bar.append(go, back); wrap.append(bar);
  }
  return wrap;
}

const PAGES = {
  film: { l: ['About the film', filmLeft], m: ['Main characters', filmMid], r: { video: 'film', trailer: true, label: 'About the making' } },
  miyazaki: { l: ['About Miyazaki', miyLeft], m: ['Famous films', miyMid], r: { video: 'miyazaki', label: 'Miyazaki on screen' } },
  voices: { l: ['Japanese cast', voicesLeft], m: ['English dub cast', voicesMid], r: { video: 'voices', label: 'Behind the voices' } },
  studio: { l: ['About the studio', studioLeft], m: ['Famous films', studioMid], r: { video: 'studio', label: 'Inside the studio' } },
};

// ---------------------------------------------------------------- koi wall (WebGL flow; static image if no WebGL / lite)
function koiWall(canvas, lite) {
  const gl = !lite && canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { canvas.style.display = 'none'; return () => {}; }
  const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
  const fs = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform float T;uniform vec2 R;uniform vec2 I;
  void main(){
    float sc=max(R.x/I.x,R.y/I.y);vec2 s=I*sc/R; vec2 uv=(v-.5)/s+.5; uv.y=1.-uv.y;
    vec2 d=vec2(sin(uv.y*6.+T*.9)+sin(uv.y*13.-T*.6)*.5, cos(uv.x*5.+T*.8)+cos(uv.x*11.+T*.55)*.5);
    uv+=d*.009+vec2(sin(T*.13)*.02+T*.004,T*.006);
    vec2 m=abs(mod(uv*2.6+1.,2.)-1.);
    vec3 col=texture2D(t,m).rgb;
    float g=smoothstep(.55,1.,sin(uv.x*9.+uv.y*5.-T*.8)*.5+.5)*.12;
    col+=vec3(g,g*.45,g*.2)*dot(col,vec3(.5));
    gl_FragColor=vec4(col*.82,1.);}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { canvas.style.display = 'none'; return () => {}; }
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n); let raf = 0, run = false;
  const img = new Image();
  img.onload = () => {
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(U('t'), 0); gl.uniform2f(U('I'), img.width, img.height);
    const t0 = performance.now();
    const rs = () => { const k = Math.min(devicePixelRatio, 1.25) * 0.8; const w = Math.max(2, Math.round(canvas.clientWidth * k)), h = Math.max(2, Math.round(canvas.clientHeight * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(U('R'), w, h); } };
    const frame = () => { if (!run) return; rs(); gl.uniform1f(U('T'), (performance.now() - t0) / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); raf = requestAnimationFrame(frame); };
    koiWall.start = () => { if (!run) { run = true; frame(); } }; koiWall.stop = () => { run = false; cancelAnimationFrame(raf); };
    if (root && !root.classList.contains('hidden')) koiWall.start();
  };
  img.src = 'assets/theatre/koi.jpg';
  return () => koiWall.stop && koiWall.stop();
}

// ---------------------------------------------------------------- build / open / close
function build(key, { lite = false } = {}) {
  th.innerHTML = '';
  const canvas = $('canvas', { id: 'koi' });
  const back = $('button', { class: 'pill back', text: '‹ BACK' });
  const rot = $('button', { class: 'pill rotbtn', text: '⟳', 'aria-label': 'Rotate layout' });
  const stage = $('div', { class: 'stage' }), rig = $('div', { class: 'rig' });
  const def = PAGES[key];
  const unit = (cls, label, body) => {
    const pane = $('div', { class: 'pane' }, $('div', { class: 'label', text: label }), body);
    return $('div', { class: 'unit ' + cls }, $('section', { class: 'screen' }, pane));
  };
  const mk = (cls, d) => { const body = $('div', { class: 'scroll' }, d[1]()); return unit(cls, d[0], body); };
  const left = mk('u-left', def.l), mid = mk('u-mid', def.m);
  const right = unit('u-right u-vid', def.r.label, videoScreen(def.r.video, def.r.trailer));
  rig.append(left, mid, right); stage.append(rig);
  th.append(canvas, $('div', { class: 'vig' }), $('div', { class: 'ptitle', text: TITLES[key] }), stage, $('div', { class: 'bar' }, back, rot));
  koiWall(canvas, lite);
  // tap = zoom a screen, double tap = back out
  let last = 0, sx = 0, sy = 0;
  const focus = u => { stage.classList.add('focus'); [left, mid, right].forEach(x => x.classList.toggle('on', x === u)); try { const d = document.documentElement; if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch {} };
  const unfocus = () => { stage.classList.remove('focus'); [left, mid, right].forEach(x => x.classList.remove('on')); try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch {} };
  stage.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 12) return;                // a scroll, not a tap
    if (e.target.closest('video, a, button')) return;
    const u = e.target.closest('.unit'); const now = Date.now();
    if (stage.classList.contains('focus')) { if (now - last < 340) { unfocus(); last = 0; } else last = now; }
    else if (u) { focus(u); last = now; }
  });
  back.onclick = close;
  const land = matchMedia('(orientation: landscape)');
  const sync = () => { if (land.matches) th.classList.remove('rot'); rot.classList.toggle('gone', land.matches); };
  sync(); land.addEventListener ? land.addEventListener('change', sync) : land.addListener(sync);
  rot.onclick = () => th.classList.toggle('rot');
}

export async function initInfo(h) {
  hooks = h || {}; root = document.getElementById('info'); th = document.getElementById('th');
  try { DATA = await (await fetch('assets/info/data.json')).json(); } catch (e) { console.warn('info data missing', e); }
}
export async function openInfo(key, opts = {}) {
  if (!DATA) { try { DATA = await (await fetch('assets/info/data.json?r=' + Date.now())).json(); } catch (e) { console.warn('info data missing', e); } }
  if (!root) { root = document.getElementById('info'); th = document.getElementById('th'); }
  if (!DATA || !PAGES[key] || !root) return false;
  current = key; root.classList.remove('hidden'); th.classList.remove('rot');
  build(key, opts); koiWall.start && koiWall.start(); hooks.opened && hooks.opened(key);
  return true;
}
export function close() {
  if (!root) return;
  root.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
  playing.clear(); hooks.duck && hooks.duck(false);
  koiWall.stop && koiWall.stop();
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch {}
  root.classList.add('hidden'); th.innerHTML = ''; current = null; hooks.closed && hooks.closed();
}
export const isOpen = () => !!current;
