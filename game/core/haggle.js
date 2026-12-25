// Buying, selling and haggling with Mara. She has a hidden limit for each item each day;
// the player's words are read here and the prices are decided here, never by the chat model.
{
  const FISH_WORDS = [[/\btrouts?\b/, 'river_trout'], [/\bperch(es)?\b/, 'silver_perch'], [/\bsalmons?\b/, 'salmon'], [/\btunas?\b/, 'tuna'], [/\bsword ?fish(es)?\b/, 'swordfish'], [/\bsharks?\b/, 'shark'], [/\bcarps?\b/, 'spectral_carp'], [/\bangler ?fish(es)?\b|\banglers?\b(?!['’]| (vest|cap))/, 'anglerfish'], [/\boar ?fish(es)?\b/, 'oarfish'], [/\bcoelacanths?\b/, 'coelacanth'], [/\bmandarin ?(fish)?(es)?\b/, 'mandarinfish'], [/\bkois?\b/, 'lantern_koi'], [/\bmarlins?\b/, 'glasswing_marlin'], [/\brays?\b/, 'storm_ray'], [/\bleviathans?\b/, 'starlight_leviathan'], [/\bsovereigns?\b/, 'sunscale_sovereign']];
  const GOODS = [
    { id: 'silk_gloves', kind: 'gear', word: /\bsilk\b/ }, { id: 'pearl_boots', kind: 'gear', word: /\bpearl\b/ }, { id: 'golden_creel', kind: 'gear', word: /\bgolden\b/ }, { id: 'starlight_cloak', kind: 'gear', word: /\bcloak\b/ },
    { id: 'oak_lantern', kind: 'prop', word: /\blanterns?\b|\blamps?\b/ }, { id: 'pier_bench', kind: 'prop', word: /\bbench(es)?\b/ }, { id: 'wooden_crate', kind: 'prop', word: /\bcrates?\b/ },
    { id: 'swift_tonic', kind: 'potion', word: /\btonics?\b|\bswift\b/ }, { id: 'tidal_elixir', kind: 'potion', word: /\belixirs?\b|\btidal\b|\bsurge\b/ }, { id: 'fast_fish', kind: 'potion', word: /\bpotions?\b|\bfast fish\b/ },
    { id: 'sun_hat', kind: 'gear', word: /\bsun ?hats?\b|\bwoven\b/ }, { id: 'mud_boots', kind: 'gear', word: /\bmud\b|\bskippers?\b/ }, { id: 'anglers_vest', kind: 'gear', word: /\bangler['’]?s? vest\b/ }, { id: 'quick_creel', kind: 'gear', word: /\bcreels?\b|\bquick ?-?draw\b/ },
    { id: 'grip_gloves', kind: 'gear', word: /\bgloves?\b/ }, { id: 'rubber_boots', kind: 'gear', word: /\brubber\b|\bboots?\b(?!.*quick)/ }, { id: 'quick_boots', kind: 'gear', word: /\bquick ?step\b/ }, { id: 'anglers_cap', kind: 'gear', word: /\bcaps?\b/ }, { id: 'satchel', kind: 'gear', word: /\bsatchel\b|\bbags?\b/ }, { id: 'rain_jacket', kind: 'gear', word: /\b(rain|jacket|raincoat|coat)\b/ }, { id: 'river_vest', kind: 'gear', word: /\bvests?\b/ }, { id: 'moon_hat', kind: 'gear', word: /\bmoon(lit)?\b/ },
  ];
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, fifty: 50, hundred: 100 };
  const good = id => { const g = GOODS.find(x => x.id === id); return g && { ...g, ...(g.kind === 'rod' ? Cozy.RODS : g.kind === 'gear' ? Cozy.gear.GEAR : g.kind === 'potion' ? Cozy.POTIONS : Cozy.PROPS).find(x => x.id === id) }; };
  const hash = str => { let h = 7; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0; return (h % 1000) / 1000; };

  // Turns a sentence into {side, item, qty, price, unit, all, yes, no, push}. Anything unsaid is left out.
  const read = (text, deal) => {
    let t = ' ' + text.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/\ba dozen\b/g, '12') + ' ';
    t = t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|fifty|hundred)\b/g, w => NUM[w]);
    const out = {}, words = 'trout|perch|salmon|tuna|swordfish|shark|carp|anglerfish|oarfish|coelacanth|mandarinfish|koi|marlin|ray|leviathan|sovereign|fish|deep-sea|giant|glasswing|starlight|sunscale|lantern|lamp|bench|crate|river|silver|storm|spectral|oak|pier|wooden|of|tonic|potion|elixir|tidal|swift|fast';
    for (const m of t.matchAll(/(\d+(?:\.\d+)?)(k\b)?/g)) {
      const n = Math.floor(+m[1] * (m[2] ? 1000 : 1)), pre = t.slice(0, m.index), post = t.slice(m.index + m[0].length);
      if (new RegExp(`^\\s*(more |of |my |your |the )*(${words})`).test(post)) out.qty = n;
      else if (/^\s*(g|gold|coins?)?\s*(each|apiece|per|a piece|for each)\b/.test(post)) { out.price = n; out.unit = true; }
      else if (/^\s*(g|gold|coins?)\b/.test(post) || /\b(for|at|to|pay|offer|about|it|do|say|only|around|give (you|me)|take|want|than)\s*$/.test(pre) || deal) out.price = n;
      else out.qty = n;
    }
    const f = FISH_WORDS.find(([r]) => r.test(t)), g = GOODS.find(x => x.word.test(t));
    const sells = /\b(sell|selling|buy my|offload|give you|worth|trade in|pay me|you pay|take my|want my)\b/.test(t), buys = /\b(buy|buying|purchase|sell me|i'?ll take|i want|i need|can i (get|have)|could i (get|have)|get me|how much|price|cost|cheaper|discount|interested in|for sale)\b/.test(t);
    if (f && (sells || buys || out.qty || out.price || deal)) { out.side = 'sell'; out.item = f[1]; }
    else if (!f && !g && /\b(all|everything|my|the|some) ?(of )?(my |the )?(fish|catch|everything|it all)\b|\beverything\b|\bmy fish\b/.test(t) && sells) { out.side = 'sell'; out.item = 'all'; }
    else if (g && (buys || out.price || out.qty)) { out.side = 'buy'; out.item = g.id; }
    else if (!f && !g && /\brods?\b|\b(copper|willow|ironwood|gilded|arcane)\b/.test(t) && buys && !/\bwhat\b|\bwhich\b/.test(t)) { out.side = 'buy'; out.item = 'rod'; }
    out.all = /\b(all|every|everything)\b/.test(t); out.half = /\bhalf\b/.test(t);
    out.yes = /\b(deal|yes|yeah|yep|ok|okay|sure|sold|agreed|accept|fine|sounds good|works for me|take it)\b/.test(t) && !/\bno deal\b|\bnot\b/.test(t);
    out.no = /\b(no|nope|never ?mind|no thanks|forget it|cancel|no deal|not now)\b/.test(t);
    out.push = /\b(more|higher|better|less|lower|cheaper|discount|too (much|low|high|little|expensive|cheap)|come on|please|haggle|bargain|friend|best price)\b/.test(t);
    out.hard = /\b(more|higher|better|less|lower|cheaper|discount|too (much|low|high|little|expensive|cheap)|best price)\b/.test(t);
    out.browse = !out.side && /\b(what|which|show|see)\b.*\b(sell|have|rods?|stock|goods|items|buy|shop|for sale)\b/.test(t);
    return out;
  };

  const owns = (s, g) => g.kind === 'rod' ? s.rods.includes(g.id) : g.kind === 'gear' && s.gear.own.includes(g.id);
  const label = d => d.side === 'sell' ? (d.lines.length > 1 ? `${Cozy.short(d.lines.reduce((a, l) => a + l.qty, 0))} mixed fish` : `${Cozy.short(d.lines[0].qty)} ${Cozy.FISH.find(f => f.id === d.lines[0].id).name}`) : d.qty > 1 ? `${d.qty} ${good(d.item).kind === 'potion' ? good(d.item).name.replace(/Potion|Tonic|Elixir/, '$&s') : good(d.item).name + 's'}` : good(d.item).name;
  const open = (s, side, item, qty) => {
    const mood = hash(s.clock.day + item + side), liked = s.npc.mara.friendship * .01 + Cozy.gear.bonus(s).sell; let d;
    if (side === 'sell') {
      const ids = item === 'all' ? Cozy.FISH.filter(f => !f.secret && s.stacks[f.id] > 0).map(f => f.id) : [item];
      const lines = ids.map(id => ({ id, qty: Math.min(s.stacks[id] || 0, qty || Infinity) })).filter(l => l.qty > 0); if (!lines.length) return { why: 'nofish' };
      const list = lines.reduce((a, l) => a + Cozy.market.value(s, l.id, l.qty), 0); d = { side, item, lines, list, ask: list, limit: Math.floor(list * (1.1 + mood * .15 + liked)) };
    } else {
      if (item === 'rod') return { why: 'bench' }; const g = good(item); if (!g || owns(s, g)) return { why: 'owned' }; if (!Cozy.bond.offered(s, g)) return { why: 'trust' }; if ((g.level || 1) > Cozy.levelForXp(s.xp)) return { why: 'level', g };
      const n = g.kind === 'gear' || g.kind === 'rod' ? 1 : Math.min(10, Math.max(1, qty || 1)); d = { side, item, qty: n, list: g.cost * n, ask: g.cost * n, limit: Math.ceil(g.cost * n * (.9 - mood * .12 - liked)) };
    }
    return { deal: { ...d, left: 3, what: '' , rounds: 0 } };
  };
  // The player names a price. Returns what Mara does: 'yes', 'counter', 'silly' or 'final'.
  const counter = (d, price) => {
    const sell = d.side === 'sell', ok = sell ? price <= d.limit : price >= d.limit; d.rounds++;
    if (sell ? price <= d.ask : price >= d.ask) return 'yes';
    if (ok) { d.ask = price; return 'yes'; }
    if (d.left <= 0) return 'final';
    d.left--; if (sell ? price > d.list * 2 : price < d.list * .4) return d.left ? 'silly' : 'final';
    const step = (d.limit - d.ask) * (d.left ? .5 : 1); d.ask = sell ? Math.floor(d.ask + step) : Math.ceil(d.ask + step); return d.left ? 'counter' : 'final';
  };
  const nudge = d => d.side === 'sell' ? Math.ceil(d.ask * 1.18) : Math.floor(d.ask * .82);
  const close = (s, d) => {
    if (d.side === 'sell') { if (d.lines.some(l => (s.stacks[l.id] || 0) < l.qty)) return 'nofish'; for (const l of d.lines) { s.stacks[l.id] -= l.qty; Cozy.market.add(s, l.id, l.qty); } s.gold = Cozy.addXp(s.gold, d.ask); }
    else { if (s.gold < d.ask) return 'poor'; const g = good(d.item); if (owns(s, g)) return 'owned'; if (g.kind === 'rod') { s.rods.push(d.item); s.rod = d.item; } else if (g.kind === 'gear') { Cozy.gear.gain(s, d.item); Cozy.gear.wear(s, d.item); } else if (g.kind === 'potion') s.potions[d.item] = (s.potions[d.item] || 0) + d.qty; else s.props[d.item] += d.qty; s.gold -= d.ask; }
    s.npc.mara.talks++; Cozy.bond.trade(s, !d.rounds); return 'done';
  };

  // One player message in, one result out: {kind, say, deal}. Returns null when it isn't about trade.
  const G = n => Cozy.full(n) + ' gold';
  const glutty = (s, d) => { const l = d.lines[0], f = Cozy.FISH.find(x => x.id === l.id); return d.lines.length === 1 && d.list < l.qty * f.sell * .6 ? `I've got more ${f.name.split(' ').pop().toLowerCase()} than I can sell, so the price is down. ` : ''; };
  const respond = (s, text, deal, intent) => {
    const r = intent || read(text, deal);
    if (r.side && !(deal && deal.side === r.side && deal.item === r.item && !r.qty)) {
      const have = s.stacks[r.item] || 0, o = open(s, r.side, r.item, r.qty || (r.half ? Math.ceil(have / 2) : 0));
      if (o.why) return { kind: o.why, deal: null, say: o.why === 'trust' ? "Where did you hear about that? It isn't for sale. Some things I only offer to people I know well." : o.why === 'bench' ? "I don't sell rods. You can make better ones at the workbench, just over there." : o.why === 'level' ? `The ${o.g.name} needs Fishing level ${o.g.level}. I'll keep one aside for you!` : o.why === 'owned' ? 'You already have that one, so save your money.' : "You don't have any of those with you right now. Come back when you've caught some!" };
      deal = o.deal;
      if (!r.price) return { kind: 'open', deal, say: deal.side === 'sell' ? glutty(s, deal) + `I can give you ${G(deal.ask)} for ${label(deal)}. Does that work?` : `${label(deal)} ${deal.qty > 1 ? 'are' : 'is'} ${G(deal.ask)}. Would you like ${deal.qty > 1 ? 'them' : 'it'}?` };
    } else if (!deal) return r.browse ? { kind: 'browse', deal: null, say: `I sell ${GOODS.map(g => good(g.id)).filter(g => !owns(s, g) && Cozy.bond.offered(s, g) && (g.level || 1) <= Cozy.levelForXp(s.xp) + 3 && g.cost <= Math.max(600, s.gold * 1.5)).slice(0, 5).map(g => `${g.name} for ${Cozy.short(g.cost)}`).join(', ')}. Tap Goods to see everything. And I buy any fish you catch.` } : null;
    if (r.price) {
      const n = deal.side === 'sell' ? deal.lines.reduce((a, l) => a + l.qty, 0) : deal.qty, k = counter(deal, r.unit ? r.price * n : r.price);
      if (k === 'yes') return settle(s, deal);
      return { kind: k, deal, say: k === 'silly' ? `That's too far off for me. ${G(deal.ask)} is still my offer.` : k === 'final' ? `${G(deal.ask)} is the best I can do. Take it or leave it, no hard feelings.` : deal.side === 'sell' ? `Hmm, that's a bit high. I can go up to ${G(deal.ask)}.` : `I can't go that low, but I could do ${G(deal.ask)}.` };
    }
    if (r.yes && !r.hard) return settle(s, deal);
    if (r.no && !r.hard) return { kind: 'drop', deal: null, say: 'No problem. Just ask if you change your mind.' };
    if (r.push) { const k = counter(deal, nudge(deal)); return k === 'yes' ? settle(s, deal) : { kind: k, deal, say: k === 'final' ? `${G(deal.ask)} is the best I can do.` : `Okay, for you, ${G(deal.ask)}.` }; }
    return null;
  };
  const settle = (s, d) => {
    const k = close(s, d); if (k === 'poor') return { kind: k, deal: d, say: `That's ${G(d.ask)}, and you have ${G(s.gold)}. Sell me some fish first and we'll sort it out.` };
    if (k !== 'done') return { kind: k, deal: null, say: k === 'owned' ? 'You already have that one.' : "It looks like you don't have those fish anymore." };
    return { kind: 'done', deal: null, done: d, say: d.side === 'sell' ? `Deal! ${G(d.ask)} for ${label(d)}. Nice doing business with you.` : `Deal! Here's your ${label(d)} for ${G(d.ask)}. Enjoy!` };
  };
  const fishIn = t => FISH_WORDS.find(([r]) => r.test(t))?.[1], goodIn = t => GOODS.some(g => g.word.test(t)) || /\brods?\b/.test(t);
  Cozy.trade = { fishIn, goodIn, owns, GOODS, good, read, open, counter, nudge, respond, settle, label };
}
