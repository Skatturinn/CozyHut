// The middle step of a conversation: understood intents in, real changes out.
// An intent becomes a short plain sentence for the tested rules in quests.js and haggle.js, so the
// chat model can only ask for things those rules allow. It never sets a price or moves an item itself.
{
  const ACTIONS = ['accept_job', 'decline', 'ask_more_pay', 'give_fish', 'sell_fish', 'buy_item', 'haggle', 'accept_offer', 'report_done', 'ask_job_status', 'ask_what_you_sell'];
  const num = x => Number.isFinite(x) && x > 0 ? Math.min(1e12, Math.floor(x)) : 0;
  const plain = (a, deal) => {
    a = { ...a, price_is_each: a.each === true || a.price_is_each === true };
    const f = Cozy.FISH.find(x => x.id === a.item), g = Cozy.trade.GOODS.find(x => x.id === a.item), q = a.all === true ? 'all my' : num(a.qty) || '', p = num(a.price), price = p ? (a.price_is_each ? ` at ${p} gold each` : ` for ${p} gold`) : '';
    switch (a.action) {
      case 'accept_job': return 'I accept';
      case 'decline': return 'no thanks';
      case 'ask_more_pay': return p ? `could you pay ${p} gold${a.price_is_each ? ' each' : ''}?` : 'could you pay more?';
      case 'give_fish': return `take ${q} ${f ? f.name.toLowerCase() : 'fish'}${a.free === true ? ', no extra charge' : price}`;
      case 'sell_fish': return f ? `sell ${q} ${f.name.toLowerCase()}${price}` : `sell all my fish${price}`;
      case 'buy_item': return g ? `buy ${num(a.qty) || ''} ${Cozy.trade.good(g.id).name.toLowerCase()}${price}` : 'what do you sell?';
      case 'haggle': return p ? `how about ${p} gold${a.price_is_each ? ' each' : ''}?` : deal?.side === 'buy' ? 'any discount?' : 'can you go higher?';
      case 'accept_offer': return 'yes, deal';
      case 'report_done': return 'it is done';
      case 'ask_job_status': return 'how many do you still need?';
      case 'ask_what_you_sell': return 'what do you sell?';
    }
    return '';
  };
  // Runs one plain sentence through the rules. ctx is this chat's short memory: {offer, deal}.
  const run = (s, who, text, ctx) => {
    const job = () => Cozy.quest.respond(s, who, text, ctx);
    const trade = () => { if (who !== 'mara') return null; const r = Cozy.trade.respond(s, text, ctx.deal); if (!r) return null; ctx.deal = r.deal; const d = r.done; return { kind: r.kind, say: r.say, sys: d ? [d.side === 'sell' ? `You sold ${Cozy.trade.label(d)}. +${Cozy.full(d.ask)} gold` : `${Cozy.trade.label(d)} is yours. -${Cozy.full(d.ask)} gold`] : [], happy: r.kind === 'done', traded: !!d }; };
    return ctx.deal && !/^\s*(here|take)\b/i.test(text) ? trade() || job() : job() || trade();
  };
  // Several actions can sit in one message ("I'll do it, and here are 3 trout").
  const perform = (s, who, list, ctx) => {
    const out = []; for (const a of list.slice(0, 3)) { const t = ACTIONS.includes(a?.action) ? plain(a, ctx.deal) : ''; if (!t) continue; const r = run(s, who, t, ctx); if (r) out.push(r); }
    return out.length ? { say: out.filter((r, i) => !(r.kind === 'agree' && out[i + 1]?.kind === 'gave')).map(r => r.say).join(' '), sys: out.flatMap(r => r.sys), kind: out[out.length - 1].kind, happy: out.some(r => r.happy), done: out.map(r => r.done).find(Boolean), traded: out.some(r => r.traded) } : null;
  };
  Cozy.actions = { ACTIONS, plain, run, perform };
}
