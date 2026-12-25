// The 3D scene: river, dock, player, villagers, props, light and weather (three.js).
// It drives the core tick and reports what happened through Cozy.emit.
// Core coordinates are the flat map (16 units = 1 metre here); toX / toZ convert them.
Cozy.makeWorld = () => {
  const kit = Cozy.makeModels(), { make, mesh, ball, box, cyl, group, bake, lit, rnd } = kit, V = THREE.Vector3, V3 = (x, y, z) => new V(x, y, z);
  const toX = x => (x - 256) / 16, toZ = y => (y - 200) / 16, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const BOB = V3(1.9, -.62, 9.9), WATER = -.7;                     // BOB: where the float sits, moved to whichever pool is being fished
  // Where each pool is in the world: `at` is where you stand (map units), `bob` is the pool itself.
  const POOL_AT = {
    shoreline_pool: [{ at: [0, 6.2], bob: [1.9, 9.9] }], deep_current_pool: [{ at: [-1, 11.3], bob: [1.55, 13.9] }], shadow_trench_pool: [{ at: [-1.9, 13.05], bob: [-1.5, 16.9] }],
    ship: [{ at: [.95, .62], bob: [1.9, 4.3] }, { at: [-.9, .66], bob: [-2.3, 4.5] }, { at: [2.3, .3], bob: [5, 2.7] }],
  }, POOL_GLOW = { shoreline_pool: '#ffffff', deep_current_pool: '#a8ecff', shadow_trench_pool: '#c3adff', ship_reef_pool: '#a8f4ff', ship_trench_pool: '#ffcf8a', ship_whirlpool_pool: '#e0b8ff' };
  // The colours of each sea: sky, horizon, shallow and deep water, and how strongly they take over.
  const SEAS = { reef: { sky: '#2f8dff', hor: '#c4ebff', sh: '#3b93ff', dp: '#0f3fae', k: .45, sun: 1 }, trench: { sky: '#171a4a', hor: '#4b5793', sh: '#34389a', dp: '#0c0d3d', k: .78, sun: .62 }, whirlpool: { sky: '#3b1f86', hor: '#c79bf0', sh: '#8a4bf0', dp: '#0e7f92', k: .72, sun: .85 } };
  const bankZ = x => .55 + Math.sin(x * .52) * .32 + Math.sin(x * 1.45 + 2) * .12;
  const landY = (x, z) => { const drop = smooth(bankZ(x) - .7, bankZ(x) + 1.5, z), hill = smooth(-10, -36, z) * (4.6 + Math.sin(x * .16) * 1.9 + Math.sin(x * .37 + z * .2) * .7) + smooth(13, 30, Math.abs(x)) * smooth(2, -8, z) * 2.2; return hill - drop * 2.4 + Math.sin(x * 1.3) * Math.sin(z * 1.1) * .03; };

  const trunks = [];
  const walkable = (x, y) => {
    if (v.place !== 'home') { const X = toX(x), Z = toZ(y); return (X / 2.95) ** 2 + (Z / .88) ** 2 < 1 && !(Math.hypot(X + .35, Z + .28) < .36) && !(X < -1.15); }
    if (Cozy.state.up.dock && x > 208 && x < 243 && y >= 300 && y < 413) return true;
    if ((x > 231 && x < 281 && y > 190 && y < 272) || (x > 194 && x < 318 && y >= 266 && y < 308)) return !(Math.abs(x - 206) < 12 && Math.abs(y - 280) < 10);
    if (y < 6 || x < 26 || x > 486 || toZ(y) > bankZ(toX(x)) - .75) return false;
    for (const [a, b, r] of trunks) if ((x - a) ** 2 + (y - b) ** 2 < r) return false;
    return !(x > 160 && x < 232 && y > 112 && y < 166) && !(x > 296 && x < 348 && y > 118 && y < 152);
  };
  // Eight-way breadth-first search over 8-unit cells.
  const findPath = (from, to) => {
    const C = 8, w = 64, h = 80, ok = i => walkable((i % w) * C + 4, (i / w | 0) * C + 4);
    const near = p => { let best = -1, d = 1e9; for (let i = 0; i < w * h; i++) { const q = ((i % w) * C + 4 - p.x) ** 2 + ((i / w | 0) * C + 4 - p.y) ** 2; if (q < d && ok(i)) { d = q; best = i; } } return best; };
    const a = near(from), b = near(to), prev = new Int32Array(w * h).fill(-1), q = [a]; prev[a] = a;
    for (let k = 0; k < q.length && prev[b] < 0; k++) { const i = q[k], x = i % w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + dx + dy * w; if (x + dx < 0 || x + dx >= w || j < 0 || j >= w * h || prev[j] >= 0 || !ok(j) || (dx && dy && (!ok(i + dx) || !ok(i + dy * w)))) continue; prev[j] = i; q.push(j); } }
    if (prev[b] < 0) return []; const out = []; for (let i = b; i !== a; i = prev[i]) out.unshift({ x: (i % w) * C + 4, y: (i / w | 0) * C + 4 }); return out;
  };

  // ---- renderer, sky and light
  const canvas = document.getElementById('game'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .5, 160); S.fog = new THREE.Fog('#cfeef0', 30, 95);
  const hemi = new THREE.HemisphereLight('#ffffff', '#c4c9ae', 1.7), sun = new THREE.DirectionalLight('#fff1d6', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -14, near: 1, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.target.position.set(0, 0, 1); S.add(hemi, sun, sun.target);
  const lamps = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight('#ffb35e', 0, 9, 1.4); S.add(l); return l; });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,.45,h)),1.);\n#include <colorspace_fragment>\n}' })); S.add(sky);

  // ---- ground, painted onto a canvas: grass, path, sand and flowers
  const GW = 96, GD = 64, GZ = -58, tex = (() => {
    const c = document.createElement('canvas'), k = 20; c.width = GW * k; c.height = GD * k; const g = c.getContext('2d'), X = x => (x + GW / 2) * k, Z = z => (z - GZ) * k;
    const dot = (col, x, z, r, sq = 1, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.ellipse(X(x), Z(z), r * k, r * k * sq, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
    g.fillStyle = '#8edb4f'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 900; i++) dot(rnd() < .5 ? '#76cb48' : '#a9e85e', (rnd() - .5) * GW, GZ + rnd() * GD, .4 + rnd() * 1.7, .7, .28);
    const path = [[0, .8], [0, -1], [.1, -2.6], [-.3, -4.6], [-.9, -6.8], [-.6, -9], [.5, -12], [1.2, -16], [.4, -22], [-1, -30]], side = [[-4, -1.75], [-2.2, -2], [0, -2.1], [2.2, -2.2], [4, -2.1]];
    const road = (col, w) => { g.strokeStyle = col; g.lineWidth = w * k; g.lineCap = g.lineJoin = 'round'; for (const p of [path, side]) { g.beginPath(); p.forEach(([x, z], i) => { if (!i) return g.moveTo(X(x), Z(z)); const [a, b] = p[i - 1]; g.quadraticCurveTo(X(a), Z(b), X((a + x) / 2), Z((b + z) / 2)); g.lineTo(X(x), Z(z)); }); g.stroke(); } };
    road('#6ba84d', 2.35); road('#c79f6b', 2.05); road('#e2bf88', 1.75); for (let i = 0; i < 260; i++) { const [x, z] = rnd() < .6 ? path[rnd() * 6 | 0] : side[rnd() * 5 | 0]; dot(rnd() < .5 ? '#cfa673' : '#f0d3a0', x + (rnd() - .5) * 1.3, z + (rnd() - .5) * 1.6, .04 + rnd() * .1, .7, .8); }
    for (let px = 0; px < c.width; px += 2) { const x = px / k - GW / 2, b = bankZ(x); g.fillStyle = '#6ba84d'; g.fillRect(px, Z(b - 1.42 + Math.sin(x * 6) * .05), 2, 200); g.fillStyle = '#f2dcaa'; g.fillRect(px, Z(b - 1.3 + Math.sin(x * 6) * .05), 2, 400); g.fillStyle = '#d9b980'; g.fillRect(px, Z(b - .15), 2, 400); g.fillStyle = '#7fa38e'; g.fillRect(px, Z(b + .7), 2, 400); }
    for (let i = 0; i < 260; i++) { const x = (rnd() - .5) * 40; dot(rnd() < .5 ? '#e0c48c' : '#fff0c8', x, bankZ(x) - 1.1 + rnd() * .8, .04 + rnd() * .07, .7); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  { const g = new THREE.PlaneGeometry(GW, GD, 120, 128).rotateX(-Math.PI / 2).translate(0, 0, GZ + GD / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landY(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex })); m.receiveShadow = true; S.add(m); }

  // ---- water
  const wu = { t: { value: 0 }, sh: { value: new THREE.Color('#6ff0d8') }, dp: { value: new THREE.Color('#1497c2') }, light: { value: new THREE.Color('#fff') }, spec: { value: 0 }, fogC: { value: S.fog.color }, whirl: { value: 0 } };
  const waterMat = SEA => new THREE.ShaderMaterial({ uniforms: wu, defines: SEA ? { SEA: 1 } : {}, vertexShader: 'varying vec3 w;varying float d;void main(){w=position;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: `
    uniform float t,spec,whirl;uniform vec3 sh,dp,light,fogC;varying vec3 w;varying float d;
    vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
    float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=.5+.42*sin(t*.7+6.283*h2(i+g));float q=length(g+o-f);if(q<a){b=a;a=q;}else if(q<b)b=q;}return b-a;}
    void main(){float b=.55+sin(w.x*.52)*.32+sin(w.x*1.45+2.)*.12,s=w.z-b;
      #ifdef SEA
      s=4.6+2.6*sin(w.x*.13+sin(w.z*.11)+t*.05);
      #endif
      vec2 p=w.xz+vec2(t*.22,0.);
      vec3 c=mix(sh,dp,smoothstep(.2,9.5,s));vec2 u=p+vec2(sin(p.y*1.7+t*.6),cos(p.x*1.4+t*.5))*.22;float e=cell(u*vec2(.8,1.35)),br=.35+.65*smoothstep(-.3,.8,sin(p.x*.45+t*.15)*sin(p.y*.6-t*.1));c+=(1.-smoothstep(.0,.05,e))*.11*br*(1.-smoothstep(10.,34.,d-8.));
      c=mix(c,c*1.09,smoothstep(.1,.5,sin(p.x*.7+sin(p.y*1.3))));c=mix(c,mix(vec3(.42,.2,.78),vec3(.18,.78,.76),.5+.5*sin(w.x*.7+w.z*.5+t)),spec*.62);
      #ifdef SEA
      vec2 q=w.xz-vec2(5.,-15.);float r=length(q)+.01,arm=.5+.5*sin(atan(q.y,q.x)*3.+log(r)*7.-t*2.4);c=mix(c,mix(vec3(.75,.6,1.),vec3(.45,1.,.92),arm),whirl*smoothstep(.55,1.,arm)*.75*smoothstep(13.,3.,r));c*=1.-whirl*.55*smoothstep(3.2,.4,r);
      #else
      float f=s-.78-sin(t*1.1+w.x*.8)*.12;c=mix(c,vec3(1.),(1.-smoothstep(.0,.1,abs(f)))*.8+(1.-smoothstep(0.,.06,abs(f-.34-.08*sin(w.x*3.+t))))*.45);
      #endif
      c*=mix(light,vec3(1.),spec*.35);gl_FragColor=vec4(mix(c,fogC,smoothstep(34.,95.,d)),1.);
      #include <colorspace_fragment>
    }` });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 90, 1, 1).rotateX(-Math.PI / 2).translate(0, WATER, 41), waterMat(false)), ocean = new THREE.Mesh(new THREE.PlaneGeometry(280, 280, 1, 1).rotateX(-Math.PI / 2).translate(0, WATER, 0), waterMat(true)); S.add(water, ocean);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .26, color: '#0b2c4a' })); m.position.set(0, WATER + .02, 6); m.receiveShadow = true; S.add(m); }

  // ---- scenery
  const put = (o, x, z, y = 0, ry = 0, k = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(k); S.add(o); return o; };
  const near = [[], [], []], far = [[], [], []];
  for (const [x, z, k, s] of [[-7.6, -6.2, 0, 1.1], [-10, -3.6, 1, 1.15], [-6.4, -9.6, 1, 1.1], [-3.4, -10.6, 0, 1.2], [6.3, -7, 1, 1.15], [8.7, -4.4, 0, 1.15], [3.6, -10.2, 2, 1.2], [9.8, -8.8, 2, 1.35], [-11.8, -8, 2, 1.4], [12.4, -1.8, 1, 1], [-13, -.6, 0, 1.1], [7.6, -11.6, 0, 1.25]]) { near[k].push([x, z, s]); trunks.push([x * 16 + 256, z * 16 + 200, 130]); }
  for (let i = 0; i < 130; i++) { const z = -13 - rnd() * 38, x = (rnd() - .5) * 84; if (Math.abs(x) < 2.6 - (z + 13) * .02 || (z > -16 && Math.abs(x) < 6)) continue; far[rnd() * 2.7 | 0].push([x, z, 1.1 + rnd() * .9]); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; far[i % 3].push([s * (15 + rnd() * 26), -10 + rnd() * 9, 1 + rnd() * .5]); }
  const spread = (geo, mat, list, cast) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s, y, ry, c], i) => { o.position.set(x, y ?? landY(x, z) - .05, z); o.rotation.y = ry ?? x * 7; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c) m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = cast; m.receiveShadow = cast; m.frustumCulled = false; S.add(m); return m; };
  for (let k = 0; k < 3; k++) { const t = make['tree' + k](); spread(t.geometry, kit.vc, near[k], true); spread(make['tree' + k](1).geometry, kit.vc, far[k], false); }
  const free = (x, z) => z < bankZ(x) - 1.6 && !(Math.abs(x) < 1.4 && z > -13) && !(z > -3.4 && z < -.9 && Math.abs(x) < 5.4) && !(Math.abs(x + 3.75) < 2.2 && z > -6 && z < -2) && !(Math.abs(x - 4.1) < 1.6 && z > -5 && z < -2);
  const field = (n, f) => { const a = []; while (a.length < n) { const x = (rnd() - .5) * 28, z = -15 + rnd() * 15; if (free(x, z)) a.push(f(x, z)); } return a; };
  const tuft = bake(group(...[-.09, 0, .09].map((x, i) => mesh(new THREE.ConeGeometry(.045, .3 + i % 2 * .12, 4), i % 2 ? '#b8ee62' : '#66c045', x, .15, i % 2 * .05, 0, 0, -x * 3)))); spread(tuft.geometry, kit.vc, field(330, (x, z) => [x, z, .7 + rnd() * .7]), false);
  const bloom = new THREE.SphereGeometry(.1, 7, 5).scale(1, .55, 1).translate(0, .26, 0); spread(bloom, new THREE.MeshLambertMaterial(), field(210, (x, z) => [x, z, .8 + rnd() * .6, undefined, 0, ['#ffffff', '#ff7fa5', '#ffd24a', '#b48bff', '#ff8a4c', '#5ac8fa'][rnd() * 6 | 0]]), false);
  const pebble = new THREE.IcosahedronGeometry(.5, 1).scale(1.25, .7, 1); spread(pebble, kit.M('#8c97a8'), [[-6.6, 3.9, 1.1], [-5.8, 4.6, .7], [9.6, 6.6, 1.2], [9.2, 3, .8], [-9.4, 7.5, 1.3], [11, 9, 1.4], [-3.3, 1.5, .5], [3.5, 1.3, .55], [-12, 2.4, 1]].map(a => [...a, WATER]), true);
  const pads = [[-5, 2.4, .5], [-4.3, 2.9, .36], [-5.6, 3, .4], [8.4, 2.4, .5], [9.3, 4.4, .42], [8.7, 9.6, .5], [-6.6, 8.6, .55], [-7.4, 8.1, .4], [-9, 5, .5], [10.4, 6.2, .5]]; const pad = new THREE.CylinderGeometry(1, 1, .08, 18, 1, false, .3, 5.7); spread(pad, kit.M('#5bb56a'), pads.map(([x, z, s]) => [x, z, s, WATER + .05]), false);
  for (const [x, z] of [pads[0], pads[3], pads[6], pads[9]]) put(bake(group(...[0, 1, 2, 3, 4, 5].map(i => ball(.1, i % 2 ? '#ffd3de' : '#f59ab4', Math.cos(i * 1.05) * .1, .08, Math.sin(i * 1.05) * .1, .8, 1.5, .8, 7)), ball(.06, '#ffd45e', 0, .16, 0))), x, z, WATER + .06);
  for (const [x, z] of [[-7.6, 1.6], [7.4, 1.5], [-10.6, 1.4], [10.6, 1.7]]) put(bake(group(...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = .12 + i * .05, h = 1 + rnd() * .8; return group(cyl(.018, .028, h, '#5fa552', Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, 0, (rnd() - .5) * .2, 5), i % 3 ? null : cyl(.06, .06, .26, '#8a5530', Math.cos(a) * r, h, Math.sin(a) * r, 0, 0, 0, 7)); }))), x, z, WATER);

  const docks = [put(make.dock0(), 0, 0), put(make.dock1(), 0, 0), put(make.dock2(), 0, 0)], pier = put(make.pier(), 0, 0), pierLamps = put(make.pierLamps(), 0, 0);
  // Sal's ship, moored beside the dock (a sunken wreck until it's repaired), and a twin used out at sea.
  const hulls = [0, 1, 2, 3].map(i => make['boat' + i]()), moored = hulls.map((h, i) => put(h, 5.95, 5.7, i ? 0 : -.55, Math.PI / 2, i ? 1 : .96)); moored[0].rotation.set(.1, Math.PI / 2, .2);
  put(make.stall(), -3.75, -3.9, 0, .1); put(make.workbench(), 4.1, -3.9, 0, -.12); put(make.stool(), -3.15, 5, .06);
  const mara = put(make.mara(), -3.72, -3.72, .34, .1), sal = put(make.sal(), -3.15, 5, .3, .3), lamp = put(make.brassLamp(), -2.45, 4.75, .07), reel = put(make.brass_reel(), -3.9, 5.7, .06, .4, .8);
  let me = make.player(Cozy.state.gear.on), wearing = JSON.stringify(Cozy.state.gear.on); S.add(me);
  const npcs = [{ id: 'mara', at: V3(-3.75, 3.05, -2.7), hit: V3(-3.75, 1.4, -3.2), r: 2 }, { id: 'sal', at: V3(-3.15, 2.62, 5), hit: V3(-3.15, 1, 5), r: 1.1 }, { id: 'bench', at: V3(4.1, 2.6, -3.9), hit: V3(4.1, .9, -3.7), r: 1.5 }];
  for (const n of npcs) n.el = document.querySelector(`#tags [data-npc=${n.id}]`);

  // ---- fishing gear
  const rods = {}; for (const r of Cozy.RODS) { const o = make['rod_' + r.id](); o.rotation.x = 2.25; o.scale.setScalar(.92); me.j.armR.hand.add(o); rods[r.id] = o; }
  // Swap the player's model when their equipment changes.
  const dress = () => { const k = JSON.stringify(Cozy.state.gear.on); if (k === wearing) return; wearing = k; const old = me; me = make.player(Cozy.state.gear.on); me.position.copy(old.position); me.rotation.copy(old.rotation); for (const id in rods) me.j.armR.hand.add(rods[id]); S.remove(old); kit.drop(old); S.add(me); };
  const bob = make.bobber(); S.add(bob); const LN = 18, lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LN * 6), 3)); { const ix = []; for (let i = 0; i < LN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); lineG.setIndex(ix); }
  const line = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: .85 })); line.frustumCulled = false; S.add(line);
  const flat = (r, w, c, o = 1) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false })); S.add(m); return m; };
  const ring = flat(1, .13, '#ffe27a'), ring2 = flat(1, .07, '#ffffff'); const rings = Array.from({ length: 12 }, () => { const m = flat(1, .09, '#ffffff', 0); m.life = 0; return m; }); let ringI = 0;
  const ripple = (x, z, size = 1, life = 1, y = WATER) => { const m = rings[ringI = (ringI + 1) % 12]; m.position.set(x, y + .05, z); m.size = size; m.max = m.life = life; };
  const fishGeo = {}; for (const f of Cozy.FISH) fishGeo[f.id] = make[f.id](); const jump = Array.from({ length: 12 }, () => { const g = new THREE.Group(); g.visible = false; S.add(g); g.kids = {}; for (const k in fishGeo) { const c = fishGeo[k].clone(); c.visible = false; g.add(c); g.kids[k] = c; } return g; });
  const leap = new THREE.Group(); leap.visible = false; leap.kids = {}; for (const k in fishGeo) { const c = fishGeo[k].clone(); c.visible = false; leap.add(c); leap.kids[k] = c; } S.add(leap);
  const drops = Array.from({ length: 40 }, () => { const m = ball(.06, lit('#dff8f6', .5), 0, 0, 0, 1, 1, 1, 6); m.castShadow = false; m.visible = false; m.v = V3(0, 0, 0); S.add(m); return m; }); let dropI = 0;
  const splash = (x, z, n, y = WATER, floor = WATER) => { ripple(x, z, y > floor ? .8 : 1.3, 1, floor); for (let i = 0; i < n; i++) { const d = drops[dropI = (dropI + 1) % 40], a = Math.random() * 6.28, s = .5 + Math.random() * 1.2; d.position.set(x, y, z); d.floor = floor; d.v.set(Math.cos(a) * s, 2.4 + Math.random() * 2, Math.sin(a) * s); d.visible = true; } };

  // ---- weather, glow and small life
  const rain = (() => { const g = new THREE.BoxGeometry(.018, .5, .018), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#dcf2fb', transparent: true, opacity: .5 }), 520), o = new THREE.Object3D(); for (let i = 0; i < 520; i++) { const j = i % 260; if (i < 260) o.k = null; o.position.set(((j * 7.77) % 26) - 13, ((j * 3.31) % 14) + (i < 260 ? 0 : 14), ((j * 5.13) % 22) - 9); o.rotation.z = .08; o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.frustumCulled = false; S.add(m); return m; })();
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(255,214,140,.9)'); k.addColorStop(.35, 'rgba(255,170,90,.28)'); k.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glow = (x, y, z, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); m.position.set(x, y, z); m.scale.setScalar(s); S.add(m); return m; };
  const spotXZ = Cozy.SPOTS.map(p => [toX(p.x), toZ(p.y)]), lampGlow = spotXZ.map(([x, z]) => glow(x, 1.55, z, 2.6)), stallGlow = [glow(-4.7, 2.62, -3, 2), glow(-2.8, 2.62, -3.2, 2), glow(4.7, 1.3, -3.5, 1.5), glow(-2.45, .32, 4.8, 1.5)], pierGlow = [...[-1, 1].flatMap(s => [5, 5.7, 6.4].map(z => glow(s * 4.15, 1.8, z, 1.3))), ...kit.LAMPS.map(([x, z]) => glow(x, 1.75, z, 2.7))];
  const flies = [0, 1, 2].map(() => { const m = glow(0, 0, 0, .55); m.material.color.set('#c8ff9a'); return m; });
  const petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .08), new THREE.MeshBasicMaterial({ color: '#ffc2d0', side: THREE.DoubleSide }), 22), po = new THREE.Object3D(); petals.frustumCulled = false; S.add(petals);
  const props = spotXZ.map(([x, z]) => { const g = new THREE.Group(); g.position.set(x, z > .3 ? .07 : landY(x, z), z); for (const p of Cozy.PROPS) { const m = make[p.id](); m.visible = false; m.name = p.id; g.add(m); } S.add(g); return g; });
  const puffs = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3d8', transparent: true, depthWrite: false })); m.life = 0; m.visible = false; S.add(m); return m; });
  // A fishing pool: fish shadows circling, bubbles and swirling rings. One object per pool in the world.
  const dark = new THREE.MeshBasicMaterial({ color: '#0f3a5a', transparent: true, opacity: .45, depthWrite: false }), bubbleG = new THREE.SphereGeometry(.07, 8, 6), bo = new THREE.Object3D();
  const makePool = (id, spot, i) => {
    const [x, z] = spot.bob, col = POOL_GLOW[id], root = new THREE.Group(); root.position.set(x, WATER, z);
    const shoal = [0, 1, 2, 3].map(i => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CircleGeometry(.2, 16).scale(1.5, .62, 1).rotateX(-Math.PI / 2), dark), f = new THREE.Mesh(new THREE.CircleGeometry(.13, 3).rotateX(-Math.PI / 2), dark); f.position.x = -.34; g.add(b, f); g.scale.setScalar(.85 + i * .1 + (id === 'shoreline_pool' ? 0 : .2)); root.add(g); return g; });
    const bubbles = new THREE.InstancedMesh(bubbleG, lit(col, .5), 12); bubbles.frustumCulled = false; root.add(bubbles);
    const swirl = group(...[0, 1, 2].map(i => new THREE.Mesh(new THREE.RingGeometry(.62 + i * .33, .67 + i * .33, 28, 1, i * 2.1, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55 - i * .1, depthWrite: false })))); swirl.position.y = .035; root.add(swirl); S.add(root);
    // a soft light lying flat on the water
    const g = id === 'shoreline_pool' ? null : new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowT, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); if (g) { g.position.set(x, WATER + .028, z); S.add(g); }
    return { id, spot, i, root, bob: V3(x, BOB.y, z), at: { x: spot.at[0] * 16 + 256, y: spot.at[1] * 16 + 200 }, glow: g, move(t) {
      shoal.forEach((f, i) => { const a = -t * (.75 + i * .13) - i * 2.1, r = .75 + i * .2 + Math.sin(t * 1.3 + i) * .12; f.position.set(Math.cos(a) * r, .025, Math.sin(a) * r * .8); f.rotation.y = -a + Math.PI / 2 + Math.sin(t * 9 + i) * .16; });
      for (let i = 0; i < 12; i++) { const k = (t * .8 + i * .37) % 1; bo.position.set(Math.sin(i * 2.4) * .55, .02 + Math.sin(k * 3.14) * .07, Math.cos(i * 3.1) * .42); bo.scale.setScalar(Math.sin(k * 3.14) * (.6 + i % 3 * .3) + .001); bo.updateMatrix(); bubbles.setMatrixAt(i, bo.matrix); } bubbles.instanceMatrix.needsUpdate = true;
      swirl.rotation.y = -t * .9; swirl.scale.setScalar(1 + Math.sin(t * 1.6) * .06);
    } };
  };
  const pools = Cozy.POOLS.flatMap(p => (POOL_AT[p.id] || POOL_AT.ship).map((spot, i) => makePool(p.id, spot, i))), openPools = () => pools.filter(p => Cozy.poolOf(p.id).place === v.place && Cozy.hasPool(Cozy.state, Cozy.poolOf(p.id)));
  const flutter = ['#ffd24a', '#ff7fa5', '#4fc3e8', '#b48bff', '#ff9d2e'].map((c, i) => { const g = new THREE.Group(); g.h = [[-6, -1.6], [2.4, -4], [6, -2.6], [-1.8, -6], [-9, -2]][i]; for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(.13, 10).scale(1, 1.3, 1).rotateX(-Math.PI / 2).translate(s * .12, 0, 0), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); g.add(w); } S.add(g); return g; });
  // bunting between tall posts, either side of the path
  { const cols = ['#ff5f6d', '#ffd24a', '#38b6c9', '#7bc96a', '#b48bff', '#ff9d2e'], g = group(), tri = new THREE.CylinderGeometry(.17, .17, .03, 3); for (const x of [-1.95, 1.95]) g.add(cyl(.06, .08, 3.1, '#c17a48', x, 1.55, -1.1, 0, 0, 0, 8), ball(.11, '#ffd24a', x, 3.15, -1.1)); for (let i = 0; i < 9; i++) { const k = i / 8, x = -1.75 + k * 3.5, y = 3.02 - Math.sin(k * 3.14) * .42; g.add(mesh(tri, cols[i % 6], x, y - .14, -1.1, 1.57, 0, 0)); if (i < 8) g.add(box(.46, .02, .02, '#fff3dc', x + .22, 3.04 - Math.sin((k + .0625) * 3.14) * .42, -1.1, 0, 0, -Math.cos((k + .0625) * 3.14) * .36)); } S.add(bake(g)); }
  // ---- the open sea: ship, and what surrounds it at each destination
  const sea = new THREE.Group(), ship = hulls.slice(1).map(h => { const c = h.clone(); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); sea.add(c); return c; }), decor = { reef: [], trench: [], whirlpool: [] }; S.add(sea);
  const adrift = (place, o, x, z, y = WATER, k = 1, ry = 0) => { o.position.set(x, y, z); o.scale.setScalar(k); o.rotation.y = ry; o.y0 = y; sea.add(o); decor[place].push(o); return o; };
  for (const [x, z, k, a, b] of [[-5.6, -3.6, 1.1, '#ff7f9c', '#ffd0da'], [5.8, -3, 1.3, '#ffb347', '#ffe6b0'], [-6.4, 3.4, .9, '#b48bff', '#e6d8ff'], [8.4, 5.2, 1, '#ff7f9c', '#ffd0da'], [-9.6, -9, 1.7, '#ffb347', '#ffe6b0'], [11, -8, 1.6, '#b48bff', '#e6d8ff']]) adrift('reef', make.coral(a, b), x, z, WATER - .25, k, x);
  adrift('reef', make.islet(), -11, -17, WATER, 1.5); adrift('reef', make.tree0(), -11.6, -17, .25, 1); adrift('reef', make.tree1(), -9.4, -17.4, .1, .75); adrift('reef', make.islet(), 13, -26, WATER, 2.1); adrift('reef', make.tree2(), 13, -26, .5, 1.3);
  for (const [x, z, k, ry] of [[-7.4, -6, 1.15, 0], [8, -8, 1.5, 2], [-13, -15, 2.2, 1], [14.5, -19, 2.6, 3], [-8.8, 5.2, .7, 4], [1.5, -24, 2, 5]]) adrift('trench', make.spire(), x, z, WATER - .3, k, ry);
  for (const [x, z, y, k] of [[-5.2, -4, 2.2, .9], [6.6, -5.5, 3.1, 1.2], [-8.6, -10, 4.2, 1.7], [10.5, -13, 5, 2], [-5.8, 3.8, 1.2, .55], [7.6, 2.4, 1.7, .6]]) adrift('whirlpool', make.crystal(), x, z, y, k, x).floats = true;
  const marks = spotXZ.map(([x, z]) => { const m = flat(.5, .13, '#ffe27a'); m.position.set(x, .16, z); m.visible = false; return m; });

  // ---- state of the view
  const START = { x: 268, y: 262 }, px = { ...START }, v = { place: 'home', pool: null, build: null, path: [], then: null, dir: 0, walkT: 0, dark: 0, wet: 0, spec: 0, gold: 0, act: '', actT: 0, moving: false, focus: V3(0, 0, 0), shift: 0, ready: false };
  let step = 0, W = 1, H = 1, lampOn = []; const tmp = V3(0, 0, 0), tmp2 = V3(0, 0, 0), screen = p => { tmp.copy(p).project(cam); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, z: tmp.z }; };
  const fit = () => { W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min([2, 1.5, 1.1, 1.1][step], devicePixelRatio || 1)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  const pop = new Cozy.Popups();
  const w = {
    pop, get then() { return v.then; }, set then(f) { v.then = f; }, get path() { return v.path; }, set path(p) { v.path = p; }, px, screen, npcs, bobPos: BOB, spotXZ, pools, openPools, get place() { return v.place; }, info: () => R.info.render,
    reset() { setPlace('home'); px.x = START.x; px.y = START.y; v.path = []; v.then = null; w.syncProps(); },
    syncProps() {
      dress();
      const s = Cozy.state, by = new Map(s.placed.map(p => [p.spot, p.item_id]));
      props.forEach((g, i) => g.children.forEach(m => { m.visible = m.name === by.get(i); })); lampOn = spotXZ.map((_, i) => by.get(i) === 'oak_lantern');
      for (const p of s.placed) props[p.spot].rotation.y = p.rot || 0;
      marks.forEach((m, i) => { m.visible = Cozy.turning != null ? i === Cozy.turning : !!Cozy.placing && (Cozy.placing === 'edit') === by.has(i); }); const D = s.up.dock, B = s.up.ship;
      docks.forEach((d, i) => { d.visible = i === D; }); pier.visible = D >= 1; pierLamps.visible = D >= 2; moored.forEach((m, i) => { m.visible = i === B; }); ship.forEach((m, i) => { m.visible = i === Math.max(1, B) - 1; }); reel.visible = s.reel;
      const now = openPools(); for (const p of pools) { p.root.visible = now.includes(p); if (p.glow) p.glow.visible = p.root.visible; }
      for (const k in rods) rods[k].visible = k === s.rod;
      const at = []; lampOn.forEach((on, i) => on && at.push(V3(spotXZ[i][0], 1.6, spotXZ[i][1] + .25))); if (D >= 2) at.unshift(V3(-1.9, 1.8, 12.4), V3(-1.9, 1.8, 8.6)); at.push(V3(-3.75, 2.1, -2.7)); if (v.place !== 'home') at.splice(0, 9, V3(3, 1.8, .4), V3(-2.3, 1.2, 1.2)); lamps.forEach((l, i) => { l.on = !!at[i]; if (at[i]) l.position.copy(at[i]); });
    },
    goTo(to, then) { if (Cozy.session.on) { Cozy.stopFishing(Cozy.session); Cozy.emit('fishing'); } v.path = findPath(px, to); v.then = then || null; if (!v.path.length && then) { v.then = null; then(); } },
    // Walk to a pool and start fishing it. With no pool given, picks the last open one where something bites.
    fish(p) {
      const s = Cozy.state, e = Cozy.env(s), all = openPools(); p ||= all.filter(q => Cozy.canFish(s, e, q.id).ok).sort((a, b) => a.i - b.i || all.indexOf(b) - all.indexOf(a))[0]; if (!p) return;
      const c = Cozy.canFish(s, e, p.id); if (!c.ok) return Cozy.toast(c.why, 3200);
      w.goTo(p.at, () => { px.x = p.at.x; px.y = p.at.y; v.pool = p; BOB.copy(p.bob); Cozy.session.pool = p.id; Cozy.session.on = true; Cozy.emit('fishing'); }); Cozy.emit('fishing');
    },
    // Fade out, change the scene, fade back in.
    sail(place) { if (v.sailing || place === v.place) return; v.sailing = true; if (Cozy.session.on) Cozy.stopFishing(Cozy.session); const f = document.getElementById('fade'); f.querySelector('b').textContent = Cozy.PLACES.find(p => p.id === place).name; f.className = 'on'; Cozy.audio.play('sail'); setTimeout(() => { setPlace(place); setTimeout(() => { f.className = ''; v.sailing = false; }, 850); }, 480); },
    // Show off something newly built: the camera goes there while it rises out of the water.
    built(u) { w.syncProps(); if (v.place !== 'home') return; const o = u.id === 'extend' ? [pier] : u.id === 'lanterns' ? [pierLamps] : [moored[Cozy.state.up.ship]]; v.build = { t: 0, o, y: o.map(m => m.position.y), at: u.kind === 'dock' ? V3(-1.2, 0, 10.6) : V3(5.4, 0, 5.9) }; },
    // Everyone cheers: the player jumps with both arms up, and the villagers wave along.
    cheer(secs, tier) { v.cheer = secs; v.cheerK = 1 + tier * .25; },
    act(name, sure) { v.act = name; v.actT = 0; v.sure = sure; if (name === 'bite') { ripple(BOB.x, BOB.z, .9, .7); splash(BOB.x, BOB.z, 3); } if (name === 'miss') { splash(BOB.x, BOB.z, 5); ripple(BOB.x, BOB.z, .7, .8); const p = screen(tmp2.copy(BOB)); pop.note('Slip!', p.x, p.y); } },
    onCatch(e) {
      const after = Cozy.state.stacks[e.fish.id] || 0, haul = { e, from: Math.max(0, after - e.qty), to: after, landed: false }; splash(BOB.x, BOB.z, e.qty > 20 ? 14 : 8); if (!e.bonus) w.act('catch');
      const n = Math.min(Cozy.calm ? 1 : 10, Math.ceil(Math.sqrt(e.qty))); let made = 0;
      for (const f of jump) { if (made >= n) break; if (f.on) continue; const i = made++; f.on = true; f.haul = haul; f.t = -i * .05; f.solo = n === 1; f.sx = BOB.x + (Math.random() - .5) * (n > 1 ? 1.6 : .2); f.ex = toX(px.x) + (n > 1 ? (Math.random() - .5) * 1.8 : .55); f.h = 2.6 + Math.random() * (n > 1 ? 1.4 : .3); for (const k in f.kids) f.kids[k].visible = k === e.fish.id; }
    },
    tap(x, y) {
      Cozy.audio.wake(); const d = p => { const q = screen(p); return Math.hypot(q.x - x, q.y - y); };
      if (Cozy.session.ripple && d(BOB) < 70) return Cozy.tapRippleNow();
      if (Cozy.turning != null) return; if (Cozy.placing) { let best = -1, m = 46; spotXZ.forEach(([a, b], i) => { const k = d(tmp2.set(a, .3, b)); if (marks[i].visible && k < m) { m = k; best = i; } }); return Cozy.emit('spot', best); }
      if (v.place === 'home' && !Cozy.session.on) for (const p of Cozy.state.placed) { const [a, b] = spotXZ[p.spot]; if (d(tmp2.set(a, .55, b)) < 26) return Cozy.emit('prop', p.spot); }
      for (const p of openPools()) if (!(Cozy.session.on && v.pool === p)) { const a = screen(p.bob), r = Math.abs(screen(tmp2.copy(p.bob).setX(p.bob.x + 1.45)).x - a.x); if (Math.hypot(a.x - x, (a.y - y) * 1.25) < Math.max(46, r)) return Cozy.emit('pool', p); }
      for (const n of npcs) { if (v.place !== 'home' && n.id !== 'sal') continue; const a = screen(n.hit), r = Math.abs(screen(tmp2.copy(n.hit).setX(n.hit.x + n.r)).x - a.x); if (Math.hypot(a.x - x, a.y - y) < r) return Cozy.emit('npc', n.id); }
      if (Cozy.session.on && d(BOB) < 90) return;                         // a missed ripple shouldn't walk you off
      const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const hit = ray.ray.intersectPlane(new THREE.Plane(V3(0, 1, 0), 0), V3(0, 0, 0)); if (hit) w.goTo({ x: hit.x * 16 + 256, y: hit.z * 16 + 200 });
    },
  };

  // Puts everyone where they belong: at the dock, or aboard the ship on open water.
  const setPlace = place => {
    const out = place !== 'home'; v.place = Cozy.place = place; home.visible = water.visible = !out; sea.visible = ocean.visible = out; for (const k in decor) decor[k].forEach(o => { o.visible = k === place; });
    v.path = []; v.then = null; v.pool = null; v.joy = null; Object.assign(px, out ? { x: 268, y: 208 } : START); me.position.y = out ? .08 : .07; v.dir = me.rotation.y = 0; v.ready = false; v.dist = v.pitch = 0;
    if (out) { sal.position.set(-1.55, .26, .42); sal.rotation.y = .25; } else { sal.position.set(-3.15, .3, 5); sal.rotation.y = .3; } seat.visible = out; const n = npcs.find(q => q.id === 'sal'); n.at.set(sal.position.x, 2.62, sal.position.z); n.hit.set(sal.position.x, 1, sal.position.z);
    const c = SEAS[place]; wu.sh.value.set(c ? c.sh : '#6ff0d8'); wu.dp.value.set(c ? c.dp : '#1497c2'); wu.whirl.value = place === 'whirlpool' ? 1 : 0; sun.target.position.set(0, 0, out ? 1 : 4); BOB.copy(openPools()[0].bob); w.syncProps(); Cozy.emit('fishing');
  };
  const move = ms => {
    const k = Cozy.keys, joy = v.joy, sp = ms / 1000 * 70 * (1 + Cozy.gear.bonus(Cozy.state).walk) * (joy ? joy.m : 1); let dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0), go = false; if (joy) { dx = joy.x; dy = joy.y; }
    if (dx || dy) { if (Cozy.session.on) { Cozy.stopFishing(Cozy.session); Cozy.emit('fishing'); } v.then = null; v.path = []; const l = Math.hypot(dx, dy), nx = px.x + dx / l * sp, ny = px.y + dy / l * sp; if (walkable(nx, px.y)) px.x = nx; if (walkable(px.x, ny)) px.y = ny; go = true; }
    else if (v.path.length) { let left = sp; go = true; while (left > 0 && v.path.length) { const p = v.path[0], d = Math.hypot(p.x - px.x, p.y - px.y); if (d > .01) { dx = p.x - px.x; dy = p.y - px.y; } if (d <= left) { px.x = p.x; px.y = p.y; v.path.shift(); left -= d; } else { px.x += dx / d * left; px.y += dy / d * left; left = 0; } } if (!v.path.length && v.then) { const f = v.then; v.then = null; f(); } }
    v.moving = go && !Cozy.session.on; if (v.moving && (dx || dy)) v.dir = Math.atan2(dx, dy); if (Cozy.session.on) v.dir = Math.atan2(BOB.x - me.position.x, BOB.z - me.position.z) * .85; if (v.moving) { v.walkT += ms / 1000 * (joy ? .55 + joy.m * .45 : 1); if ((v.puff = (v.puff || 0) - ms) < 0) { v.puff = 210; const d = puffs[v.pi = ((v.pi || 0) + 1) % 8]; d.position.set(me.position.x, me.position.y + .08, me.position.z); d.life = 1; } }
    const x = toX(px.x), z = toZ(px.y); if (v.place !== 'home') me.position.set(x, .08 + v.swell, z); else { const deck = Math.abs(x) < 1.95 && z > -.9 || z > 2 ? .07 : landY(x, z); me.position.set(x, me.position.y + (Math.max(deck, z > -.9 && Math.abs(x) < 1.95 ? .07 : -9) - me.position.y) * Math.min(1, ms / 60), z); }
    let a = v.dir - me.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); me.rotation.y += a * Math.min(1, ms / 90);
  };
  // Shows a mood, with a quick blink every few seconds.
  const face = (o, mood, t, off) => o.setFace((mood === 'open' || mood === 'talk') && (t + off) % 3.7 < .14 ? 'blink' : mood);
  // Every pose is a set of target angles; joints ease toward them, so poses blend into each other.
  const J = { body: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, -.14], armR: [0, 0, .14], legL: [0, 0, 0], legR: [0, 0, 0] };
  const ease = (j, pose, k) => { for (const n in J) { const r = j[n].rotation, q = pose[n] || J[n]; r.x += (q[0] - r.x) * k; r.y += (q[1] - r.y) * k; r.z += (q[2] - r.z) * k; } };
  const pose = (t, ms) => {
    const j = me.j, q = Cozy.session; v.actT += ms / 1000; let p, mood = 'open', bend = .05, k = 1 - Math.exp(-ms / 85), y = Math.sin(t * 2.1) * .016;
    const fast = q.castMax && q.castMax < 2600 ? 2.4 : 1, a = v.actT * fast;
    if (v.moving) { const s = Math.sin(v.walkT * 11); p = { legL: [s * .95, 0, 0], legR: [-s * .95, 0, 0], armL: [-s * .95, 0, -.3], armR: [-1.25 + s * .15, 0, .25], body: [.1, 0, s * .09], head: [-.2, 0, -s * .07] }; y = Math.abs(s) * .1; k = 1 - Math.exp(-ms / 45); }
    else if (q.on) {
      const breathe = Math.sin(t * 2.1) * .03, hold = [-1.02 + breathe, -.12, .1], grip = [-.98 + breathe, .42, .34];
      p = { body: [.04 + breathe * .4, 0, Math.sin(t * 1.05) * .018], head: [-.16 + breathe * .5, 0, 0], armR: hold, armL: grip, legL: [-.06, 0, -.06], legR: [.06, 0, .06] }; bend = .06 + Math.sin(t * 1.5) * .018;
      if (v.act === 'cast' && a < .95) { if (a < .42) { p.armR = [-2.7, 0, .3]; p.armL = [-2.2, .3, .3]; p.body = [-.16, .1, 0]; bend = -.14; } else { p.armR = [-.72, 0, .05]; p.armL = [-.7, .4, .3]; p.body = [.2, 0, 0]; bend = a < .6 ? .26 : 0; } k = 1 - Math.exp(-ms / 55); }
      else if (v.act === 'bite') { p.armR = [-1.15 + Math.sin(t * 38) * .07, -.1, .1]; p.armL = [-1.1 + Math.sin(t * 38) * .07, .42, .34]; p.body = [.2, 0, 0]; p.head = [-.1, 0, 0]; mood = 'wow'; bend = .2 + Math.sin(t * 30) * .04; }
      else if (v.act === 'catch' && a < 1.3) { mood = 'happy'; p.armR = [-2.1, 0, .2]; p.armL = [-2.6, 0, -.4]; p.body = [-.2, 0, 0]; p.head = [-.18, 0, 0]; bend = a < .25 ? .3 : .02; y = Math.sin(Math.min(1, a / .4) * 3.14) * .3 + (a > .5 ? Math.abs(Math.sin(a * 9)) * .07 : 0); k = 1 - Math.exp(-ms / 50); }
      else if (v.act === 'miss' && a < 1.3) { mood = 'sad'; k = 1 - Math.exp(-ms / 55); p.armR = [-1.2, 0, .3]; p.armL = [.1, 0, -.35]; p.body = [a < .3 ? -.24 : .14, 0, 0]; p.head = [.02, Math.sin(a * 11) * .4, 0]; bend = -.02; }
      else { // the waiting loop: watch the float, tap a foot, glance around, fix the hat, stretch
        const c = (v.waitT = (v.waitT || 0) + ms / 1000) % 15.5;
        if (c > 2.6 && c < 4.8) p.legL = [-.06 - Math.max(0, Math.sin(c * 11)) * .22, 0, -.06];
        else if (c > 5.6 && c < 7.6) p.head = [-.12, -.75, .06]; else if (c > 7.8 && c < 9.2) p.head = [-.12, .55, -.05];
        else if (c > 10 && c < 11.7) { p.armL = [-2.75 + Math.sin(c * 14) * .07, .25, .52]; p.head = [-.12, 0, Math.sin(c * 7) * .06]; }
        else if (c > 12.8 && c < 14.6) { mood = 'happy'; p.armL = [-2.9, 0, -.45]; p.body = [-.13, 0, .06]; p.head = [-.3, 0, .1]; y += .03; }
      }
    } else { const c = t % 9; p = { armR: [-1.2, 0, .2], armL: [Math.sin(t * 2.1) * .04, 0, -.16], head: [-.14, c > 3 && c < 4.6 ? .5 : c > 6 && c < 7.5 ? -.5 : 0, 0], body: [Math.sin(t * 2.1) * .015, 0, 0] }; }
    if (v.cheer > 0) { v.cheer -= ms / 1000; const h = Math.abs(Math.sin(t * 7)); mood = 'happy'; p = { ...p, armL: [-2.75, 0, -.35 + Math.sin(t * 14) * .25], armR: [-2.2 + Math.sin(t * 14) * .2, 0, .3], body: [-.08, 0, Math.sin(t * 7) * .1], head: [-.22, 0, Math.sin(t * 7) * .12] }; y = h * .2 * v.cheerK; bend = .02; k = 1 - Math.exp(-ms / 55); }
    ease(j, p, k); j.body.position.y = .34 + y; { const sq = Math.sin(t * 2.1) * .022 + (v.moving ? Math.abs(Math.sin(v.walkT * 11)) * .06 - .03 : 0); j.body.scale.set(1 - sq * .6, 1 + sq, 1 - sq * .6); } face(me, mood, t, 0);
    const rod = rods[Cozy.state.rod]; if (rod) rod.seg.forEach((s, i) => { s.rotation.x += (-bend * (.4 + i * .28) - s.rotation.x) * .4; });
    // Mara leans on the counter; Sal sits and watches the water, and looks over when you catch something.
    // Anyone with something to tell you looks up and waves every few seconds; if you've finished their job, they wave both arms.
    const wave = (w, off) => { const st = Cozy.bond.due(Cozy.state, w).length ? 'ready' : Cozy.quest.status(Cozy.state, w), c = (t + off) % 6.5; if (v.cheer > 0) return { on: true, both: true, s: Math.sin(t * 13 + off) * .42, hop: Math.abs(Math.sin(t * 7 + off)) * 1.5 }; return Cozy.chatWith !== w && (st === 'new' || st === 'ready') && c < 2.5 ? { on: true, both: st === 'ready', s: Math.sin(c * 12) * .5 * Math.min(1, c * 4, (2.5 - c) * 4), hop: Math.abs(Math.sin(c * 6.5)) } : { on: false, hop: 0, s: 0 }; };
    const hail = (p, w) => { if (!w.on) return p; p.armR = [-.4, 0, 2.3 + w.s]; if (w.both) p.armL = [-.4, 0, -2.3 + w.s]; p.head = [-.2, 0, w.s * .22]; p.body = [0, 0, -w.s * .1]; return p; }, reach = (j, w) => { for (const [a, up] of [[j.armR, w.on], [j.armL, w.both]]) { a.scale.y += ((up ? 1.9 : 1) - a.scale.y) * .2; a.scale.x = a.scale.z = 1 + (a.scale.y - 1) * .45; } };
    const mw = wave('mara', 0), sw = wave('sal', 3.2), m = mara.j, mc = t % 11, by = (p, r) => Math.hypot(me.position.x - p.x, me.position.z - p.z) < r, chat = w => Cozy.chatWith === w; reach(m, mw); ease(m, hail({ armL: [-1.15, 0, .25], armR: (mc > 6 && mc < 8) || (chat('mara') && mc < 2) ? [-2.5, 0, -.35 + Math.sin(t * 9) * .3] : [-1.15, 0, -.25], head: [-.1, mc < 3 ? .3 : mc > 8.5 ? -.35 : 0, Math.sin(t * .9) * .05], body: [.06, 0, Math.sin(t * 1.2) * .03] }, mw), mw.on ? .3 : .12); m.body.position.y = .34 + Math.sin(t * 1.9) * .016 + mw.hop * .07; { const q = Math.sin(t * 1.9) * .02; m.body.scale.set(1 - q * .6, 1 + q, 1 - q * .6); } face(mara, chat('mara') ? Cozy.chatMood || 'open' : mw.on ? 'happy' : mc > 6 && mc < 8 || by(mara.position, 3.4) ? 'happy' : 'open', t, 1.2);
    const s = sal.j, look = v.act === 'catch' && v.actT < 1.6; reach(s, sw); ease(s, hail({ legL: [-1.3 + Math.sin(t * 1.7) * .16, 0, -.12], legR: [-1.3 - Math.sin(t * 1.7) * .16, 0, .12], armL: [-.75, 0, .1], armR: [-.75 - (t % 13 > 10.5 ? 1.5 : 0), 0, t % 13 > 10.5 ? -.5 : -.2], head: [look ? -.22 : -.12 + Math.sin(t * .7) * .05, look ? .75 : t % 13 < 3 ? .5 : 0, 0], body: [.08, 0, 0] }, sw), sw.on ? .3 : .1); s.body.position.y = .34 + Math.sin(t * 1.5) * .014 + sw.hop * .045; { const q = Math.sin(t * 1.5) * .022; s.body.scale.set(1 - q * .6, 1 + q, 1 - q * .6); } face(sal, chat('sal') ? Cozy.chatMood || 'open' : sw.on ? 'happy' : look || t % 13 > 10.5 ? 'happy' : 'open', t, 2.3);
  };
  const gear = (t, ms) => {
    const q = Cozy.session, on = q.on; bob.visible = line.visible = on; ring.visible = ring2.visible = on && !!q.ripple; if (!on) { v.act = ''; return; }
    const fast = q.castMax && q.castMax < 2600 ? 2.4 : 1, a = v.actT * fast, tip = rods[Cozy.state.rod].tip.getWorldPosition(tmp2); let y = BOB.y + Math.sin(t * 2.4) * .045, fly = 1;
    if (v.act === 'cast') { fly = clamp((a - .48) / .5, 0, 1); if (fly >= 1 && !v.landed) { v.landed = true; splash(BOB.x, BOB.z, 6); Cozy.audio.play('plop'); } if (fly < 1) v.landed = false; }
    if (v.act === 'bite') y = BOB.y - .16 - Math.abs(Math.sin(t * 13)) * .16; if (v.act === 'catch' && v.actT < 1.2) fly = 1 - smooth(0, .25, a) * .55; if (q.ripple) y += Math.sin(t * 20) * .05;
    bob.position.lerpVectors(tip, tmp.set(BOB.x, y, BOB.z), fly); if (fly < 1) bob.position.y += Math.sin(fly * 3.14) * 1.5; bob.rotation.set(Math.sin(t * 1.9) * .15, 0, Math.sin(t * 2.3) * .18 + (v.act === 'bite' ? .5 : 0));
    if (fly === 1 && v.act !== 'bite' && (v.rt = (v.rt || 0) - ms) < 0) { v.rt = 1700; ripple(BOB.x, BOB.z, .65, 1.4); }
    const P = lineG.attributes.position, sag = v.act === 'bite' ? .05 : .55 * fly; for (let i = 0; i < LN; i++) { const k = i / (LN - 1), x = tip.x + (bob.position.x - tip.x) * k, z = tip.z + (bob.position.z - tip.z) * k, yy = tip.y + (bob.position.y + .3 - tip.y) * k - Math.sin(k * 3.14) * sag; P.setXYZ(i * 2, x - .012, yy, z); P.setXYZ(i * 2 + 1, x + .012, yy + .006, z); } P.needsUpdate = true;
    if (q.ripple) { const k = q.ripple.left / q.ripple.life; ring.position.set(BOB.x, WATER + .08, BOB.z); ring2.position.copy(ring.position); ring.scale.setScalar(.55 + k * 1.1); ring2.scale.setScalar(1.75); ring.material.opacity = .8 + Math.sin(t * 15) * .2; ring2.material.opacity = .75; }
  };
  // A fish arrives: water flies off it, then its inventory count ticks up from the old number to the new one.
  const tally = new Cozy.CatchCount();
  const land = f => { const h = f.haul, y = me.position.y; splash(f.position.x, f.position.z, h.landed ? 4 : 13, y + .95, y); if (h.landed) return; h.landed = true; Cozy.audio.play('plop'); pop.push(`+${Cozy.short(h.e.xp)} XP`, '#c9f58a'); if (h.e.up) Cozy.celebrate(h.e.from, h.e.level); tally.start(h.e.fish.id, h.from, h.e.qty, !!Cozy.session.castMax && Cozy.session.castMax < 2200); };
  const bits = (t, ms) => {
    const d = ms / 1000; for (const m of rings) { if (m.life > 0) { m.life -= d; const k = 1 - m.life / m.max; m.scale.setScalar(.15 + k * m.size); m.material.opacity = Math.max(0, (1 - k) * .7); } m.visible = m.life > 0; }
    for (const m of drops) if (m.visible) { m.v.y -= 11 * d; m.position.addScaledVector(m.v, d); if (m.position.y < m.floor) m.visible = false; }
    for (const f of jump) { if (f.on) { const was = f.t; f.t += d / .72; if (was < 1 && f.t >= 1) land(f); const k = clamp(f.t, 0, 1), z1 = me.position.z + .55, y1 = me.position.y + .85; f.visible = f.t > 0; f.position.set(f.sx + (f.ex - f.sx) * k, WATER + (y1 - WATER) * k + Math.sin(k * 3.14) * f.h, BOB.z + (z1 - BOB.z) * k); f.rotation.set(0, f.solo ? -.4 : k * 5, 1.4 - k * 1.9 + (f.t > 1 ? Math.sin(t * 26) * .3 * Math.max(0, 2 - f.t) : 0)); f.scale.setScalar(f.solo ? 1.25 : .95); if (f.t > (f.solo ? 3.5 : 1.02)) f.on = f.visible = false; } }
    petals.visible = !Cozy.calm && v.wet < .4; if (petals.visible) { for (let i = 0; i < 22; i++) { const k = (t * .05 + i / 22) % 1; po.position.set(-9 + ((i * 5.3) % 19) + k * 4 + Math.sin(t + i) * .4, 4.6 * (1 - k) + .1, -8 + ((i * 3.7) % 14) + k * 2); po.rotation.set(t * 1.4 + i, t + i * 2, 0); po.updateMatrix(); petals.setMatrixAt(i, po.matrix); } petals.instanceMatrix.needsUpdate = true; }
    rain.visible = v.wet > .05; if (rain.visible) { rain.material.opacity = v.wet * .5; rain.position.set(v.focus.x, -((t * 13) % 14), v.focus.z); if ((v.rr = (v.rr || 0) - ms) < 0) { v.rr = 130; ripple((Math.random() - .5) * 14, 7.6 + Math.random() * 7, .35, .6); } }
    flies.forEach((f, i) => { f.visible = v.spec > .2; f.position.set(-1.5 + Math.sin(t * .8 + i * 2.1) * 1.5, .5 + Math.cos(t * 1.1 + i * 1.7) * .5, 16.4 + Math.sin(t * .6 + i) * .9); f.material.opacity = v.spec * (.6 + Math.sin(t * 3 + i * 2) * .4); });
    for (const p of puffs) { p.visible = p.life > 0; if (p.visible) { p.life -= d * 2.4; p.scale.setScalar(.5 + (1 - p.life) * 1.1); p.material.opacity = p.life * .5; p.position.y += d * .25; } }
    const open = pools.filter(p => p.root.visible); for (const p of open) { p.move(t + p.bob.x); if (p.glow) p.glow.material.opacity = .3 + v.dark * .3 + Math.sin(t * 2 + p.bob.x) * .08; }
    // now and then a fish leaps out of a pool, so they catch your eye
    { const beat = Math.floor(t / 2.6), p = open[beat % Math.max(1, open.length)], k = Cozy.session.on || Cozy.calm || !p ? -1 : (t % 2.6) / .95; leap.visible = k >= 0 && k < 1; if (leap.visible) { const { x, z } = p.bob; if (!leap.src) { leap.src = p; const own = Cozy.FISH.filter(f => f.pool === p.id && !f.secret), id = own[beat % own.length].id; for (const n in leap.kids) leap.kids[n].visible = n === id; ripple(x - .5, z, .8); } leap.position.set(x - .5 + k * 1.1, WATER + Math.sin(k * 3.14) * 1.15, z); leap.rotation.z = 1.05 - k * 2.1; } else if (leap.src) { splash(leap.src.bob.x + .6, leap.src.bob.z, 5); leap.src = null; } }
    // the ship rides the swell, and things float
    v.swell = Math.sin(t * 1.05) * .07; if (sea.visible) { for (const m of ship) { m.position.y = v.swell; m.rotation.set(Math.sin(t * .8) * .018, 0, Math.sin(t * 1.05 + .6) * .016); } sal.position.y = .26 + v.swell; seat.position.y = v.swell; for (const o of decor[v.place]) if (o.floats) { o.position.y = o.y0 + Math.sin(t * .8 + o.position.x) * .3; o.rotation.y = t * .3 + o.position.x; } } else { const m = moored[Cozy.state.up.ship]; if (Cozy.state.up.ship && !v.build) { m.position.y = v.swell * .7; m.rotation.x = Math.sin(t * .8) * .02; } }
    if (v.build) { const B = v.build; B.t += d; const k = clamp((B.t - .5) / 1.1, 0, 1), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; B.o.forEach((m, i) => { m.position.y = B.y[i] - 2.6 * (1 - e); }); if (k > 0 && k < 1 && (B.s = (B.s || 0) - ms) < 0) { B.s = 90; splash(B.at.x + (Math.random() - .5) * 3, B.at.z + (Math.random() - .5) * 6, 5); } if (B.t > 3.4) { B.o.forEach((m, i) => { m.position.y = B.y[i]; }); v.build = null; } }
    flutter.forEach((b, i) => { b.visible = v.wet < .4 && v.dark < .6; const q = t * .35 + i * 1.9; b.position.set(b.h[0] + Math.sin(q) * 1.7, 1 + Math.sin(q * 2.3) * .4, b.h[1] + Math.cos(q * .8) * 1.3); b.rotation.y = -q; b.children.forEach((c, n) => { c.rotation.z = (n ? -1 : 1) * (.3 + Math.sin(t * 15 + i) * .85); }); });
    marks.forEach((m, i) => { if (m.visible) m.scale.setScalar(1 + Math.sin(t * 5 + i) * .12); });
  };
  const C = (...a) => a.map(c => new THREE.Color(c)), dayC = C('#4cc4ff', '#d3f6ff', '#fff0cc', '#ffffff', '#c9cdb2'), duskC = C('#7a78c8', '#ffc59a', '#ffb070', '#ffd9c4', '#a88a80'), nightC = C('#141b4a', '#34468a', '#9db4ff', '#8fa2ee', '#38406e'), cur = C('#fff', '#fff', '#fff', '#fff', '#fff'), grey = new THREE.Color('#93a9b8');
  const seaC = new THREE.Color();
  const light = (e, t, ms) => {
    const k = v.ready ? Math.min(1, ms / 700) : 1, h = e.hour, go = (n, x) => { v[n] += (x - v[n]) * k; };
    go('dark', h >= 20 || h < 5 ? 1 : h >= 18.5 ? (h - 18.5) / 1.5 : h < 6.5 ? (6.5 - h) / 1.5 : 0); go('gold', Math.max(0, 1 - Math.abs(h - 18.3) / 1.7, 1 - Math.abs(h - 6.4) / 1.3)); go('wet', e.rain ? 1 : 0); go('spec', v.place === 'home' && Cozy.state.up.dock >= 2 && Cozy.spectralReady(Cozy.state, e) ? 1 : 0);
    cur.forEach((c, i) => { c.copy(dayC[i]).lerp(duskC[i], v.gold * (1 - v.dark * .6)).lerp(nightC[i], v.dark); if (i < 2) c.lerp(grey, v.wet * (.55 - v.dark * .4)); }); const W2 = SEAS[v.place]; if (W2) { const n = W2.k * (1 - v.dark * .45); cur[0].lerp(seaC.set(W2.sky), n); cur[1].lerp(seaC.set(W2.hor), n); }
    sky.material.uniforms.a.value.copy(cur[0]); sky.material.uniforms.b.value.copy(cur[1]); S.fog.color.copy(cur[1]); sun.color.copy(cur[2]); hemi.color.copy(cur[3]); hemi.groundColor.copy(cur[4]);
    sun.intensity = (2.5 - v.dark * 1.35) * (1 - v.wet * .5) * (W2 ? W2.sun : 1); hemi.intensity = 1.75 - v.dark * .55 - v.wet * .12; const s = clamp((h - 6) / 13, 0, 1); sun.position.set(v.dark > .5 ? 7 : -11 + s * 20, 15, 9 - Math.abs(s - .5) * 6);
    wu.light.value.setRGB(1 - v.dark * .62 - v.wet * .1, 1 - v.dark * .52 - v.wet * .06 - v.gold * .1, 1 - v.dark * .22 - v.gold * .16);
    const f = i => .92 + Math.sin(t * 6 + i * 2) * .05, on = .12 + v.dark * .88; lamps.forEach((l, i) => { l.intensity = l.on ? 15 * Math.max(v.dark, v.place === 'trench' ? .8 : 0) * f(i) : 0; }); lampGlow.forEach((g, i) => { g.material.opacity = lampOn[i] ? on * f(i) : 0; }); stallGlow.forEach((g, i) => { g.material.opacity = on * .8 * f(i); }); pierGlow.forEach((g, i) => { g.material.opacity = Cozy.state.up.dock >= 2 ? on * .7 * f(i) : 0; });
  };
  const look = ms => {
    const q = Cozy.session, port = clamp((W / H - .46) / 1.1, 0, 1), sheet = Cozy.coverBottom > 220 && (!!Cozy.panelOpen() || !!Cozy.placing), wide = Cozy.placing, who = sheet && Cozy.chatWith && !q.on ? (Cozy.chatWith === 'sal' ? sal : mara).position : null, turn = Cozy.turning != null ? spotXZ[Cozy.turning] : null, B = v.build, out = v.place !== 'home', m = me.position,
      fx = B ? B.at.x : who ? who.x : turn ? turn[0] : wide ? 0 : q.on ? m.x + (BOB.x - m.x) * .29 : out ? m.x * .45 : m.x * .92, fz = B ? B.at.z : who ? who.z + .5 : turn ? turn[1] + .4 : wide ? 2.4 : q.on ? m.z + (BOB.z - m.z) * .19 : out ? 1.5 : m.z + smooth(-2, 3, m.z) * 1.6;
    const half = Math.tan(cam.fov * Math.PI / 360), dist = Math.max((B ? 5.4 : who ? 2.5 : turn ? 3 : wide ? 5.6 : q.on ? 4.05 : out ? 4.9 : 4.75) / (half * cam.aspect), (B ? 7 : who ? 4.6 : turn ? 4 : q.on ? 5 : out ? 6.4 : 5.8) / half * (sheet ? 1.2 : 1)) , pitch = (q.on ? 26 : 31) * Math.PI / 180 + port * .04;
    const k = v.ready ? 1 - Math.exp(-ms / 260) : 1; v.focus.x += (fx - v.focus.x) * k; v.focus.z += (fz - v.focus.z) * k; v.dist = v.dist ? v.dist + (dist - v.dist) * k : dist; v.pitch = v.pitch ? v.pitch + (pitch - v.pitch) * k : pitch;
    const mid = (84 + Math.max(170, H - (Cozy.coverBottom || 96))) / 2, sh = mid - H / 2 - (sheet ? 0 : q.on ? -H * .075 * (1 - port) : H * .03); v.shift += (sh - v.shift) * k;
    v.ly = (v.ly || .9) + ((who ? 1.75 : .9) - (v.ly || .9)) * k; cam.position.set(v.focus.x * .96, v.ly + Math.sin(v.pitch) * v.dist, v.focus.z + Math.cos(v.pitch) * v.dist); cam.lookAt(v.focus.x, v.ly, v.focus.z); cam.setViewOffset(W, H, 0, -v.shift, W, H); sky.position.copy(cam.position);
    const hide = sheet || !!Cozy.placing; for (const n of npcs) { const p = screen(n.at); n.el.hidden = hide || (out && n.id !== 'sal') || p.x < 10 || p.x > W - 10 || p.y < 88 || p.y > H - 130; if (!n.el.hidden) n.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-70%)`; }
  };
  // If the phone can't keep up, draw fewer pixels, then drop to a smaller shadow map.
  let slow = 0, seen = 0; const pace = d => {
    if (d > 200 || document.hidden) return; seen++; slow += d; if (seen < 90) return; const avg = slow / seen; seen = slow = 0; if (avg < 26 || step > 2) return;
    step++; if (step < 3) R.setPixelRatio(Math.min(step === 1 ? 1.5 : 1.1, devicePixelRatio || 1)); else { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  };
  let last = 0; const frame = now => {
    requestAnimationFrame(frame); const easy = Cozy.ai?.busy > 0 && Cozy.panelOpen() === 'talk'; if (easy && now - last < 120) return; if (!easy) pace(now - last); const ms = Math.min(now - last, 250) || 16; last = now; const t = now / 1000, e = Cozy.env(Cozy.state);
    for (const ev of Cozy.tick(Cozy.state, Cozy.session, ms)) Cozy.emit(ev.type, ev);
    wu.t.value = t % 1000; wu.spec.value = v.spec; move(ms); pose(t, ms); light(e, t, ms); look(ms); me.updateWorldMatrix(true, true); gear(t, ms); bits(t, ms);
    const p = screen(tmp2.set(me.position.x, me.position.y + 2.2, me.position.z)); pop.update(ms, p.x, p.y - (tally.on ? 52 : 0)); tally.update(ms, () => { const c = screen(tmp2.set(me.position.x + .1, me.position.y + 2.15, me.position.z)); return { x: c.x, y: c.y }; }); $bite.hidden = v.act !== 'bite' || !v.sure || !Cozy.session.on; if (!$bite.hidden) $bite.style.transform = `translate(${p.x + 4}px,${p.y + 6}px) translate(-50%,-100%)`;
    R.render(S, cam); v.ready = true;
  };
  const $bite = document.getElementById('bite'); v.swell = 0;
  const seat = make.stool(); seat.position.set(-1.55, 0, .42); seat.visible = false; S.add(seat);
  const keep = new Set([hemi, sun, sun.target, ...lamps, sky, water, ocean, sea, seat, me, sal, bob, line, ring, ring2, ...rings, ...jump, leap, ...drops, rain, ...flies, ...puffs, ...pools.flatMap(p => [p.root, p.glow])]), home = new THREE.Group();
  for (const o of [...S.children]) if (!keep.has(o) && !(o.material instanceof THREE.ShadowMaterial)) home.add(o); S.add(home);
  setPlace('home'); kit.drawIcons(); fit(); addEventListener('resize', fit); Cozy.scene = w; w.syncProps();
  // Touch: a quick tap acts on what's under it; holding and sliding steers, like a joystick under the thumb.
  const joyEl = document.getElementById('joy'), REACH = 52; let dn = null;
  const steer = e => {
    if (dn && e.pointerId === dn.id && Cozy.turning != null) { Cozy.emit('turn', (e.clientX - dn.x) * .014); dn.x = e.clientX; dn.on = true; return; }
    if (!dn || e.pointerId !== dn.id || Cozy.placing) return; let x = e.clientX - dn.x, y = e.clientY - dn.y, d = Math.hypot(x, y);
    if (!dn.on && d < (Cozy.session.on ? 30 : 12)) return;
    if (!dn.on) { dn.on = true; Cozy.emit('steer'); }
    if (d > REACH) { dn.x += x * (1 - REACH / d); dn.y += y * (1 - REACH / d); x *= REACH / d; y *= REACH / d; d = REACH; }   // the pad follows a long slide
    v.joy = d < 7 ? null : { x: x / d, y: y / d, m: clamp(d / 40, .35, 1) }; joyEl.hidden = false; joyEl.style.transform = `translate(${dn.x}px,${dn.y}px)`; joyEl.firstElementChild.style.transform = `translate(${x}px,${y}px)`;
  };
  const lift = e => { if (!dn || e.pointerId !== dn.id) return; const tap = !dn.on && e.type === 'pointerup' && !dn.used; const p = dn; dn = null; v.joy = null; joyEl.hidden = true; if (tap) w.tap(p.x, p.y); };
  canvas.addEventListener('pointerdown', e => { if (dn) return; dn = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } const b = screen(BOB); if (Cozy.session.ripple && Math.hypot(b.x - e.clientX, b.y - e.clientY) < 70) { dn.used = true; w.tap(e.clientX, e.clientY); } });
  canvas.addEventListener('pointermove', steer); canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); addEventListener('blur', () => { dn = null; v.joy = null; joyEl.hidden = true; });
  requestAnimationFrame(frame); return w;
};
