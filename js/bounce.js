// The playable 3D castle. Loads only when a visitor gets near it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

// Colours taken from the real castles. Names must match the castle list in index.html.
const LOOKS = {
  'Hot Pink Castle':      {tower:'#e0309a', cone:'#e0309a', collar:'#e0309a', base:'#d92a93', floor:'#e53ba3', beam:'#e0309a', walls:['#e0309a','#e0309a','#e0309a'], step:'#e0309a'},
  'Yellow Turret Castle': {tower:'#179a3b', cone:'#ffc400', collar:'#d81f26', base:'#d81f26', floor:'#1262d8', beam:'#179a3b', walls:['#179a3b','#1557c4','#d81f26'], step:'#d81f26'},
  'Red Turret Castle':    {tower:'#ffc400', cone:'#dd1c1c', collar:'#159447', base:'#f26a12', floor:'#1492da', beam:'#5c2391', walls:['#f26a12','#5c2391','#5c2391'], step:'#5c2391'},
  'Green Turret Castle':  {tower:'#ffc400', cone:'#0f8f45', collar:'#f26a12', base:'#f26a12', floor:'#1492da', beam:'#5c2391', walls:['#f26a12','#159447','#5c2391'], step:'#5c2391'}
};
const BALLS = ['#e21d24','#ffc91f','#1b74e4','#21a84a','#f26a12','#ffffff','#e0309a'];
const FLOOR = .78, HALF = 1.62, MAX = 36;

export function build(stage, {calm = false, onCount = () => {}} = {}) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.12;
  const cv = renderer.domElement; stage.append(cv);

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60), world = new THREE.Group();
  scene.add(world);

  // A small painted sky, used only for reflections on the shiny vinyl
  { const g = new THREE.Scene(), c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d'), s = x.createLinearGradient(0, 0, 0, 128);
    s.addColorStop(0, '#5fa8ee'); s.addColorStop(.46, '#eaf4ff'); s.addColorStop(.52, '#7aa552'); s.addColorStop(1, '#3f6b25');
    x.fillStyle = s; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff';
    for (const [a, b, w, h] of [[40,20,46,12],[130,32,60,9],[205,14,34,16]]) { x.beginPath(); x.ellipse(a, b, w/2, h/2, 0, 0, 7); x.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({map: tex, side: THREE.BackSide})));
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(g, .02).texture; scene.environmentIntensity = .8; pm.dispose(); }
  const sun = new THREE.DirectionalLight('#fff4e2', 3); sun.position.set(4.5, 8, 5.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 22}); scene.add(sun);

  const mats = {}, vinyl = (key, more) => mats[key] ??= new THREE.MeshPhysicalMaterial({roughness: .5, clearcoat: .45, clearcoatRoughness: .25, ...more});
  const shade = m => { m.castShadow = m.receiveShadow = true; return m; };

  // Every inflated part has its own springs, so the castle flops, fills and wobbles
  const parts = [];
  const part = (mesh, x, y, z, delay, o = {}) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.add(mesh); world.add(g);
    const p = {g, y, delay, air: 0, vair: 0, rx: 0, rz: 0, vx: 0, vz: 0, flop: o.flop || 0, soft: o.soft ?? 1, parent: o.parent, h: o.h || 0, side: x < 0 ? 1 : -1, face: z < 0 ? 1 : -1};
    parts.push(p); return p;
  };
  const slab = (w, d, h, r) => {          // a box with soft, smoothly shaded edges
    const g = new THREE.BoxGeometry(1, 1, 1, 17, 17, 17), pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.copy(v).normalize();
      pos.setXYZ(i, Math.sign(v.x)*(w/2 - r) + n.x*r, Math.sign(v.y)*(h/2 - r) + n.y*r + h/2, Math.sign(v.z)*(d/2 - r) + n.z*r); nor.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  };
  const lathe = pts => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(48), 40);
  const ribs = (w, d, nx, nz) => new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI/2);

  part(shade(new THREE.Mesh(slab(5, 5, .68, .32), vinyl('base'))), 0, 0, 0, 0);
  const step = part(shade(new THREE.Mesh(slab(3, 1.35, .42, .2), vinyl('step'))), 0, 0, 3.02, .1);
  const pad = new THREE.Mesh(ribs(2.62, .98, 40, 24), vinyl('floor')); pad.receiveShadow = true;
  { const a = pad.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const e = Math.min(1, (1.31 - Math.abs(a.getX(i)))*6, (.49 - Math.abs(a.getZ(i)))*6); a.setY(i, .425 + .07*Math.abs(Math.cos(a.getZ(i)*6.4))*e); } pad.geometry.computeVertexNormals(); }
  step.g.add(pad);

  const N = 46, floor = new THREE.Mesh(ribs(4.42, 4.42, N, N), vinyl('floor')); floor.receiveShadow = true;
  const fp = floor.geometry.attributes.position, rest = new Float32Array(fp.count);
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), e = Math.max(0, Math.min(1, (2.21 - Math.max(Math.abs(x), Math.abs(z)))*5)); rest[i] = .685 + .1*Math.abs(Math.cos(z*Math.PI/.62))*e; }
  world.add(floor);

  const T = 1.86, th = 2.15;
  const towerG = lathe([[0,-.02],[.4,0],[.5,.1],[.485,.5],[.5,1.05],[.485,1.6],[.5,2.02],[.4,2.14],[0,2.16]]);
  const collarG = lathe([[0,0],[.44,0],[.6,.1],[.655,.24],[.62,.35],[.5,.37]]);
  const coneG = lathe([[.6,.33],[.632,.3],[.6,.42],[.47,.76],[.31,1.12],[.14,1.5],[.03,1.72],[0,1.74]]);
  [[-T,-T],[T,-T],[-T,T],[T,T]].forEach(([x, z], i) => {
    const g = new THREE.Group(), top = new THREE.Group(); top.position.y = th;
    top.add(shade(new THREE.Mesh(collarG, vinyl('collar', {side: THREE.DoubleSide}))), shade(new THREE.Mesh(coneG, vinyl('cone'))));
    g.add(shade(new THREE.Mesh(towerG, vinyl('tower'))), top);
    const p = part(g, x, .66, z, .35 + i*.12, {flop: .9, h: th}); p.top = top; p.tv = 0; p.ta = 0;
  });
  const tube = (len, r) => new THREE.CapsuleGeometry(r, len, 8, 24, 1).rotateZ(Math.PI/2);
  const long = tube(2.95, .25), beam = tube(2.95, .2);
  [[.98, 'w0'], [1.5, 'w1'], [2.5, 'w2']].forEach(([y, k], i) => {
    const geo = i === 2 ? beam : long;
    part(shade(new THREE.Mesh(geo, vinyl(k))), 0, y, -T, .3 + i*.16);
    for (const s of [-1, 1]) { const m = shade(new THREE.Mesh(geo, vinyl(k))); m.rotation.y = Math.PI/2; part(m, s*T, y, 0, .3 + i*.16); }
  });
  part(shade(new THREE.Mesh(beam, vinyl('beam'))), 0, 2.5, T, .7);

  // Lawn
  const lawnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#5c9a2c'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { x.strokeStyle = `hsl(${88 + Math.random()*22} ${50 + Math.random()*20}% ${24 + Math.random()*24}%)`; const a = Math.random()*512, b = Math.random()*512; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.random()*5 - 2.5, b - 4 - Math.random()*6); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; return t; })();
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.45, .34, 72), [new THREE.MeshStandardMaterial({color: '#9a6238', roughness: 1}), new THREE.MeshStandardMaterial({map: lawnTex, roughness: 1}), new THREE.MeshStandardMaterial({color: '#4a2c17'})]);
  lawn.position.y = -.17; lawn.receiveShadow = true; world.add(lawn);

  // Balls
  const balls = [], inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({roughness: .3, clearcoat: 1, clearcoatRoughness: .12}), MAX);
  inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; inst.count = 0; world.add(inst);
  let tint = 0;
  const drop = (x, z, y = 5 + Math.random()) => {
    if (balls.length >= MAX) balls.shift();
    balls.push({x: Math.max(-HALF, Math.min(HALF, x)), y, z: Math.max(-HALF, Math.min(HALF, z)), vx: (Math.random()-.5)*.8, vy: -1, vz: (Math.random()-.5)*.8, r: .17 + Math.random()*.1, c: new THREE.Color(BALLS[tint++ % BALLS.length]), sq: 0});
    onCount(balls.length);
  };
  const burst = n => { for (let i = 0; i < n; i++) setTimeout(() => drop((Math.random()-.5)*2.6, (Math.random()-.5)*2.6), i*110); };

  // Ripples across the bouncy floor
  const dents = [];
  const poke = (x, z, a) => { dents.push({x, z, a, t: 0}); if (dents.length > 14) dents.shift();
    for (const p of parts) if (p.h || p.y > .9) { p.vx += (z - p.g.position.z)*a*.55; p.vz -= (x - p.g.position.x)*a*.55; p.vair -= a*.5; } };
  const sag = (x, z) => { let s = 0; for (const d of dents) { const q = (x-d.x)**2 + (z-d.z)**2; if (q < 4) s -= d.a * Math.exp(-q*2.6) * Math.exp(-d.t*4.2) * Math.cos(d.t*17); } return s; };

  let target = 0, clock = 0, lookName = '', next = null;
  const paint = name => { const L = LOOKS[name]; lookName = name;
    for (const k of ['tower','cone','collar','base','floor','beam','step']) mats[k].color.set(L[k]);
    L.walls.forEach((c, i) => mats['w' + i].color.set(c)); };
  paint('Yellow Turret Castle');

  const H = 1/120;
  function tick() {
    for (const p of parts) {
      if (clock > p.delay || !target) { p.vair += ((target - p.air)*46 - p.vair*6.2)*H; p.air += p.vair*H; }
      if (p.air < .03) { p.air = .03; p.vair = Math.max(0, p.vair); }
      p.vx += (-p.rx*130 - p.vx*4.6)*H; p.vz += (-p.rz*130 - p.vz*4.6)*H; p.rx += p.vx*H; p.rz += p.vz*H;
      if (p.top) { p.tv += ((p.rz - p.ta)*170 - p.tv*4)*H; p.ta += p.tv*H; }
    }
    for (const d of dents) d.t += H;
    const full = parts[0].air > .6;
    for (const b of balls) {
      b.vy -= 9.8*H; b.x += b.vx*H; b.y += b.vy*H; b.z += b.vz*H; b.sq *= .93;
      const deck = FLOOR*Math.min(1.05, parts[0].air) + sag(b.x, b.z);
      if (b.y - b.r < deck && b.vy < 0) {
        const hit = -b.vy; b.y = deck + b.r;
        if (hit > .7) { poke(b.x, b.z, Math.min(.16, hit*.026)); b.sq = Math.min(.3, hit*.05); b.vy = hit*(full ? .83 : .2); b.vx += (Math.random()-.5)*.5; b.vz += (Math.random()-.5)*.5; }
        else { b.vy = 0; b.vx *= .985; b.vz *= .985; }
      }
      const e = 1.72 - b.r;
      if (b.y < 5) { if (Math.abs(b.x) > e) { b.x = Math.sign(b.x)*e; b.vx *= -.75; } if (Math.abs(b.z) > e) { b.z = Math.sign(b.z)*e; b.vz *= -.75; } }
      const cx = Math.sign(b.x)*T, cz = Math.sign(b.z)*T, dx = b.x-cx, dz = b.z-cz, q = Math.hypot(dx, dz), lim = .5 + b.r;
      if (q < lim && q > .001 && b.y < 5) { const nx = dx/q, nz = dz/q, v = b.vx*nx + b.vz*nz; b.x = cx + nx*lim; b.z = cz + nz*lim; if (v < 0) { b.vx -= 1.8*v*nx; b.vz -= 1.8*v*nz; } }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i+1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z, r = a.r+b.r, q = dx*dx+dy*dy+dz*dz;
      if (q >= r*r || q < 1e-6) continue;
      const l = Math.sqrt(q), nx = dx/l, ny = dy/l, nz = dz/l, o = (r-l)/2, v = (b.vx-a.vx)*nx + (b.vy-a.vy)*ny + (b.vz-a.vz)*nz;
      a.x -= nx*o; a.y -= ny*o; a.z -= nz*o; b.x += nx*o; b.y += ny*o; b.z += nz*o;
      if (v < 0) { const k = v*.88; a.vx += k*nx; a.vy += k*ny; a.vz += k*nz; b.vx -= k*nx; b.vy -= k*ny; b.vz -= k*nz; }
    }
    clock += H;
  }

  const M = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
  let yaw = -.5, pitch = .2, spin = 0, held = false, far = 13;
  function place(t) {
    const a0 = parts[0].air, puff = calm ? 0 : Math.sin(t*1.7)*.006;
    for (const p of parts) {
      const a = Math.max(.03, p.air + puff), limp = Math.max(0, 1 - a);
      p.g.position.y = p.y * (p === parts[0] ? 1 : Math.min(1.04, .12 + .88*a0) * (p.h || p.y < .5 ? 1 : .2 + .8*a));
      p.g.scale.set(1 + limp*.12, a, 1 + limp*.12);
      if (p.h) { p.g.rotation.set(p.rx - p.face*limp*p.flop*.5, 0, p.rz + p.side*limp*p.flop*.6); p.top.rotation.z = (p.ta - p.rz)*1.4 + p.side*limp*.5; }
      else { p.g.rotation.x = p.rx*.4; }
    }
    for (let i = 0; i < fp.count; i++) fp.setY(i, rest[i]*Math.min(1.05, a0) + sag(fp.getX(i), fp.getZ(i))*Math.min(1, (rest[i]-.68)*30));
    fp.needsUpdate = true; floor.geometry.computeVertexNormals();
    inst.count = balls.length;
    balls.forEach((b, i) => { M.compose(V.set(b.x, b.y - b.r*b.sq*.5, b.z), Q, S.set(b.r*(1+b.sq*.5), b.r*(1-b.sq), b.r*(1+b.sq*.5))); inst.setMatrixAt(i, M); inst.setColorAt(i, b.c); });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    world.rotation.y = yaw;
    cam.position.set(0, 1.75 + Math.sin(pitch)*far, Math.cos(pitch)*far); cam.lookAt(0, 1.95, 0);
  }

  // Drag to turn, tap to drop a ball. Up and down swipes still scroll the page.
  const ray = new THREE.Raycaster(), deck = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR), hit = new THREE.Vector3();
  let sx, sy, lx, moved;
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', e => { held = true; moved = 0; sx = lx = e.clientX; sy = e.clientY; spin = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!held) return; const d = e.clientX - lx; lx = e.clientX; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); if (moved > 6) { yaw += d*.008; spin = d*.008; } });
  cv.addEventListener('pointercancel', () => { held = false; });
  cv.addEventListener('pointerup', e => {
    held = false; if (moved > 6) return;
    const b = cv.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left)/b.width*2 - 1, 1 - (e.clientY - b.top)/b.height*2), cam);
    if (ray.ray.intersectPlane(deck, hit)) { world.worldToLocal(hit); drop(hit.x, hit.z); }
  });

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.75 : 2)); renderer.setSize(w, h);
    cam.aspect = w/h; far = Math.max(15.2, 17.5/Math.min(1.15, cam.aspect)); if (w > 900) cam.setViewOffset(w, h, -w*.1, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(stage); size();

  let on = false, last = 0, left = 0, frame = 0;
  function loop(ms) {
    if (!on) { frame = 0; return; }
    left += Math.min(.05, (ms - last)/1000 || 0); last = ms;
    while (left > H) { tick(); left -= H; }
    if (!held) { yaw += spin; spin *= .94; if (!calm && Math.abs(spin) < .002) yaw += .0016; }
    if (next && parts.every(p => p.air < .3)) { paint(next); next = null; target = 1; clock = 0; }
    place(ms/1000); renderer.render(scene, cam); frame = requestAnimationFrame(loop);
  }
  if (calm) { target = 1; for (const p of parts) p.air = 1; }
  let greeted = false;
  return {
    run(v) { on = v; if (v && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } if (v && !greeted) { greeted = true; target = 1; clock = 0; if (!calm) setTimeout(() => burst(6), 2100); } },
    burst,
    jump() { if (!balls.length) return burst(8); for (const b of balls) { b.vy = 5 + Math.random()*3.2; b.vx += (Math.random()-.5)*2.4; b.vz += (Math.random()-.5)*2.4; } poke(0, 0, .16); },
    show(name) { if (!LOOKS[name] || name === (next || lookName)) return; if (calm) return paint(name); next = name; target = 0; },
    advance(sec) { for (let i = 0; i < sec/H; i++) tick(); if (next && !target && parts.every(p => p.air < .3)) { paint(next); next = null; target = 1; clock = 0; } const t = performance.now(); place(t/1000); renderer.render(scene, cam); renderer.getContext().finish(); return performance.now() - t; },
    get state() { return {balls: balls.length, look: lookName, air: parts.map(p => +p.air.toFixed(2)), top: Math.max(0, ...balls.map(b => b.y))}; }
  };
}
