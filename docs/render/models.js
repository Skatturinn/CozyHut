// Low-poly 3D models, built in code. Cozy.models.<name>() returns a THREE.Object3D with its feet at y = 0.
Cozy.makeModels = () => {
  const mats = {}, M = (c, o) => mats[c + JSON.stringify(o || 0)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
  const lit = (c, k = 1) => M(c, { emissive: c, emissiveIntensity: k });
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mesh = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(g, c.isMaterial ? c : M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, c, ...p) => mesh(new THREE.BoxGeometry(w, h, d), c, ...p);
  const cyl = (a, b, h, c, x, y, z, rx, ry, rz, n = 12) => mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z, rx, ry, rz);
  const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, n = 16) => { const m = mesh(new THREE.SphereGeometry(r, n, Math.ceil(n * .7)), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const pill = (r, l, c, x, y, z, ...q) => mesh(new THREE.CapsuleGeometry(r, l, 5, 12), c, x, y, z, ...q);
  const group = (...a) => { const g = new THREE.Group(); a.flat().forEach(m => m && g.add(m)); return g; };

  // Folds a still group into one vertex-coloured mesh, so the phone draws it in a single call.
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  const bake = g => {
    g.updateMatrixWorld(true); const P = [], N = [], C = [], glow = [];
    g.traverse(m => {
      if (!m.isMesh) return; if (m.material.emissiveIntensity > 0 && m.material.emissive.getHex()) { glow.push(m); return; }
      const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = q.attributes.position.count, c = m.material.color;
      P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); const own = q.attributes.color;
      for (let i = 0; i < n; i++) own ? C.push(own.array[i * 3], own.array[i * 3 + 1], own.array[i * 3 + 2]) : C.push(c.r, c.g, c.b);
    });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const out = mesh(q, vc); for (const m of glow) { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.castShadow = false; out.add(m); } return out;
  };

  // ---- people. Big heads, painted faces, soft toon shading and a warm brown outline.
  // Joints are groups: body, head, armL, armR (with .hand), legL, legR. Each joint is one baked mesh plus its outline.
  const ramp = new THREE.DataTexture(new Uint8Array([176, 214, 245, 255, 255].flatMap(v => [v, v, v, 255])), 5, 1); ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  const TINT = '#e6dfe4', toon = new THREE.MeshToonMaterial({ color: TINT, vertexColors: true, gradientMap: ramp }), hull = new THREE.MeshBasicMaterial({ color: '#6b3a2e', side: THREE.BackSide });
  hull.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .017;'); };
  const joint = (at, parts) => { const m = bake(group(parts)), o = new THREE.Mesh(m.geometry, hull); m.material = toon; m.receiveShadow = false; m.add(o); m.children.forEach(c => { c.castShadow = false; }); at.add(m); return at; };
  // A curved strip wrapped round the body: aprons, vests and straps. Angles are measured from the front.
  const wrap = (c, r0, r1, y, h, a0, a1) => mesh(new THREE.CylinderGeometry(r1, r0, h, Math.max(2, Math.ceil((a1 - a0) * 7)), 1, false, a0, a1 - a0), c, 0, y, 0);

  // Faces are painted at 512 px, one picture per expression.
  const MOODS = ['open', 'blink', 'happy', 'talk', 'wow', 'sad'];
  const paintFace = (p, mood) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), L = '#5a2f2a'; g.lineCap = g.lineJoin = 'round';
    const oval = (x, y, rx, ry, f, a = 1, rot = 0) => { g.globalAlpha = a; g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); g.globalAlpha = 1; };
    const arc = (x, y, r, a, b, w, col = L, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); g.restore(); };
    const EX = p.eyeX || 108, EY = 262;
    for (const s of [-1, 1]) {
      const x = 256 + s * EX, bl = g.createRadialGradient(x + s * 34, EY + 88, 4, x + s * 34, EY + 88, 50); bl.addColorStop(0, p.blush + 'e0'); bl.addColorStop(1, p.blush + '00'); g.fillStyle = bl; g.fillRect(x + s * 34 - 55, EY + 30, 110, 110);
      if (mood === 'blink') arc(x, EY - 8, 40, .25, Math.PI - .25, 13, L, .55);
      else if (mood === 'happy') arc(x, EY + 26, 40, Math.PI + .2, -.2, 15, L, .95);
      else {
        const k = mood === 'wow' ? 1.1 : 1, rx = 47 * k * (p.eye || 1), ry = 66 * k * (p.eye || 1); oval(x, EY, rx + 5, ry + 5, L); oval(x, EY + 2, rx, ry, '#fffaf4');
        const ir = g.createLinearGradient(0, EY - ry, 0, EY + ry); ir.addColorStop(0, p.iris[0]); ir.addColorStop(.55, p.iris[1]); ir.addColorStop(1, p.iris[2]); const q = mood === 'wow' ? .74 : .9; oval(x - s * 3, EY + 5, rx * q, ry * .92 * q, ir); oval(x - s * 3, EY + 3, rx * .46 * q, ry * .5 * q, '#351b22');
        oval(x - 15, EY - 25, 16.5, 21, '#ffffff'); oval(x + 16, EY + 29, 9, 11, '#ffffff', .95); oval(x - 3, EY + 38, 20, 8, '#ffffff', .28);
        arc(x, EY + 4, rx + 3, Math.PI + .28, -.28, 12, L, (ry + 4) / (rx + 3)); if (p.lash) { g.strokeStyle = L; g.lineWidth = 9; for (const d of [0, 1]) { g.beginPath(); g.moveTo(x + s * (rx - 4 + d * 4), EY - 28 + d * 19); g.lineTo(x + s * (rx + 17 + d * 2), EY - 43 + d * 21); g.stroke(); } }
      }
      const by = EY - 100 - (mood === 'wow' ? 16 : mood === 'happy' ? 7 : 0); g.save(); g.translate(x + s * 3, by); g.rotate(s * (mood === 'sad' ? .3 : p.browTilt ?? .06)); g.strokeStyle = p.brow; g.lineWidth = p.browW || 11; g.beginPath(); g.moveTo(-26, 4); g.quadraticCurveTo(0, -9, 26, 4); g.stroke(); g.restore();
    }
    oval(256, EY + 52, 9, 6, p.noseC, .9);
    if (!p.beard) { const y = EY + 88;
      if (mood === 'happy' || mood === 'talk') { g.fillStyle = '#8f2f3a'; g.strokeStyle = L; g.lineWidth = 8; g.beginPath(); g.moveTo(222, y - 6); g.quadraticCurveTo(256, y + 6, 290, y - 6); g.quadraticCurveTo(284, y + (mood === 'happy' ? 44 : 30), 256, y + (mood === 'happy' ? 46 : 32)); g.quadraticCurveTo(228, y + (mood === 'happy' ? 44 : 30), 222, y - 6); g.closePath(); g.save(); g.clip(); g.fill(); oval(256, y + 42, 26, 17, '#f58a8a'); g.restore(); g.stroke(); }
      else if (mood === 'wow') { oval(256, y + 14, 17, 21, L); oval(256, y + 16, 11, 14, '#a83c48'); }
      else if (mood === 'sad') arc(256, y + 26, 24, Math.PI + .5, -.5, 9);
      else arc(256, y - 16, 30, .45, Math.PI - .45, 9); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  // Body shapes: a long coat or tunic, or a short shirt tucked over trousers.
  const COAT = [[0, -.1], [.3, -.1], [.375, -.05], [.385, .02], [.33, .22], [.245, .42], [.15, .52], [0, .53]], TEE = [[0, .02], [.305, .02], [.325, .05], [.31, .2], [.25, .4], [.16, .5], [0, .52]], HIPS = [[0, -.13], [.2, -.13], [.285, -.07], [.3, .02], [.29, .08], [0, .08]];
  const lathe = (pts, c) => mesh(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), 28), c), torso = (shirt, pants) => [lathe(HIPS, pants), lathe(TEE, shirt)];
  const FACES = {};
  const person = p => {
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.position.y = .34; body.add(head); head.position.y = .47; const HR = .5, hy = .43;
    joint(body, [...(p.pantsUp ? torso(p.shirt, p.pants) : [lathe(COAT, p.shirt)]), ...p.outfit()]);
    const skull = mesh(new THREE.SphereGeometry(HR, 30, 22), p.skin, 0, hy, 0); skull.scale.set(1.07, .96, 1);
    joint(head, [skull, ...[-1, 1].map(s => ball(.095, p.skin, s * .53, hy - .06, 0, .6, 1, .85, 12)), ...p.hairdo(hy)]);
    const face = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.006, 34, 26, Math.PI / 2 - .98, 1.96, .72, 1.72), new THREE.MeshToonMaterial({ color: TINT, gradientMap: ramp, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.y = hy; face.scale.copy(skull.scale); face.renderOrder = 2; head.add(face);
    const faces = FACES[p.id] ||= {}, setFace = m => { if (root.mood !== m) { root.mood = m; face.material.map = faces[m] ||= paintFace(p, m); face.material.needsUpdate = !root.painted; root.painted = true; } }; for (const m of MOODS) faces[m] ||= paintFace(p, m);
    const arm = s => { const a = new THREE.Group(); a.position.set(s * .235, .4, 0); joint(a, [pill(.092, .17, p.sleeve || p.shirt, 0, -.12, 0), cyl(.112, .118, .075, p.trim, 0, -.235, 0, 0, 0, 0, 16), ball(p.glove ? .118 : .098, p.glove || p.skin, 0, -.325, 0, 1, 1, 1, 14), ...(p.glove ? [cyl(.122, .115, .06, p.glove2, 0, -.255, 0, 0, 0, 0, 16)] : [])]); const h = new THREE.Group(); h.position.y = -.325; a.add(h); a.hand = h; body.add(a); return a; };
    const leg = s => { const l = new THREE.Group(); l.position.set(s * .15, .34, 0); joint(l, [pill(.115, .06, p.pants, 0, -.1, 0), cyl(.13, .135, .07, p.cuff || p.trim, 0, -.185, 0, 0, 0, 0, 16), ball(.145, p.boot, 0, -.265, .045, .95, .68, 1.3, 16), ...(p.tall ? [cyl(.15, .145, .16, p.boot, 0, -.16, 0, 0, 0, 0, 16), cyl(.158, .158, .04, p.tall, 0, -.09, 0, 0, 0, 0, 16)] : []), ...(p.wing ? [ball(.075, p.wing, s * .15, -.18, -.05, .45, 1, 1.5, 10)] : [])]); root.add(l); return l; };
    root.j = { body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) }; root.setFace = setFace; setFace('open'); return root;
  };
  const lock = (c, x, y, z, rx, rz, w = 1, l = 1) => { const m = ball(.13, c, x, y, z, .95 * w, 1.55 * l, .55, 14); m.rotation.set(rx, 0, rz); return m; };
  const cap = (c, hy, k, tilt) => mesh(new THREE.SphereGeometry(.5 * k, 28, 16, 0, 6.284, 0, 1.62), c, 0, hy + .015, -.03, tilt);
  const tilted = (y, rx, rz, ...a) => { const g = group(...a); g.position.y = y; g.rotation.set(rx, 0, rz); return g; };
  const looks = {
    // Mara: warm smile, big bun with a bow, striped apron with a notebook in the pocket.
    mara: { id: 'mara', skin: '#d9946a', noseC: '#b96d4c', blush: '#ff7a70', brow: '#4a2440', browTilt: .1, lash: true, iris: ['#6b3320', '#b56a33', '#ffc873'], shirt: '#ff7fa5', trim: '#fff6ee', pants: '#7a4a9e', boot: '#7b3f5e',
      outfit: () => [...Array.from({ length: 9 }, (_, i) => wrap(i % 2 ? '#fff8ef' : '#ffb52e', .42, .356, .09, .31, -.95 + i * .211, -.95 + (i + 1) * .211)), ...Array.from({ length: 5 }, (_, i) => wrap(i % 2 ? '#fff8ef' : '#ffb52e', .352, .28, .32, .17, -.5 + i * .2, -.5 + (i + 1) * .2)), cyl(.366, .374, .055, '#ff5d5d', 0, .24, 0, 0, 0, 0, 26), wrap('#ff9d2e', .436, .418, .04, .15, .1, .62), box(.13, .17, .035, '#38b6c9', .155, .15, .392, -.12, .36), box(.1, .13, .04, '#fffdf5', .16, .165, .396, -.12, .36), mesh(new THREE.TorusGeometry(.17, .045, 10, 24), '#fff6ee', 0, .5, 0, 1.57)],
      hairdo: hy => { const h = '#6a3a7a', d = '#583066'; return [cap(h, hy, 1.1, -.42), ball(.27, h, 0, hy + .63, -.12, 1.08, .92, 1.02, 22), mesh(new THREE.TorusGeometry(.165, .03, 8, 24), d, 0, hy + .67, -.1, 1.35), ball(.13, '#ff5d5d', -.17, hy + .46, .12, 1.15, .8, .6), ball(.13, '#ff5d5d', .13, hy + .46, .14, 1.15, .8, .6), ball(.06, '#ffd24a', -.02, hy + .455, .18, 1, 1, .8), lock(h, -.27, hy + .29, .385, -.45, -.95, 1.15, 1.2), lock(d, -.03, hy + .37, .43, -.5, -1.15, 1, 1), lock(h, .3, hy + .25, .37, -.4, 1, 1.1, 1.15), lock(h, -.515, hy - .03, .14, 0, .08, .75, 1.4), lock(h, .515, hy - .03, .14, 0, -.08, .75, 1.4), ball(.24, h, 0, hy - .16, -.33, 1.55, 1, .7), ball(.045, '#ffd24a', -.56, hy - .2, .05), ball(.045, '#ffd24a', .56, hy - .2, .05)]; } },
    // Old Sal: big fluffy beard with a smile in it, fishing-fly cap and a patched vest.
    sal: { id: 'sal', skin: '#f7b598', noseC: '#e8937a', blush: '#ff8a78', brow: '#ffffff', browW: 24, browTilt: .16, eye: .88, eyeX: 102, beard: true, iris: ['#23548f', '#3f8fd0', '#9fe0ff'], shirt: '#5aa9e6', trim: '#ffffff', pants: '#8a6a4a', cuff: '#6f5238', boot: '#5f9a52',
      outfit: () => [wrap('#ff8038', .43, .29, .16, .48, .26, 6.02), wrap('#ffd9a0', .436, .426, -.06, .05, .26, 6.02), box(.15, .13, .03, '#ffd24a', .31, .1, .295, -.2, .85, .12), box(.14, .13, .03, '#7bc96a', -.32, .17, .255, -.24, -.9, -.14), box(.12, .11, .03, '#5aa9e6', -.28, -.02, .335, -.1, -.75, .1), ...[.02, .14].map(y => ball(.03, '#fff3dc', .02, y, .36 - y * .2, 1, 1, .6, 8))],
      hairdo: hy => { const w = '#ffffff', w2 = '#eef3f8', c = '#3fa35a', c2 = '#2f8447'; return [ball(.34, w, 0, hy - .36, .24, 1.18, .95, .82, 22), ball(.19, w2, -.3, hy - .24, .28, 1, 1.05, .9), ball(.19, w2, .3, hy - .24, .28, 1, 1.05, .9), ball(.17, w, -.19, hy - .5, .36), ball(.17, w, .19, hy - .5, .36), ball(.17, w2, 0, hy - .62, .34, 1.1, 1.1, .9), ball(.15, w, -.47, hy - .06, .09, .75, 1.25, .95), ball(.15, w, .47, hy - .06, .09, .75, 1.25, .95), ball(.25, w2, 0, hy - .12, -.33, 1.6, 1, .7),
        ball(.12, w, -.115, hy - .165, .49, 1.35, .68, .7), ball(.12, w, .115, hy - .165, .49, 1.35, .68, .7), ball(.085, '#e5637a', 0, hy - .275, .515, 1.25, .62, .4), ball(.105, w, 0, hy - .325, .505, 1.4, .5, .5), ball(.078, '#f2a083', 0, hy - .095, .53, 1.1, .92, .8),
        tilted(hy + .31, -.4, 0, mesh(new THREE.SphereGeometry(.555, 28, 14, 0, 6.284, 0, 1.5), c, 0, -.03, -.02), cyl(.56, .575, .1, c2, 0, .02, -.02, 0, 0, 0, 32), ball(.4, c2, 0, .0, .36, 1.05, .1, .7, 22), ball(.055, c2, 0, .53, -.02), ball(.065, '#ff5d5d', -.3, .13, .44), mesh(new THREE.ConeGeometry(.045, .17, 8), '#ffd24a', -.37, .2, .4, 0, 0, .9), ball(.055, '#ffd24a', .2, .13, .5), mesh(new THREE.ConeGeometry(.045, .16, 8), '#4fc3e8', .28, .19, .47, 0, 0, -.9))]; } },
  };

  // ---- the player starts plain; what they wear changes how they look.
  const strawHat = (o, o2, band) => [cyl(.74, .8, .045, o, 0, -.02, 0, 0, 0, 0, 36), mesh(new THREE.TorusGeometry(.775, .033, 8, 40), o2, 0, -.025, 0, 1.57), mesh(new THREE.TorusGeometry(.62, .014, 6, 36), o2, 0, .008, 0, 1.57), cyl(.36, .46, .32, o, 0, .16, 0, 0, 0, 0, 30), ball(.36, o, 0, .31, 0, 1, .16, 1, 24), cyl(.448, .468, .1, band, 0, .06, 0, 0, 0, 0, 30)];
  const HATS = {
    straw_hat: () => strawHat('#f6d27a', '#e2b352', '#c8434a'),
    sun_hat: () => [...strawHat('#ffe9a8', '#8fc95a', '#3f9a4d'), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ball(.05, '#8fc95a', Math.cos(i * .785) * .68, .012, Math.sin(i * .785) * .68, 1.5, .4, 1.5, 8)), ball(.085, '#ff8f3a', .22, .1, .42, 1, 1, .5), ...[0, 1, 2, 3, 4].map(i => ball(.05, '#ffffff', .22 + Math.cos(i * 1.257) * .1, .1 + Math.sin(i * 1.257) * .1, .41, 1, 1, .5, 8))],
    anglers_cap: () => [mesh(new THREE.SphereGeometry(.555, 28, 14, 0, 6.284, 0, 1.5), '#4a90d9', 0, -.05, -.02), cyl(.56, .575, .1, '#2f6db0', 0, .0, -.02, 0, 0, 0, 32), ball(.4, '#2f6db0', 0, -.02, .38, 1.05, .1, .7, 22), ball(.055, '#ffd24a', 0, .5, -.02), ball(.07, '#ff5d5d', .24, .12, .48), mesh(new THREE.ConeGeometry(.045, .17, 8), '#ffd24a', .33, .2, .44, 0, 0, -.9)],
    captains_hat: () => [cyl(.5, .47, .2, '#22315c', 0, .06, -.02, 0, 0, 0, 32), cyl(.505, .505, .06, '#ffcf3f', 0, .0, -.02, 0, 0, 0, 32), ball(.62, '#ffffff', 0, .2, -.02, 1.02, .24, 1.02, 28), ball(.4, '#22315c', 0, -.05, .37, 1.05, .1, .72, 22), ball(.085, '#ffcf3f', 0, .08, .47, 1, 1.15, .4, 12), box(.03, .15, .02, '#22315c', 0, .08, .51), box(.09, .025, .02, '#22315c', 0, .11, .51)],
    moon_hat: () => [...strawHat('#5b4bb5', '#8a7ae0', '#2f2670'), ball(.1, lit('#fff0a8', .8), 0, .1, .47, 1, 1, .4), ...[[-.3, .22, .3], [.28, .27, .27], [.05, .3, .37]].map(([x, y, z]) => ball(.035, lit('#ffffff', .8), x, y, z, 1, 1, 1, 6))],
  };
  const TOPS = {
    plain_shirt: { shirt: '#5f9fce', trim: '#4a86b5', parts: () => [mesh(new THREE.TorusGeometry(.165, .032, 8, 24), '#4a86b5', 0, .5, 0, 1.57), box(.11, .1, .025, '#4a86b5', .135, .29, .262, -.28, .42)] },
    rain_jacket: { coat: true, shirt: '#ffd02e', trim: '#e8a81a', parts: () => [wrap('#e8a81a', .392, .392, -.055, .05, -3.14, 3.14), mesh(new THREE.TorusGeometry(.2, .075, 10, 24), '#ffdc5c', 0, .49, -.02, 1.57), ...[.06, .19, .32].map(y => ball(.03, '#3f628f', 0, y, .385 - y * .22, 1, 1, .6, 8)), ...[-1, 1].map(s => box(.13, .04, .03, '#e8a81a', s * .2, .06, .325, 0, s * .55))] },
    anglers_vest: { shirt: '#f3dfc0', trim: '#e0c89f', parts: () => [wrap('#a9793f', .352, .275, .22, .4, .22, 6.06), wrap('#5f3f22', .357, .352, .035, .04, .22, 6.06), ...[-1, 1].flatMap(s => [box(.14, .13, .04, '#7d5529', s * .2, .13, .288, -.12, s * .62), box(.1, .09, .035, '#7d5529', s * .17, .31, .262, -.22, s * .6)]), ball(.035, '#ff5d5d', -.17, .37, .28, 1, 1, .6, 8), ball(.03, '#4fc3e8', .17, .37, .28, 1, 1, .6, 8)] },
    captains_coat: { coat: true, shirt: '#22315c', trim: '#ffcf3f', parts: () => [wrap('#ffcf3f', .392, .392, -.055, .04, -3.14, 3.14), mesh(new THREE.TorusGeometry(.2, .07, 10, 24), '#2d407a', 0, .49, -.02, 1.57), ...[-1, 1].flatMap(s => [...[.06, .19, .32].map(y => ball(.028, '#ffcf3f', s * .09, y, .385 - y * .22, 1, 1, .6, 8)), ball(.095, '#ffcf3f', s * .3, .42, 0, 1.25, .35, .9, 12)])] },
    starlight_cloak: { coat: true, shirt: '#3a2f86', trim: '#8a7ae0', parts: () => [wrap(lit('#b9a8ff', .3), .392, .392, -.055, .05, -3.14, 3.14), mesh(new THREE.TorusGeometry(.2, .085, 10, 24), '#f1ebff', 0, .49, -.02, 1.57), ball(.05, lit('#ffe27a', 1), 0, .42, .29, 1, 1, .6, 10), ...[[-.2, .1, .31], [.17, .2, .3], [-.08, .28, .31], [.24, .02, .31], [-.27, .26, .22], [.05, .05, .37]].map(([x, y, z]) => ball(.022, lit('#ffffff', 1), x, y, z, 1, 1, .7, 6))] },
    river_vest: { shirt: '#ffffff', trim: '#e6f2f5', parts: () => [wrap('#1fa58f', .352, .275, .22, .4, .22, 6.06), wrap('#ffd24a', .357, .352, .035, .04, .22, 6.06), ...[-1, 1].flatMap(s => [box(.13, .12, .035, '#17836f', s * .2, .13, .288, -.12, s * .62), box(.1, .09, .035, '#17836f', s * .17, .31, .262, -.22, s * .6)]), ball(.035, '#ff5d5d', .17, .35, .285, 1, 1, .6, 8)] },
  };
  const strap = c => mesh(new THREE.TorusGeometry(.35, .028, 8, 30), c, 0, .19, 0, 1.57, .78, 0);
  const BAGS = {
    satchel: () => [strap('#8f4f2e'), mesh(new THREE.CapsuleGeometry(.1, .13, 6, 14), '#b8703f', -.39, -.02, .08, 0, 0, 1.57), ball(.13, '#d18a50', -.4, .035, .1, 1.25, .62, .82), ball(.032, '#ffd24a', -.42, 0, .205, 1, 1, 1, 8)],
    quick_creel: () => [strap('#6b4526'), ball(.2, '#d9a85c', -.42, -.03, .06, .72, .82, 1.05, 18), ...[-.1, -.02, .06].map(y => mesh(new THREE.TorusGeometry(.165, .012, 6, 22), '#a8763a', -.42, y, .06, 1.57, 0, 0)), ball(.17, '#a8763a', -.42, .09, .06, .85, .34, 1.15, 16), box(.05, .1, .04, '#6b4526', -.5, .05, .22), ball(.03, '#ffd24a', -.51, .02, .24, 1, 1, 1, 8)],
    golden_creel: () => [strap('#7a3f8f'), ball(.21, '#ffcf3f', -.42, -.03, .06, .72, .82, 1.05, 18), ...[-.1, -.02, .06].map(y => mesh(new THREE.TorusGeometry(.172, .013, 6, 22), '#e0992a', -.42, y, .06, 1.57, 0, 0)), ball(.178, '#fff0b0', -.42, .09, .06, .85, .34, 1.15, 16), box(.05, .1, .04, '#7a3f8f', -.5, .05, .23), ball(.036, '#ff5fa0', -.515, .02, .25, 1, 1, 1, 8)],
    market_bag: () => [strap('#ff7fa5'), box(.22, .24, .26, '#fff6ee', -.45, -.03, .05), ...[-.09, 0, .09].map(z => box(.226, .24, .04, '#ff7fa5', -.45, -.03, .05 + z)), ball(.07, '#7bc96a', -.45, .13, .1), ball(.06, '#ff8a4c', -.44, .13, -.01)],
  };
  const GLOVES = { grip_gloves: ['#ff8a3c', '#c95f1e'], sal_gloves: ['#3fa35a', '#ffd24a'], silk_gloves: ['#f7f1ff', '#c79bf2'] }, BOOTS = { rubber_boots: { boot: '#e84a4a', tall: '#ffffff' }, mud_boots: { boot: '#7a8b3c', tall: '#c9a066' }, pearl_boots: { boot: '#eef4ff', tall: '#ffc9de', wing: '#ffe9f3' }, quick_boots: { boot: '#22b5c8', tall: '#ffd24a', wing: '#ffffff' } };
  const hero = (on = {}) => { const top = TOPS[on.top] || TOPS.plain_shirt, gl = GLOVES[on.gloves]; return person({ id: 'player', pantsUp: !top.coat, skin: '#ffcbb0', noseC: '#e88f78', blush: '#ff7f7a', brow: '#7a4a30', iris: ['#4a2c1c', '#8a5a34', '#d9a066'], shirt: top.shirt, trim: top.trim, pants: '#7d6248', cuff: '#69503a', boot: '#5d3d2c', glove: gl?.[0], glove2: gl?.[1], ...(BOOTS[on.boots] || {}),
    outfit: () => [...top.parts(), ...(BAGS[on.bag]?.() || [])],
    hairdo: hy => { const h = '#8a5636', d = '#75462c'; return [cap(h, hy, 1.08, -.34), lock(h, -.26, hy + .31, .39, -.5, -.7, .9, .85), lock(d, -.02, hy + .36, .445, -.45, .15, .95, .8), lock(h, .25, hy + .32, .39, -.45, .75, .9, .85), lock(h, -.5, hy + .07, .13, 0, .08, .65, .9), lock(h, .5, hy + .07, .13, 0, -.08, .65, .9), tilted(hy + .37, -.27, 0, ...(HATS[on.hat] || HATS.straw_hat)())]; } }); };
  const gearIcon = {
    ...Object.fromEntries(Object.keys(HATS).map(k => [k, () => bake(tilted(0, .35, 0, ...HATS[k]()))])),
    ...Object.fromEntries(Object.keys(TOPS).map(k => [k, () => bake(group(...(TOPS[k].coat ? [lathe(COAT, TOPS[k].shirt)] : [lathe(TEE, TOPS[k].shirt)]), ...[-1, 1].map(s => pill(.1, .18, TOPS[k].shirt, s * .34, .27, 0, 0, 0, s * .7)), ...TOPS[k].parts()))])),
    ...Object.fromEntries(Object.keys(BAGS).map(k => [k, () => bake(group(...BAGS[k]().slice(1)))])),
    ...Object.fromEntries(Object.entries(GLOVES).map(([k, [a, b]]) => [k, () => bake(group(...[-1, 1].map(s => group(ball(.2, a, s * .25, .3, 0, .85, 1.1, .6), ball(.08, a, s * .08, .26, .04, 1, 1.4, .8), cyl(.17, .16, .13, b, s * .25, .07, 0, 0, 0, 0, 18)))))])),
    ...Object.fromEntries(Object.entries(BOOTS).map(([k, b]) => [k, () => bake(group(...[-1, 1].map(s => group(ball(.17, b.boot, s * .2, .1, .08, .9, .62, 1.4), cyl(.14, .14, .3, b.boot, s * .2, .26, 0, 0, 0, 0, 18), cyl(.152, .152, .06, b.tall, s * .2, .41, 0, 0, 0, 0, 18), b.wing ? ball(.09, b.wing, s * .37, .26, -.05, .4, .9, 1.5) : null))))])),
  };

  // ---- fish, about 0.7 long, facing +x
  const fish = (a, b, fin, ...extra) => bake(group(...extra, ball(.3, a, 0, 0, 0, 1.15, .68, .42), ball(.27, b, .02, -.05, 0, 1.12, .55, .43), mesh(new THREE.ConeGeometry(.17, .26, 4), fin, -.42, 0, 0, 0, 0, -1.57).translateY(0), mesh(new THREE.ConeGeometry(.12, .22, 4), fin, -.02, .21, 0, 0, 0, .5), mesh(new THREE.ConeGeometry(.08, .18, 4), fin, .02, -.08, .13, 1.1, 0, .6), ball(.05, '#ffffff', .22, .05, .1, 1, 1, .6, 8), ball(.05, '#ffffff', .22, .05, -.1, 1, 1, .6, 8), ball(.03, '#2b1a2e', .235, .05, .125, 1, 1, .6, 6), ball(.03, '#2b1a2e', .235, .05, -.125, 1, 1, .6, 6)));
  const spots = (c, list, r = .07) => list.flatMap(([x, y]) => [1, -1].map(k => ball(r, c, x, y, k * .105, 1, 1, .4, 8)));
  const angler = () => { const g = group(ball(.32, '#5a3f7a', 0, 0, 0, 1.1, .95, .8), ball(.27, '#7d5ba3', .06, -.1, 0, 1.1, .6, .82), mesh(new THREE.ConeGeometry(.17, .26, 4), '#432c60', -.44, 0, 0, 0, 0, -1.57), mesh(new THREE.ConeGeometry(.12, .24, 4), '#432c60', -.08, .31, 0, 0, 0, .5), box(.04, .05, .34, '#2b1a2e', .33, -.09, 0)); for (const z of [-.13, -.045, .045, .13]) g.add(mesh(new THREE.ConeGeometry(.024, .1, 5), '#ffffff', .345, -.04, z, 3.14)); for (const k of [1, -1]) g.add(ball(.075, '#ffffff', .22, .12, k * .17, 1, 1, .7, 10), ball(.04, '#2b1a2e', .25, .12, k * .21, 1, 1, .6, 8)); g.add(cyl(.016, .02, .34, '#432c60', .2, .42, 0, 0, 0, -.6, 6), ball(.085, lit('#ffe27a', 1), .32, .56, 0)); return bake(g); };
  const leviathan = () => { const g = group(); for (let i = 0; i < 15; i++) { const x = -.95 + i * .13, y = Math.sin(i * .62) * .17, r = .08 + Math.min(i, 9) * .0125; g.add(ball(r, i % 2 ? '#3d2f96' : '#5140bb', x, y, 0, 1.15, 1, .95, 12)); if (i > 2 && i % 2) g.add(mesh(new THREE.ConeGeometry(.045, .17, 4), '#7ff0e4', x, y + r + .04, 0, 0, 0, .5)); if (i % 3 === 1) g.add(ball(.032, lit('#fff0a8', 1), x, y, r * .92, 1, 1, .5, 6), ball(.032, lit('#fff0a8', 1), x, y, -r * .92, 1, 1, .5, 6)); } const hx = .98, hy = Math.sin(14 * .62) * .17 + .03; g.add(ball(.23, '#6552d6', hx, hy, 0, 1.25, .92, .95), ball(.14, '#a99bff', hx + .17, hy - .06, 0, 1.2, .7, 1)); for (const k of [1, -1]) g.add(ball(.062, '#ffffff', hx + .1, hy + .08, k * .16, 1, 1, .7, 10), ball(.034, '#2b1a2e', hx + .125, hy + .08, k * .2, 1, 1, .6, 8), mesh(new THREE.ConeGeometry(.036, .26, 6), lit('#ffd24a', .5), hx - .08, hy + .24, k * .09, k * .3, 0, .6)); return bake(g); };

  // a thin upright fin
  const fin3 = (c, x, y, r, h, a) => { const m = mesh(new THREE.ConeGeometry(r, h, 4), c, x, y, 0, 0, 0, a); m.scale.z = .3; return m; };
  // long wavy bodies: the oarfish and, with a crown and glowing scales, the Sovereign
  const serpent = (body, crest, belly, tail, royal) => { const g = group(), n = 15, at = i => [-.95 + i * .13, Math.sin(i * .55 + .6) * .15]; for (let i = 0; i < n; i++) { const [x, y] = at(i), r = (royal ? .1 : .07) + Math.min(i, 9) * (royal ? .013 : .007); g.add(ball(r, body[i % 2], x, y, 0, 1.2, 1, royal ? .95 : .6, 12)); if (i > 1) g.add(mesh(new THREE.ConeGeometry(.04, .16, 4), crest, x, y + r + .04, 0, 0, 0, .5)); if (royal && i % 3 === 1) g.add(ball(.04, crest, x, y, r * .92, 1, 1, .5, 6), ball(.04, crest, x, y, -r * .92, 1, 1, .5, 6)); }
    const [hx, hy] = at(n), h = royal ? .23 : .15; g.add(ball(h, belly, hx, hy, 0, 1.25, .92, .9), mesh(new THREE.ConeGeometry(.14, .3, 4), tail, -1.08, at(0)[1], 0, 0, 0, -1.57)); for (const k of [1, -1]) g.add(ball(h * .28, '#ffffff', hx + h * .5, hy + h * .35, k * h * .68, 1, 1, .7, 10), ball(h * .16, '#2b1a2e', hx + h * .6, hy + h * .35, k * h * .86, 1, 1, .6, 8));
    for (const i of [-1, 0, 1]) g.add(mesh(new THREE.ConeGeometry(royal ? .05 : .025, royal ? .24 : .34, 5), crest, hx - .02 + i * .09, hy + h + .1, 0, 0, 0, royal ? -i * .25 : .5 - i * .25)); return bake(g); };
  const ray = () => { const g = group(ball(.36, '#4a4f9e', 0, 0, 0, 1, .3, 1.35), ball(.33, '#dfe3ff', .02, -.04, 0, 1, .24, 1.25), cyl(.012, .035, .75, '#343880', -.62, .02, 0, 0, 0, 1.57, 7)); for (const k of [1, -1]) g.add(ball(.2, '#5b61b8', -.06, .01, k * .42, .85, .22, 1.2, 12), ball(.06, '#ffffff', .24, .1, k * .12, 1, 1, .9, 10), ball(.033, '#2b1a2e', .285, .11, k * .13, 1, 1, .9, 8), ...[[-.05, .16, .7], [-.16, .28, -.7], [-.1, .42, .7]].map(([x, z, r]) => box(.17, .03, .045, lit('#ffe95a', 1), x, .1 - z * .06, k * z, 0, r * k))); g.add(ball(.05, lit('#ffe95a', 1), -1, .02, 0)); g.rotation.x = .5; return bake(group(g)); };

  // potion bottles: the drink, a glassy shoulder, a cork and a tag
  const flask = (c, d, shape) => { const [w, h] = { round: [.34, .34], tall: [.26, .46], wide: [.42, .28] }[shape]; return bake(group(ball(1, lit(c, .35), 0, h, 0, w, h, w * .9, 22), ball(1, d, 0, h * .55, 0, w * .93, h * .52, w * .84, 20), cyl(.1, .12, .24, '#e4f6fb', 0, h * 2 + .06, 0, 0, 0, 0, 16), cyl(.135, .135, .05, '#ffffff', 0, h * 2 + .17, 0, 0, 0, 0, 16), cyl(.09, .075, .16, '#b77440', 0, h * 2 + .25, 0, 0, 0, 0, 12), ball(.055, '#ffffff', -w * .45, h * 1.35, w * .72, 1, 1.5, .5, 8), ...[[.1, .9, .06], [-.06, 1.15, .045], [.16, 1.3, .035]].map(([x, y, r]) => ball(r, '#ffffff', x, h * y, w * .84, 1, 1, .5, 8)))); };

  const wood = ['#eba75f', '#dd9550', '#f6bb74'], old = ['#d2a277', '#c08e66', '#dcb189'];
  const rod = (a, b, tip, glow) => { if (glow) { a = lit(a, glow); b = lit(b, glow); } const g = new THREE.Group(); g.add(cyl(.045, .055, .5, '#5d3a30', 0, .1, 0), cyl(.09, .09, .07, b, .07, .2, 0, 0, 0, 1.57)); let at = g, y = .35; g.seg = []; for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.y = y; const r = .034 - i * .005; s.add(cyl(r - .004, r, .44, i % 2 ? b : a, 0, .22, 0, 0, 0, 0, 7)); at.add(s); g.seg.push(s); at = s; y = .43; } const t = ball(glow ? .06 : .03, glow ? lit(tip, 1) : tip, 0, .44, 0, 1, 1, 1, 8); at.add(t); g.tip = t; return g; };
  const RODCOL = { oak: ['#a86f48', '#8a5537', '#f3e9f0'], copper: ['#f3a06a', '#c2623c', '#ffe0b0'], willow: ['#c9b06a', '#8fa04a', '#eef3c8'], ironwood: ['#54606e', '#39434f', '#dfe7ee'], silver: ['#e3ebf2', '#a9b8c6', '#ffffff'], crystal: ['#8fe6ff', '#4fb4f0', '#ffffff', .4], gilded: ['#ffd24a', '#e0992a', '#fff6c8'], arcane: ['#b27cff', '#4fe8d6', '#ffffff', .65] }; RODCOL.gilded.push(.22);

  const lantern = () => group(cyl(.2, .24, .1, '#5d3a30', 0, .05, 0), cyl(.055, .07, 1.25, '#8a5a40', 0, .68, 0, 0, 0, 0, 8), box(.34, .05, .34, '#5d3a30', 0, 1.3, 0), box(.24, .32, .24, lit('#ffd27a', .9), 0, 1.49, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(.045, .34, .045, '#6b4636', a * .13, 1.49, b * .13)), mesh(new THREE.ConeGeometry(.3, .2, 4), '#6b4636', 0, 1.75, 0, 0, .785), ball(.05, '#e3b04f', 0, 1.87, 0));
  const bench = () => group(...[-.12, .1].map(z => box(1.3, .07, .2, wood[0], 0, .45, z)), box(1.3, .17, .06, wood[2], 0, .85, -.24, -.15), box(1.3, .1, .06, wood[1], 0, .66, -.22, -.15), ...[-.52, .52].map(x => group(box(.09, .45, .4, '#7d4e38', x, .22, 0), box(.08, .55, .07, '#7d4e38', x, .7, -.27, -.15))));
  const crate = () => group(box(.74, .66, .74, '#d9a269', 0, .35, 0), ...[[0, .38], [0, -.38]].map(([x, z]) => group(box(.8, .1, .05, '#a06c46', x, .08, z), box(.8, .1, .05, '#a06c46', x, .64, z), box(.09, .6, .05, '#a06c46', -.35, .35, z), box(.09, .6, .05, '#a06c46', .35, .35, z))), box(.05, .1, .8, '#a06c46', .38, .64, 0), box(.05, .1, .8, '#a06c46', -.38, .64, 0), box(.05, .1, .8, '#a06c46', .38, .08, 0), ball(.16, '#8fb2c2', -.1, .72, 0, 1.4, .6, .6), ball(.14, '#7fa65a', .16, .74, .1, 1.4, .6, .6));
  const reel = () => group(cyl(.42, .42, .16, '#e2a23d', 0, .45, 0, 1.57, 0, 0, 22), cyl(.3, .3, .22, '#ffd87a', 0, .45, 0, 1.57, 0, 0, 20), cyl(.1, .1, .28, '#8a5530', 0, .45, 0, 1.57), box(.42, .07, .06, '#b87a2c', .15, .45, .16, 0, 0, .5), ball(.08, '#8a3b36', .34, .55, .22), box(.16, .16, .12, '#b87a2c', 0, .05, 0));

  const tree = (cols, pine, far) => { const g = group(cyl(.16, .26, 1.5, '#7a4f3a', 0, .75, 0, 0, 0, 0, 8), ball(.2, '#7a4f3a', .16, .08, .08, 1.3, .5, 1, 7), ball(.2, '#7a4f3a', -.15, .08, .02, 1.3, .5, 1, 7));
    const leaf = (r, x, y, z) => { const q = new THREE.IcosahedronGeometry(r, far ? 1 : 2), a = q.attributes.position, col = []; const lo = new THREE.Color(cols[2]), mid = new THREE.Color(cols[1]), hi = new THREE.Color(cols[0]);
      for (let i = 0; i < a.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(a, i), k = 1 + Math.sin(v.x * 9 / r * .6 + v.y * 5) * .035 + Math.sin(v.z * 7 / r * .6) * .035; v.multiplyScalar(k); a.setXYZ(i, v.x, v.y * .86, v.z); const t = Math.min(1, Math.max(0, (v.y + y - 1.5) / 2.3)), c = t < .5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, t * 2 - 1); col.push(c.r, c.g, c.b); }
      q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.add(mesh(q, vc, x, y, z)); };
    if (pine) for (const [r, y] of [[1.25, 1.5], [1, 2.3], [.72, 3], [.42, 3.6]]) { const q = new THREE.ConeGeometry(r, 1.25, 9); g.add(mesh(q, y > 2.6 ? cols[0] : y > 2 ? cols[1] : cols[2], 0, y, 0, 0, y)); }
    else { leaf(1.15, 0, 2.5, 0); leaf(.8, .8, 2.1, .25); leaf(.8, -.82, 2.15, .1); leaf(.72, .1, 2, .75); leaf(.7, -.15, 3.3, -.1); leaf(.6, .55, 3.05, -.2); }
    return bake(g); };

  const stall = () => { const g = group(...[[-1.6, -.75], [1.6, -.75], [-1.6, .75], [1.6, .75]].map(([x, z]) => cyl(.08, .1, 3, '#a8663f', x, 1.5, z, 0, 0, 0, 8)), box(3.4, .1, .75, '#e6b078', 0, 1.02, .72), box(3.2, .95, .1, '#38b6c9', 0, .5, .9), box(3.2, 1.9, .08, '#b0688a', 0, .95, -.8));
    for (let i = 0; i < 8; i++) g.add(box(.05, .95, .03, '#2a9aad', -1.5 + i * .43, .5, .96));
    for (let i = 0; i < 9; i++) { const c = i % 2 ? '#fff8ef' : '#ff5f6d', x = -1.72 + i * .43; g.add(box(.43, .06, 1.35, c, x, 3.2, .58, .38), box(.43, .06, .95, c, x, 3.28, -.5, -.36), cyl(.215, .215, .06, c, x, 2.88, 1.2, 1.57, 0, 0, 14)); }
    g.add(box(.95, .12, .5, '#cfeef2', 1, 1.12, .72), ...[0, 1, 2].map(i => ball(.13, ['#7fa65a', '#b9cfda', '#f0785e'][i], .72 + i * .28, 1.2, .72, 1.5, .6, .8, 10)), cyl(.16, .13, .22, '#d9896a', -1.2, 1.18, .72), ...[0, 1, 2].map(i => ball(.09, ['#ffd45e', '#f7a8b8', '#ffffff'][i], -1.28 + i * .09, 1.36, .72 + (i % 2) * .06, 1, 1, 1, 8)));
    g.add(box(1.25, .5, .05, '#fff4ee', 0, .56, 1.0), ball(.16, '#2f97a0', -.06, .56, 1.03, 1.7, .8, .2, 12), mesh(new THREE.ConeGeometry(.13, .2, 3), '#2f97a0', -.38, .56, 1.03, 0, 0, -1.57)); g.add(ball(.13, lit('#ffd27a', .9), -.95, 2.62, .8), ball(.13, lit('#ffd27a', .9), .95, 2.62, .8)); return bake(g); };
  const workbench = () => bake(group(box(2.5, .14, .95, '#d59a62', 0, .95, 0), box(2.3, .08, .8, '#a86f48', 0, .35, 0), ...[[-1.1, -.35], [1.1, -.35], [-1.1, .35], [1.1, .35]].map(([x, z]) => box(.15, .95, .15, '#7a4f3a', x, .47, z)), box(.75, .55, .6, '#574a62', .7, 1.3, 0), box(.5, .3, .05, lit('#ff9a4c', 1), .7, 1.27, .3), cyl(.09, .11, .7, '#463a50', .85, 1.8, -.1), cyl(.16, .18, .26, '#6fb6a8', -.95, 1.15, .1), cyl(.12, .14, .36, '#9a5fb8', -.6, 1.2, -.1), ball(.1, '#fff1ea', -.6, 1.42, -.1), box(.4, .03, .3, '#fff4ee', -.15, 1.04, .15, 0, .3), box(.7, .3, .5, '#b77b4e', -.4, .54, 0)));

  const dock = (pier, lights) => { const g = group(), c = pier ? wood : old; seed = 5;
    const deck = (x0, x1, z0, z1) => { for (let z = z0; z < z1 - .01; z += .34) { const gone = !pier && rnd() < .06, w = x1 - x0 + (rnd() - .5) * (pier ? .06 : .26); if (gone) { g.add(box(w * .55, .13, .31, c[1], x0 + w * .275, 0, z + .17, 0, .02)); continue; } g.add(box(w, .13, .31, c[rnd() * 3 | 0], (x0 + x1) / 2, (rnd() - .5) * (pier ? .01 : .045), z + .17, 0, (rnd() - .5) * (pier ? 0 : .025))); } };
    deck(-1.75, 1.75, -.9, 4.3); deck(-4.1, 4.1, 4.3, 7);
    for (const x of [-1.5, 1.5]) g.add(box(.18, .25, 5.4, pier ? '#a8663f' : '#8f6248', x, -.2, 1.8)); for (const z of [4.5, 6.8]) g.add(box(8, .25, .18, pier ? '#a8663f' : '#8f6248', 0, -.2, z));
    for (const [x, z, h] of [[-1.85, .2, .75], [1.85, .2, .75], [-1.85, 2.5, .75], [1.85, 2.5, .75], [-4.15, 4.4, .8], [4.15, 4.4, .8], [-4.15, 6.95, .8], [4.15, 6.95, .8], ...(pier ? [] : [[-1.4, 7.05, .28]]), [1.6, 7.05, .28]]) { g.add(cyl(.14, .16, h + 2.4, pier ? '#b87045' : '#a4754f', x, h / 2 - 1.2, z, 0, 0, 0, 9), cyl(.17, .17, .07, pier ? '#efbf86' : '#a98a72', x, h + .02, z, 0, 0, 0, 9), mesh(new THREE.TorusGeometry(.16, .04, 5, 12), '#e6d2a8', x, h * .62, z, 1.57)); }
    if (lights) for (const s of [-1, 1]) { for (const z of [4.4, 6.95]) g.add(cyl(.05, .06, 1.5, '#9a6443', s * 4.15, 1.5, z, 0, 0, 0, 7)); for (let i = 1; i < 8; i++) { const t = i / 8; g.add(ball(.075, lit(['#ffd27a', '#ffb0a0', '#bff0d8'][i % 3], 1), s * 4.15, 2.15 - Math.sin(t * 3.14) * .42, 4.4 + t * 2.55, 1, 1.2, 1, 8), box(.02, .02, .36, '#5d3a30', s * 4.15, 2.22 - Math.sin(t * 3.14) * .42, 4.4 + t * 2.55, Math.cos(t * 3.14) * .5)); } }
    return bake(g); };
  // The extension: a new wooden arm running out into the river, with lanterns added later.
  const EXT = [-3.2, -.6, 7, 13.6];
  const pier = () => { const g = group(), [x0, x1, z0, z1] = EXT; seed = 9; for (let z = z0; z < z1 - .01; z += .34) g.add(box(x1 - x0 + (rnd() - .5) * .06, .13, .31, wood[rnd() * 3 | 0], (x0 + x1) / 2, 0, z + .17)); for (const x of [x0 + .3, x1 - .3]) g.add(box(.18, .25, z1 - z0, '#a8663f', x, -.2, (z0 + z1) / 2));
    for (const z of [9.1, 11.3, 13.55]) for (const x of [x0 - .08, x1 + .08]) { const h = z > 13 ? .8 : .6; g.add(cyl(.14, .16, h + 2.4, '#b87045', x, h / 2 - 1.2, z, 0, 0, 0, 9), cyl(.17, .17, .07, '#efbf86', x, h + .02, z, 0, 0, 0, 9), mesh(new THREE.TorusGeometry(.16, .04, 5, 12), '#e6d2a8', x, h * .62, z, 1.57)); } return bake(g); };
  const LAMPS = [[-3.28, 8.1], [-.52, 10.2], [-3.28, 12.4], [-.52, 13.3]];
  const pierLamps = () => bake(group(...LAMPS.map(([x, z]) => { const l = lantern(); l.position.set(x, .06, z); l.scale.setScalar(1.12); return l; })));

  // Old Sal's ship, bow toward +x, deck at y = 0. Level 0 is the wreck; 1 repaired, 2 iron hull, 3 arcane sails.
  const boat = lv => {
    const g = group(), wreck = !lv, W = wreck ? ['#8d7a6b', '#7b6a5d', '#9c897a'] : wood, hw = x => 1.28 * Math.max(0, 1 - Math.abs(x / 3.8) ** 2.7), sheer = x => .4 + (x / 3.6) ** 2 * (x > 0 ? .75 : .45), pal = wreck ? ['#6f6157', '#7f6f63', '#6f6157', '#8d7c6e', '#7f6f63'] : ['#8c3f3a', '#c9574c', '#fff1da', '#38a3b8', '#2a8a9f']; seed = 3;
    const shell = (inner) => { const P = [], C = [], n = 22, rows = 5, at = (x, r, k) => { const t = r / rows, y = -1 + t * (sheer(x) + 1); return [x * (.9 + .1 * t), y, k * hw(x) * (.5 + .5 * t ** .55) * (inner ? .9 : 1)]; };
      for (const k of [1, -1]) for (let i = 0; i < n; i++) for (let r = inner ? 3 : 0; r < rows; r++) { const x0 = -3.8 + i / n * 7.6, x1 = -3.8 + (i + 1) / n * 7.6, a = at(x0, r, k), b = at(x1, r, k), c = at(x1, r + 1, k), d = at(x0, r + 1, k), col = new THREE.Color(inner ? W[1] : pal[r]); for (const p of (k > 0) !== inner ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { P.push(...p); C.push(col.r, col.g, col.b); } }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.computeVertexNormals(); return mesh(q, vc); };
    g.add(shell(false), shell(true)); for (let z = -1.08; z < 1.1; z += .22) { const l = 3.8 * Math.max(.05, 1 - Math.abs(z) / 1.17) ** .37 * .85; if (wreck && rnd() < .3) continue; g.add(box(l * 2, .07, .205, W[rnd() * 3 | 0], 0, 0, z)); }
    for (const k of [1, -1]) for (let i = 0; i < 14; i++) { const x0 = -3.72 + i * .5314, x1 = x0 + .5314, z0 = hw(x0) * .97, z1 = hw(x1) * .97, y0 = sheer(x0), y1 = sheer(x1); if (wreck && i % 5 === 2) continue; g.add(box(Math.hypot(x1 - x0, z1 - z0) + .05, .09, .17, wreck ? '#6b5c50' : '#a8663f', (x0 + x1) / 2, (y0 + y1) / 2 + .03, k * (z0 + z1) / 2, 0, -k * Math.atan2(z1 - z0, x1 - x0), Math.atan2(y1 - y0, x1 - x0))); }
    g.add(cyl(.1, .13, wreck ? 1.7 : 4.7, wreck ? '#6b5c50' : '#b87045', -.35, wreck ? .85 : 2.35, -.28, 0, 0, wreck ? .16 : 0, 10)); if (wreck) return bake(g);
    // sail: a bulging striped sheet, or star-speckled violet cloth
    { const q = new THREE.PlaneGeometry(3.3, 2.5, 14, 8).toNonIndexed(), p = q.attributes.position, C = [], magic = lv >= 3, flat = Array.from(p.array); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), wide = .72 + .28 * (1 - (y + 1.25) / 2.5); p.setXYZ(i, x * wide, y, (1 - (x / 1.65) ** 2) * (1 - (y / 1.35) ** 2) * .55); const b = (j => Math.floor(((flat[j * 3] + flat[j * 3 + 3] + flat[j * 3 + 6]) / 3 + 1.65) / 3.3 * 7))(i - i % 3), c = new THREE.Color(magic ? (b % 2 ? '#7a4fe0' : '#5a34c0') : b % 2 ? '#fff6e6' : '#ff6b6b'); C.push(c.r, c.g, c.b); } q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.computeVertexNormals(); const back = q.clone(); back.scale(1, 1, 1); const ix = []; for (let i = 0; i < p.count; i += 3) ix.push(i, i + 2, i + 1); back.setIndex(ix); const bn = back.toNonIndexed(); bn.computeVertexNormals(); g.add(mesh(q, vc, -.35, 3.05, -.2), mesh(bn, vc, -.35, 3.05, -.21)); g.add(cyl(.055, .055, 3.5, '#8a5537', -.35, 1.78, -.2, 0, 0, 1.57, 8), cyl(.05, .05, 2.6, '#8a5537', -.35, 4.3, -.2, 0, 0, 1.57, 8));
      if (magic) for (const [x, y] of [[-.9, .5], [.2, .8], [.7, 0], [-.3, -.3], [-1.1, -.7], [.9, -.8], [.1, -1]]) g.add(ball(.055, lit('#fff0a8', 1), -.35 + x, 3.05 + y, .28 - x * x * .12, 1, 1, .5, 6)); }
    g.add(mesh(new THREE.ConeGeometry(.2, .55, 3), lv >= 3 ? lit('#7ff0e4', .5) : '#ffd24a', -.05, 4.72, -.28, 0, 0, -1.57));
    // little cabin at the stern, wheel, barrel and a bow lantern
    g.add(box(1.05, .95, .95, '#fff1da', -2.3, .5, -.12), box(1.3, .12, 1.2, '#38a3b8', -2.3, 1.03, -.12), box(1, .1, .9, '#2a8a9f', -2.3, 1.13, -.12), mesh(new THREE.TorusGeometry(.17, .045, 8, 18), '#e3a63a', -2.3, .58, .38), ball(.15, lit('#ffe9a8', .7), -2.3, .58, .34, 1, 1, .2), cyl(.24, .24, .5, '#b87045', 2.35, .28, -.35, 0, 0, 0, 14), cyl(.255, .255, .06, '#7d8794', 2.35, .4, -.35, 0, 0, 0, 14), cyl(.04, .05, .8, '#8a5537', 3.2, 1.25, 0, 0, 0, 0, 8), box(.22, .28, .22, lit('#ffd27a', 1), 3.2, 1.75, 0), mesh(new THREE.ConeGeometry(.22, .16, 4), '#8a5537', 3.2, 1.97, 0, 0, .785));
    if (lv >= 2) { for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) for (const k of [1, -1]) g.add(box(.17, 1.25, .07, '#8b97a5', x * .97, -.2, k * hw(x) * .955, k * -.2)); g.add(mesh(new THREE.ConeGeometry(.2, .8, 6), '#aab6c3', 3.75, .3, 0, 0, 0, -1.3)); } return bake(g); };
  // Sea life and landmarks for each destination.
  const coral = (c = '#ff7f9c', d = '#ffd0da') => bake(group(...[[0, 1.2, 0], [.35, .8, .35], [-.35, .9, -.3], [.15, .6, -.7], [-.2, .55, .75]].map(([x, h, r]) => group(cyl(.1, .16, h, c, x, h / 2, 0, 0, 0, -r, 8), ball(.15, d, x + Math.sin(r) * h * .5, h * (.5 + Math.cos(r) * .5), 0)))));
  const spire = () => bake(group(mesh(new THREE.ConeGeometry(1.1, 4.6, 7), '#3a3f66', 0, 1.8, 0, .06, .4, .05), mesh(new THREE.ConeGeometry(.75, 2.9, 6), '#4a5080', .95, 1, .2, -.05, 1, -.16), mesh(new THREE.ConeGeometry(.6, 2, 6), '#30345a', -.85, .6, .35, .1, 0, .15), ...[[.3, 1.6, .75], [-.35, .7, .85], [1, 1.1, .6]].map(([x, y, z]) => ball(.11, lit('#ffb45e', 1), x, y, z, 1, 1, 1, 8))));
  const crystal = () => bake(group(mesh(new THREE.OctahedronGeometry(.6), lit('#b48bff', .55), 0, 0, 0), mesh(new THREE.OctahedronGeometry(.3), lit('#7ff0e4', .7), .6, -.25, .15))).rotateZ(.2);
  const islet = () => { const g = group(ball(2.4, '#f2dcaa', 0, -.5, 0, 1.3, .32, 1), ball(1.7, '#8edb4f', -.1, -.1, 0, 1.25, .34, .95)); return bake(g); };
  const stool = () => bake(group(cyl(.34, .3, .12, '#c98b55', 0, .46, 0), ...[0, 1, 2].map(i => cyl(.05, .06, .46, '#7d4e38', Math.cos(i * 2.1) * .2, .22, Math.sin(i * 2.1) * .2, 0, 0, 0, 6))));

  const make = {
    river_trout: () => fish('#7fae5c', '#f1d9a6', '#557f43'), silver_perch: () => fish('#a9c6d6', '#f2f9fb', '#6f8fa8'), salmon: () => fish('#f0725a', '#ffd7c2', '#a83f52'), spectral_carp: () => fish('#8ff0e0', '#f2fffb', '#a583ee'),
    tuna: () => fish('#2f5fa8', '#dfeaf2', '#ffc93a', fin3('#24477f', -.42, .13, .06, .26, .75), fin3('#24477f', -.42, -.13, .06, .26, 2.4), ...[-.12, -.22, -.3].map(x => mesh(new THREE.ConeGeometry(.03, .08, 4), '#ffc93a', x, .19, 0))),
    swordfish: () => fish('#4a6fa5', '#e8f1f7', '#2c4770', mesh(new THREE.ConeGeometry(.04, .72, 6), '#8fa9c4', .64, .03, 0, 0, 0, -1.57), fin3('#2c4770', -.02, .3, .1, .42, .35), fin3('#2c4770', -.45, .14, .06, .3, .8), fin3('#2c4770', -.45, -.14, .06, .3, 2.35)),
    shark: () => fish('#7d90a3', '#f4f7f9', '#5c6f83', fin3('#5c6f83', -.05, .3, .15, .4, .45), fin3('#5c6f83', -.47, .16, .08, .36, .8), fin3('#5c6f83', -.45, -.11, .06, .22, 2.4), ...[.27, .31, .29].map((x, i) => mesh(new THREE.ConeGeometry(.02, .055, 4), '#ffffff', x, -.085, (i - 1) * .06, 3.14)), ...[0, 1, 2].flatMap(n => [1, -1].map(k => box(.012, .1, .02, '#5c6f83', .06 + n * .045, -.01, k * .122)))),
    anglerfish: angler, starlight_leviathan: leviathan, storm_ray: ray, oarfish: () => serpent(['#cfdde8', '#b4c8d8'], '#ff5a5a', '#e8f1f7', '#ff5a5a'), sunscale_sovereign: () => serpent(['#ffb52e', '#ff8a1f'], lit('#fff0a0', .8), '#ffd45e', '#e0452f', true),
    coelacanth: () => fish('#34508c', '#6f8ac4', '#22356a', ...spots(lit('#8fe0ff', .6), [[-.2, .05], [-.05, .12], [.07, -.02], [-.1, -.08]], .04), mesh(new THREE.ConeGeometry(.12, .24, 4), '#22356a', -.24, -.2, 0, 0, 0, 2.7), mesh(new THREE.ConeGeometry(.1, .2, 4), '#22356a', .08, -.22, 0, 0, 0, 2.9)),
    mandarinfish: () => fish('#1f8fe0', '#35d0c0', '#ff7a2e', ...spots('#ff8a35', [[-.2, .07], [-.06, .12], [.08, .1], [-.13, -.04], [.02, .01]], .042), ...[-.2, -.08].map(x => fin3('#ff7a2e', x, .27, .09, .3, .3)), ball(.13, '#2fd08a', .06, -.13, .16, 1, .5, 1, 10), ball(.13, '#2fd08a', .06, -.13, -.16, 1, .5, 1, 10)),
    lantern_koi: () => fish('#fff3dc', '#ffffff', '#ff9d2e', ...spots('#ff7a20', [[-.14, .08], [.1, .13], [-.02, -.04]], .085), cyl(.012, .014, .26, '#a85a20', .24, .27, 0, 0, 0, -.5, 6), ball(.085, lit('#ffd24a', 1), .32, .4, 0), ball(.05, lit('#ffd24a', 1), -.52, .02, 0)),
    glasswing_marlin: () => fish('#3fc4f5', '#e4faff', '#1f7fe0', mesh(new THREE.ConeGeometry(.036, .6, 6), '#d7f4ff', .58, .03, 0, 0, 0, -1.57), ...[1, -1].flatMap(k => [ball(.26, lit('#c4f3ff', .5), -.08, .2, k * .26, 1, .09, 1.1, 14), ball(.17, lit('#9fe6ff', .6), -.27, .14, k * .2, 1, .09, 1.1, 12)]), fin3('#1f7fe0', 0, .27, .08, .36, .35)),
    oak_lantern: () => bake(lantern()), pier_bench: () => bake(bench()), wooden_crate: () => bake(crate()), brass_reel: () => bake(reel()),
    charm: () => bake(group(ball(.3, '#d0803f', 0, .35, 0, 1.2, .7, .5), mesh(new THREE.ConeGeometry(.17, .26, 4), '#a35c2e', -.42, .35, 0, 0, 0, -1.57), ...[-.1, .05, .2].map(x => box(.03, .3, .29, '#7a4428', x, .36, 0, 0, 0, .3)), mesh(new THREE.TorusGeometry(.12, .025, 6, 16), '#ffd45e', .05, .67, 0), ball(.1, '#7cc36f', -.22, .12, .1, 1.6, .4, 1, 8))),
    coin: () => bake(group(cyl(.42, .42, .12, '#f7bf3e', 0, .45, 0, 1.4, 0, 0, 24), cyl(.31, .31, .15, '#ffe08a', 0, .45, 0, 1.4, 0, 0, 24))),
    bobber: () => group(ball(.16, '#fff6ef', 0, 0, 0), mesh(new THREE.SphereGeometry(.166, 16, 8, 0, 6.284, 0, 1.57), '#ec5f4e'), cyl(.02, .02, .2, '#2b1a2e', 0, .22, 0)),
    tree0: f => tree(['#d2ee62', '#7ccf4e', '#2f9a5f'], false, f), tree1: f => tree(['#ffdbe6', '#ff94b8', '#d8588f'], false, f), tree2: () => tree(['#7fdc9a', '#36b083', '#1f8073'], true),
    brassLamp: () => bake(group(cyl(.17, .2, .08, '#c98a2c', 0, .04, 0), ball(.17, lit('#ffe08a', 1), 0, .25, 0, 1, 1.05, 1), ...[0, 1, 2, 3].map(i => cyl(.016, .016, .36, '#e3a63a', Math.cos(i * 1.57 + .78) * .18, .25, Math.sin(i * 1.57 + .78) * .18, 0, 0, 0, 6)), cyl(.1, .2, .1, '#e3a63a', 0, .46, 0), mesh(new THREE.TorusGeometry(.13, .018, 6, 18), '#c98a2c', 0, .58, 0))),
    swift_tonic: () => flask('#7fe06a', '#4fae3c', 'round'), fast_fish: () => flask('#ff9a4a', '#e0632a', 'tall'), tidal_elixir: () => flask('#4fc8ff', '#2a86e0', 'wide'),
    axe: () => bake(group(cyl(.05, .06, 1.25, '#b77440', 0, .62, 0), box(.13, .3, .14, '#7d8794', 0, 1.05, 0), mesh(new THREE.CylinderGeometry(.3, .3, .09, 20, 1, false, .55, 2.05), '#c4d0da', .06, 1.05, 0, 1.57, 0, 0), ball(.075, '#8f4f2e', 0, .02, 0))),
    pickaxe: () => bake(group(cyl(.05, .06, 1.2, '#b77440', 0, .6, 0), box(.16, .18, .16, '#7d8794', 0, 1.12, 0), ...[-1, 1].map(k => mesh(new THREE.ConeGeometry(.085, .58, 8), '#aebbc7', k * .33, 1.06, 0, 0, 0, k * -1.85)), ball(.075, '#8f4f2e', 0, .02, 0))),
    sprout: () => bake(group(ball(.42, '#8a5a3a', 0, .08, 0, 1.15, .42, 1), cyl(.045, .055, .6, '#5fae3c', 0, .48, 0), ball(.24, '#8bdc4c', -.25, .82, 0, 1.25, .38, .75), ball(.24, '#6cc43a', .25, .92, 0, 1.25, .38, .75))),
    pot: () => bake(group(ball(.44, '#5a6478', 0, .4, 0, 1.1, .85, 1.1), cyl(.47, .47, .1, '#737f95', 0, .68, 0, 0, 0, 0, 24), cyl(.4, .4, .04, '#ff9a3c', 0, .73, 0, 0, 0, 0, 24), ball(.09, '#7bc96a', -.14, .77, .1), ball(.09, '#ffe08a', .12, .77, .16), ...[-1, 1].map(k => mesh(new THREE.TorusGeometry(.11, .035, 8, 14), '#737f95', k * .54, .56, 0)))),
    hammer: () => bake(group(cyl(.055, .065, 1.1, '#b77440', 0, .55, 0), box(.62, .3, .28, '#9aa7b5', 0, 1.12, 0), box(.09, .34, .32, '#c4d0da', .3, 1.12, 0), box(.09, .34, .32, '#c4d0da', -.3, 1.12, 0), ball(.08, '#8f4f2e', 0, .02, 0))),
    stall, workbench, stool, dock0: () => dock(false), dock1: () => dock(true, false), dock2: () => dock(true, true), pier, pierLamps, boat0: () => boat(0), boat1: () => boat(1), boat2: () => boat(2), boat3: () => boat(3), coral, spire, crystal, islet,
  };
  for (const k in looks) make[k] = () => person(looks[k]); make.player = hero; Object.assign(make, gearIcon); for (const k in RODCOL) make['rod_' + k] = () => rod(...RODCOL[k]);

  // Inventory pictures are renders of the same models.
  const pics = {};
  const drop = o => o.traverse(m => m.geometry?.dispose());
  const drawIcons = () => {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(128, 128, false);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 50), L = new THREE.DirectionalLight('#fff4e0', 2.6); L.position.set(3, 5, 4); sc.add(new THREE.HemisphereLight('#ffffff', '#d3b4b4', 1.9), L);
    for (const k of [...Cozy.FISH.map(f => f.id), ...Cozy.PROPS.map(p => p.id), ...Cozy.POTIONS.map(p => p.id), 'brass_reel', 'charm', 'coin', ...Cozy.RODS.map(r => 'rod_' + r.id), 'boat1', 'boat2', 'boat3', 'pier', 'coral', 'spire', 'crystal', 'axe', 'pickaxe', 'sprout', 'pot', 'hammer', ...Object.keys(gearIcon)]) {
      const o = make[k](), g = new THREE.Group(); g.add(o); if (k.startsWith('rod')) { o.rotation.z = -.78; o.scale.set(2.1, 1, 2.1); } else if (['axe', 'pickaxe', 'hammer'].includes(k)) { o.rotation.z = -.5; g.rotation.set(.1, .15, 0); } else if (/^boat|^pier$/.test(k)) g.rotation.set(.3, k === 'pier' ? .8 : -.6, 0); else g.rotation.set(.12, k === 'coin' ? .3 : -.5, 0); sc.add(g);
      const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), d = Math.max(z.x, z.y) / 2 / Math.tan(.2094) * .98 + z.z * .3;
      cam.position.set(c.x, c.y + d * .16, c.z + d); cam.lookAt(c); r.render(sc, cam); pics[k] = r.domElement.toDataURL(); sc.remove(g);
    }
    // Chat portraits: the same characters, lit and framed from close up.
    r.setSize(320, 320, false); cam.fov = 26; cam.updateProjectionMatrix();
    for (const k of ['sal', 'mara']) { const o = make[k](); o.rotation.y = k === 'sal' ? .2 : -.2; o.j.head.rotation.z = k === 'sal' ? .05 : -.07; sc.add(o); for (const m of ['open', 'happy', 'talk', 'sad', 'wow']) { o.setFace(m); cam.position.set(0, 1.34, 3.5); cam.lookAt(0, 1.24, 0); r.render(sc, cam); pics[`${k}_${m}`] = r.domElement.toDataURL(); } sc.remove(o); }
    // The equipment screen's picture of the player, redrawn whenever they change clothes.
    Cozy.heroPic = on => { const o = hero(on); o.setFace('happy'); o.rotation.y = -.18; o.j.armL.rotation.z = -.35; o.j.armR.rotation.z = .35; o.j.head.rotation.x = -.06; sc.add(o); cam.position.set(0, 1.35, 5.6); cam.lookAt(0, .98, 0); r.render(sc, cam); const u = r.domElement.toDataURL(); sc.remove(o); drop(o); return u; };
  };
  Cozy.icon = k => `<img alt="" src="${pics[k]}">`; Cozy.portrait = (who, mood) => pics[`${who}_${mood}`];
  Cozy.models = make; return { make, LAMPS, drop, drawIcons, mesh, ball, box, cyl, group, bake, M, lit, vc, rnd };
};
