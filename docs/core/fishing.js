// Fishing data and math. Pure functions over the save object, plus the auto-fishing session.
{
  // Pools, in the order they open. place: where the pool is. dock / ship: the upgrade that opens it.
  const POOLS = [
    { id: 'shoreline_pool', name: 'Shoreline', place: 'home', dock: 0 },
    { id: 'deep_current_pool', name: 'Deep Current', place: 'home', dock: 1 },
    { id: 'shadow_trench_pool', name: 'Shadow Trench', place: 'home', dock: 2 },
    { id: 'ship_reef_pool', name: 'Whispering Reef', place: 'reef', ship: 1 },
    { id: 'ship_trench_pool', name: 'Sunken Trench', place: 'trench', ship: 2 },
    { id: 'ship_whirlpool_pool', name: 'Arcane Whirlpool', place: 'whirlpool', ship: 3 },
  ];
  // req: level needed. mastery: level where the catch chance reaches 100%. base: chance at req.
  // over: extra fish per cast for each level past req, before the rod multiplies them.
  const FISH = [
    { id: 'river_trout', pool: 'shoreline_pool', name: 'River Trout', req: 1, mastery: 50, base: 0.3, over: 0.1, xp: 25, sell: 8 },
    { id: 'silver_perch', pool: 'shoreline_pool', name: 'Silver Perch', req: 12, mastery: 60, base: 0.3, over: 0.08, xp: 75, sell: 22 },
    { id: 'salmon', pool: 'deep_current_pool', name: 'Salmon', req: 30, mastery: 75, base: 0.32, over: 0.07, xp: 200, sell: 65 },
    { id: 'tuna', pool: 'deep_current_pool', name: 'Tuna', req: 50, mastery: 95, base: 0.34, over: 0.06, xp: 480, sell: 150 },
    { id: 'swordfish', pool: 'shadow_trench_pool', name: 'Swordfish', req: 60, mastery: 105, base: 0.36, over: 0.055, xp: 900, sell: 300 },
    { id: 'shark', pool: 'shadow_trench_pool', name: 'Shark', req: 76, mastery: 115, base: 0.39, over: 0.05, xp: 2200, sell: 720 },
    { id: 'spectral_carp', pool: 'shadow_trench_pool', name: 'Spectral Carp', req: 60, mastery: 120, base: 0.35, over: 0.05, xp: 5000, sell: 1500, secret: true },
    { id: 'anglerfish', pool: 'ship_reef_pool', name: 'Deep-Sea Anglerfish', req: 99, mastery: 145, base: 0.38, over: 0.045, xp: 8500, sell: 2500 },
    { id: 'oarfish', pool: 'ship_reef_pool', name: 'Giant Oarfish', req: 160, mastery: 225, base: 0.36, over: 0.04, xp: 25000, sell: 7500 },
    { id: 'coelacanth', pool: 'ship_trench_pool', name: 'Coelacanth', req: 250, mastery: 330, base: 0.35, over: 0.035, xp: 80000, sell: 24000 },
    { id: 'mandarinfish', pool: 'ship_trench_pool', name: 'Mandarinfish', req: 340, mastery: 440, base: 0.34, over: 0.03, xp: 200000, sell: 60000 },
    { id: 'lantern_koi', pool: 'ship_whirlpool_pool', name: 'Lantern Koi', req: 500, mastery: 640, base: 0.33, over: 0.025, xp: 500000, sell: 140000 },
    { id: 'glasswing_marlin', pool: 'ship_whirlpool_pool', name: 'Glasswing Marlin', req: 750, mastery: 950, base: 0.32, over: 0.02, xp: 1500000, sell: 400000 },
    { id: 'storm_ray', pool: 'ship_whirlpool_pool', name: 'Storm Ray', req: 1200, mastery: 1500, base: 0.31, over: 0.018, xp: 5000000, sell: 1300000 },
    { id: 'starlight_leviathan', pool: 'ship_whirlpool_pool', name: 'Starlight Leviathan', req: 2500, mastery: 3100, base: 0.3, over: 0.015, xp: 25000000, sell: 6000000 },
    { id: 'sunscale_sovereign', pool: 'ship_whirlpool_pool', name: 'Sunscale Sovereign', req: 5000, mastery: 6200, base: 0.28, over: 0.012, xp: 120000000, sell: 30000000 },
  ];
  // Rods are made at the Bench. need: fish used up in the making.
  const RODS = [
    { id: 'oak', name: 'Oak Rod', mult: 1, cost: 0, need: {} },
    { id: 'copper', name: 'Copper Rod', mult: 1.25, level: 12, cost: 250, need: { river_trout: 10 } },
    { id: 'willow', name: 'Willow Rod', mult: 1.5, level: 20, cost: 700, need: { river_trout: 40 } },
    { id: 'ironwood', name: 'Ironwood Rod', mult: 2, level: 30, cost: 1800, need: { silver_perch: 15 } },
    { id: 'silver', name: 'Silver Rod', mult: 3, level: 40, cost: 6000, need: { silver_perch: 60 } },
    { id: 'gilded', name: 'Gilded Rod', mult: 10, level: 60, cost: 15000, need: { salmon: 25 } },
    { id: 'crystal', name: 'Crystal Rod', mult: 25, level: 99, cost: 100000, need: { anglerfish: 10 } },
    { id: 'arcane', name: 'Arcane Rod', mult: 100, level: 750, cost: 250000, need: { glasswing_marlin: 10 } },
  ];
  // Dock and ship upgrades, built in order. to: the level of the dock or ship once it's done.
  const UPGRADES = [
    { id: 'extend', kind: 'dock', to: 1, name: 'Extend Dock', cost: 500, need: { river_trout: 20 }, note: 'A longer pier that reaches the Deep Current pool.' },
    { id: 'lanterns', kind: 'dock', to: 2, name: 'Lantern Pier', cost: 2500, need: { salmon: 15 }, note: 'Warm lanterns, and the Shadow Trench pool at the tip.' },
    { id: 'ship', kind: 'ship', to: 1, name: "Repair Old Sal's Ship", cost: 10000, need: { shark: 10 }, note: 'Sail with Sal to the Whispering Reef.' },
    { id: 'hull', kind: 'ship', to: 2, name: 'Reinforce Hull', cost: 50000, need: {}, note: 'Strong enough for the Sunken Trench.' },
    { id: 'sails', kind: 'ship', to: 3, name: 'Arcane Sails', cost: 250000, need: {}, note: 'Can cross the Arcane Whirlpool.' },
  ];
  const PLACES = [
    { id: 'home', name: 'Home Dock', ship: 0 }, { id: 'reef', name: 'Whispering Reef', ship: 1 },
    { id: 'trench', name: 'Sunken Trench', ship: 2 }, { id: 'whirlpool', name: 'Arcane Whirlpool', ship: 3 },
  ];
  const PROPS = [
    { id: 'oak_lantern', name: 'Oak Lantern', cost: 120, note: 'Glows warm after dark' },
    { id: 'pier_bench', name: 'Pier Bench', cost: 80, note: 'A place to sit' },
    { id: 'wooden_crate', name: 'Wooden Crate', cost: 40, note: 'Smells of trout' },
  ];
  // World pixels. dock: true counts as "near the dock".
  const SPOTS = [
    { x: 202, y: 300, dock: true }, { x: 310, y: 272, dock: true }, { x: 310, y: 300, dock: true },
    { x: 232, y: 222, dock: true }, { x: 280, y: 222, dock: true }, { x: 232, y: 250, dock: true },
    { x: 222, y: 186, dock: true }, { x: 292, y: 186, dock: true }, { x: 180, y: 172 }, { x: 296, y: 118 },
  ];
  const CHARM_TROUT = 10, MAX_LEVEL = 9999, TURN = Math.PI * 2;

  // ---- the level scale. Each pair is [level, XP from there to the next one]; levels between are filled in
  // smoothly. Set for about 60 hours to level 100 and 300 to the top, for someone who taps half the gold rings
  // and buys rods and speed gear as they come. Levels take longer and longer up to 100, then quicker and quicker.
  const STEPS = [[1, 316], [2, 917], [4, 964], [7, 1270], [12, 3600], [20, 18200], [32, 124000], [50, 965000], [75, 6.74e6], [99, 2.5e7], [140, 1.21e8], [220, 8.32e8], [400, 7.69e9], [750, 5.42e10], [1300, 2.34e11], [2500, 1.12e12], [5000, 4.71e12], [9999, 9.98e12]];
  const fill = (steps, need = x => x) => { const at = [0, 0]; for (let l = 1, k = 0; l < MAX_LEVEL; l++) { while (l > steps[k + 1][0]) k++; const [a, x] = steps[k], [b, y] = steps[k + 1]; at.push(at[l] + Math.round(need(x * (y / x) ** (Math.log(l / a) / Math.log(b / a)), l))); } return at; };
  const XP_AT = fill(STEPS);
  // The scales of v8 and v9 saves, only for bringing those over at the same level.
  const oldTable = v => fill([[1, 10], [20, 2384], [30, 2.9e4], [40, 1.9e5], [50, 4.6e5], [76, 2.1e6], [98, 6.6e6], [120, 3.5e7], [160, 1.37e8], [250, 1.23e9], [500, 2e10], [750, 1e11], [1000, 9.3e11], [1500, 3.8e12], [2500, 1.5e13], [5000, 1.2e14], [9999, 1.2e15]],
    (x, l) => (l < 20 ? Math.floor(10 * l ** 2.5) - Math.floor(10 * (l - 1) ** 2.5) : Math.round(x)) * (v < 9 ? 1 : l < 10 ? 1 + 2 * (l - 1) / 9 : l <= 100 ? 3 : Math.max(1.5, 3 - 1.5 * Math.log(l / 100) / Math.log(50))));
  const xpForLevel = l => XP_AT[Math.max(1, Math.min(MAX_LEVEL, l))];
  const levelForXp = xp => { let a = 1, b = MAX_LEVEL; while (a < b) { const m = (a + b + 1) >> 1; if (XP_AT[m] <= xp) a = m; else b = m - 1; } return a; };
  const addXp = (cur, gain) => Math.min(Cozy.MAX_XP, cur + Math.max(0, Math.floor(gain)));

  // ---- cast speed. Every rod and every level casts at the same 7 s; only gear, a potion and a hot streak
  // make it quicker. Their bonuses are added together, then the wait is divided by the total.
  const BASE_CAST_MS = 7000, MIN_CAST_MS = 800, HOT_SPEED = .15;
  // Potions: one works at a time, for real minutes, even while the game is closed. The save keeps when it ends.
  const POTIONS = [
    { id: 'swift_tonic', name: 'Tonic of Swift Casts', short: 'Swift Casts', speed: .25, mins: 5, cost: 120 },
    { id: 'fast_fish', name: 'Potion of Fast Fish', short: 'Fast Fish', speed: .5, mins: 10, cost: 600 },
    { id: 'tidal_elixir', name: 'Tidal Surge Elixir', short: 'Tidal Surge', speed: 1, mins: 5, cost: 1500 },
  ];
  const activePotion = (s, now = Date.now()) => { const p = s.buff && s.buff.expiresAt > now && POTIONS.find(x => x.id === s.buff.id); return p ? { ...p, left: s.buff.expiresAt - now } : null; };
  const speedMult = (s, hot, now) => 1 + Cozy.gear.bonus(s).speed + (activePotion(s, now)?.speed || 0) + (hot ? HOT_SPEED : 0);
  const castMs = (s, hot, now) => Math.max(MIN_CAST_MS, Math.floor(BASE_CAST_MS / speedMult(s, hot, now)));
  // Two separate questions for every cast. Does it land? A chance that climbs in a straight line from
  // base (at req) to 100% (at mastery) and stays there.
  const successChance = (level, f) => level >= f.mastery ? 1 : f.base + (1 - f.base) * Math.max(0, level - f.req) / (f.mastery - f.req);
  // And how many come up when it does? Always one for the first ten levels of a fish. After that x counts how far
  // past it you are (1 gives 2 fish, at level 20 for trout) and the catch grows slowly, then faster and faster.
  const baseQty = (level, f) => { const x = Math.max(0, level - f.req - 9) * f.over; return 1 + 1.1 * x * x / (1 + x / 10); };
  // Both together, with the parts kept so the screen can show them. Gear raises the chance until the fish
  // is mastered, and the size of the catch after that.
  const catchMath = (s, f, hot) => {
    const level = levelForXp(s.xp), mastered = level >= f.mastery, more = Cozy.gear.bonus(s).catch, chance = mastered ? 1 : Math.min(1, successChance(level, f) + more);
    // A strong rod means little on a fish you barely know: it reaches full strength halfway to mastery.
    const known = Math.min(1, Math.max(0, level - f.req) / (f.mastery - f.req) * 2), rod = RODS.find(r => r.id === s.rod).mult + (s.reel ? 2 : 0), parts = [['Level', baseQty(level, f)], ['Rod', 1 + (rod - 1) * known]]; if (hot && level > 10) parts.push(['Hot streak', 1.5]); if (mastered && more) parts.push(['Gear', 1 + more]);
    const qty = parts.reduce((a, p) => a * p[1], 1), x = qty + 1e-9, low = Math.floor(x), high = x - low > 1e-6 ? low + 1 : low; return { mastered, chance, parts, qty, low, high, average: chance * qty };
  };
  // Whole fish are certain; the decimal part is the chance of one more.
  const rollFishQuantity = (expected, rnd = Math.random) => { const x = expected + 1e-9, sure = Math.floor(x); return sure + (rnd() < x - sure - 2e-9 ? 1 : 0); };

  // ---- time and weather. One in-game day lasts 9.6 real minutes.
  const MIN_PER_SEC = 2.5;
  const env = s => {
    const min = s.force.time === 'day' ? 720 : s.force.time === 'midnight' ? 0 : s.clock.min;
    const h = min / 60;
    // Every second night it rains from 21:00 to 03:00. Otherwise some six-hour blocks are wet.
    const nightOf = h < 12 ? s.clock.day - 1 : s.clock.day;
    const deep = h >= 21 || h < 3;
    const block = s.clock.day * 4 + Math.floor(h / 6);
    const wet = deep ? nightOf > 0 && nightOf % 2 === 0 : s.clock.day > 1 && (block * 2654435761 >>> 0) % 100 < 22;
    return {
      min, hour: h, day: s.clock.day,
      night: h >= 20 || h < 5, midnight: h >= 23 || h < 2,
      rain: s.force.weather ? s.force.weather === 'rain' : wet,
    };
  };
  const advanceClock = (s, ms) => {
    s.clock.min += ms / 1000 * MIN_PER_SEC; Cozy.market.recover(s, ms);
    while (s.clock.min >= 1440) { s.clock.min -= 1440; s.clock.day++; Cozy.quest?.newDay(s); }
  };

  const poolOf = id => POOLS.find(p => p.id === id), hasPool = (s, p) => p.ship ? s.up.ship >= p.ship : s.up.dock >= p.dock;
  const eligible = (level, e, pool) => FISH.filter(f => f.pool === pool && !f.secret && level >= f.req);
  const secretHere = (s, e, pool) => pool === 'shadow_trench_pool' && Cozy.spectralReady(s, e);
  // Can anything bite in this pool right now? If not, why.
  const canFish = (s, e, pool) => {
    const l = levelForXp(s.xp); if (eligible(l, e, pool).length || secretHere(s, e, pool)) return { ok: true };
    const low = Math.min(...FISH.filter(f => f.pool === pool && !f.secret).map(f => f.req)); return { ok: false, why: `You need Fishing level ${low} for the ${poolOf(pool).name} pool` };
  };
  // Any fish you've unlocked in a pool can take the hook, each as likely as the next. The easy one lands
  // more often and in bigger numbers; the harder one slips away more but is worth more XP.
  const pickFish = (s, e, pool, rnd = Math.random) => {
    const list = eligible(levelForXp(s.xp), e, pool);
    if (secretHere(s, e, pool)) { s.lure++; if (!list.length || s.lure >= 4 || rnd() < 0.25) { s.lure = 0; return FISH.find(f => f.secret); } }
    return list.length ? list[Math.min(list.length - 1, Math.floor(rnd() * list.length))] : null;
  };
  // The hardest fish within reach here, or anywhere you can fish. The screens use it as their example.
  const bestFish = (s, e, pool) => { const l = levelForXp(s.xp); return eligible(l, e, pool).pop() || FISH.filter(f => !f.secret && l >= f.req && hasPool(s, poolOf(f.pool))).pop(); };
  // Average XP from one cast in a pool, counting the ones that get away.
  const xpPerCast = (s, e, pool) => { const list = eligible(levelForXp(s.xp), e, pool); return list.reduce((t, f) => t + catchMath(s, f, false).average * f.xp, 0) / Math.max(1, list.length) * (1 + Cozy.gear.bonus(s).xp); };
  // What's on the line. A gold ring doubles your chance, and from level 20 it doubles the catch as well.
  const RING_DOUBLES = 20;
  const roll = (s, hot, ripple, pool, rnd = Math.random) => {
    const fish = pickFish(s, env(s), pool, rnd); if (!fish) return { fish: null, qty: 0 };
    const math = catchMath(s, fish, hot), landed = rnd() < math.chance * (ripple ? 2 : 1); return { fish, math, qty: landed ? rollFishQuantity(math.qty, rnd) * (ripple && levelForXp(s.xp) >= RING_DOUBLES ? 2 : 1) : 0 };
  };
  const pull = (s, hot, ripple = false, pool = 'shoreline_pool', rnd = Math.random, plan = roll(s, hot, ripple, pool, rnd)) => {
    const { fish, qty, math } = plan, before = levelForXp(s.xp);
    if (!qty) return { fish, qty, math, xp: 0, first: false, level: before, up: false };
    const xp = Math.floor(qty * fish.xp * (1 + Cozy.gear.bonus(s).xp)), first = !s.caught[fish.id];
    s.xp = addXp(s.xp, xp);
    s.stacks[fish.id] = Math.min(Cozy.MAX_XP, (s.stacks[fish.id] || 0) + qty);
    s.caught[fish.id] = Math.min(Cozy.MAX_XP, (s.caught[fish.id] || 0) + qty);
    const level = levelForXp(s.xp);
    if (first && fish.id !== 'river_trout') Cozy.pushEvent(s, fish.secret ? 'Player pulled a strange pale fish from the river on a wet midnight.' : `Player caught their first ${fish.name}.`);
    for (const m of [10, 25, 50, 99, 250, 500, 1000]) if (before < m && level >= m) Cozy.pushEvent(s, `Player reached Fishing level ${m}.`);
    return { fish, qty, xp, first, from: before, level, up: level > before, math };
  };

  // ---- the auto-fishing session (not saved). One cycle: cast, wait, bite, then a catch or a miss.
  const newSession = () => ({ on: false, pool: 'shoreline_pool', cast: 0, castMax: 0, bit: false, rest: 0, ripple: null, next: 9000, streak: 0, hot: 0, paused: 0 });
  const RIPPLE_MS = 1500, HOT_MS = 10000;
  const biteMs = q => Math.min(900, q.castMax * .3);
  const tick = (s, q, ms, rnd = Math.random) => {
    const out = [];
    advanceClock(s, ms);
    if (s.buff && !activePotion(s)) { s.buff = null; out.push({ type: 'faded' }); }
    if (q.hot > 0 && (q.hot -= ms) <= 0) { q.hot = 0; out.push({ type: 'cool' }); }
    if (!q.on) return out;
    const level = levelForXp(s.xp);
    // Waits vary by up to a quarter either way, so the bite is never on a metronome.
    // After each result there's a short breather to enjoy it, taken out of the next wait.
    if (!q.castMax && q.rest > 0) { q.rest -= ms; return out; }
    if (!q.castMax) { const c = canFish(s, env(s), q.pool); if (!c.ok) { stopFishing(q); return [...out, { type: 'quiet', why: c.why }]; } }
    if (!q.castMax) { q.castMax = castMs(s, q.hot > 0) * (.75 + rnd() * .5) - q.paused; q.cast = 0; q.bit = false; out.push({ type: 'cast' }); }
    q.cast += ms;
    if (!q.bit && q.cast >= q.castMax - biteMs(q)) { q.bit = true; q.plan = roll(s, q.hot > 0, false, q.pool, rnd); out.push({ type: 'bite', sure: q.plan.qty > 0 }); }
    if (q.cast >= q.castMax) { const r = pull(s, q.hot > 0, false, q.pool, rnd, q.plan); q.paused = q.rest = r.qty ? Math.min(1700, q.castMax * .26) : Math.min(850, q.castMax * .2); q.castMax = 0; out.push({ type: r.qty ? 'catch' : 'miss', ...r }); }
    if (q.ripple) { if ((q.ripple.left -= ms) <= 0) { q.ripple = null; out.push({ type: 'rippleGone' }); } }
    else if ((q.next -= ms) <= 0) {
      q.next = (level < 20 ? 20000 : level < 40 ? 14000 : 6000) + rnd() * (level < 40 ? 10000 : 6000);
      const life = RIPPLE_MS + (s.up.dock ? 700 : 0) + (level < 10 ? 800 : 0) + Cozy.gear.bonus(s).ripple;
      q.ripple = { left: life, life };
      out.push({ type: 'ripple' });
    }
    return out;
  };
  const tapRipple = (s, q, rnd = Math.random) => {
    if (!q.ripple) return [];
    q.ripple = null; const got = pull(s, q.hot > 0, true, q.pool, rnd); if (!got.qty) return got.fish ? [{ type: 'miss', bonus: true, ...got }] : [];
    const out = [{ type: 'catch', bonus: true, ...got }];
    if (q.hot <= 0) {
      q.streak = Math.min(100, q.streak + 34);
      if (q.streak >= 100) { q.streak = 0; q.hot = HOT_MS; out.push({ type: 'hot' }); }
    }
    return out;
  };
  const stopFishing = q => { q.on = false; q.cast = 0; q.castMax = 0; q.bit = false; q.rest = q.paused = 0; q.ripple = null; q.next = 9000; };

  // ---- shop and bench. Each returns true when it went through.
  const spend = (s, n) => s.gold >= n && ((s.gold -= n), true);
  const act = {
    sell(s, id) {
      const f = FISH.find(x => x.id === id), n = s.stacks[id] || 0;
      if (!f || !n) return 0;
      const g = Cozy.market.value(s, id, n); Cozy.market.add(s, id, n); Cozy.bond.trade(s, true); s.gold = Math.min(Cozy.MAX_XP, s.gold + g); s.stacks[id] = 0; return g;
    },
    // Selling everything keeps the secret fish, so nobody loses one by accident.
    sellAll: s => FISH.filter(f => !f.secret).reduce((g, f) => g + act.sell(s, f.id), 0),
    // Can this rod or upgrade be paid for? Costs are gold plus fish, and both are used up.
    canPay: (s, o) => s.gold >= o.cost && levelForXp(s.xp) >= (o.level || 1) && Object.entries(o.need).every(([id, n]) => (s.stacks[id] || 0) >= n),
    pay(s, o) { if (!act.canPay(s, o)) return false; s.gold -= o.cost; for (const id in o.need) s.stacks[id] -= o.need[id]; return true; },
    rod(s, id) { const r = RODS.find(x => x.id === id); if (!r || (!s.rods.includes(id) && !act.pay(s, r))) return false; if (!s.rods.includes(id)) s.rods.push(id); s.rod = id; return true; },
    nextUpgrade: s => UPGRADES.find(u => s.up[u.kind] < u.to),
    upgrade(s, id) { const u = UPGRADES.find(x => x.id === id); if (!u || act.nextUpgrade(s) !== u || !act.pay(s, u)) return false; s.up[u.kind] = u.to; Cozy.pushEvent(s, `Player finished "${u.name}" at the workbench.`); return true; },
    buyPotion(s, id, n = 1) { const p = POTIONS.find(x => x.id === id); return !!p && spend(s, p.cost * n) && ((s.potions[id] = (s.potions[id] || 0) + n), Cozy.bond.trade(s, true), true); },
    // Drinking starts the clock again; whatever was working before is replaced, never added to.
    drink(s, id, now = Date.now()) { const p = POTIONS.find(x => x.id === id); if (!p || !(s.potions[id] > 0)) return false; s.potions[id]--; s.buff = { id, expiresAt: now + p.mins * 60000 }; return true; },
    prop(s, id) { const p = PROPS.find(x => x.id === id); return !!p && spend(s, p.cost) && (s.props[id]++, true); },
    place(s, id, spot, rot = 0) {
      if (!(s.props[id] > 0) || !SPOTS[spot] || s.placed.some(p => p.spot === spot)) return false;
      s.props[id]--; s.placed.push({ item_id: id, spot, x: SPOTS[spot].x, y: SPOTS[spot].y, rot }); return true;
    },
    lift(s, spot) {
      const p = s.placed.find(q => q.spot === spot);
      if (!p) return false;
      s.placed = s.placed.filter(q => q !== p); s.props[p.item_id]++; return true;
    },
    turn(s, spot, rot) { const p = s.placed.find(q => q.spot === spot); if (!p) return false; p.rot = ((rot % TURN) + TURN) % TURN; return true; },
    charm(s) {
      if (s.charm.owned || (s.stacks.river_trout || 0) < CHARM_TROUT) return false;
      s.stacks.river_trout -= CHARM_TROUT; s.charm = { owned: true, on: true }; return true;
    },
  };
  Object.assign(Cozy, { FISH, POOLS, RODS, UPGRADES, PLACES, PROPS, SPOTS, CHARM_TROUT, MAX_LEVEL, HOT_MS, xpForLevel, oldTable, levelForXp, addXp,
    BASE_CAST_MS, POTIONS, activePotion, speedMult, castMs, rollFishQuantity, successChance, baseQty, catchMath, xpPerCast, biteMs, env, eligible, canFish, bestFish, hasPool, poolOf, pickFish, pull, newSession, tick, tapRipple, stopFishing, act });
}
