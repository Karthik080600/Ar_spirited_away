// Builds the "shadow box": the poster is the BACK wall; top / bottom / left / right are extensions of the
// poster's world that flare out toward the viewer. Characters stand on the floor.
// Units: 1 = poster width. Poster centre = (0,0,0). +x right, +y up, +z toward the viewer.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const loadTex = (url, raw = false) => new Promise((res, rej) => loader.load(url, t => {
  t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; res(t);
}, undefined, () => rej(new Error('Could not load ' + url))));

// ---- video loop with a cross-fade at the seam (two <video>s drawn into a canvas texture). Muted, inline.
function loopVideo(src, lite) {
  const mk = () => { const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto'; v.src = src; return v; };
  const A = mk(), B = mk(), cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.width = lite ? 480 : 640; cv.height = lite ? 270 : 360;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const st = { cur: A, other: B, ok: false, dead: false, n: 0 }; const XF = 0.9;
  A.addEventListener('loadeddata', () => { st.ok = true; });
  A.addEventListener('error', () => { st.dead = true; });
  const start = () => { for (const v of [A]) { const p = v.play(); if (p) p.catch(() => {}); } };
  function update() {
    if (!st.ok || st.dead) return false;
    if (lite && (++st.n & 1)) return false;
    const c = st.cur, o = st.other, dur = c.duration || 0;
    if (c.readyState < 2) return false;
    ctx.globalAlpha = 1; ctx.drawImage(c, 0, 0, cv.width, cv.height);
    const rem = dur - c.currentTime;
    if (dur && rem < XF) {
      if (o.paused) { try { o.currentTime = 0; } catch {} const p = o.play(); if (p) p.catch(() => {}); }
      if (o.readyState >= 2) { ctx.globalAlpha = Math.min(1, 1 - rem / XF); ctx.drawImage(o, 0, 0, cv.width, cv.height); ctx.globalAlpha = 1; }
      if (rem <= 0.04 || c.ended) { c.pause(); st.cur = o; st.other = c; }
    }
    tex.needsUpdate = true; return true;
  }
  return { tex, start, update, state: st };
}

// crop an image to a target aspect ("object-fit: cover"), centred on `focus` (fractions, y from the top)
function coverRect(imgAspect, targetAspect, focus) {
  let w = 1, h = 1;
  if (imgAspect > targetAspect) w = targetAspect / imgAspect; else h = imgAspect / targetAspect;
  const cx = Math.min(Math.max(focus[0], w / 2), 1 - w / 2);
  const cy = Math.min(Math.max(1 - focus[1], h / 2), 1 - h / 2);   // flip: three.js v=0 is the bottom
  return [cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2];
}

// Flat grid whose vertices follow P(u,v); (u,v) are IMAGE coordinates (v=0 bottom). Subdivided so the texture
// bends smoothly across the trapezoid instead of showing a diagonal seam.
function gridMesh(P, rect, map, shade, n = 18, nv = n, matOpts = {}) {
  const pos = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / nv, p = P(u, v), s = shade(p.z);
    pos.push(p.x, p.y, p.z); col.push(s, s, s);
    uv.push(rect[0] + (rect[1] - rect[0]) * u, rect[2] + (rect[3] - rect[2]) * v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, ...matOpts }));
}

export async function buildBox(L, { withPoster = false, ar = false, onProgress = () => {} } = {}) {
  const W0 = L.poster.w, H0 = L.poster.h, D = L.box.depth, W1 = L.box.frontW, H1 = L.box.frontH;
  const dim = L.box.dimFront ?? 0.55;
  const shade = z => 1 - (1 - dim) * Math.max(0, Math.min(1, z / D));
  const lerp = (a, b, t) => a + (b - a) * t;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const floorY = z => -(H0 / 2 + (H1 - H0) / 2 * (z / D));
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
  const lite = !!L.lite;
  const fxMats = [], videos = [];
  const total = 4 + L.characters.length + (withPoster ? 1 : 0); let done = 0;
  const tick = () => onProgress(++done / total);

  // ---- walls (each is an extension of the poster: the image edge that touches the poster sits on the poster edge)
  const lenSide = Math.hypot(D, (W1 - W0) / 2), lenVert = Math.hypot(D, (H1 - H0) / 2);
  const walls = {
    top: { // image bottom meets poster top; image top is at the viewer
      aspect: ((W0 + W1) / 2) / lenVert,
      P: (u, v) => { const b = V(-W0 / 2 + u * W0, H0 / 2, 0), f = V(-W1 / 2 + u * W1, H1 / 2, D); return b.lerp(f, v); } },
    bottom: { // floor: image top meets poster bottom; image bottom is at the viewer
      aspect: ((W0 + W1) / 2) / lenVert,
      P: (u, v) => { const b = V(-W0 / 2 + u * W0, -H0 / 2, 0), f = V(-W1 / 2 + u * W1, -H1 / 2, D); return b.lerp(f, 1 - v); } },
    left: { // image right edge meets poster left edge
      aspect: lenSide / ((H0 + H1) / 2),
      P: (u, v) => { const b = V(-W0 / 2, -H0 / 2 + v * H0, 0), f = V(-W1 / 2, -H1 / 2 + v * H1, D); return b.lerp(f, 1 - u); } },
    right: { // image left edge meets poster right edge
      aspect: lenSide / ((H0 + H1) / 2),
      P: (u, v) => { const b = V(W0 / 2, -H0 / 2 + v * H0, 0), f = V(W1 / 2, -H1 / 2 + v * H1, D); return b.lerp(f, u); } },
  };
  const wallRect = {};
  for (const [name, w] of Object.entries(walls)) {
    const cfg = L.walls[name], useFx = !!cfg.fx && !lite;
    const map = await loadTex(cfg.img, useFx);
    let aspectImg = map.image.width / map.image.height;
    if (cfg.video) aspectImg = 16 / 9;
    const rect = cfg.full ? [0, 1, 0, 1] : coverRect(aspectImg, w.aspect * (cfg.squash ?? 1), cfg.focus || [0.5, 0.5]); wallRect[name] = rect;   // full = the whole picture, stretched to the wall (nothing cropped)
    const m = gridMesh(w.P, rect, map, shade); m.name = 'wall-' + name;
    if (useFx) {   // flame flicker / tree sway driven by colour masks, all in one cheap fragment shader
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, uT: { value: 0 }, uMode: { value: cfg.fx === 'boiler' ? 1 : 2 }, uPx: { value: new THREE.Vector2(1 / map.image.width, 1 / map.image.height) } },
        vertexColors: true, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; varying vec3 vCol; void main(){ vUv=uv; vCol=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `precision mediump float; uniform sampler2D map; uniform float uT; uniform float uMode; uniform vec2 uPx; varying vec2 vUv; varying vec3 vCol;
          float fire(vec3 c){ return smoothstep(.45,.68,c.g)*smoothstep(.72,.95,c.r); }
          float tree(vec3 c){ return smoothstep(.30,.5,c.g)*(1.-smoothstep(-.1,.05,c.b-c.g*.62))*smoothstep(-.05,.1,c.g-c.r*1.3); }
          float gold(vec3 c){ return smoothstep(.6,.85,c.r)*smoothstep(.45,.7,c.g)*(1.-smoothstep(.2,.45,c.b)); }
          void main(){
            vec2 uv=vUv; vec3 c0=texture2D(map,uv).rgb; vec3 c=c0;
            if(uMode<1.5){
              float m=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0?1.:i==1?-1.:0., i==2?1.:i==3?-1.:0.)*uPx*7.; m=max(m,fire(texture2D(map,uv+o).rgb)); }
              m=max(m,fire(c0));
              vec2 d=vec2(sin(uv.y*140.+uT*7.)*.0016+sin(uv.y*60.-uT*4.)*.001, sin(uv.x*90.+uT*5.)*.0022+(sin(uT*9.+uv.x*30.))*.0012)*m;
              c=texture2D(map,uv+d).rgb;
              float f=fire(c); c*=1.+f*(.16*sin(uT*10.+uv.x*50.)+.1*sin(uT*17.+uv.y*30.));
              c+=vec3(.10,.035,.0)*m*(.55+.45*sin(uT*6.+uv.y*20.));
            } else {
              float m=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0?1.:i==1?-1.:0., i==2?1.:i==3?-1.:0.)*uPx*6.; m=max(m,tree(texture2D(map,uv+o).rgb)); }
              m=max(m,tree(c0));
              float sway=sin(uT*1.4+uv.y*8.+uv.x*5.)*.0042+sin(uT*2.3+uv.y*21.)*.0016;
              c=texture2D(map,uv+vec2(sway*m,sway*.35*m)).rgb;
              float gl=gold(c); c+=vec3(.22,.17,.04)*gl*(.5+.5*sin(uT*2.4+uv.x*60.+uv.y*40.));
            }
            vec3 lin=pow(c,vec3(2.2))*vCol; gl_FragColor=vec4(pow(lin,vec3(1./2.2)),1.);
          }`,
      });
      m.material = mat; fxMats.push(mat);
    }
    if (cfg.video && !lite) {   // the sky wall: Haku loop. The still image shows until the video is actually playing.
      const lv = loopVideo(cfg.video, lite); videos.push({ lv, m });
    }
    inner.add(m); tick();
  }

  // ---- red lattice railings along both edges of the bridge (real 3D, so they sell the depth)
  if (L.railing) {
    const rmap = await loadTex(L.railing.img), rh = L.railing.height ?? 0.3;
    for (const sgn of [-1, 1]) {
      const P = (u, v) => { const b = V(sgn * W0 / 2, -H0 / 2, 0).lerp(V(sgn * W1 / 2, -H1 / 2, D), 1 - u); b.y += v * rh; return b; };
      // u=0 -> viewer end, u=1 -> poster end of the texture so posts line up on both sides
      const m = gridMesh(P, [0, 1, 0, 1], rmap, shade, 10, 1, { transparent: true, alphaTest: 0.02, depthWrite: false });
      m.renderOrder = -1; m.name = 'rail'; inner.add(m);
    }
  }

  if (withPoster) {   // sharp copy of the poster, drawn exactly over the real one (also the stand-in in preview mode)
    const map = await loadTex(L.poster.img);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W0, H0), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    m.position.z = 0.001; inner.add(m); tick();
  }

  // ---- English overlay for the poster's Japanese lettering (toggle with setEnglish)
  const enTex = await loadTex('assets/poster_en.png').catch(() => null);
  const enMat = new THREE.MeshBasicMaterial({ map: enTex, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const enMesh = new THREE.Mesh(new THREE.PlaneGeometry(W0, H0), enMat); enMesh.position.z = 0.003; enMesh.visible = false; enMesh.renderOrder = 5; inner.add(enMesh);
  let enOn = false; const setEnglish = on => { enOn = !!on; if (enOn) enMesh.visible = true; };

  // ---- characters: upright cut-outs standing on the (sloped) floor
  const slope = Math.atan(((H1 - H0) / 2) / D);
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const chars = [], hit = [];
  for (const c of L.characters) {
    const map = await loadTex(c.img), w = c.h * map.image.width / map.image.height;
    const g = new THREE.Group(); const baseY = floorY(c.z) + c.h / 2; g.position.set(c.x, baseY, c.z);
    const body = new THREE.Mesh(new THREE.PlaneGeometry(w, c.h),
      new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.06, toneMapped: false }));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.15, Math.max(w * 0.32, 0.08)),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2 + slope; shadow.position.set(0, -c.h / 2 + 0.004, 0.004);
    g.add(shadow, body); inner.add(g);
    body.userData.char = c; hit.push(body);
    chars.push({ g, body, c, baseY, phase: Math.random() * 6.28, hop: -10 }); tick();
  }


  // ---- embers + a little steam near the boiler flames (positions are mapped from the picture onto the wall)
  const fx = [];
  if (!lite && L.walls.left && L.walls.left.embers) {
    const r = wallRect.left, Pl = walls.left.P;
    const toUV = (fx_, fy_) => [(fx_ - r[0]) / (r[1] - r[0]), (1 - fy_ - r[2]) / (r[3] - r[2])];   // picture fractions -> wall (u,v)
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    const mkPts = (n, color, size, additive, opacity) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      pts.frustumCulled = false; inner.add(pts); return pts;
    };
    const spots = L.walls.left.embers;   // [[fx, fy], ...] picture fractions of flame/mouth positions
    const E = [], N = 40, ep = mkPts(N, 0xffa040, 0.045, true, 0.95);
    for (let i = 0; i < N; i++) { const sp = spots[i % spots.length]; E.push({ x: sp[0] + (Math.random() - .5) * 0.06, y: sp[1], v: 0.03 + Math.random() * 0.05, ph: Math.random() * 6.28, life: Math.random() }); }
    const stp = L.walls.left.steam || [], S = [], sN = stp.length ? 14 : 0, sp2 = sN ? mkPts(sN, 0xd8d2cc, 0.16, false, 0.22) : null;
    for (let i = 0; i < sN; i++) { const q = stp[i % stp.length]; S.push({ x: q[0] + (Math.random() - .5) * 0.03, y: q[1], v: 0.03 + Math.random() * 0.03, ph: Math.random() * 6.28, life: Math.random() }); }
    fx.push((t, dt) => {
      const pa = ep.geometry.attributes.position;
      E.forEach((e, i) => { e.life += dt * 0.35; if (e.life > 1) { e.life = 0; const sp = spots[(Math.random() * spots.length) | 0]; e.x = sp[0] + (Math.random() - .5) * 0.06; e.y = sp[1]; }
        const fy = e.y - e.life * e.v * 4, fxx = e.x + Math.sin(t * 2 + e.ph) * 0.012 * e.life; const [u, v] = toUV(fxx, fy);
        const p = Pl(Math.min(Math.max(u, 0), 1), Math.min(Math.max(v, 0), 1)); pa.setXYZ(i, p.x + 0.02, p.y, p.z + 0.008); });
      pa.needsUpdate = true; ep.material.opacity = 0.75 + 0.2 * Math.sin(t * 8);
      if (sp2) { const sa = sp2.geometry.attributes.position;
        S.forEach((e, i) => { e.life += dt * 0.12; if (e.life > 1) e.life = 0; const fy = e.y - e.life * e.v * 5; const [u, v] = toUV(e.x + Math.sin(t * .7 + e.ph) * 0.02, fy);
          const p = Pl(Math.min(Math.max(u, 0), 1), Math.min(Math.max(v, 0), 1)); sa.setXYZ(i, p.x + 0.03, p.y, p.z + 0.012); }); sa.needsUpdate = true; }
    });
  }

  const camLocal = new THREE.Vector3();
  let lastT = 0;

  // ---- soot sprites on the floor, each holding a board. They run in from the floor corners, stand in the middle, and the boards are tappable.
  const BOARDS = [{ t: 'Click on' }, { t: 'Director', page: 'miyazaki' }, { t: 'Spirited Away', page: 'film' }, { t: 'Ghibli Studio', page: 'studio' }, { t: 'Voice Actors', page: 'voices' }, { t: 'for more info' }];
  const sootTex = await loadTex('assets/sprite.png');
  const boardTex = (txt, tap) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 150; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, tap ? '#fbebc0' : '#f1deb0'); g.addColorStop(1, tap ? '#e3c47c' : '#d9bd84');
    x.fillStyle = g; x.strokeStyle = tap ? '#e8c46a' : '#6e3b1d'; x.lineWidth = 10; x.beginPath(); x.roundRect(8, 8, 304, 134, 16); x.fill(); x.stroke();
    x.lineWidth = 3; x.strokeStyle = '#6e3b1d'; x.beginPath(); x.roundRect(18, 18, 284, 114, 10); x.stroke();
    x.fillStyle = '#2c160c'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let f = 54; const font = n => `700 ${n}px "Shippori Mincho",Georgia,serif`; x.font = font(f);
    while (x.measureText(txt).width > 262 && f > 20) x.font = font(--f);
    if (txt.includes(' ') && f < 40) { const [a, ...b] = txt.split(' '); x.font = font(46); const w = x.measureText(a + ' ' + b.join(' ')).width; if (w > 262) { x.fillText(a, 160, 58); x.fillText(b.join(' '), 160, 104); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; } }
    x.fillText(txt, 160, 78); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const hwAt = z => W0 / 2 + (W1 - W0) / 2 * (z / D);
  // camera (AR) mode: one row of six boards at the front of the room, in front of every character so nobody hides them.
  // preview mode keeps the original 3 x 2 cluster.
  const spriteSpots = ar ? [-0.9, -0.54, -0.18, 0.18, 0.54, 0.9].map(x => [x, Math.min(D - 0.2, 1.35)]) : [[-0.4, 0.65], [0, 0.65], [0.4, 0.65], [-0.4, 0.95], [0, 0.95], [0.4, 0.95]];
  const SPR = [];
  const sootAspect = sootTex.image.width / sootTex.image.height, SH = ar ? 0.2 : 0.24, BW = ar ? 0.34 : 0.42, BH = BW * 150 / 320;
  BOARDS.forEach((b, i) => {
    const g = new THREE.Group(); g.visible = false; inner.add(g);
    const body = new THREE.Mesh(new THREE.PlaneGeometry(SH * sootAspect, SH), new THREE.MeshBasicMaterial({ map: sootTex, transparent: true, alphaTest: 0.06, toneMapped: false }));
    body.position.y = SH / 2;
    const stick = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.1), new THREE.MeshBasicMaterial({ color: 0x5a2e14, toneMapped: false })); stick.position.y = SH + 0.03;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: boardTex(b.t, !!b.page), transparent: true, toneMapped: false }));
    board.position.y = SH + 0.08 + BH / 2; board.position.z = 0.004;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2 + slope; sh.position.set(0, 0.004, 0.004);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.15, BH + SH + 0.12), new THREE.MeshBasicMaterial({ visible: false })); pad.position.y = (BH + SH + 0.12) / 2; pad.position.z = 0.01;
    g.add(sh, body, stick, board, pad);
    pad.userData.page = b.page || null; pad.userData.sprite = i;
    SPR.push({ g, body, board, pad, i, page: b.page, state: 'off', t0: 0, from: null, to: null, dur: 2, hop: -10 });
  });
  let sprSched = null;
  const cornerOf = (i) => { const z = i % 2 ? 0.1 : D; const side = i % 4 < 2 ? -1 : 1; return [side * (hwAt(z) - 0.12), z]; };
  const hitSet = new Set(hit);
  function sprPlace(k, x, z) { k.g.position.set(x, floorY(z), z); }
  function summonSprites(delay = 0) {
    sprSched = { at: lastT + delay + 0.001, dismiss: false };
    SPR.forEach(k => { k.state = 'wait'; k.g.visible = false; hitSet.delete(k.pad); const i = hit.indexOf(k.pad); if (i >= 0) hit.splice(i, 1); });
  }
  function dismissSprites() {
    sprSched = null;
    SPR.forEach(k => { if (k.state === 'off') return; k.from = [k.g.position.x, k.g.position.z]; k.to = cornerOf(k.i); k.t0 = lastT; k.dur = 1.3; k.state = 'out'; const i = hit.indexOf(k.pad); if (i >= 0) hit.splice(i, 1); });
  }
  function updSprites(t, camera) {
    if (sprSched && t >= sprSched.at) {
      sprSched = null;
      SPR.forEach(k => { if (k.state !== 'wait') return; k.from = cornerOf(k.i); k.to = spriteSpots[k.i]; k.t0 = t + k.i * 0.25; k.dur = 2.2 + (k.i % 3) * 0.25; k.state = 'in'; sprPlace(k, k.from[0], k.from[1]); });
    }
    for (const k of SPR) {
      if (k.state === 'off' || k.state === 'wait') continue;
      const dtk = t - k.t0;
      if (k.state === 'in' || k.state === 'out') {
        if (dtk < 0) { k.g.visible = false; continue; }
        k.g.visible = true; const u = Math.min(1, dtk / k.dur), e = u * u * (3 - 2 * u);
        const x = k.from[0] + (k.to[0] - k.from[0]) * e, z = k.from[1] + (k.to[1] - k.from[1]) * e;
        sprPlace(k, x, z); const run = u < 1 ? Math.abs(Math.sin(dtk * 14)) * 0.05 : 0; k.g.position.y += run;
        k.board.rotation.z = u < 1 ? Math.sin(dtk * 14) * 0.08 : 0;
        if (u >= 1) { if (k.state === 'in') { k.state = 'on'; hit.push(k.pad); } else { k.state = 'off'; k.g.visible = false; } }
      } else {
        const since = t - k.hop, bounce = since >= 0 && since < 0.5 ? Math.sin(since / 0.5 * Math.PI) * 0.1 : 0;
        sprPlace(k, k.to[0], k.to[1]); k.g.position.y += Math.abs(Math.sin(t * 2.2 + k.i)) * 0.012 + bounce;
        k.board.rotation.z = Math.sin(t * 1.5 + k.i) * 0.03;
      }
      k.g.rotation.y = Math.max(-0.5, Math.min(0.5, Math.atan2(camLocal.x - k.g.position.x, Math.max(camLocal.z - k.g.position.z, 0.3))));
    }
  }
  const sprHop = i => { SPR[i].hop = lastT; };
  const sprOn = () => SPR.some(k => k.state === 'on' || k.state === 'in' || k.state === 'wait') || !!sprSched;
  function update(t, camera) {
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    for (const m of fxMats) m.uniforms.uT.value = t;
    for (const f of fx) f(t, dt);
    { const tgt = enOn ? 1 : 0; enMat.opacity += (tgt - enMat.opacity) * Math.min(1, dt * 8); if (!enOn && enMat.opacity < 0.01) { enMat.opacity = 0; enMesh.visible = false; } }
    camera.getWorldPosition(camLocal); root.worldToLocal(camLocal); updSprites(t, camera);
    for (const { lv, m } of videos) if (lv.update() && m.material.map !== lv.tex) { m.material.map = lv.tex; m.material.needsUpdate = true; }
    camera.getWorldPosition(camLocal); root.worldToLocal(camLocal);
    for (const k of chars) {
      const yaw = Math.atan2(camLocal.x - k.g.position.x, Math.max(camLocal.z - k.g.position.z, 0.3));
      k.body.rotation.y = Math.max(-0.55, Math.min(0.55, yaw));
      const since = t - k.hop, bounce = since >= 0 && since < 0.45 ? Math.sin(since / 0.45 * Math.PI) * 0.07 : 0;
      k.g.position.y = k.baseY + Math.sin(t * 1.3 + k.phase) * 0.004 + bounce;
    }
  }
  // ---- AR "window": only draw the room inside the poster's frame (stencil mask). rect = extra margin around the print, in poster widths.
  const maskMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  maskMesh.renderOrder = -100; maskMesh.visible = false; maskMesh.frustumCulled = false; root.add(maskMesh);
  const setClip = r => {
    const on = !!r; maskMesh.visible = on;
    if (on) { const x0 = -W0 / 2 - r.l, x1 = W0 / 2 + r.r, y0 = -H0 / 2 - r.b, y1 = H0 / 2 + r.t; maskMesh.scale.set(x1 - x0, y1 - y0, 1); maskMesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); }
    inner.traverse(o => { const ms = o.material ? [].concat(o.material) : []; for (const m of ms) { m.stencilWrite = on; if (on) { m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; } m.needsUpdate = true; } });
  };
  const poke = (c, t) => { const k = chars.find(k => k.c === c); if (k) k.hop = t; };
  const startVideos = () => videos.forEach(({ lv }) => lv.start());
  const setOpen = k => { inner.scale.set(1, 1, Math.max(0.001, k)); };   // 0 = folded flat onto the poster, 1 = fully open
  return { root, inner, update, hit, poke, startVideos, setOpen, summonSprites, dismissSprites, setEnglish, setClip, sprHop, sprOn };
}
