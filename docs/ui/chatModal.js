// Talking to villagers. Every message goes: understand (the game's rules, then the model), act, answer.
{
  const $ = id => document.getElementById(id), busy = { sal: false, mara: false }, drafts = { sal: '', mara: '' }, ctx = { sal: {}, mara: {} };
  let who = 'mara', moodT = 0, mood = 'open', shown = '';
  const S = () => Cozy.state, { full } = Cozy;
  const face = () => { Cozy.chatMood = mood; const src = Cozy.portrait(who, mood); if ($('face').getAttribute('src') !== src) $('face').src = src; };
  const feel = (m, ms = 2600) => { mood = m; clearTimeout(moodT); moodT = setTimeout(() => { mood = 'open'; face(); }, ms); face(); };
  const line = m => { const p = document.createElement('p'); if (m.w !== 'npc') p.className = m.w; p.textContent = m.t; return p; };
  const add = (to, w, t) => { const m = S().npc[to]; m.log = [...m.log, { w, t }].slice(-20); };

  // What the player might say next. The first is the gray text in the box; the rest are quick buttons.
  const ideas = () => {
    const s = S(), c = ctx[who], out = [];
    if (c.deal) out.push(c.deal.side === 'sell' ? 'Can you go a bit higher, please?' : 'Could I get a discount, please?', 'No thanks.');
    else {
      if (who === 'sal' && s.caught.spectral_carp && !s.toldSal) out.push('I caught the pale fish! It was a Spectral Carp.');
      out.push(...Cozy.quest.suggest(s, who, c));
      if (who === 'mara') { const f = Cozy.FISH.filter(x => !x.secret && s.stacks[x.id] > 0).pop(); if (f) out.push(`I'd like to sell all my ${f.name}.`); out.push('What do you sell?'); const g = Cozy.gear.GEAR.find(x => x.cost && !s.gear.own.includes(x.id) && x.level <= Cozy.levelForXp(s.xp)); if (g) out.push(`How much ${/s$/.test(g.name) ? 'are' : 'is'} the ${g.name}?`); }
      out.push('Do you have any fishing tips?');
    }
    return [...new Set(out)];
  };
  const tick = () => {
    const s = S(), q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who), m = s.npc[who], deal = ctx[who].deal; aiBar(); { const p = $('log').lastElementChild; if (p?.className === 'wait' && Cozy.ai.saved && (Cozy.ai.state === 'loading') !== !p.firstElementChild) p.replaceWith(thinking()); else if (p?.className === 'wait' && Cozy.ai.state === 'loading' && Cozy.ai.saved) p.textContent = thinking().textContent; }
    $('mode').textContent = `${Cozy.bond.title(s, who)}. Friendship ${m.friendship}/10`; $('trust').style.width = Math.round((m.friendship + Cozy.bond.next(s, who) * (m.friendship < 10)) * 10) + '%'; $('job').hidden = !q || st === 'new';
    if (q && st !== 'new') { const [a, b] = Cozy.quest.progress(s, who), pay = Cozy.quest.payOf(s, who); $('job').textContent = `${Cozy.quest.goal(q)}${b > 1 ? `: ${a}/${b}` : ''}${pay ? `. ${full(pay)} gold${Cozy.quest.per(q)}` : ''}`; }
    $('deal').hidden = !deal;
    if (deal) { const g = deal.side === 'buy' && Cozy.trade.good(deal.item), pic = g ? (g.kind === 'rod' ? 'rod_' : '') + deal.item : deal.lines[0].id, diff = deal.ask - deal.list; if ($('dpic').dataset.k !== pic) { $('dpic').dataset.k = pic; $('dpic').innerHTML = Cozy.icon(pic); } $('dname').textContent = `${g ? 'Buy' : 'Sell'} ${Cozy.trade.label(deal)}`; $('dprice').textContent = `${full(deal.ask)} gold` + (diff ? ` (${diff > 0 ? '+' : ''}${full(diff)})` : ''); $('dmore').textContent = g ? 'Ask less' : 'Ask more'; $('dmore').disabled = deal.left <= 0 || busy[who]; $('dyes').disabled = busy[who] || (!!g && s.gold < deal.ask); }
    const [ghost, ...c] = ideas(), key = [ghost, ...c].join('|'); $('tip').hidden = s.npc.sal.talks + s.npc.mara.talks >= 3;
    if (key !== shown) { shown = key; $('msg').placeholder = ghost; $('chips').replaceChildren(...c.map(t => { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', () => send(t, true)); return b; })); $('chips').scrollLeft = 0; }
  };
  // The one-time download of the on-device model, offered inside the chat.
  const aiBar = () => {
    const a = Cozy.ai, on = ['offer', 'loading', 'failed'].includes(a.state); $('ai').hidden = !on; if (!on) return; const mb = a.size >= 1e9 ? (a.size / 1e9).toFixed(1) + ' GB' : Math.round(a.size / 1e6) + ' MB';
    $('aitext').textContent = a.state === 'offer' ? `Make chats smarter with a free one-time download (${mb}, Wi-Fi is best). It stays on this device and works offline.` : a.state === 'failed' ? "The download didn't finish, or this device couldn't run it. Basic chat still works." : a.saved ? (a.warm ? 'Waking up, almost there' : `Waking up: ${Math.floor(a.pct)}%`) : a.warm ? 'Almost ready' : `Downloading: ${Math.floor(a.pct)}% of ${mb}. You can keep playing.`;
    $('aigo').hidden = a.state === 'loading'; $('aigo').textContent = a.state === 'failed' ? 'Try again' : 'Download'; $('aibar').hidden = a.state !== 'loading'; $('aibar').firstElementChild.style.width = (a.warm ? 100 : a.pct) + '%';
  };
  // Shown while a villager works on an answer: three moving dots, or how far along a model is that's still waking up.
  const thinking = () => { const p = line({ w: 'npc', t: '' }), a = Cozy.ai; p.className = 'wait'; if (a.state === 'loading' && a.saved) p.textContent = a.warm ? 'Waking up, almost there' : `Waking up, ${Math.floor(a.pct)}%`; else p.append(...[0, 1, 2].map(() => document.createElement('i'))); return p; };
  const draw = () => {
    const log = $('log'); log.replaceChildren(...S().npc[who].log.map(line)); if (busy[who]) log.append(thinking());
    $('cname').textContent = Cozy.NPC[who].name; $('frame').className = who; $('browse').hidden = who === 'sal' && !S().up.ship; $('browse').textContent = who === 'sal' ? 'Set Sail' : 'Goods'; $('send').disabled = busy[who]; face(); tick(); log.scrollTop = log.scrollHeight;
  };
  const moodOf = r => !r ? 'talk' : r.happy ? 'happy' : ({ silly: 'wow', final: 'sad', nofish: 'sad', poor: 'sad', empty: 'sad' })[r.kind] || 'talk';
  // Shows what the game just did, before the villager says anything about it.
  const effects = (to, r) => { if (!r) return; r.sys.forEach(t => add(to, 'sys', t)); if (r.sys.length) { Cozy.audio.play(r.done ? 'hot' : 'buy'); Cozy.scene.syncProps(); Cozy.save(S()); Cozy.hud.draw(); } if (r.done?.up) Cozy.celebrate(r.done.from, r.done.level); };
  // After a finished job, the villager mentions the next one.
  // Trust gained, presents and private offers, said in the villager's own words.
  const news = to => { const list = Cozy.bond.news(S(), to); for (const x of list) add(to, x.w, x.t); if (list.length) { Cozy.audio.play(list.length > 1 ? 'hot' : 'bonus'); Cozy.save(S()); Cozy.hud.draw(); if (to === who) feel('happy', 3200); } return list.length; };
  const next = (to, r) => { if (r?.done && Cozy.quest.status(S(), to) === 'new') add(to, 'npc', Cozy.quest.offer(S(), to)); };

  // `known` marks our own suggested lines, whose meaning needs no working out.
  const send = async (text, known) => {
    const s = S(), to = who, m = s.npc[to], c = ctx[to]; if (busy[to]) return;
    add(to, 'me', text); m.talks++; if (m.talks % 4 === 0) Cozy.bond.chat(s, to); busy[to] = true; draw();
    const heard = Cozy.hearPlayer(s, to, text);
    // An amount and a price in words the rules can't pair up: let the model work out which is which before anything happens.
    const tricky = !known && (Cozy.brainLive() || (Cozy.ai.state === 'loading' && Cozy.ai.saved)) && (Cozy.quest.digits(text).match(/\d+/g) || []).length > 1 && !Cozy.quest.terms(text); let did = null;
    if (tricky && await Cozy.ai.whenReady()) { const acts = await Cozy.understand(to, text, c); if (S() !== s) { busy[to] = false; return; } did = Cozy.actions.perform(s, to, acts, c); }
    did ||= Cozy.actions.run(s, to, text, c);
    if (!did && !known && !tricky) { const acts = await Cozy.understand(to, text, c); if (S() !== s) { busy[to] = false; return; } did = Cozy.actions.perform(s, to, acts, c); }
    effects(to, did); if (Cozy.chatWith === to) draw();
    // Anything the game decided is said word for word, so numbers are always right. Free talk goes to the model.
    const r = did ? { reply: did.say, note: '' } : await Cozy.ask(to, text, t => { if (to === who && busy[to]) { const p = $('log').lastElementChild; if (p) { p.className = ''; p.textContent = t; $('log').scrollTop = $('log').scrollHeight; } feel('talk'); } }); busy[to] = false; if (S() !== s) return;
    add(to, 'npc', r.reply); if (!did && Cozy.brainLive()) Cozy.ai.said(to, m.log[m.log.length - 1]); news(to); next(to, did); if (r.note && !m.notes.includes(r.note)) m.notes = [...m.notes, r.note].slice(-5);
    Cozy.audio.play('talk'); Cozy.save(s); Cozy.emit('chat', { heard }); if (to === who) { feel(moodOf(did)); if (Cozy.chatWith) draw(); }
  };
  // The two buttons on an offer answer at once, without waiting for a reply.
  const quick = (mine, text) => { if (!ctx.mara.deal || busy.mara) return; add('mara', 'me', mine); const r = Cozy.actions.run(S(), 'mara', text, ctx.mara); effects('mara', r); if (r) { add('mara', 'npc', r.say); feel(moodOf(r)); news('mara'); } Cozy.audio.play('talk'); draw(); };
  Cozy.chat = {
    draw, tick,
    open(id) {
      if (who !== id) { drafts[who] = $('msg').value; $('msg').value = drafts[id]; } who = id; Cozy.chatWith = id; shown = ''; const s = S(), m = s.npc[id];
      if (!m.log.length) add(id, 'npc', Cozy.helloLine(id)); news(id); const ask = Cozy.quest.status(s, id) === 'new' ? Cozy.quest.offer(s, id) : ''; if (ask && !m.log.slice(-4).some(x => x.t === ask)) add(id, 'npc', ask);
      feel('happy', 1800); draw();
    },
    leave() { Cozy.chatWith = null; for (const k in ctx) ctx[k] = {}; },
    init() {
      const go = () => { const typed = $('msg').value.trim(), t = typed || $('msg').placeholder; if (!t || busy[who]) return; $('msg').value = ''; send(t, !typed); };
      $('say').addEventListener('submit', e => { e.preventDefault(); go(); }); $('msg').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); } });
      $('aigo').addEventListener('click', () => Cozy.ai.start()); $('leave').addEventListener('click', () => Cozy.show(null)); $('browse').addEventListener('click', () => Cozy.show(who === 'sal' ? 'sail' : 'shop'));
      $('dyes').addEventListener('click', () => quick('Deal!', 'yes, deal'));
      $('dmore').addEventListener('click', () => { const d = ctx.mara.deal; if (d) { const p = Cozy.trade.nudge(d); quick(`How about ${full(p)} gold?`, `how about ${p} gold?`); } });
    },
  };
}
