import * as THREE from 'three';
import { buildBox } from './scene.js?v=2.8';
import { playReveal } from './reveal.js?v=2.8';
import { initInfo, openInfo, isOpen as infoOpen } from './info.js?v=2.8';

const $ = id => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle('hidden', !on);
const stage = $('stage');
const DEG = Math.PI / 180;
const now = () => performance.now() / 1000;
const params = new URLSearchParams(location.search);
let L;                                   // layout.json
const audio = { music: null, voice: null, muted: false, ducked: false, talking: false };
const MUSIC_VOL = 0.45; let fadeT;
function musicTarget() { return audio.ducked ? 0 : audio.talking ? 0.18 : MUSIC_VOL; }
function fadeMusic() {                   // smooth fade toward the wanted level
  clearInterval(fadeT);
  fadeT = setInterval(() => {
    const m = audio.music; if (!m) return clearInterval(fadeT);
    const t = musicTarget(), d = t - m.volume;
    if (Math.abs(d) < 0.02) { m.volume = t; return clearInterval(fadeT); }
    m.volume = Math.max(0, Math.min(1, m.volume + Math.sign(d) * 0.03));
  }, 40);
}
const duck = on => { audio.ducked = !!on; fadeMusic(); };      // a video with sound is playing -> music steps aside
let curWorld, lite = false, camSwitch = null;
const VERSION = '2.8';
const isDesktop = !matchMedia('(pointer: coarse)').matches;

const setMsg = m => ($('loadMsg').textContent = m);
let toastTimer; function toast(msg, ms = 5000) { const t = $('toast'); t.textContent = msg; show('toast'); clearTimeout(toastTimer); toastTimer = setTimeout(() => show('toast', false), ms); }
function hint(msg) { if (!msg) return show('hint', false); $('hint').textContent = msg; show('hint'); }
function fail(msg) { show('loading', false); show('start', false); $('errMsg').textContent = msg; show('error'); }
async function exists(url) { try { return (await fetch(url, { method: 'HEAD', cache: 'no-store' })).ok; } catch { return false; } }

// ------------------------------------------------------------------ start-screen trailer (muted, looping)
function startIntro() {
  const v = $('introVideo'), i = L.intro; if (!i) return;
  if (i.poster) v.poster = i.poster; v.muted = true; v.src = i.video; v.play().catch(() => {});
}
function stopIntro() { const v = $('introVideo'); v.pause(); v.removeAttribute('src'); v.load(); }

// ------------------------------------------------------------------ audio (music loop + tap dialogue)
function startMusic() {                  // called straight from the button click so the browser allows playback
  stopIntro();
  const a = new Audio(L.music); a.loop = true; a.volume = 0.45;
  a.addEventListener('error', () => { audio.music = null; show('btnMute', false); });
  a.play().then(() => { audio.music = a; show('btnMute'); }).catch(() => {});
  audio.music = a;
}
$('btnCam').onclick = () => { try { camSwitch && camSwitch(); } catch (e) { toast('Could not switch camera'); } };
$('btnMute').onclick = () => {
  audio.muted = !audio.muted; $('btnMute').classList.toggle('off', audio.muted);
  if (audio.music) audio.music.muted = audio.muted; if (audio.voice) audio.voice.muted = audio.muted;
};
let capTimer;
function speak(c) {
  $('capName').textContent = c.name; $('capLine').textContent = c.line; show('caption');
  clearTimeout(capTimer); capTimer = setTimeout(() => show('caption', false), 4200);
  if (audio.voice) audio.voice.pause();
  if (c.audio) {
    const v = new Audio(c.audio); v.muted = audio.muted; audio.voice = v;
    audio.talking = true; fadeMusic();
    const restore = () => { audio.talking = false; fadeMusic(); };
    v.onended = restore; v.onerror = restore; v.play().catch(restore);
  }
}
function enableTap(el, camera, world, { global = false, canTap = null } = {}) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let sx = 0, sy = 0, st = 0;
  const target = global ? document : el;     // camera mode listens on the whole page so no overlay or MindAR element can swallow the tap
  const skip = e => global && e.target && e.target.closest && e.target.closest('button, a, input, #info, .screen:not(.hidden), .caption');
  target.addEventListener('pointerdown', e => { if (skip(e)) return; sx = e.clientX; sy = e.clientY; st = performance.now(); }, global);
  target.addEventListener('pointerup', e => {
    if (skip(e)) return;
    if (canTap ? !canTap() : (!world.root.visible || (world.root.parent && !world.root.parent.visible))) return;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10 || performance.now() - st > 600) return;   // a drag, not a tap
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    world.root.updateMatrixWorld(true); ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(world.hit, false);
    let h = hits.find(x => x.object.userData.sprite != null) || hits[0];     // a sign board wins over a character behind it
    let u = h && h.object.userData;
    if (!u || u.sprite == null) {    // backup: tap close to a board's centre on the screen (does not depend on exact ray maths)
      let best = null, bd = 60; const v = new THREE.Vector3();
      for (const o of world.hit) {
        if (o.userData.sprite == null) continue;
        o.getWorldPosition(v); v.project(camera);
        const px = (v.x + 1) / 2 * r.width + r.left, py = (1 - v.y) / 2 * r.height + r.top, d = Math.hypot(px - e.clientX, py - e.clientY);
        if (v.z < 1 && d < bd) { bd = d; best = o.userData; }
      }
      if (best) u = best;
    }
    if (params.has('debug')) toast(`tap: ${hits.length} hits, ${u ? (u.char ? 'char ' + u.char.name : 'board ' + u.sprite) : 'nothing'}`, 1500);
    if (u) {
      if (u.char) { world.poke(u.char, now()); speak(u.char); }
      else if (u.sprite != null) {
        world.sprHop(u.sprite);
        if (u.page) {
          world.dismissSprites();
          setTimeout(async () => {
            try { if (!(await openInfo(u.page, { lite }))) toast('Info pages could not load (assets/info/data.json missing?)', 6000); }
            catch (err) { console.error(err); toast('Info page error: ' + (err && err.message || err), 6000); }
          }, 250);
        }
      }
    }
  });
}

// ------------------------------------------------------------------ device motion (gyro)
class Gyro {
  constructor() {
    this.q = new THREE.Quaternion(); this.has = false;
    const eu = new THREE.Euler(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), q0 = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    this.h = e => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      const orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * DEG;
      eu.set(e.beta * DEG, e.alpha * DEG, -e.gamma * DEG, 'YXZ');
      this.q.setFromEuler(eu).multiply(q1).multiply(q0.setFromAxisAngle(z, -orient)); this.has = true;
    };
  }
  start() { window.addEventListener('deviceorientation', this.h, true); }
}
async function motionPermission() {        // iOS needs an explicit prompt, triggered by a tap
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') { try { return (await D.requestPermission()) === 'granted'; } catch { return false; } }
  return !!D;
}

// ------------------------------------------------------------------ poster target (targets.mind)
async function getTargetURL() {
  if (await exists('targets.mind')) return 'targets.mind';
  // no pre-compiled file: try compiling in the browser (slow; official offline tool is more reliable)
  setMsg('Learning the poster…');
  const src = 'https://cdn.jsdelivr.net/gh/hiukim/mind-ar-js@1.2.5/dist/mindar-image.prod.js';
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('compiler script did not load')); document.head.appendChild(s); });
  const Compiler = window.MINDAR && window.MINDAR.IMAGE && window.MINDAR.IMAGE.Compiler;
  if (!Compiler) throw new Error('compiler not available');
  const img = new Image(); img.src = L.poster.img; await img.decode();
  const c = new Compiler(); await c.compileImageTargets([img], p => setMsg(`Learning the poster… ${Math.round(p)}%`));
  return URL.createObjectURL(new Blob([await c.exportData()]));
}

// ------------------------------------------------------------------ grand reveal -> unfold -> sprites
let revealed = false, introRunning = false;
async function runIntro(world, ar = true) {            // plays once, the first time the poster (or the preview) is ready
  curWorld = world; if (revealed) return; revealed = true; showTools(false);
  introRunning = true; world.root.visible = false; hint('');
  const wantReveal = !params.has('noreveal');
  if (wantReveal) { try { await playReveal({ isMuted: () => audio.muted }); } catch (e) { console.warn('reveal failed', e); } }
  showTools(true);
  world.setOpen(0); introRunning = false; world.root.visible = true;
  const t0 = now(), dur = 1.6;
  await new Promise(res => { const step = () => { const k = Math.min(1, (now() - t0) / dur); world.setOpen(1 - Math.pow(1 - k, 3)); k < 1 ? requestAnimationFrame(step) : res(); }; step(); });
  hint(ar ? 'Tap a character · tap a sign board for info' : 'Drag to look around · pinch to zoom · tap a character'); setTimeout(() => hint(''), 5000);
  world.summonSprites(4.5);
}
function setupUI() {
  const hb = $('btnHelp'); hb.onclick = () => { if (!curWorld) return; curWorld.sprOn() ? curWorld.dismissSprites() : curWorld.summonSprites(0); };
  initInfo({ duck, opened: () => { showTools(false); if (curWorld) curWorld.dismissSprites(); hb.classList.remove('on'); show('btnMute', false); }, closed: () => { showTools(true); hb.classList.add('on'); if (audio.music) show('btnMute'); duck(false); } });
  hb.classList.add('on');
}

// ------------------------------------------------------------------ AR mode: box anchored to the tracked poster
async function startAR(motionOK) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail('This browser cannot open the camera here. Open the page over https in Chrome, Safari or Edge.');
  show('start', false); show('loading'); setMsg('Loading scene…');
  let world, targetURL, MindARThree;
  try {
    world = await buildBox(L, { withPoster: !params.has('realposter'), ar: true, onProgress: p => setMsg(`Loading scene… ${Math.round(p * 100)}%`) });
    world.startVideos(); targetURL = await getTargetURL();
    ({ MindARThree } = await import('mindar-image-three'));
  } catch (e) {
    console.warn('Tracking unavailable, using placement mode:', e);
    return fail('Poster tracking file "targets.mind" was not found next to index.html, so the room cannot attach to the poster. Compile assets/poster_target.jpg at hiukim.github.io/mind-ar-js-doc/tools/compile, download the file, and upload it to the repo root named exactly targets.mind.');
  }
  try {
    const mindar = new MindARThree({ container: stage, imageTargetSrc: targetURL, maxTrack: 1,
      filterMinCF: 0.0005, filterBeta: 200, missTolerance: 5, warmupTolerance: 5, uiLoading: 'no', uiScanning: 'no', uiError: 'no' });
    const { renderer, scene, camera } = mindar;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    camSwitch = () => mindar.switchCamera();
    const anchor = mindar.addAnchor(0);
    world.root.visible = false; world.root.matrixAutoUpdate = true; scene.add(world.root);
    // extra low-pass on the tracked pose: removes hand-shake jitter, still follows quickly when you really move
    const sm = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), tp: new THREE.Vector3(), tq: new THREE.Quaternion(), ts: new THREE.Vector3(), init: false };
    const smoothK = parseFloat(params.get('smooth')) || 0.22;
    let found = false, wasFound = false;
    anchor.onTargetFound = () => { found = true; };
    anchor.onTargetLost = () => { found = false; };
    await mindar.start();
    show('loading', false); hint(isDesktop ? 'Hold the poster up to your webcam — or use the ⟲ button to pick another camera' : 'Point the camera at the poster inside its frame');
    const cm = parseFloat(params.get('clip')); world.setClip(isFinite(cm) ? { l: cm, r: cm, t: cm, b: cm } : L.clip || null);   // the room only shows inside the frame
    let lastFoundAt = -9;
    enableTap(renderer.domElement, camera, world, { global: true, canTap: () => revealed && !introRunning && (found || now() - lastFoundAt < 0.8) });
    // Locked to this poster only: no gyroscope hand-off, no free panning. If the poster leaves the view the room disappears.
    const dbg = params.has('debug') ? Object.assign(document.body.appendChild(document.createElement('pre')), { style: 'position:fixed;left:8px;top:60px;z-index:99;color:#0f0;font:12px monospace;background:#0008;padding:6px;margin:0;pointer-events:none' }) : null;
    renderer.setAnimationLoop(() => {
      if (dbg) dbg.textContent = `v${VERSION}\nfound ${found}\nposterPlane ${!params.has('realposter')}\nroot.visible ${world.root.visible}\nclip ${params.get('clip') || 'off'}`;
      if (found) {
        lastFoundAt = now();
        anchor.group.matrix.decompose(sm.tp, sm.tq, sm.ts);
        if (!wasFound || !sm.init) { sm.p.copy(sm.tp); sm.q.copy(sm.tq); sm.s.copy(sm.ts); sm.init = true; }
        else { const d = sm.p.distanceTo(sm.tp) / Math.max(sm.s.x, 1e-6), k = Math.min(1, smoothK + d * 1.5);   // far jump -> follow faster
          sm.p.lerp(sm.tp, k); sm.q.slerp(sm.tq, k); sm.s.lerp(sm.ts, k); }
        world.root.position.copy(sm.p); world.root.quaternion.copy(sm.q); world.root.scale.copy(sm.s);
        if (!wasFound) { hint(''); if (!revealed) runIntro(world); }
      } else if (wasFound) hint('Aim the camera back at the poster');
      wasFound = found; world.root.visible = found && !introRunning;
      world.update(now(), camera); renderer.render(scene, camera);
    });
  } catch (e) {
    console.error(e);
    const denied = /denied|NotAllowed|Permission/i.test(String(e));
    if (denied) return fail('Camera permission was denied. Allow camera access in your browser settings, then try again.');
    stage.innerHTML = ''; toast('Poster tracking could not start — using placement mode.', 8000);
    return startPlacement({ camera: true, motionOK });
  }
}

// ------------------------------------------------------------------ Placement / preview mode (no poster tracking)
async function startPlacement({ camera: useCam, motionOK }) {
  show('start', false); show('loading'); setMsg('Loading scene…');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0x000000, 0);
  const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 60);
  const scene = new THREE.Scene();
  let world;
  let LP = L; try { LP = Object.assign({}, L, await (await fetch('layout.preview.json?v=' + VERSION)).json()); } catch (e) { console.warn('layout.preview.json missing, using layout.json', e); }
  try { world = await buildBox(LP, { withPoster: true, onProgress: p => setMsg(`Loading scene… ${Math.round(p * 100)}%`) }); }
  catch (e) { return fail('Could not load the scene images: ' + e.message); }
  world.startVideos(); let dist = 2.1; world.root.position.set(0, 0, -dist); scene.add(world.root);
  if (useCam) {
    try {
      const v = document.createElement('video'); v.setAttribute('playsinline', ''); v.muted = true; v.autoplay = true;
      v.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stage.appendChild(v); await v.play();
    } catch (e) { toast('Camera unavailable — showing the scene on a dark background'); }
  }
  stage.appendChild(renderer.domElement);
  const gyro = new Gyro(); if (motionOK) gyro.start();
  let ref = null, yaw = 0, pitch = 0; const pts = new Map(); let lastPinch = 0;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); });
  el.addEventListener('pointerup', e => { pts.delete(e.pointerId); lastPinch = 0; });
  el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); lastPinch = 0; });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); pts.set(e.pointerId, e);
    if (pts.size === 1) { yaw += (e.clientX - p.clientX) * 0.005; pitch += (e.clientY - p.clientY) * 0.005; pitch = Math.max(-1.2, Math.min(1.2, pitch)); }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (lastPinch) dist = Math.max(1.2, Math.min(4, dist * lastPinch / d)); lastPinch = d; world.root.position.z = -dist; }
  });
  el.addEventListener('wheel', e => { dist = Math.max(1.2, Math.min(4, dist * (1 + e.deltaY * 0.001))); world.root.position.z = -dist; }, { passive: true });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
  enableTap(el, cam, world);
  show('loading', false);
  runIntro(world, false);
  const base = new THREE.Quaternion(), d = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  renderer.setAnimationLoop(() => {
    base.identity();
    if (gyro.has) { if (!ref) ref = gyro.q.clone().invert(); base.copy(ref).multiply(gyro.q); }
    eu.set(pitch, yaw, 0); d.setFromEuler(eu); cam.quaternion.copy(d).multiply(base);
    world.root.updateMatrixWorld(true); world.update(now(), cam); renderer.render(scene, cam);
  });
}

// ------------------------------------------------------------------ Japanese <-> English toggle (eye button)
const showTools = on => { show('btnEye', on); show('btnCam', on && !!camSwitch); };
let english = false;
$('btnEye').onclick = () => {                 // poster view only: Japanese lettering on the poster <-> English
  english = !english; $('btnEye').setAttribute('aria-pressed', english);
  if (curWorld) curWorld.setEnglish(english);
};
// ------------------------------------------------------------------ boot
$('btnStart').onclick = async () => {
  startMusic();
  startAR(false);
};
$('btnPreview').onclick = async () => { const motionOK = await motionPermission(); startMusic(); startPlacement({ camera: false, motionOK }); };
(async () => {
  try { L = await (await fetch('layout.json', { cache: 'no-store' })).json(); }
  catch (e) { return fail('Could not load layout.json — make sure it is uploaded next to index.html.'); }
  lite = params.has('lite') || (!params.has('full') && (navigator.hardwareConcurrency || 8) <= 4); L.lite = lite;
  setupUI();
  if (params.has('preview')) startPlacement({ camera: false, motionOK: false }); else startIntro();
})();
