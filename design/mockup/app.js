import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

// What the screen shows. In the real app these come from the car.
const BASE = { gear: 'D', speed: 42, left: 0, right: 0, signal: '', night: false, note: '' }; // left and right: 0 clear, 1 close, 2 very close
const SCREENS = [
  ['Driving, day', {}],
  ['Driving, night', { speed: 68, night: true }],
  ['Signalling left', { speed: 54, signal: 'L' }],
  ['Slow parking, from above', { speed: 3, left: 1, right: 2 }],
  ['Parked', { gear: 'P', speed: 0 }],
];
// Blind spots are left out of the first version. The red shadow beside the car on the road,
// and the 'close' and 'nodata' notes below, stay in the code for when they come back.
// The parking corners still use the same shadow.
const st = { ...BASE };
// What is on screen right now, easing towards st.
const now = { v: 42, night: 0, road: 1, L: 0, R: 0, closeL: 0, closeR: 0, view: 'road', blink: 0, off: 0 };
// Camera poses: distance, angle around the car, height angle, look-at point, lens, picture shift.
const pose = (pos, at, fov, shift) => { const d = pos.map((a, i) => a - at[i]), r = Math.hypot(...d); return { r, az: Math.atan2(d[0], -d[2]), el: Math.asin(d[1] / r), at, fov, shift }; };
const VIEWS = {
  road: pose([0, 6.4, -13.2], [0, .2, 3.4], 25.2, 34),
  over: pose([0, 13.6, -7.4], [0, 0, .15], 25, 30),
  parked: pose([-6.2, 3.6, -8.2], [0, .55, 0], 27, 50),
};

const R = new T.WebGLRenderer({ antialias: true });
R.toneMapping = T.NeutralToneMapping;
$('fit').prepend(R.domElement);
R.domElement.setAttribute('role', 'img');
R.domElement.setAttribute('aria-label', '3D view of your car');
const scene = new T.Scene();
scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
scene.background = new T.Color();
const cam = new T.PerspectiveCamera(25, 16 / 9, .5, 300);
const key = new T.DirectionalLight(0xffffff, 1.35); key.position.set(-5, 9, -3);
const fill = new T.DirectionalLight(0xc6daee, .45); fill.position.set(6, 4, 1);
const lampL = new T.PointLight(0xe2221a, 0, 6, 1.6), lampR = lampL.clone(), amber = new T.PointLight(0xffa21f, 0, 1.4, 1.8);
scene.add(key, fill, lampL, lampR, amber);

// Flat things on the ground are drawn by small shaders, so they can move and fade cheaply.
const ground = (w, l, z, y, order, uniforms, body) => {
  const m = new T.Mesh(new T.PlaneGeometry(w, l), new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 p;${Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isColor ? 'vec3' : 'float'} ${k};`).join('')}
      float dn(float a,float b,float x){return 1.-smoothstep(a,b,x);}
      void main(){${body}}`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.renderOrder = order; scene.add(m); return uniforms;
};
const f = v => ({ value: v });
const road = ground(14.2, 88, 31, 0, 0, { off: f(0), night: f(0), op: f(1) }, `
  float ax=abs(p.x),z=p.y,d=mod(z+off+20.,5.2);
  vec3 rc=mix(vec3(.718,.749,.776),vec3(.125,.153,.176),night),ln=mix(vec3(1.),vec3(.498,.545,.58),night);
  float edge=dn(.045,.075,abs(ax-5.5)),dash=dn(.045,.075,abs(ax-1.85))*smoothstep(0.,.05,d)*dn(2.25,2.3,d);
  float w=1.3+max(0.,z-2.)*.17,pool=exp(-pow(p.x/w,2.))*smoothstep(2.,6.,z)*dn(8.,34.,z)*night;
  vec3 c=mix(rc,ln,max(edge*.75,dash))+pool*vec3(.13,.135,.12);
  gl_FragColor=vec4(c,dn(5.7,7.1,ax)*dn(14.,66.,z)*op);`);
const path = ground(.72, 60, 21, .004, 1, { night: f(0), op: f(1) }, `
  float x=abs(p.x)/.36,z=p.y;vec3 c=mix(vec3(.247,.525,.878),vec3(.239,.561,.878),night);
  gl_FragColor=vec4(c,dn(.86,1.,x)*dn(10.,46.,z)*smoothstep(.5,4.5,z)*.9*op);`);
const pad = ground(13, 13, 0, .001, 0, { night: f(0), op: f(0) }, `
  float r=length(p)/6.5;gl_FragColor=vec4(mix(vec3(1.),vec3(.157,.188,.216),night),dn(.25,1.,r)*mix(.9,1.,night)*op);`);
const shade = ground(3.1, 6.5, 0, .01, 3, { night: f(0) }, `
  float x=abs(p.x)/1.55,z=abs(p.y)/3.25,r=pow(pow(x,3.2)+pow(z,4.2),1./3.6);
  gl_FragColor=vec4(mix(vec3(.086,.118,.149),vec3(0.),night),dn(.42,1.,r)*mix(.74,.95,night));`);
const glow = ground(12, 12, 0, .02, 4, { L: f(0), R: f(0), cL: f(new T.Color()), cR: f(new T.Color()), corner: f(0) }, `
  vec2 q=max(vec2(0.),abs(p)-vec2(.62,1.95));float d=length(q),z=p.y;vec4 o=vec4(0.);
  for(int i=0;i<2;i++){float s=i==0?1.:-1.,x=p.x*s;
    float side=pow(dn(.18,2.7,d),1.25)*smoothstep(-.05,.85,x)*dn(.2,2.5,z)*smoothstep(-4.6,-2.4,z);
    float cn=pow(dn(.18,2.1,d),1.25)*dn(.8,2.9,length(vec2(x-.95,z-2.24)))*smoothstep(-.1,.7,x);
    float a=min(1.,mix(side,cn,corner)*1.05)*(i==0?L:R);vec3 c=i==0?cL:cR;
    float t=a+o.a*(1.-a);o=vec4(t>0.?(c*a+o.rgb*o.a*(1.-a))/t:c,t);}
  gl_FragColor=o;`);

// Materials, by the names in the model file.
const M = (color, roughness, metalness = 0, x = {}) => new T.MeshPhysicalMaterial({ color, roughness, metalness, side: 2, ...x });
const paint = M('#d3d7db', .36, .05, { clearcoat: 1, clearcoatRoughness: .08 });
const tail = M(0x8a0f0d, .3, 0, { transparent: true, opacity: .5, emissive: 0x8a0500, emissiveIntensity: .7, envMapIntensity: .35 });
const orange = new T.MeshBasicMaterial({ color: 0xffa11a, side: 2, toneMapped: false });
const dark = M(0x0a0b0c, .55), chrome = M(0xcfd4d8, .28, .9), grey = M(0x8a9094, .4, .6);
const glass = M(0x06090b, .16, 0, { envMapIntensity: .75, clearcoat: .5, clearcoatRoughness: .15 });
const MATS = {
  CarPaint: paint, red_glass: tail, lampL: tail, lampR: tail, glas: glass, glass_surr: glass, glass_Alph: glass,
  roof_glass: new T.MeshStandardMaterial({ color: 0x12171b, roughness: .75, envMapIntensity: .12, side: 2 }),
  Tail_Light_Emis: new T.MeshBasicMaterial({ color: 0xff2418, side: 2, toneMapped: false }),
  Chrome_Map_B: chrome, Chrome_Rim: chrome, chrome_Light: chrome, Badge: chrome, Metal_Map_TL: grey, Metal_Map_B: grey, caliper1: M(0x5c6266, .5, .7),
  tire: M(0x0c0d0e, .92), Black_Plastic_Map_B: M(0x0d0f10, .75), Under: M(0x101214, .85), joints: M(0x14181b, .8), mirrors: M(0x9fb0bb, .15, .6),
  Map_C: M(0x15181b, .7), HL_Map: M(0xdfe6ea, .3), Metal_Map_HL: M(0xdfe6ea, .3), Light_Glass: M(0x000000, .1, 0, { transparent: true, opacity: .35 }),
  TL_Alpha: M(0x8a0f0d, .4, 0, { transparent: true, opacity: .12, depthWrite: false }), orange_glass: tail, TL_Map: tail,
};
const lamps = {};

async function loadCar() {
  const res = await fetch('car.glb'); if (!res.ok) throw new Error('car file ' + res.status);
  const total = 2546920, parts = []; let got = 0;
  for (const rd = res.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('load').textContent = `Loading your car, ${Math.min(99, Math.round(got / total * 100))}%`; }
  const car = (await new GLTFLoader().parseAsync(await new Blob(parts).arrayBuffer(), '')).scene;
  car.traverse(o => { if (o.isMesh) { const n = o.material.name; o.material = MATS[n] || dark; if (n === 'lampL' || n === 'lampR') lamps[n] = o; } });
  scene.add(car);
}

// Drawing size and layout scale follow the stage.
const size = () => { const w = $('fit').clientWidth, h = $('fit').clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); $('ui').style.transform = `scale(${w / 1920})`; };
const ro = new ResizeObserver(size); ro.observe($('fit'));

const mix = (a, b, k) => a + (b - a) * k, ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
let from = VIEWS.road, cur = VIEWS.road, camT = 1;
const lerpPose = (a, b, k) => ({ r: mix(a.r, b.r, k), az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), at: a.at.map((v, i) => mix(v, b.at[i], k)), fov: mix(a.fov, b.fov, k), shift: mix(a.shift, b.shift, k) });
const show = (id, on) => $(id).classList.toggle('off', !on);
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const RED = new T.Color(.886, .133, .102), AMB = new T.Color(.933, .62, .039), DAY = new T.Color('#eceff2'), NIGHT = new T.Color('#0d1114');

function step(dt) {
  const calm = still.matches, k = r => calm ? 1 : 1 - Math.exp(-dt * r), P = st.gear === 'P';
  // speed
  const goal = st.speed, a = (goal < now.v ? 24 : 13) * dt; now.v = calm ? goal : now.v + Math.max(-a, Math.min(a, goal - now.v));
  // which view
  const slow = now.view === 'over' ? now.v < 11 : now.v < 7, view = P ? 'parked' : slow ? 'over' : 'road';
  if (view !== now.view) { now.view = view; from = cur; camT = 0; }
  camT = calm ? 1 : Math.min(1, camT + dt / 1.5); cur = lerpPose(from, VIEWS[view], ease(camT));
  const over = view === 'over';
  // easing values
  now.night += ((st.night ? 1 : 0) - now.night) * k(3.2); now.road += ((view === 'road' ? 1 : 0) - now.road) * k(view === 'road' ? 2.4 : 5);
  const cn = camT > .5 ? (over ? 1 : 0) : glow.corner.value, open = camT > .55;
  for (const s of ['L', 'R']) {
    const lvl = st.note === 'close' ? 2 : s === 'L' ? st.left : st.right, near = lvl > 0 && !P && (over === (st.speed < 7));
    now['close' + s] = near && open ? Math.min(1, now['close' + s] + (calm ? 1 : dt / 2)) : 0;
    now[s] += ((near && open ? st.note ? .42 : 1 : 0) - now[s]) * k(near ? 5 : 3.5);
    const near2 = lvl > 1 ? T.MathUtils.smoothstep(now['close' + s], .45, .9) : 0, c = glow['c' + s].value; if (near) c.copy(RED).lerp(AMB, over ? 1 - near2 : 0);
    const pulse = calm ? 1 : .93 + .07 * Math.sin(performance.now() / 260); glow[s].value = now[s] * pulse * (over ? .85 + .15 * near2 : 1);
    const l = s === 'L' ? lampL : lampR; l.color.copy(c); l.intensity = glow[s].value * mix(12, 16, now.night); l.position.set((s === 'L' ? 1 : -1) * 1.9, .55, cn ? 2.6 : -1.3);
    const chip = $(s === 'L' ? 'cl' : 'cr'), on = near && open && !st.note; chip.classList.toggle('off', !on); chip.classList.toggle('show', on);
    if (on) { const side = s === 'L' ? 'left' : 'right', very = near2 > .5; text(chip.lastElementChild, over ? `${very ? 'Very close' : 'Close'}, front ${side}` : `Car on your ${side}`); chip.querySelector('path').setAttribute('fill', over && !very ? '#b06f00' : '#d3241b'); }
  }
  glow.corner.value = cn;
  const note = !!st.note && view === 'road' && open; $('cm').classList.toggle('off', !note); $('cm').classList.toggle('show', note);
  // movement
  const m = calm ? 0 : now.v / 3.6 * dt; now.off = (now.off + m) % 520; road.off.value = now.off; // The wheels stay still, so the car can be drawn once and kept.
  // signals
  const sig = st.signal; now.blink = sig ? now.blink + dt : 0; const lit = !!sig && (calm || now.blink % .72 < .4);
  for (const s of ['L', 'R']) { const on = lit && sig === s; if (lamps['lamp' + s]) lamps['lamp' + s].material = on ? orange : tail; show(s === 'L' ? 'al' : 'ar', on && view === 'road' && camT > .7); }
  amber.intensity = lit ? 1.4 : 0; amber.position.set((sig === 'L' ? 1 : -1) * .95, 1.05, -2.5);
  // day and night
  const n = now.night; for (const u of [road, path, pad, shade]) u.night.value = n; road.op.value = path.op.value = now.road; pad.op.value = 1 - now.road;
  scene.background.lerpColors(DAY, NIGHT, n); scene.environmentIntensity = mix(.66, .34, n); key.intensity = mix(1.35, .9, n); fill.intensity = mix(.45, .6, n); tail.emissiveIntensity = mix(.7, 1.1, n);
  // camera
  cam.position.set(cur.at[0] + cur.r * Math.cos(cur.el) * Math.sin(cur.az), cur.at[1] + cur.r * Math.sin(cur.el), cur.at[2] - cur.r * Math.cos(cur.el) * Math.cos(cur.az));
  cam.fov = cur.fov; cam.lookAt(...cur.at); cam.setViewOffset(1920, 1080, 0, cur.shift, 1920, 1080);
  // screen text
  text($('num'), String(Math.round(now.v))); show('speed', !P); show('parked', P); show('tyres', !P); show('wheels', P && camT > .75);
  $('ui').classList.toggle('over', over); $('ui').classList.toggle('night', st.night); text($('clock'), st.night ? '6:42 PM' : '2:10 PM');
}

// Buttons: one per screen, plus a loop through all of them
const NOTES = { close: ['Something close, check both sides', $('cl').querySelector('svg').outerHTML], nodata: ['Blind spot data unavailable', '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="13" cy="13" r="10"/><path d="M6 20 20 6"/></svg>'] };
const HOLD = [5.5, 6, 6.5, 7.5, 6];
let screen = 0, playing = false, heldFor = 0;
const go = i => { screen = i; heldFor = 0; Object.assign(st, BASE, SCREENS[i][1]); if (st.note) $('cm').innerHTML = NOTES[st.note][1] + '<span>' + NOTES[st.note][0] + '</span>'; sync(); };
const buttons = SCREENS.map(([name], i) => { const b = document.createElement('button'); b.type = 'button'; b.id = 's' + i; b.textContent = name; b.onclick = () => { playing = false; go(i); }; return b; });
const play = document.createElement('button'), stats = document.createElement('button'), full = document.createElement('button');
for (const [b, id, label] of [[play, 'play', ''], [stats, 'tstats', 'Hide CPU and memory'], [full, 'full', 'Full screen']]) { b.type = 'button'; b.id = id; b.className = 'alt'; b.textContent = label; }
stats.onclick = () => { const off = $('stats').classList.toggle('off'); stats.textContent = off ? 'Show CPU and memory' : 'Hide CPU and memory'; };
play.onclick = () => { playing = !playing; if (playing) heldFor = 1e3; sync(); };
full.onclick = () => $('stage').requestFullscreen().catch(() => { full.textContent = 'Full screen not available here'; });
$('ctl').append(...buttons, play, stats, full);
function sync() {
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === screen)); play.textContent = playing ? 'Pause' : 'Play all';
  [...$('gear').children].forEach(e => e.classList.toggle('is', e.textContent === st.gear)); $('gear').setAttribute('aria-label', 'Gear ' + st.gear);
}
go(0);

let last = 0;
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (playing && (heldFor += dt) > HOLD[screen]) go((screen + 1) % SCREENS.length);
  step(dt); R.render(scene, cam);
}
try {
  await loadCar(); size(); $('load').classList.add('done'); $('ui').classList.add('on');
  if (!still.matches) { playing = true; sync(); }
  R.setAnimationLoop(frame);
} catch (e) { $('load').textContent = 'The 3D car could not load here. Try reloading the page.'; console.error(e); }
