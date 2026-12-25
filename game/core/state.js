// The single JSON save object. Everything that persists lives here.
{
  const KEY = 'cozy-arcane-fishing-v1';
  const MAX = 1e30;
  const npc = () => ({ notes: [], trust: 0, friendship: 0, shown: 0, claimed: 0, talks: 0, log: [], given: {}, today: null });
  const fresh = () => ({
    v: 10, xp: 0, gold: 0,
    stacks: {}, caught: {},
    rod: 'oak', rods: ['oak'],
    props: { oak_lantern: 0, pier_bench: 0, wooden_crate: 0 },
    placed: [],                       // {item_id, spot, x, y, rot}
    up: { dock: 0, ship: 0 },         // dock: 1 longer, 2 lanterns. ship: 1 repaired, 2 hull, 3 sails
    charm: { owned: false, on: false },
    reel: false, toldSal: false, lure: 0,
    npc: { sal: npc(), mara: npc() },
    quests: { sal: Cozy.quest.fresh(0), mara: Cozy.quest.fresh(0) },
    gear: Cozy.gear.fresh(),
    market: {},                       // how many of each fish were sold lately, which lowers its price
    potions: {}, buff: null,          // buff: {id, expiresAt}, the potion working now and when it ends
    events: [],
    clock: { day: 1, min: 8 * 60 },
    force: { time: null, weather: null },
    mute: false, started: false,
  });
  const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(MAX, v) : d;

  // Accepts any older or damaged save and returns a valid one.
  const revive = raw => {
    const s = fresh();
    if (!raw || typeof raw !== 'object') return s;
    // The level scale has changed a few times. Older saves keep the level they had, and how far into it they were.
    if (!(raw.v >= 10)) {
      const v8 = raw.v >= 8 && Cozy.oldTable(raw.v), was = l => { if (v8) return v8[l]; const over = raw.v >= 6 ? Math.max(0, l - 20) / 8.8 : 0; return Math.floor(10 * Math.pow(l - 1, 2.5) * (1 + over * over / (1 + (l / 2500) ** 2))); };
      const xp = num(raw.xp); let l = 1, b = Cozy.MAX_LEVEL; while (l < b) { const m = (l + b + 1) >> 1; if (was(m) <= xp) l = m; else b = m - 1; }
      const a = Cozy.xpForLevel(l), k = l < Cozy.MAX_LEVEL ? Math.min(.999, (xp - was(l)) / (was(l + 1) - was(l))) : 0; raw = { ...raw, xp: Math.ceil(a + (Cozy.xpForLevel(l + 1) - a) * k) };
    }
    // The fish changed in v6. Anything in the bag becomes the new fish worth about the same.
    if (!(raw.v >= 6)) for (const k of ['stacks', 'caught']) { const old = raw[k] || {}, now = {}; for (const id in old) { const to = { lantern_eel: 'salmon', river_eel: 'salmon', storm_salmon: 'salmon', golden_koi: 'swordfish', lantern_angler: 'shark', crystal_marlin: 'anglerfish', moonjelly: 'oarfish', abyssal_coelacanth: 'coelacanth', starlight_leviathan: 'glasswing_marlin' }[id] || id; now[to] = num(now[to]) + num(old[id]); } raw = { ...raw, [k]: now }; }
    s.xp = Math.floor(num(raw.xp)); s.gold = Math.floor(num(raw.gold));
    for (const f of Cozy.FISH) for (const k of ['stacks', 'caught'])
      if (num(raw[k]?.[f.id])) s[k][f.id] = Math.floor(num(raw[k][f.id]));
    if (Array.isArray(raw.rods)) s.rods = [...new Set(['oak', ...raw.rods.filter(r => Cozy.RODS.some(x => x.id === r))])];
    // Before v5 the Arcane Rod and the dock rebuild were bought with gold alone. Give that gold back.
    if (!(raw.v >= 5)) { if (s.rods.includes('arcane')) { s.rods = s.rods.filter(r => r !== 'arcane'); s.gold += 25000; } if (raw.dock === true) { s.up.dock = 1; s.gold += 2500; } }
    else s.up = { dock: Math.min(2, Math.floor(num(raw.up?.dock))), ship: Math.min(3, Math.floor(num(raw.up?.ship))) };
    if (s.rods.includes(raw.rod)) s.rod = raw.rod;
    for (const k in s.props) s.props[k] = Math.floor(num(raw.props?.[k]));
    if (Array.isArray(raw.placed)) for (const p of raw.placed) {
      const at = Cozy.SPOTS[p?.spot];
      if (at && s.props[p.item_id] !== undefined && !s.placed.some(q => q.spot === p.spot))
        s.placed.push({ item_id: p.item_id, spot: p.spot, x: at.x, y: at.y, rot: Number.isFinite(p.rot) ? p.rot : 0 });
    }
    for (const k of ['reel', 'toldSal', 'mute', 'started']) s[k] = raw[k] === true;
    s.charm = { owned: raw.charm?.owned === true, on: raw.charm?.owned === true && raw.charm?.on === true };
    s.lure = num(raw.lure);
    const text = (a, n) => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(-n) : [];
    for (const k in s.npc) {
      const r = raw.npc?.[k] || {};
      s.npc[k] = {
        notes: text(r.notes, 5), trust: num(r.trust, Cozy.bond.NEED[Math.min(10, Math.floor(num(r.friendship)))]), friendship: 0, shown: Math.min(10, Math.floor(num(r.shown, num(r.friendship)))), claimed: Math.min(10, Math.floor(num(r.claimed))), today: r.today?.day > 0 ? Object.fromEntries(['day', 'trade', 'gift', 'chat'].map(k => [k, num(r.today[k])])) : null, talks: num(r.talks),
        log: raw.v >= 3 && Array.isArray(r.log) ? r.log.filter(m => m && typeof m.t === 'string' && (['me', 'npc', 'sys'].includes(m.w))).slice(-20) : [],
        given: Object.fromEntries(Cozy.FISH.map(f => [f.id, Math.floor(num(r.given?.[f.id]))]).filter(x => x[1])),
      };
    }
    for (const k in s.npc) s.npc[k].friendship = Cozy.bond.level(s.npc[k].trust);
    for (const k in s.quests) { const r = raw.quests?.[k] || {}; s.quests[k] = { i: Math.min(Cozy.quest.QUESTS[k].length, Math.floor(num(r.i))), on: r.on === true, base: Math.floor(num(r.base)), given: Math.floor(num(r.given)), pay: Math.floor(num(r.pay)), left: num(r.left, 3), rest: num(r.rest), ...(r.fav && Cozy.FISH.some(f => f.id === r.fav.item && !f.secret) ? { fav: { item: r.fav.item, n: Math.max(1, Math.floor(num(r.fav.n, 3))), k: Math.floor(num(r.fav.k)) } } : {}), ...(num(r.n) ? { n: Math.min(5000, Math.floor(num(r.n))) } : {}) }; }
    if (Array.isArray(raw.gear?.own)) { s.gear.own = [...new Set([...s.gear.own, ...raw.gear.own.filter(Cozy.gear.get)])]; for (const [k] of Cozy.gear.SLOTS) { const g = Cozy.gear.get(raw.gear.on?.[k]); if (g && g.slot === k && s.gear.own.includes(g.id)) s.gear.on[k] = g.id; else if (!raw.gear.on?.[k] && k !== 'hat' && k !== 'top') s.gear.on[k] = null; } }
    for (const p of Cozy.POTIONS) if (num(raw.potions?.[p.id])) s.potions[p.id] = Math.floor(num(raw.potions[p.id]));
    { const p = Cozy.POTIONS.find(x => x.id === raw.buff?.id), t = num(raw.buff?.expiresAt); if (p && t > Date.now()) s.buff = { id: p.id, expiresAt: Math.min(t, Date.now() + p.mins * 60000) }; }
    for (const f of Cozy.FISH) if (num(raw.market?.[f.id])) s.market[f.id] = Math.min(5000, num(raw.market[f.id]));
    if (num(raw.savedAt)) Cozy.market.recover(s, Math.max(0, Date.now() - num(raw.savedAt)));
    s.events = text(raw.events, 5);
    s.clock = { day: Math.max(1, Math.floor(num(raw.clock?.day, 1))), min: num(raw.clock?.min, 480) % 1440 };
    s.force.time = ['day', 'midnight'].includes(raw.force?.time) ? raw.force.time : null;
    s.force.weather = ['clear', 'rain'].includes(raw.force?.weather) ? raw.force.weather : null;
    return s;
  };

  Object.assign(Cozy, {
    MAX_XP: MAX, freshState: fresh, revive,
    // v1 saves came from the first, much faster demo. The page asks whether to keep them.
    oldSave() { try { const r = JSON.parse(localStorage.getItem(KEY)); return r && r.v === 1 && r.xp > 0; } catch { return false; } },
    load() { try { return revive(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } },
    save(s) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, savedAt: Date.now() })); return true; } catch { return false; } },
    pushEvent(s, line) { if (!s.events.includes(line)) s.events = [...s.events, line].slice(-5); },
  });
}
