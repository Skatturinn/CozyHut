// Trust. Villagers don't pay for favors; they remember them. Trust opens gifts, and Mara's best pieces are only
// ever offered to people she knows well: nobody sees them in the stall before that.
{
  // Trust needed for each friendship level, 0 to 10.
  const NEED = [0, 15, 45, 95, 170, 275, 410, 580, 790, 1040, 1300];
  const TITLES = ['Stranger', 'Familiar face', 'Familiar face', 'Regular', 'Regular', 'Friend', 'Friend', 'Good friend', 'Good friend', 'Close friend', 'Like family'];
  // give: handed over in the next chat. offer: from then on Mara sells it to you.
  const REWARDS = {
    sal: [
      { at: 2, give: { potion: 'swift_tonic', n: 2 }, say: "I had two of these tonics put away, and I'd rather you had them. Consider it a thank you for the company." },
      { at: 4, give: { gear: 'sal_gloves' }, say: "I want you to have my old gloves. They've pulled in more fish than I can count, and they're no use to me in a drawer." },
      { at: 6, give: { potion: 'tidal_elixir', n: 2 }, say: 'An old crewmate sent me these. Strong stuff, so save them for a good day.' },
      { at: 8, give: { gear: 'captains_coat' }, say: 'This was my coat when I had the ship. I never thought I would pass it on, but it belongs on someone who still goes out there.' },
      { at: 10, give: { gear: 'captains_hat' }, say: "I've only ever had one captain's hat. You're family to me now, so it's yours." },
    ],
    mara: [
      { at: 2, give: { potion: 'fast_fish', n: 2 }, say: 'Here, two on the house. I like to look after the people who look after me.' },
      { at: 3, offer: 'silk_gloves', say: "I don't put these out front, but I think you'd appreciate them. Silk Gloves, made by a friend of mine. I'll keep a pair back for you." },
      { at: 5, give: { gear: 'market_bag' }, say: "Take my own market bag. I've got another, and you carry more fish than I do these days." },
      { at: 7, offer: 'pearl_boots', say: "Come closer. I only show these to a few people. Pearl Boots, one pair, and I'd like you to have the first say." },
      { at: 9, offer: 'golden_creel', say: "I've turned down three buyers for this. The Golden Creel. I was waiting to offer it to someone I trust." },
      { at: 10, offer: 'starlight_cloak', say: "There's one piece I've never shown anyone. The Starlight Cloak. If you ever want it, it's yours to buy and nobody else's." },
    ],
  };
  const level = trust => { let l = 0; while (l < 10 && trust >= NEED[l + 1]) l++; return l; };
  const today = (s, m) => (m.today?.day === s.clock.day ? m.today : (m.today = { day: s.clock.day }));
  // `kind` and `cap` limit how much one sort of thing can earn in a day, so trust can't be ground out in an evening.
  const add = (s, who, n, kind, cap) => {
    const m = s.npc[who]; if (kind) { const t = today(s, m); n = Math.min(n, cap - (t[kind] || 0)); if (n <= 0) return 0; t[kind] = (t[kind] || 0) + n; }
    m.trust += n; m.friendship = level(m.trust); return n;
  };
  const trade = (s, fair) => add(s, 'mara', fair ? 2 : 1, 'trade', 6);          // paying the asking price goes down better than haggling
  const gift = (s, who, worth) => add(s, who, Math.min(15, 2 + Math.floor(Math.sqrt(worth))), 'gift', 20);
  const chat = (s, who) => add(s, who, 1, 'chat', 3);
  const due = (s, who) => REWARDS[who].filter(r => r.at > s.npc[who].claimed && r.at <= s.npc[who].friendship);
  // Everything a villager has been waiting to say about how they feel: lines for the chat, once each.
  const news = (s, who) => {
    const m = s.npc[who], out = [], name = who === 'sal' ? 'Old Sal' : 'Mara', list = due(s, who);
    if (m.friendship > m.shown) { m.shown = m.friendship; out.push({ w: 'sys', t: `${name} trusts you more. Friendship ${m.friendship}/10, ${TITLES[m.friendship]}` }); }
    for (const r of list) {
      m.claimed = r.at; const g = r.give, item = g?.gear && Cozy.gear.get(g.gear), p = g?.potion && Cozy.POTIONS.find(x => x.id === g.potion);
      if (g?.gear && !Cozy.gear.gain(s, g.gear)) continue; if (p) s.potions[p.id] = (s.potions[p.id] || 0) + g.n;
      out.push({ w: 'npc', t: r.say }, { w: 'sys', t: item ? `${item.name} added to your equipment` : p ? `${g.n} x ${p.name} added to your inventory` : `Mara will now sell you the ${Cozy.gear.get(r.offer).name}` });
      Cozy.pushEvent(s, item ? `${name} gave the player the ${item.name}.` : p ? `${name} gave the player a present.` : `Mara privately offered the player the ${Cozy.gear.get(r.offer).name}.`);
    }
    return out;
  };
  const offered = (s, g) => !g.trust || (s.npc.mara.friendship >= g.trust && s.npc.mara.claimed >= g.trust);
  const next = (s, who) => { const m = s.npc[who]; return m.friendship >= 10 ? 1 : (m.trust - NEED[m.friendship]) / (NEED[m.friendship + 1] - NEED[m.friendship]); };
  Cozy.bond = { NEED, TITLES, REWARDS, level, add, trade, gift, chat, due, news, offered, next, title: (s, who) => TITLES[s.npc[who].friendship] };
}
