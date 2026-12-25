// Who the villagers are, the prompt built for the chat model, and plain scripted lines for when no model is available.
{
  const NPC = {
    sal: { name: 'Old Sal', role: 'Retired fisherman', self: 'A friendly retired fisherman in his seventies. Kind, relaxed and encouraging. He loves helping new anglers and enjoys company.', hello: ["Hi there! Good to see you. How's the fishing going?", "Hey, welcome! Pull up a spot, there's plenty of room."], tips: ["When you see a ring on the water, tap it. Your odds are twice as good.", "New fish slip away a lot at first. Keep at it and they'll stop getting away, then you'll pull up several at once.", "A better rod really helps. You can make one at the workbench."] },
    mara: { name: 'Mara', role: 'Shopkeeper', self: 'A warm, cheerful shopkeeper in her forties. Practical, generous and good at her job. She enjoys a friendly bit of haggling.', hello: ["Hi! Welcome to the stall. Buying or selling today?", "Good to see you! Did you catch anything I can buy?"], tips: ["You can always try to talk me into a better price.", "If you're saving up, make the Copper Rod at the workbench first. You'll bring in more fish with every catch.", "I buy every kind of fish, but when I have piles of one kind the price drops. Bring me a mix, or wait a while."] },
  };
  const pick = a => a[Math.floor(Math.random() * a.length)], other = who => who === 'sal' ? 'Mara' : 'Old Sal';
  // Everything the small on-device model needs, in short plain lines. It does best with little to read.
  const facts = (s, who) => {
    const m = s.npc[who], e = Cozy.env(s), q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who), f = [`It is ${e.midnight ? 'around midnight' : e.night ? 'night' : e.hour < 12 ? 'morning' : 'afternoon'} and ${e.rain ? 'raining' : 'clear'}.`, `The player's fishing level is ${Cozy.levelForXp(s.xp)}.`];
    if (!q) f.push('The player has done every job you had. You are very thankful.'); else { const [a, b] = Cozy.quest.progress(s, who), pay = q.pay ? ` You pay ${Cozy.quest.payOf(s, who)} gold${Cozy.quest.per(q)}.` : ''; f.push(st === 'new' ? `You would like to ask the player for help: "${q.ask}"${pay} They have not agreed yet.` : `The player is helping you: ${Cozy.quest.goal(q)}${b > 1 ? `, ${a} of ${b} so far` : ''}.${pay}`, `Why it matters to you: ${q.why}`); }
    if (m.goodwill >= 30) f.push('The player gave you extra fish as a present. You are grateful.'); if (s.placed.length) f.push(`Nearby the player placed: ${[...new Set(s.placed.map(p => Cozy.PROPS.find(x => x.id === p.item_id).name))].join(', ')}.`);
    { const g = Cozy.FISH.filter(x => s.market[x.id] && Cozy.market.glut(s, x.id) === 'lots').slice(-2).map(x => x.name); if (g.length) f.push(`The market is full of ${g.join(' and ')}, so the price is low for now.`); }
    if (m.notes.length) f.push(`You remember: ${m.notes.join(' ')}`); if (s.events.length) f.push(`Lately: ${s.events.slice(-2).join(' ')}`); f.push(who === 'mara' ? 'You buy any fish and sell props and gear. Rods are made at the workbench. Sal is a retired fisherman who sits on the dock.' : 'Mara runs the shop, where fish and gear are bought and sold.'); f.push(...NPC[who].tips.map(t => `You know: ${t}`));
    return f;
  };
  const chatMessages = (s, who, text) => {
    const past = s.npc[who].log.slice(-7, -1).filter(m => m.w !== 'sys').map(m => ({ role: m.w === 'me' ? 'user' : 'assistant', content: m.t })); while (past[0]?.role === 'assistant') past.shift();
    const turns = []; for (const m of past) { const l = turns[turns.length - 1]; if (l?.role === m.role) l.content += ' ' + m.content; else turns.push({ ...m }); } if (turns[turns.length - 1]?.role === 'user') turns.pop();
    return [{ role: 'system', content: `You are ${NPC[who].name}, a character in a cozy fishing game. ${NPC[who].self}\n\nWhat is true right now:\n- ${facts(s, who).join('\n- ')}\n\nTalk like a normal, kind person. Answer what the player said, in one or two short sentences. Use simple words. No emoji, no actions, no riddles. Never offer gold, items or new prices. Always stay ${NPC[who].name}.` }, ...turns, { role: 'user', content: text }];
  };
  const intentMessages = (s, who, text, ctx) => {
    const q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who), say = o => JSON.stringify({ action: 'none', item: '', qty: 0, price: 0, each: false, free: false, ...o });
    // Only what could be meant here, because every extra word makes a phone slower to answer.
    const items = [...new Set([...Cozy.FISH.filter(f => !f.secret && (s.stacks[f.id] > 0 || f.id === q?.item || f.id === 'river_trout')).map(f => f.id), ...(who === 'mara' ? Cozy.trade.GOODS.filter(g => g.word.test(text.toLowerCase())).map(g => g.id) : [])])];
    return [{ role: 'system', content: `Decide what a player in a fishing game wants. Answer with one line of JSON only.
Actions: accept_job, decline, ask_more_pay, give_fish, sell_fish, buy_item, haggle, accept_offer, report_done, ask_job_status, ask_what_you_sell, none.
qty is how many the player means. price is the gold they name; each is true when it's per fish, false for the whole lot. Leave them 0 if not said.
Items: ${items.join(', ')}.
Situation: ${st === 'new' ? `${NPC[who].name} asked: ${q.ask}` : q ? `The player is already doing a job: ${Cozy.quest.goal(q)}.` : 'No job.'}${ctx.deal ? ` An offer is open: ${Cozy.trade.label(ctx.deal)} for ${ctx.deal.ask} gold.` : ''}` },
      { role: 'user', content: 'yeah alright i can grab those for ya' }, { role: 'assistant', content: say({ action: 'accept_job' }) },
      { role: 'user', content: 'here u go 4 trouts, dont worry about paying' }, { role: 'assistant', content: say({ action: 'give_fish', item: 'river_trout', qty: 4, free: true }) },
      { role: 'user', content: 'id do 12 of em if u gimme 6 a pop' }, { role: 'assistant', content: say({ action: 'give_fish', item: q?.type === 'give' ? q.item : 'river_trout', qty: 12, price: 6, each: true }) },
      { role: 'user', content: 'nice day today' }, { role: 'assistant', content: say({}) },
      { role: 'user', content: text }];
  };

  // Simple fact spotting, used with the scripted lines.
  const spotNote = t => {
    let m = t.match(/\b(?:my name is|my name's|call me)\s+([A-Za-z][\w'-]{0,18})/i); if (m) return `Player is called ${m[1]}.`;
    m = t.match(/\bI (?:really |just )?(love|like|hate|dislike|prefer|enjoy)\s+([^.!?,]{2,40})/i); return m ? `Player ${m[1].toLowerCase()}s ${m[2].trim()}.` : '';
  };
  const asYou = n => { let m = n.match(/^Player is called (.+)\.$/); if (m) return `your name is ${m[1]}`; m = n.match(/^Player (\w+?)s (.+)\.$/); return m ? `you ${m[1]} ${m[2]}` : n.replace(/^Player/, 'you').replace(/\.$/, ''); };
  const fallback = (s, who, text) => {
    const t = text.toLowerCase(), m = s.npc[who], q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who), note = spotNote(text), say = reply => ({ reply, note }), name = m.notes.map(n => n.match(/^Player is called (.+)\.$/)?.[1]).filter(Boolean).pop();
    if (/my name|call me/.test(t) && note) return say(`Nice to meet you, ${note.match(/called (.+)\.$/)[1]}! I'm ${NPC[who].name}.`);
    if (note) return say("Oh, that's good to know. I'll remember that!");
    if (who === 'sal' && /\b(ship|boat|sail|sea|voyage)\b/.test(t)) return say(s.up.ship ? "She's ready when you are! Press Set Sail and pick where to go." : "She's been on the bottom for years. If you can repair her at the workbench, I'll take you out to sea.");
    if (/remember|know about me|who am i/.test(t)) return say(m.notes.length ? `Of course! I remember that ${asYou(m.notes[m.notes.length - 1])}.` : "We've only just met, so tell me a bit about yourself!");
    if (who === 'sal' && s.toldSal && /carp|spectral|ghost|pale/.test(t)) return say(s.reel ? "I still can't believe you caught it. Well done!" : Cozy.lanternNearDock(s) ? "You caught it? That's amazing! I have something I want you to have." : "You caught it? That's amazing! Put a lantern by the dock so I can see it properly, and I'll give you something special.");
    if (/mission|quest|job|help you|need help|anything i can do|task|work|need anything/.test(t)) return say(!q ? "You've already done everything I needed. Thank you so much!" : st === 'new' ? Cozy.quest.offer(s, who) : `You're already helping me: ${Cozy.quest.goal(q).toLowerCase()}. Take your time!`);
    if (/tip|advice|how do i|how to|better at|help me|what should i/.test(t)) return say(pick(NPC[who].tips));
    if (/how are you|how's it going|how are things|what's up/.test(t)) return say(who === 'sal' ? "I'm doing well, thanks for asking! It's nice to have company out here. How about you?" : "I'm good, thank you! Busy day, but I like it that way. How are you?");
    if (/thank/.test(t)) return say("You're very welcome!");
    if (/\b(bye|goodbye|see you|later)\b/.test(t)) return say(`See you soon${name ? ', ' + name : ''}! Take care.`);
    if (/\b(hi|hello|hey|good (morning|evening|afternoon))\b/.test(t)) return say(`Hi${name ? ' ' + name : ''}! ` + (st === 'new' ? "I'm glad you're here. I could use a hand with something, if you have time." : 'Good to see you again.'));
    if (/who are you|about you|your story|yourself/.test(t)) return say(who === 'sal' ? "I'm Sal. I fished here for most of my life. My knees are bad now, so I sit here and help new people learn." : "I'm Mara. I run this stall, and I buy fish from everyone who fishes on this river.");
    if (/\b(sal|mara)\b/.test(t)) return say(who === 'sal' ? "Mara's great. She pays a fair price, and she'll go higher if you ask nicely." : "Sal is a sweetheart. Ask him for fishing tips, he knows this river really well.");
    if (who === 'sal' && /\b(sell|buy|price|shop|rod)\b/.test(t)) return say("Mara handles all of that at her stall, just up the path.");
    return say(st === 'new' ? `That's nice! By the way, could you help me with something? ${Cozy.quest.offer(s, who)}` : st === 'ready' ? (q.type === 'give' ? `By the way, did you bring the fish? You can just hand them to me.` : 'By the way, how did that job go?') : pick(["I see! Tell me more.", "That makes sense. What are you planning to do next?", "Nice! How's the fishing going today?"]));
  };
  Object.assign(Cozy, { NPC, chatMessages, intentMessages, fallback, helloLine: who => pick(NPC[who].hello) });
}
