// Missions and giving. Everything happens by talking: take a job, ask for better pay, hand over fish, report back.
// Each job has an offered pay and a hidden most-they'd-pay. Code decides; the chat model only words the result.
{
  const F = id => Cozy.FISH.find(f => f.id === id), G = n => `${Cozy.full(n)} gold`, small = id => F(id).name.split(' ').pop().toLowerCase();
  // give: pay and max are per fish. Other types: pay and max are for the whole job.
  const QUESTS = {
    sal: [
      { title: 'Breakfast for Sal', type: 'give', item: 'river_trout', n: 5, pay: 10, max: 14, xp: 60, gear: 'grip_gloves', ask: "I skipped breakfast. Could you catch me five trout?", why: 'His knees are bad, so he can no longer fish for himself.', thanks: "Now that's a proper breakfast! Take these gloves too, they'll help you hold on to the slippery ones." },
      { title: 'A light for the dock', type: 'place', item: 'oak_lantern', favor: true, trust: 40, pay: 0, max: 0, xp: 200, ask: "Could I ask you a favor? It gets really dark out here at night, and an oak lantern near the dock would help. Mara sells them. I can't pay you for it, but I'd remember it.", why: 'He walks home after dark and nearly tripped last week.', report: 'The lantern is up by the dock!', thanks: 'That is so much better. Now I can see where I am going.' },
      { title: 'Silver in the sun', type: 'catch', item: 'silver_perch', n: 5, pay: 200, max: 280, xp: 800, ask: "Have you tried for Silver Perch yet? You need level 12, and they live right here by the shore. Could you catch five to practice?", why: 'He wants to see the player get better.', report: 'I caught five perch!', thanks: 'Five perch! You are getting good at this.' },
      { title: 'The pale fish', type: 'reel', pay: 0, max: 0, xp: 0, ask: "I once saw a pale, glowing fish in the deep water off the tip of the dock, around midnight in the rain. It ignored my normal bait. Maybe it wants something cooked. Could you try to catch one and tell me about it?", why: 'He has wondered about that fish for years and never caught it.', report: 'I have your reel now, thank you!', thanks: 'You really did it. I am so glad you have my reel now.' },
      { title: 'One more voyage', type: 'ship', pay: 5000, max: 7000, xp: 40000, ask: "My old ship has been sitting on the bottom for years. If you ever repair her at the workbench, I'd love to take you out to sea.", why: 'He misses sailing more than anything.', report: 'Your ship is fixed!', thanks: 'Look at her! Come and talk to me whenever you want to set sail.' },
    ],
    mara: [
      { title: 'Stock the stall', type: 'give', item: 'river_trout', n: 8, pay: 12, max: 17, xp: 100, gear: 'satchel', ask: "I'm nearly out of trout and I have orders to fill. Could you bring me eight?", why: 'She has regular customers coming and an almost empty stall.', thanks: "Perfect, that saves my day! Have this satchel too, you'll need something to carry all that fish." },
      { title: 'A place to sit', type: 'place', item: 'pier_bench', favor: true, trust: 40, pay: 0, max: 0, xp: 200, ask: "Can I ask a favor? My older customers have nowhere to sit while they wait. If you ever put a pier bench around here, it would mean a lot to me.", why: 'Older customers get tired while they wait.', report: 'The bench is ready!', thanks: 'That looks lovely. People will use it every day.' },
      { title: 'Perch order', type: 'give', item: 'silver_perch', n: 10, pay: 34, max: 46, xp: 1200, ask: "A restaurant wants ten Silver Perch from me. Could you catch them? They bite by the shore once you're level 12.", why: 'It is her first order from a restaurant and she is excited.', thanks: 'All ten, and so fresh! The restaurant will be happy.' },
      { title: 'Fix the dock', type: 'dock', pay: 300, max: 450, xp: 2500, ask: "That old dock is too short and falling apart. You can extend it at the workbench. Would you do that for us?", why: 'Deliveries by boat stopped because the dock is unsafe.', report: 'The dock is longer now!', thanks: 'It looks wonderful! Boats can stop here again.' },
      { title: 'The big order', type: 'give', item: 'tuna', n: 5, pay: 230, max: 320, xp: 9000, ask: "A big restaurant wants five Tuna. They live in the Deep Current off the longer pier, from level 50. Interested?", why: 'It is her biggest order yet.', thanks: 'Five whole Tuna! You earned every coin.' },
    ],
  };
  // Once the main jobs are done, villagers ask for a small favor every couple of days. No pay, just trust.
  const FAVORS = {
    sal: [
      { title: 'Supper for Sal', ask: f => `Could I ask a favor? My supper is looking thin. ${f} would see me through the week.`, why: 'He lives alone and likes good food.', thanks: "You've made an old man very happy. I won't forget it." },
      { title: 'For a sick neighbor', ask: f => `My neighbor is ill and can't get out. Could you bring me ${f} for her? I'd be grateful.`, why: 'He is worried about his neighbor.', thanks: 'She will be so pleased. That was good of you.' },
      { title: 'Old crew, old stories', ask: f => `Some of my old crew are visiting. Could you catch ${f} so I can cook for them?`, why: 'He has not seen his crew in years.', thanks: "We'll eat like we did at sea. Thank you, really." },
    ],
    mara: [
      { title: 'A promise to keep', ask: f => `I promised a customer ${f} and I'm short. Could you help me out, as a favor?`, why: 'She hates breaking a promise.', thanks: "You saved my good name. I'll remember this." },
      { title: 'The village supper', ask: f => `The village is having a supper and I said I'd bring fish. Could you spare ${f}? It would mean a lot.`, why: 'Everyone in the village is coming.', thanks: 'Everyone will be talking about it. I will tell them who caught them.' },
      { title: 'A birthday surprise', ask: f => `It's a friend's birthday, and she loves fish. Could you find me ${f}, just as a favor?`, why: 'She wants it to be a surprise.', thanks: "She'll love it. You're so good to me." },
    ],
  };
  const favor = (who, v) => { const t = FAVORS[who][v.k % 3], f = Cozy.FISH.find(x => x.id === v.item); return { ...t, ask: t.ask(`${Cozy.full(v.n)} ${f.name}`), type: 'give', item: v.item, n: v.n, favor: true, trust: 30, pay: 0, max: 0, xp: 0 }; };
  // Called each morning. They ask for something you can already catch well enough, never more than 20.
  const newDay = s => { for (const who in QUESTS) { const m = s.quests[who]; if (QUESTS[who][m.i] || m.fav || s.clock.day < (m.rest || 0)) continue;
    const l = Cozy.levelForXp(s.xp), can = Cozy.FISH.filter(f => !f.secret && f.req <= l && Cozy.hasPool(s, Cozy.poolOf(f.pool))).slice(-3), k = s.clock.day + (who === 'sal' ? 0 : 1), f = can[k % can.length], big = 3 * Cozy.catchMath(s, f, false).qty + 2, step = 10 ** Math.max(0, Math.floor(Math.log10(big)) - 1); m.fav = { item: f.id, n: Math.min(20, Math.max(2, Math.round(big / step) * step)), k }; } };
  const fresh = i => ({ i, on: false, base: 0, given: 0, pay: 0, left: 3 });
  const asked = (s, who) => QUESTS[who][s.quests[who].i] || (s.quests[who].fav ? favor(who, s.quests[who].fav) : null),
    // A job as it stands: the player may have agreed to bring more fish than were asked for.
    now = (s, who) => { const q = asked(s, who), n = s.quests[who].n; return q && n ? { ...q, n } : q; }, payOf = (s, who) => now(s, who)?.favor ? 0 : s.quests[who].pay || now(s, who)?.pay || 0;
  const per = q => q.type === 'give' ? ' each' : '';
  const offer = (s, who) => { const q = now(s, who); return q.ask + (q.pay ? ` I can pay ${G(payOf(s, who))}${per(q)}.` : ''); };
  const progress = (s, who) => {
    const q = now(s, who), m = s.quests[who]; if (!q) return null;
    if (q.type === 'give') return [m.given, q.n];
    if (q.type === 'catch') return [Math.min(q.n, (s.caught[q.item] || 0) - m.base), q.n];
    if (q.type === 'place') return [s.placed.some(p => p.item_id === q.item && (q.item !== 'oak_lantern' || Cozy.SPOTS[p.spot].dock)) ? 1 : 0, 1];
    return [q.type === 'dock' ? +(s.up.dock >= 1) : q.type === 'ship' ? +(s.up.ship >= 1) : +s.reel, 1];
  };
  // 'new' (not agreed yet), 'on', 'ready' (go and talk to them) or 'none' (all done)
  const status = (s, who) => { const q = now(s, who); if (!q) return 'none'; if (!s.quests[who].on) return 'new'; const [a, b] = progress(s, who); return a >= b || (q.type === 'give' && (s.stacks[q.item] || 0) >= b - a) ? 'ready' : 'on'; };
  const goal = q => q.type === 'give' ? `Bring ${q.n} ${F(q.item).name}` : q.type === 'catch' ? `Catch ${q.n} ${F(q.item).name}` : q.type === 'place' ? (q.item === 'oak_lantern' ? 'Place an Oak Lantern near the dock' : 'Place a Pier Bench') : q.type === 'dock' ? 'Extend the dock at the Bench' : q.type === 'ship' ? "Repair Sal's ship at the Bench" : 'Catch the pale fish and tell Sal';
  const accept = (s, who) => { if (status(s, who) !== 'new') return false; const q = now(s, who), m = s.quests[who]; Object.assign(m, { on: true, pay: payOf(s, who), base: q.type === 'catch' ? s.caught[q.item] || 0 : 0 }); return true; };
  // Closes the job: XP, any gear, and the fee for jobs that aren't paid per fish.
  const finish = (s, who, sys) => {
    const q = now(s, who), pay = q.type === 'give' ? 0 : payOf(s, who), before = Cozy.levelForXp(s.xp), got = [];
    if (pay) { s.gold = Cozy.addXp(s.gold, pay); got.push(`+${G(pay)}`); } if (q.xp) { s.xp = Cozy.addXp(s.xp, q.xp); got.push(`+${Cozy.full(q.xp)} XP`); }
    if (q.gear && Cozy.gear.gain(s, q.gear)) got.push(Cozy.gear.get(q.gear).name);
    s.quests[who] = { ...fresh(Math.min(QUESTS[who].length, s.quests[who].i + 1)), rest: s.clock.day + 2 }; Cozy.bond.add(s, who, q.trust || 15); Cozy.pushEvent(s, `Player finished the job "${q.title}" for ${who === 'sal' ? 'Old Sal' : 'Mara'}.`);
    sys.push(q.favor ? `Favor done. ${who === 'sal' ? 'Old Sal' : 'Mara'} won't forget it${got.length ? `. ${got.join(', ')}` : ''}` : `Mission complete! ${got.join(', ')}`); return { q, from: before, level: Cozy.levelForXp(s.xp), up: Cozy.levelForXp(s.xp) > before };
  };

  // Asking for more. Within their limit they agree; past it they come up part of the way, three times at most.
  const bargain = (s, who, want) => {
    const q = now(s, who), m = s.quests[who], cap = Math.floor(q.max * (1 + s.npc[who].friendship * .01)); m.pay = payOf(s, who);
    if (want && want <= m.pay) return 'yes'; if (!want) want = Math.ceil(m.pay + (cap - m.pay) * .5) || m.pay; if (want <= cap && want > m.pay) { m.pay = want; return 'raise'; }
    if (m.left <= 0 || m.pay >= cap) return 'final'; m.left--; m.pay = m.left ? Math.max(m.pay, Math.ceil(m.pay + (cap - m.pay) * .5)) : cap; return 'counter';
  };

  // Hands fish over. Wanted fish are paid at the agreed rate; anything beyond that is a present unless a price is named.
  const worth = (s, who, id, n) => { const q = now(s, who), m = s.quests[who], owed = q?.type === 'give' && m.on && q.item === id ? Math.min(n, q.n - m.given) : 0; return { owed, extra: n - owed, fair: owed * payOf(s, who) + (n > owed ? Cozy.market.value(s, id, n - owed) : 0) }; };
  const hand = (s, who, id, n, total, agreed) => {
    const w = worth(s, who, id, n), m = s.npc[who], sys = [], q = now(s, who), name = F(id).name, rate = payOf(s, who), gold = agreed ? total : Math.min(total ?? w.owed * payOf(s, who), w.fair), kind = Math.max(0, w.fair - gold);
    if (w.extra && gold > w.owed * rate) Cozy.market.add(s, id, w.extra);
    s.stacks[id] -= n; m.given[id] = (m.given[id] || 0) + n; s.gold = Cozy.addXp(s.gold, gold); sys.push(`You gave ${Cozy.full(n)} ${name}${gold ? `. +${G(gold)}` : ''}`);
    let say, done = null; const many = `${Cozy.full(n)} ${small(id)}`;
    if (w.owed) s.quests[who].given += w.owed;
    const left = w.owed ? q.n - s.quests[who].given : 0;
    if (w.owed && q.favor && !w.extra) say = `Thank you for the ${many}!`;
    else if (w.extra && w.owed) say = !gold || gold === w.owed * rate ? `${many}! That's ${Cozy.full(w.extra)} more than I asked for, and you're not charging for them? That's so generous, thank you!` : `${many} for ${G(gold)}! That's ${kind ? 'a really kind price' : 'a fair price'}, thank you.`;
    else if (w.extra) say = gold ? `${many} for ${G(gold)}? ${kind ? "That's a really kind price, thank you!" : 'Thank you!'}` : `${many}, for me? That's so kind of you, thank you!`;
    else say = gold ? `Thank you for the ${many}! Here's ${G(gold)}.${kind ? " That's a really kind price." : ''}` : `${many}, and you don't want any money? You're so kind, thank you!`;
    if (w.owed && left > 0) say += ` Just ${left} more to go.`;
    if (kind) { Cozy.bond.gift(s, who, kind); Cozy.pushEvent(s, `Player gave ${who === 'sal' ? 'Old Sal' : 'Mara'} ${many} as a kindness.`); }
    if (w.owed && left <= 0) { done = finish(s, who, sys); say += ' ' + done.q.thanks; }
    return { kind: 'gave', say, sys, done, happy: true };
  };

  // ---- "15 trout for 5 gold each": the player's own terms, a number of fish and a price together.
  const EACH = "(each|apiece|a ?piece|per (?:fish|trout|perch|one)|a (?:fish|trout|perch)|for each|for every)", COIN = '(?:g|gold|coins?|gp)';
  // Number words as digits, so "fifteen" and "15" mean the same to the rules and to the chat model's checks.
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
  const digits = text => text.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/\ba dozen\b/g, '12').replace(new RegExp(`\\b(${Object.keys(NUM).join('|')})\\b`, 'g'), w => NUM[w]);
  const terms = text => {
    const t = digits(text).replace(new RegExp(`(\\d+ *(?:river |silver )?(?:trouts?|perch|tunas?|fish)?) +(\\d+ *${COIN}? *${EACH})`, 'g'), '$1 for $2'); let m, out = null;
    const flip = new RegExp(`(\\d+)\\s*${COIN}?\\s*${EACH}?\\s*(?:for|if i (?:give|bring|sell) you)\\s+(?:the |my |all )*(\\d+)\\b(?!\\s*${COIN}\\b)`, 'g');
    const usual = new RegExp(`(\\d+)(?!\\s*${COIN}\\b)([^\\d.!]{0,45}?)(?:\\b(?:for|at)\\b|[,@])\\s*(?:just |only |like |about )?(\\d+)\\s*${COIN}?\\s*${EACH}?`, 'g');
    // the last pair wins: "instead of 5 for 10 gold, how about 15 for 5 each"
    while ((m = usual.exec(t))) out = { n: +m[1], price: +m[3], unit: !!m[4] };
    if (!out) while ((m = flip.exec(t))) if (new RegExp(`\\d\\s*${COIN}`).test(m[0]) || m[2]) out = { n: +m[3], price: +m[1], unit: !!m[2] };
    if (!out || !out.n || !out.price) return null;
    if (!out.unit && out.price < out.n) out.unit = true;   // "15 fish for 5 gold" can only mean each
    return { n: out.n, total: out.unit ? out.price * out.n : out.price, each: out.unit ? out.price : 0 };
  };
  // The most they'd pay for n fish: the job's rate for the ones they need, the market price for the rest.
  const ceiling = (s, who, n) => { const q = asked(s, who), m = s.quests[who], owed = Math.min(n, Math.max(0, q.n - m.given)); return owed * Math.max(q.pay, m.n ? 0 : m.pay) + (n > owed ? Cozy.market.value(s, q.item, n - owed) : 0); };
  // Shake on it. With the fish in the bag it's done on the spot; otherwise the job changes to the new terms.
  const strike = (s, who, n, total) => {
    const q = asked(s, who), m = s.quests[who], have = s.stacks[q.item] || 0, was = m.on; accept(s, who);
    if (have >= n) { const out = hand(s, who, q.item, n, total, true); out.say = `Deal! ${out.say}`; return out; }
    m.pay = Math.max(1, Math.round(total / n)); m.n = m.given + n;
    return { kind: 'agree', say: `Deal! ${Cozy.full(n)} ${small(q.item)} at ${G(m.pay)} each, so ${G(m.pay * n)} in all. ${have ? `You have ${have} with you now, so bring` : 'Bring'} them when you have them all, or a few at a time.`, sys: [was ? `New deal: ${n} ${F(q.item).name} at ${G(m.pay)} each` : `Mission started: ${q.title}`], happy: true };
  };

  const FREE = /\b(free|gift|present|no (extra )?(charge|cost|payment|money)|on the house|(don'?t|do not) (need|want) (any )?(money|gold|pay|payment)|keep (the|your) (money|gold)|without charge)\b/;
  const GIVE = /\b(take|have (these|this|some|my|the|\d)|here|give you|giving you|brought|i('ve| have) got|deliver|hand(ing)? (you|over)|for you|these are|donate)\b/;
  const LATER = /\b(will|'ll|gonna|going to|can|could|i'd|let me|happy to|love to)\b[^.!?]*\b(catch|bring|get|find|do|help|try|go|fish|build|place|fix)\b/;
  // One message in. ctx is this chat's short memory ({offer}). `it` is an intent the chat model spotted.
  const named0 = t => Cozy.trade.fishIn(t);
  const respond = (s, who, text, ctx, it = {}) => {
    const t = ' ' + text.toLowerCase().replace(/[’]/g, "'") + ' ', r = Cozy.trade.read(text, null), q = now(s, who), st = status(s, who), m = s.quests[who], open = st === 'new', active = q && !open;
    const free = FREE.test(t) || it.free, yes = (r.yes && !r.hard) || it.accept || /\b(i accept|count me in|of course|absolutely|no problem|i'm in|on it|i'll do it|will do|gladly)\b/.test(t), no = r.no && !free && !/no problem/.test(t);
    const say = (kind, line, more) => ({ kind, say: line, sys: [], ...more });
    if (ctx.offer) { const o = ctx.offer; ctx.offer = null; if (yes && o.job) return strike(s, who, o.n, o.total); if (yes && (s.stacks[o.id] || 0) >= o.n) return hand(s, who, o.id, o.n, o.total); if (no) return say('no', 'No problem, you keep them then.'); }

    // --- a favor is a favor: no price, but it's never forgotten
    if (q?.favor && !/\b(sell|selling|buy)\b/.test(t) && (who === 'sal' || !Cozy.trade.goodIn(t)) && (!named0(t) || named0(t) === q.item) && !free && (r.price || it.price || it.more || /\b(pay|paid|payment|money|gold|reward|what do i get|what's in it)\b/.test(t))) return say('favor', who === 'sal' ? "I can't pay you for this one. It's just a favor between us, but I look after people who look after me." : "There's no money in this one, it's a favor. But I never forget who helped me, and I keep my best things for people I trust.");

    // --- the player's own deal for a bigger bundle, or a cheaper price
    const named = Cozy.trade.fishIn(t), bulk = q?.type === 'give' && !q.favor && (!named || named === q.item) && !free && !Cozy.trade.goodIn(t) && terms(text);
    if (bulk) {
      // "15 trout for 20 gold" would be almost nothing, so it's read as 20 each; that never costs the player.
      if (!bulk.each && bulk.total >= payOf(s, who) && bulk.total < bulk.n * F(q.item).sell * .3) bulk.total *= bulk.n;
      const owed = Math.max(0, asked(s, who).n - m.given), most = ceiling(s, who, bulk.n), have = s.stacks[q.item] || 0;
      if (bulk.n > 1000) return say('offer', "That's more fish than I could ever use! A few hundred would be plenty.");
      if (bulk.n >= owed && bulk.n > owed - (have ? 1 : 0) && (bulk.n > owed || bulk.total <= bulk.n * payOf(s, who))) {
        if (bulk.total <= most) return strike(s, who, bulk.n, bulk.total);
        const each = Math.max(1, Math.floor(most / bulk.n)); ctx.offer = { job: true, id: q.item, n: bulk.n, total: each * bulk.n };
        return say('offer', `I'd love ${Cozy.full(bulk.n)}, but I can't pay that much. I could do ${G(each)} each, so ${G(each * bulk.n)} for all of them. Deal?`);
      }
    }

    // --- handing fish over
    const asks = /\b(give me|how much|how many|what do you|do you (want|need)|which)\b/.test(t), sellish = /\b(sell|selling|buy)\b/.test(t); let id = it.item && F(it.item) ? it.item : Cozy.trade.fishIn(t);
    const want = active && q.type === 'give' ? q.item : null, later = LATER.test(t) && !/\b(here|take|now)\b/.test(t);
    const giving = it.give || (!asks && !later && (free || (GIVE.test(t) && !/\btake (it|that|the) (easy|deal|job)\b|\btake care\b|\btake your time\b/.test(t)) || (sellish && id && id === want)));
    if (giving && (id || want || (open && q.type === 'give' && /\b(these|them|fish|trout|\d+)\b/.test(t) ? (id = q.item) : null)) && !(who === 'mara' && !free && !it.give && (id || want) !== want && !(open && id === q.item && !sellish))) {
      id = id || want; const have = s.stacks[id] || 0, f = F(id);
      let n = it.qty || r.qty, total = it.price || r.price; if (!n && total && !r.unit && !/\b(gold|coins?|g)\b/.test(t)) { n = total; total = 0; }
      if (f.secret) return have ? say('keep', "Oh no, you keep that one! I just wanted to hear about it.") : null;
      if (!have) return say('empty', `You don't have any ${small(id)} with you right now. Come back when you've caught some!`);
      if (open && q.type === 'give' && q.item === id) accept(s, who);
      const owed = worth(s, who, id, Infinity).owed; n = Math.min(have, n || (r.all ? have : sellish ? have : owed || have)); const w = worth(s, who, id, n), short = (it.qty || r.qty || 0) > have ? `You only had ${have}. ` : '';
      if (free) total = /\b(extra|rest|others)\b/.test(t) && w.owed ? w.owed * payOf(s, who) : 0; else if (total) { if (r.unit) total *= n; if (total > w.fair) { ctx.offer = { id, n, total: w.fair }; return say('offer', `I can't pay that much, but I could do ${G(w.fair)} for all ${Cozy.full(n)}. Is that okay?`); } } else total = sellish ? w.fair : undefined;
      const out = hand(s, who, id, n, total); out.say = short + out.say; return out;
    }
    if (!q) return null;

    // --- agreeing on a job
    if (open) {
      const price = it.price || r.price, more = it.more || r.hard || /\b(raise|increase|pay (me )?more|extra)\b/.test(t);
      if ((price || more) && q.pay && !r.side?.startsWith('buy') && !Cozy.trade.goodIn(t) && !(id && id !== q.item) && !sellish) {
        let want2 = price; if (price && q.type === 'give' && !r.unit && price > q.max * 2.5) want2 = Math.ceil(price / q.n); const k = bargain(s, who, want2), p = G(payOf(s, who)) + per(q);
        if (k === 'yes' || (k === 'raise' && price)) { accept(s, who); return say('agree', `${k === 'raise' ? `Okay, ${p}. You've got a deal` : `Great, ${p} it is`}! Thank you for helping me.`, { sys: [`${q.favor ? 'You promised a favor' : 'Mission started'}: ${q.title}`], happy: true }); }
        return say(k, k === 'final' ? `${p} is really the most I can pay. Would you still help me?` : k === 'raise' ? `Sure, I can go up to ${p}. Does that work for you?` : `That's more than I can afford, but I could do ${p}. How does that sound?`);
      }
      if ((yes || (later && !asks)) && !Cozy.trade.goodIn(t) && !sellish) { accept(s, who); return say('agree', `Thank you so much!${q.pay ? ` I'll pay you ${G(payOf(s, who))}${per(q)}.` : ''} ${q.type === 'give' ? `Just bring me the ${small(q.item)} when you have them, even a few at a time.` : 'Come and tell me when it\'s done.'}`, { sys: [`${q.favor ? 'You promised a favor' : 'Mission started'}: ${q.title}`], happy: true }); }
      if (no) return say('no', "That's okay! Just tell me if you change your mind.");
      return null;
    }
    // --- reporting back
    const [a, b] = progress(s, who), report = it.done || /\b(done|finished|complete|completed|ready|it's up|is up|placed|built|rebuilt|fixed|caught|did it|got them|reward|have your reel)\b/.test(t);
    if (report && q.type !== 'give' && a >= b) { const sys = [], done = finish(s, who, sys); return { kind: 'done', say: done.q.thanks, sys, done, happy: true }; }
    if ((report && !asks && !id && a < b) || /\b(how many|how much more|still need|remind|about the (mission|job)|your mission|what was i)\b/.test(t)) return say('status', q.type === 'give' ? `I still need ${b - a} ${small(q.item)}, and I'm paying ${G(payOf(s, who))} each.` : `${goal(q)}${b > 1 ? `, you're at ${a} of ${b}` : ''}. ${a >= b ? 'Looks like you did it!' : "Take your time, there's no rush."}`);
    // changing the price after shaking on it: still open to talk, within the same limits
    const raise = !r.price && /\b(pay (me )?more|more (gold|money|pay)|raise|a bit more|higher)\b/.test(t);
    if (q.pay && (r.price || raise) && !sellish && !named && !r.side?.startsWith('buy') && !Cozy.trade.goodIn(t)) {
      const was = payOf(s, who), k = bargain(s, who, r.price), p = G(payOf(s, who)) + per(q);
      return say(k === 'raise' ? 'agree' : k, k === 'yes' ? (r.price < was ? `You'd do it for less? You're kind, but ${p} is what we agreed and I'm happy to pay it.` : `${p} is what we agreed, so you're all set.`) : k === 'raise' ? `Alright, ${p} it is. You drive a hard bargain!` : k === 'final' ? `${p} is really the most I can pay. I hope that's still okay.` : `That's more than I can manage, but I can stretch to ${p}.`, { happy: k === 'raise' });
    }
    return null;
  };

  // The gray text in the message box, best first. The rest become quick buttons.
  const suggest = (s, who, ctx) => {
    const q = now(s, who), st = status(s, who); if (ctx.offer) return ['Okay, that works for me.', "No thanks, I'll keep them."]; if (!q) return [];
    const pay = payOf(s, who), have = q.item ? s.stacks[q.item] || 0 : 0;
    if (st === 'new') { const m = s.quests[who], ask = pay + Math.max(1, Math.ceil((q.max - q.pay) * .8)), talked = m.pay > 0; return [talked ? `Okay, ${pay} gold${per(q)} works for me.` : q.type === 'give' ? `Yes, I will catch you ${q.n} ${small(q.item)}.` : 'Yes, I can do that for you.', ...(q.pay && m.left > 0 ? [`Could you pay ${ask} gold${per(q)}?`] : []), ...(q.type === 'give' && have ? [`Here, take ${Math.min(have, q.n)} ${small(q.item)}.`] : []), 'Maybe another time, no thanks.']; }
    if (q.type === 'give') { const owed = q.n - s.quests[who].given; return have ? [`Here, take ${Math.min(have, owed)} ${small(q.item)}.`, ...(have > owed ? [`Take ${Math.min(have, owed + 12)} ${small(q.item)}, no extra charge.`] : [])] : [`How many ${small(q.item)} do you still need?`]; }
    return [st === 'ready' ? q.report : 'Can you remind me about the job?'];
  };
  Cozy.quest = { QUESTS, now, payOf, per, offer, newDay, progress, status, goal, terms, digits, accept, bargain, respond, suggest, fresh };
}
