// Who the villagers are, the prompt built for the chat model, and plain scripted lines for when no model is available.
{
  const NPC = {
    sal: { name: 'Old Sal', role: 'Retired fisherman', self: 'A friendly retired fisherman in his seventies. Kind, relaxed and encouraging. He loves helping new anglers and enjoys company.', hello: ["Hi there! Good to see you. How's the fishing going?", "Hey, welcome! Pull up a spot, there's plenty of room."], tips: ["When you see a ring on the water, tap it. Your odds are twice as good.", "New fish slip away a lot at first. Keep at it and they'll stop getting away, then you'll pull up several at once.", "A better rod really helps. You can make one at the workbench."] },
    mara: { name: 'Mara', role: 'Shopkeeper', self: 'A warm, cheerful shopkeeper in her forties. Practical, generous and good at her job. She enjoys a friendly bit of haggling.', hello: ["Hi! Welcome to the stall. Buying or selling today?", "Good to see you! Did you catch anything I can buy?"], tips: ["I remember who helps me out, and I keep my best things for people I trust.", "If you're saving up, make the Copper Rod at the workbench first. You'll bring in more fish with every catch.", "I buy every kind of fish, but when I have piles of one kind the price drops. Bring me a mix, or wait a while."] },
  };
  const pick = a => a[Math.floor(Math.random() * a.length)], other = who => who === 'sal' ? 'Mara' : 'Old Sal';
  // What the on-device model reads comes in two parts. The head never changes, so it's read once and kept.
  // Everything that does change goes in a short note in front of the player's words.
  const personaHead = who => `You are ${NPC[who].name}, a character in a cozy fishing game. ${NPC[who].self} ${who === 'mara' ? 'You run the stall. You buy any fish and sell props, potions and gear. Rods are made at the workbench. Old Sal is a retired fisherman who sits on the dock.' : 'You sit on the dock. Mara runs the stall up the path, where fish and gear are bought and sold. Rods are made at the workbench.'}
Things you know: ${NPC[who].tips.join(' ')}
Talk like a normal, kind person having a real conversation. Answer what the player actually said, in one or two short sentences, and sometimes ask something back. Use simple words. No emoji, no actions, no riddles. Notes in [brackets] are facts for you, so never read them out. If the player talks about pay or a deal, stick to the amounts in the notes and never promise other gold or items. Always stay ${NPC[who].name}.`;
  // `news` is what was said and done since the model last spoke, because deals are settled by the game's own rules.
  const chatTurn = (s, who, text, news = []) => {
    const m = s.npc[who], e = Cozy.env(s), q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who), f = [`${e.midnight ? 'midnight' : e.night ? 'night' : e.hour < 12 ? 'morning' : 'afternoon'}, ${e.rain ? 'raining' : 'clear'}`, `player's fishing level ${Cozy.levelForXp(s.xp)}`, `to you the player is: ${Cozy.bond.title(s, who).toLowerCase()}`];
    if (!q) f.push('the player has done every job you had'); else { const [a, b] = Cozy.quest.progress(s, who), pay = q.favor ? ', a favor without pay, you remember who helps you' : q.pay ? `, you pay ${Cozy.quest.payOf(s, who)} gold${Cozy.quest.per(q)}` : ''; f.push(st === 'new' ? `you want to ask for help: "${q.ask}"${pay}, not agreed yet` : `agreed job: ${Cozy.quest.goal(q)}${b > 1 ? `, ${a} of ${b} done` : st === 'ready' ? ', done' : ', not done yet'}${pay}`, `why: ${q.why}`); }
    if (Object.values(m.given).some(Boolean) && m.friendship >= 2) f.push('the player has given you fish before'); if (m.notes.length) f.push(m.notes.slice(-3).join(' '));
    { const g = Cozy.FISH.filter(x => s.market[x.id] && Cozy.market.glut(s, x.id) === 'lots').slice(-2).map(x => x.name); if (g.length) f.push(`the market is full of ${g.join(' and ')}, so the price is low for now`); }
    return `[${f.join('; ')}]${news.length ? `\n[Just now:\n${news.slice(-6).map(x => `${x.w === 'me' ? 'Player' : x.w === 'npc' ? 'You' : 'Result'}: ${x.t}`).join('\n')}]` : ''}\n${text}`;
  };
  // Working out what the player wants. Also a head that's read once, then one short line per message.
  const say = o => JSON.stringify({ action: 'none', item: '', qty: 0, price: 0, each: false, free: false, ...o });
  const readerHead = () => `Decide what a player in a fishing game wants. Answer with one line of JSON only.
Actions: accept_job, decline, ask_more_pay, give_fish, sell_fish, buy_item, haggle, accept_offer, report_done, ask_job_status, ask_what_you_sell, none.
qty is how many the player means. price is the gold they name; each is true when it's per fish, false for the whole lot. Leave them 0 if not said.
Items: ${[...Cozy.FISH, ...Cozy.trade.GOODS].map(x => x.id).join(', ')}.
Examples:
yeah alright i can grab those for ya => ${say({ action: 'accept_job' })}
here u go 4 trouts, dont worry about paying => ${say({ action: 'give_fish', item: 'river_trout', qty: 4, free: true })}
id do 12 of em if u gimme 6 a pop => ${say({ action: 'give_fish', item: 'river_trout', qty: 12, price: 6, each: true })}
hmm make it 90 and im in => ${say({ action: 'ask_more_pay', price: 90 })}
nice day today => ${say({})}`;
  const readerTurn = (s, who, text, ctx) => { const q = Cozy.quest.now(s, who), st = Cozy.quest.status(s, who); return `Situation: ${st === 'new' ? `${NPC[who].name} asked: ${q.ask}` : q ? `the player agreed to a job: ${Cozy.quest.goal(q)}.` : 'no job.'}${q?.item ? ` "em" and "them" mean ${q.item}.` : ''}${ctx.deal ? ` An offer is open: ${Cozy.trade.label(ctx.deal)} for ${ctx.deal.ask} gold.` : ''}\nPlayer: ${text}`; };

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
  Object.assign(Cozy, { NPC, personaHead, chatTurn, readerHead, readerTurn, fallback, helloLine: who => pick(NPC[who].hello) });
}
