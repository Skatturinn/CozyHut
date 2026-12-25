// Supply and demand, and the fresh start each new fish gives.
const a = require('assert'); for (const f of ['format', 'fishing', 'market', 'gear', 'bond', 'quests', 'haggle', 'actions', 'state', 'secretRules']) require('../game/core/' + f + '.js');
const C = Cozy, M = C.market, id = 'river_trout';
let s = C.freshState(); s.stacks[id] = 1e6; a.equal(M.value(s, id, 10), 80); a.equal(M.value(s, id, 50), 400);
const one = C.freshState(), two = C.freshState(); one.stacks[id] = two.stacks[id] = 600; const whole = C.act.sell(one, id); let bits = 0; for (let i = 0; i < 6; i++) { bits += M.value(two, id, 100); M.add(two, id, 100); } a(Math.abs(whole - bits) <= 6, 'selling in bits or at once pays the same');
C.act.sell(s, id); s.stacks[id] = 100; a(M.value(s, id, 100) <= 10, 'a flooded market pays next to nothing'); a.equal(M.value(s, 'silver_perch', 10), 220, 'other fish keep their price'); a.equal(M.glut(s, id), 'lots');
const low = M.value(s, id, 100); M.recover(s, 60 * 60000); a(M.value(s, id, 100) > low); M.recover(s, 10 * 3600000); a.equal(M.value(s, id, 10), 80);
s = C.freshState(); s.market[id] = 900; const saved = JSON.parse(JSON.stringify({ ...s, savedAt: Date.now() - 50 * 60000 })); a(Math.abs(C.revive(saved).market[id] - 225) < 2, 'recovers while away');
s = C.freshState(); s.stacks[id] = 1000; let r = C.trade.respond(s, 'sell 1000 trout', null); a(/price is down/.test(r.say)); r = C.trade.respond(s, 'deal', r.deal); a.equal(r.kind, 'done'); a(s.market[id] >= 1000);
{ const at = (l, rod, f) => { const x = C.freshState(); x.xp = C.xpForLevel(l); x.rod = rod; return C.catchMath(x, C.FISH.find(y => y.id === f), false); };
  for (const f of C.FISH.filter(f => !f.secret)) { const m = at(f.req, 'arcane', f.id); a.equal(m.qty, 1, 'one at first, whatever the rod'); a(m.chance < .4); }
  const old = at(99, 'crystal', id), fresh = at(99, 'crystal', 'anglerfish'); console.log(`level 99, Crystal Rod: trout ${Math.floor(old.chance * 100)}% x${Math.round(old.qty)}, anglerfish ${Math.floor(fresh.chance * 100)}% x${fresh.qty}`);
  for (const [l, rod] of [[60, 'silver'], [65, 'gilded'], [75, 'gilded'], [76, 'gilded'], [90, 'gilded'], [99, 'crystal'], [120, 'crystal'], [145, 'crystal'], [160, 'crystal']]) console.log(l, rod, C.FISH.filter(f => !f.secret && f.req <= l).slice(-2).map(f => { const m = at(l, rod, f.id); return `${f.name} ${Math.floor(m.chance * 100)}% x${m.qty.toFixed(1)}`; }).join(', '), '| trout x' + Math.round(at(l, rod, id).qty)); }
console.log('market PASS');
