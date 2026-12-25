// Level-up parties. Bigger milestones get more: every level, every 10, every 100, every 1,000.
// Fireworks are drawn on their own canvas over the world, and only while a party is on.
{
  const PAL = [['#ff4d5e', '#ffd24a'], ['#4fd0ff', '#ffffff'], ['#8df23a', '#fff27a'], ['#ff7fd0', '#ffe1f2'], ['#ffb02e', '#fff3c4'], ['#b48bff', '#7ff0e4']];
  const TIERS = [
    { rockets: () => 2, secs: 2.6, dim: 0, confetti: 0, gap: 3 },
    { rockets: l => 7 + Math.min(9, l / 10 | 0), secs: 4.4, dim: .3, confetti: 50, gap: 8 },
    { rockets: l => 24 + Math.min(18, (l / 100 | 0) * 2), secs: 7, dim: .46, confetti: 130, gap: 14 },
    { rockets: l => 54 + Math.min(36, (l / 1000 | 0) * 4), secs: 11, dim: .56, confetti: 240, gap: 24 },
  ];
  const R = Math.random, cv = document.getElementById('fireworks'), g = cv.getContext('2d'), box = document.getElementById('party');
  let on = false, tier = 0, t = 0, last = 0, end = 0, queue = [], rockets = [], bits = [], paper = [], flash = 0, W = 1, H = 1; const lastAt = [-99, -99, -99, -99];
  const tierOf = (from, to) => [1000, 100, 10].reduce((best, k, i) => best || (Math.floor(to / k) > Math.floor(from / k) ? 3 - i : 0), 0);

  // Burst shapes, as directions at speed 1: ball, ring, star, heart, and a fish for the big ones.
  const SHAPES = {
    ball: n => Array.from({ length: n }, () => { const a = R() * 6.283, s = Math.sqrt(R()); return [Math.cos(a) * s, Math.sin(a) * s]; }),
    ring: n => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, s = i % 3 ? 1 : .55; return [Math.cos(a) * s, Math.sin(a) * s]; }),
    star: n => Array.from({ length: n }, (_, i) => { const k = i / n * 10, p = Math.floor(k), f = k - p, r = q => q % 2 ? .45 : 1.1, a = q => q / 10 * 6.283 - 1.571; return [0, 1].map(d => { const w = [Math.cos, Math.sin][d]; return w(a(p)) * r(p) * (1 - f) + w(a(p + 1)) * r(p + 1) * f; }); }),
    heart: n => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; }),
    fish: n => Array.from({ length: n }, (_, i) => { const k = i / n; if (k < .7) { const a = k / .7 * 6.283; return [Math.cos(a) * .85 + .2, Math.sin(a) * .48]; } if (k < .97) { const f = (k - .7) / .27 * 3, p = [[-.62, 0], [-1.15, -.45], [-1.15, .45], [-.62, 0]], j = Math.min(2, Math.floor(f)), q = f - j; return [p[j][0] * (1 - q) + p[j + 1][0] * q, p[j][1] * (1 - q) + p[j + 1][1] * q]; } return [.65, -.12]; }),
  };
  const burst = (x, y, size, shape, pal) => {
    const n = Math.min(shape === 'ball' ? 46 : 54, 900 - bits.length); if (n < 8) return;
    for (const [i, [dx, dy]] of SHAPES[shape](n).entries()) { const j = shape === 'ball' ? 1 : .97 + R() * .06; bits.push({ x, y, px: x, py: y, vx: dx * size * j, vy: dy * size * j, life: 0, max: .95 + R() * .55, c: pal[i % 4 ? 0 : 1], r: 1.9 + R() * 1.5 }); }
    flash = Math.min(.35, flash + .1); Cozy.audio.play('boom');
  };
  const launch = () => {
    const x = W * (.12 + R() * .76), y = H * (.13 + R() * .27), big = tier >= 2 && R() < .35, shape = tier >= 2 && R() < .22 ? 'fish' : tier >= 1 && R() < .4 ? ['ring', 'star', 'heart'][R() * 3 | 0] : 'ball';
    rockets.push({ x: x + (R() - .5) * 60, y: H * .78, tx: x, ty: y, t: 0, d: .5 + R() * .25, size: (tier ? 150 : 115) * (big ? 1.45 : .85 + R() * .4) * Math.min(1.25, W / 400), shape, pal: PAL[R() * PAL.length | 0] }); if (rockets.length < 4) Cozy.audio.play('whoosh');
  };
  const frame = now => {
    const d = Math.min(.05, (now - last) / 1000); last = now; t += d; g.clearRect(0, 0, W, H);
    const D = TIERS[tier].dim * Math.min(1, t / .5) * Math.max(0, Math.min(1, (end - t) / .9)); if (D > 0) { g.fillStyle = `rgba(16,18,58,${D})`; g.fillRect(0, 0, W, H); }
    if (flash > .01) { g.fillStyle = `rgba(255,244,200,${flash * (tier ? .5 : .15)})`; g.fillRect(0, 0, W, H); flash *= Math.exp(-d * 9); }
    while (queue.length && queue[0] <= t) { queue.shift(); launch(); }
    g.lineCap = 'round';
    rockets = rockets.filter(r => { r.t += d / r.d; const k = 1 - (1 - Math.min(1, r.t)) ** 2, x = r.x + (r.tx - r.x) * k, y = r.y + (r.ty - r.y) * k; g.strokeStyle = r.pal[1]; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - (r.tx - r.x) * .05, y + 20 * (1.15 - k)); g.stroke(); if (r.t >= 1) { burst(r.tx, r.ty, r.size, r.shape, r.pal); return false; } return true; });
    bits = bits.filter(b => { b.life += d; const k = b.life / b.max; if (k >= 1) return false; const f = Math.exp(-d * 2.3); b.vx *= f; b.vy = b.vy * f + 62 * d; b.px = b.x; b.py = b.y; b.x += b.vx * d * 2; b.y += b.vy * d * 2; const a = k > .6 ? (1 - k) / .4 : 1, tw = k > .5 && R() < .3 ? .35 : 1; g.globalAlpha = a * tw; g.strokeStyle = b.c; g.lineWidth = b.r * 2 * (1 - k * .45); g.beginPath(); g.moveTo(b.x - (b.x - b.px) * 2.2, b.y - (b.y - b.py) * 2.2); g.lineTo(b.x + .1, b.y); g.stroke(); return true; }); g.globalAlpha = 1;
    paper = paper.filter(c => { if ((c.wait -= d) > 0) return true; c.y += c.v * d; c.x += Math.sin(t * c.w + c.p) * 34 * d; if (c.y > H + 12) return false; g.save(); g.translate(c.x, c.y); g.rotate(t * c.w * .6 + c.p); g.scale(1, Math.cos(t * c.w * 1.7 + c.p)); g.fillStyle = c.c; g.fillRect(-4.5, -3, 9, 6); g.restore(); return true; });
    if (t < end || rockets.length || bits.length || paper.length) requestAnimationFrame(frame); else { on = false; cv.hidden = true; g.clearRect(0, 0, W, H); }
    if (t > TIERS[tier].secs && !box.hidden) box.hidden = true;
  };
  const banner = (level, news) => { box.hidden = true; box.offsetWidth; box.className = 't' + tier + (Cozy.coverBottom > 220 ? ' high' : ''); box.querySelector('b').textContent = Cozy.full(level); box.querySelector('small').textContent = news; box.querySelector('small').hidden = !news; box.hidden = false; };

  // from, to: levels before and after. force plays a tier for testing.
  Cozy.celebrate = (from, to, force) => {
    const T = force ?? tierOf(from, to), now = performance.now() / 1000, fresh = [...Cozy.FISH.filter(f => !f.secret && f.req > from && f.req <= to).map(f => f.name)], news = force === undefined && fresh.length ? `${fresh.slice(0, 2).join(' and ')} unlocked!` : '';
    // During a party, a smaller level-up just updates the number. Later on levels fly by, so the parties are spaced out.
    if (on && t < TIERS[tier].secs && T <= tier && force === undefined) { box.querySelector('b').textContent = Cozy.full(to); if (news) { box.querySelector('small').textContent = news; box.querySelector('small').hidden = false; } return; }
    if (force === undefined && !news && now - lastAt[T] < TIERS[T].gap * (to > 200 ? 3 : 1)) return; for (let i = 0; i <= T; i++) lastAt[i] = now;
    tier = T; t = 0; const P = TIERS[T], n = Cozy.calm ? 0 : Math.round(P.rockets(to)), span = P.secs - 1.5; end = P.secs; banner(to, news); Cozy.audio.play(['level', 'party', 'bigparty', 'bigparty'][T]); Cozy.scene?.cheer(P.secs * .75, T);
    // An opening volley, a steady show, and a finale that comes thick and fast.
    queue = Array.from({ length: n }, (_, i) => i < Math.min(3, n * .2) ? i * .1 : T && i > n * .7 ? span * .8 + R() * span * .25 : (i / n) ** .9 * span).sort((a, b) => a - b);
    W = innerWidth; H = innerHeight; const q = Math.min(1.5, devicePixelRatio || 1); cv.width = W * q; cv.height = H * q; g.setTransform(q, 0, 0, q, 0, 0); cv.hidden = false;
    paper = Cozy.calm ? [] : Array.from({ length: P.confetti }, () => ({ x: R() * W, y: -12, v: 85 + R() * 95, w: 2 + R() * 3, p: R() * 6, c: PAL[R() * 6 | 0][0], wait: R() * P.secs * .6 }));
    if (!on) { on = true; last = performance.now(); requestAnimationFrame(frame); }
  };
}
