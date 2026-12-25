// The player's own deals: more fish, a price each or for the lot, with or without the fish in the bag.
const a = require('assert'); for (const f of ['format', 'fishing', 'market', 'gear', 'bond', 'quests', 'haggle', 'actions', 'state', 'secretRules']) require('../game/core/' + f + '.js');
const C = Cozy, say = (s, who, t, c = {}) => C.actions.run(s, who, t, c), fresh = (n, on, who = 'sal') => { const s = C.freshState(); s.stacks.river_trout = n; if (on) C.quest.accept(s, who); return s; };
const same = ['take 15 trout for 5 gold each', 'give 15 fish for 5 gold', 'how about 15 trout for 5 gold each?', '15 trout for 5 gold each', 'can i give you 15 fish for 5 gold each instead?', '15 fish at 5 gold a fish', '15 trout 5g each', 'I will bring you fifteen trout for five gold each', 'lets do 15 for 5 gold each', 'instead of 5 for 10 gold, how about 15 for 5 gold each', 'give 15 for 75', 'i have 15 trout, want them all for 75 gold?', '5 gold each for 15 trout'];
for (const who of ['sal', 'mara']) for (const on of [0, 1]) for (const t of same) {
  let s = fresh(20, on, who), g = s.gold; say(s, who, t); a.equal(s.stacks.river_trout, 5, t); a.equal(s.gold - g, 75, t);
  s = fresh(5, on, who); g = s.gold; say(s, who, t); a.equal(s.stacks.river_trout, 5, 'keeps fish until the deal is met: ' + t); a.deepEqual([s.quests[who].n, s.quests[who].pay, s.quests[who].on], [15, 5, true], t);
}
{ // a deal kept in parts, across a save
  let s = fresh(5, 1), g = s.gold; say(s, 'sal', '15 trout for 5 gold each'); say(s, 'sal', 'here, take 5 trout'); a.equal(s.gold - g, 25); a.deepEqual(C.quest.progress(s, 'sal'), [5, 15]);
  s = C.revive(JSON.parse(JSON.stringify(s))); a.deepEqual(C.quest.progress(s, 'sal'), [5, 15]); s.stacks.river_trout = 10; a.equal(C.quest.status(s, 'sal'), 'ready'); const r = say(s, 'sal', 'here, take 10 trout'); a.equal(s.gold - g, 75); a(r.done); a.equal(s.quests.sal.i, 1); a.equal(s.quests.sal.n, undefined);
}
{ // too expensive: a counter-offer the player can take, with or without the fish
  for (const have of [20, 5]) { const s = fresh(have), c = {}, g = s.gold, r = say(s, 'sal', 'take 15 trout for 500 gold', c); a.equal(r.kind, 'offer'); a.equal(s.stacks.river_trout, have); say(s, 'sal', 'deal', c); if (have === 20) a.equal(s.gold - g, 120); else a.deepEqual([s.quests.sal.n, s.quests.sal.pay], [15, 8]); }
}
{ // the old ways still work
  let s = fresh(20), g = s.gold; say(s, 'sal', 'could you pay 14 gold each?'); a.equal(s.quests.sal.pay, 14); a.equal(s.quests.sal.n, undefined);
  s = fresh(5, 1); g = s.gold; say(s, 'sal', 'Here, take 5 trout.'); a.equal(s.gold - g, 50);
  s = fresh(20, 1); g = s.gold; say(s, 'sal', 'take 15 trout, no extra charge'); a.equal(s.gold - g, 50); a.equal(s.stacks.river_trout, 5);
  s = fresh(20, 1); g = s.gold; say(s, 'sal', 'take 5 trout for 20 gold'); a.equal(s.gold - g, 20);
}
console.log('deals PASS');
