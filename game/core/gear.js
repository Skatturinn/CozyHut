// Equipment: what it does, what it costs, and what the player is wearing.
{
  // catch: better odds, and more fish once mastered. speed: added to cast speed. ripple: ms longer. xp, sell, walk: percent as a fraction.
  const SLOTS = [['hat', 'Hat'], ['top', 'Shirt'], ['gloves', 'Gloves'], ['boots', 'Boots'], ['bag', 'Bag']];
  const GEAR = [
    { id: 'straw_hat', slot: 'hat', name: 'Straw Hat', start: true },
    { id: 'plain_shirt', slot: 'top', name: 'Plain Shirt', start: true },
    { id: 'grip_gloves', slot: 'gloves', name: 'Grip Gloves', cost: 120, level: 3, catch: .05 },
    { id: 'rubber_boots', slot: 'boots', name: 'Rubber Boots', cost: 150, level: 4, walk: .25 },
    { id: 'anglers_cap', slot: 'hat', name: "Angler's Cap", cost: 180, level: 5, catch: .04 },
    { id: 'satchel', slot: 'bag', name: 'Leather Satchel', cost: 200, level: 6, sell: .05 },
    { id: 'rain_jacket', slot: 'top', name: 'Rain Jacket', cost: 350, level: 8, speed: .08 },
    { id: 'sun_hat', slot: 'hat', name: 'Woven Sun Hat', cost: 600, level: 10, speed: .1 },
    { id: 'mud_boots', slot: 'boots', name: 'Mud-Skipper Boots', cost: 800, level: 12, speed: .1 },
    { id: 'anglers_vest', slot: 'top', name: "Angler's Vest", cost: 1500, level: 15, speed: .15 },
    { id: 'quick_boots', slot: 'boots', name: 'Quickstep Boots', cost: 1800, level: 20, walk: .45, speed: .05 },
    { id: 'river_vest', slot: 'top', name: 'River Vest', cost: 2500, level: 25, speed: .15, catch: .03 },
    { id: 'quick_creel', slot: 'bag', name: 'Quick-Draw Creel', cost: 5000, level: 25, speed: .25 },
    { id: 'moon_hat', slot: 'hat', name: 'Moonlit Hat', cost: 4000, level: 30, catch: .06, xp: .1, ripple: 400 },
    { id: 'sal_gloves', slot: 'gloves', name: "Sal's Old Gloves", from: 'sal', catch: .08, xp: .05 },
    { id: 'captains_coat', slot: 'top', name: "Sal's Captain's Coat", from: 'sal', speed: .22, ripple: 500 },
    { id: 'captains_hat', slot: 'hat', name: "Sal's Captain's Hat", from: 'sal', speed: .2, xp: .12, catch: .06 },
    { id: 'market_bag', slot: 'bag', name: "Mara's Market Bag", from: 'mara', sell: .12 },
    // trust: the friendship with Mara it takes before she offers it at all
    { id: 'silk_gloves', slot: 'gloves', name: 'Silk Gloves', cost: 4000, level: 20, trust: 3, catch: .1, xp: .06 },
    { id: 'pearl_boots', slot: 'boots', name: 'Pearl Boots', cost: 30000, level: 40, trust: 7, speed: .2, walk: .5 },
    { id: 'golden_creel', slot: 'bag', name: 'Golden Creel', cost: 120000, level: 60, trust: 9, speed: .4, sell: .08 },
    { id: 'starlight_cloak', slot: 'top', name: 'Starlight Cloak', cost: 600000, level: 99, trust: 10, speed: .3, xp: .15, catch: .05 },
  ];
  const get = id => GEAR.find(g => g.id === id), KEYS = ['catch', 'speed', 'ripple', 'xp', 'sell', 'walk'];
  const bonus = s => { const b = Object.fromEntries(KEYS.map(k => [k, 0])); for (const id of Object.values(s.gear.on)) { const g = get(id); if (g) for (const k of KEYS) b[k] += g[k] || 0; } return b; };
  const pct = x => Math.round(x * 100) + '%';
  const words = g => [g.catch && `+${pct(g.catch)} catch`, g.speed && `+${pct(g.speed)} cast speed`, g.ripple && `ripples last ${g.ripple / 1000}s longer`, g.xp && `+${pct(g.xp)} XP`, g.sell && `${pct(g.sell)} better prices`, g.walk && `${pct(g.walk)} faster walking`].filter(Boolean).join(', ');
  const wear = (s, id) => { const g = get(id); if (!g || !s.gear.own.includes(id) || (g.level || 1) > Cozy.levelForXp(s.xp)) return false; s.gear.on[g.slot] = id; return true; };
  // New gear goes straight on if the level allows and it isn't a step down.
  const gain = (s, id) => { if (s.gear.own.includes(id)) return false; s.gear.own.push(id); const g = get(id), cur = get(s.gear.on[g.slot]), worth = x => x ? KEYS.reduce((a, k) => a + (k === 'ripple' ? (x[k] || 0) / 10000 : x[k] || 0), 0) : -1; if (worth(g) > worth(cur)) wear(s, id); return true; };
  Cozy.gear = { SLOTS, GEAR, get, bonus, words, wear, gain, fresh: () => ({ own: ['straw_hat', 'plain_shirt'], on: { hat: 'straw_hat', top: 'plain_shirt', gloves: null, boots: null, bag: null } }) };
}
