// HUD, panels and the tester bar. Reads the state and calls core actions; no game math here.
{
  const $ = id => document.getElementById(id), { short, full } = Cozy, icon = k => Cozy.icon(k);
  let picked = '', slot = 'hat', skill = '', tab = 'rods', heroKey = '', heroSrc = '', open = null, toastT = 0, sureT = 0;
  const S = () => Cozy.state;
  const toast = (t, ms = 2600) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); e.style.bottom = (Cozy.coverBottom || 130) + 6 + 'px'; clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };
  Cozy.toast = toast;
  const item = (pic, name, note, btn = '', cls = '') => `<div class="it ${cls}">${icon(pic)}<div><b>${name}</b><small>${note}</small></div><div class="acts">${btn}</div></div>`;
  const btn = (label, act, arg = '', off = false, cls = '') => `<button class="go ${cls}" data-act="${act}" data-arg="${arg}" ${off ? 'disabled' : ''}>${label}</button>`;

  const rodNote = r => `${r.mult}x fish per cast`;
  // "Level 2.1 x Rod 2 = 4.2 fish per cast", from the same numbers the catch uses.
  const dec = n => n >= 100 ? full(n) : String(Math.round(n * 100) / 100), sumUp = m => `${m.parts.map(([k, v]) => `${k} <strong>${dec(v)}</strong>`).join(' x ')} = <strong>${dec(m.qty)}</strong> fish when you land one`, odds = m => `${Math.floor(m.chance * 100 + 1e-6)}% chance (${times(m)})`, times = m => (short(m.low) === short(m.high) || m.low > 99 ? short(m.low) : `${short(m.low)}-${short(m.high)}`) + 'x';
  // What something costs, with anything you're short of marked.
  const price = o => { const s = S(); return [`<span class="${s.gold >= o.cost ? '' : 'lack'}">${full(o.cost)} gold</span>`, ...Object.entries(o.need).map(([id, n]) => { const have = s.stacks[id] || 0; return `<span class="${have >= n ? '' : 'lack'}">${n} ${Cozy.FISH.find(f => f.id === id).name} (${short(Math.min(have, 9999))})</span>`; })].join(', '); };

  // Tester only: try each chat model and see how quickly it answers.
  const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const brains = () => {
    const a = Cozy.ai, d = a.dtype || 'q4f16', gb = m => m[d] >= 1e9 ? (m[d] / 1e9).toFixed(1) + ' GB' : Math.round(m[d] / 1e6) + ' MB', live = ['loading', 'ready'].includes(a.state), name = a.MODELS[a.key]?.name;
    const say = a.state === 'preview' ? 'Chat models only work on the GitHub page. Here, chat uses the scripted lines.' : a.state === 'unsupported' ? "This browser can't run chat models. Try Chrome." : a.state === 'loading' ? `${name}: ${a.warm ? 'almost ready' : `loading, ${Math.floor(a.pct)}%`}` : a.state === 'failed' ? `${name} didn't load. ${a.why}` : a.state === 'ready' ? `${name} is answering. It was ready in ${Math.round(a.took / 1000)}s${a.dtype === 'q4' ? ' (slower mode, this device lacks a graphics feature)' : ''}.${a.last?.slow ? ' The last reply never came.' : a.last ? ` Last reply: started after ${(a.last.first / 1000).toFixed(1)}s, done in ${(a.last.total / 1000).toFixed(1)}s, ${a.last.words} words, ${a.last.read} read.` : ' Talk to Sal or Mara to try it.'}` : 'Using the scripted lines. Each model downloads once, so use Wi-Fi.';
    return `<h3>Chat model</h3><p>${esc(say)}</p>` + (a.dtype ? `<div class="btns">${btn('Scripted', 'brain', '', !live && a.state !== 'failed', 'alt')}${Object.entries(a.MODELS).filter(([, m]) => !(m.big && a.phone)).map(([k, m]) => btn(`${m.name}, ${gb(m)}`, 'brain', k, live && a.key === k, 'alt')).join('')}${btn('Delete downloads', 'wipe', '', false, 'alt')}</div>` : '');
  };
  // What the whole pile sells for, per fish, next to the usual price when the market is full of them.
  const pays = (s, f) => { const n = s.stacks[f.id] || 1, each = Cozy.market.value(s, f.id, n) / n, low = each < f.sell * .95; return `${each < 100 && low ? +each.toFixed(1) : full(Math.round(each))} gold each${low ? `, usually ${full(f.sell)}` : ''}`; };
  const big = n => n >= 1e9 ? short(n) : full(n), secs = ms => (ms / 1000).toFixed(1) + 's', clock = ms => { const t = Math.ceil(ms / 1000); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; }, plus = x => `+${Math.round(x * 100)}%`;
  const potionNote = p => `${plus(p.speed)} cast speed for ${p.mins} minutes`, drinkBtn = p => btn('Drink', 'drink', p.id, false, 'alt');
  // What the skills screen knows about each skill. Only Fishing can be trained in this demo.
  const SKILLS = [['fishing', 'Fishing', 'river_trout'], ['woodcutting', 'Woodcutting', 'axe', 'Chop logs to improve the town and its buildings.'], ['mining', 'Mining', 'pickaxe', 'Dig up stone and ore for building and gear.'], ['farming', 'Farming', 'sprout', 'Grow crops that change with the seasons.'], ['cooking', 'Cooking', 'pot', 'Turn your catches and crops into meals.'], ['crafting', 'Crafting', 'hammer', 'Make useful things from what you gather.']];
  const levelOf = id => id === 'fishing' ? Cozy.levelForXp(S().xp) : 1;
  const top = (id, name, pic, bar, note) => `<div class="skill">${icon(pic)}<div><b>${name} <span>Level ${full(levelOf(id))}</span></b><span class="bar"><i style="width:${bar}%"></i></span><small>${note}</small></div></div>`;
  const detail = id => {
    const [, name, pic, about] = SKILLS.find(x => x[0] === id); if (id !== 'fishing') return top(id, name, pic, 0, 'Not in this demo yet') + `<p class="soon">${about}</p>`;
    const s = S(), l = Cozy.levelForXp(s.xp), a = Cozy.xpForLevel(l), b = Cozy.xpForLevel(l + 1), max = l >= Cozy.MAX_LEVEL, need = b - s.xp, e = Cozy.env(s), best = Cozy.bestFish(s, e, Cozy.session.pool), math = Cozy.catchMath(s, best, false);
    const each = f => Math.floor(f.xp * (1 + Cozy.gear.bonus(s).xp)), stat = (v, t) => `<div><b>${v}</b><small>${t}</small></div>`, casts = Math.ceil(need / Cozy.xpPerCast(s, e, best.pool)), next = Cozy.FISH.filter(f => !f.secret && f.req > l)[0];
    return top(id, name, pic, max ? 100 : ((s.xp - a) / (b - a) * 100).toFixed(1), `${big(s.xp)} XP in total`)
      + `<p class="need">${max ? 'You reached the highest level!' : `<b>${big(need)} XP</b> to level ${full(l + 1)}. That's about ${full(casts)} ${casts === 1 ? 'cast' : 'casts'} at the ${Cozy.poolOf(best.pool).name} pool.`}</p>`
      + `<div class="stats">${stat(Math.floor(math.chance * 100 + 1e-6) + '%', `${best.name} chance`) + stat(times(math), 'fish per catch')}${stat(secs(Cozy.castMs(s, Cozy.session.hot > 0)), 'per cast')}</div><p class="how">${best.name}: ${sumUp(math)}${next ? `. Next fish at level ${full(next.req)}` : ''}</p>`
      + Cozy.POOLS.map(p => { const has = Cozy.hasPool(s, p), up = Cozy.UPGRADES.find(u => u.to === (p.ship || p.dock) && u.kind === (p.ship ? 'ship' : 'dock')); return `<h3>${p.name}</h3>${has ? '' : `<p class="lockd">Opens with "${up.name}" at the Bench</p>`}` + Cozy.FISH.filter(f => f.pool === p.id).map(f => { const n = s.caught[f.id] || 0, open = has && l >= f.req; if (f.secret) return item(f.id, n ? f.name : '???', n ? `<strong>${full(each(f))} XP each</strong>. ${short(n)} caught` : 'Nobody knows how to catch it', '', n ? '' : 'dim'); return item(f.id, f.name, `<strong>${full(each(f))} XP each</strong>. ${n ? `${short(n)} caught. ` : ''}${l < f.mastery ? `100% at level ${full(f.mastery)}` : ''}`, open ? `<em class="odds">${odds(Cozy.catchMath(s, f, false))}</em>` : `<em>Level ${f.req}</em>`, open ? '' : 'dim'); }).join(''); }).join('');
  };

  const panels = {
    bag: ['Inventory', () => {
      const s = S(), slots = [];
      for (const f of Cozy.FISH) if (s.stacks[f.id] > 0) slots.push({ k: f.id, n: s.stacks[f.id], name: f.name, note: `${full(s.stacks[f.id])} held. Mara pays ${pays(s, f)}.` });
      for (const r of Cozy.RODS) if (s.rods.includes(r.id)) slots.push({ k: 'rod_' + r.id, name: r.name, on: s.rod === r.id, note: rodNote(r), act: s.rod === r.id ? '' : btn('Use', 'rod', r.id, false, 'alt') });
      if (s.charm.owned) slots.push({ k: 'charm', name: 'Cooked Trout Charm', on: s.charm.on, note: s.charm.on ? 'Tied to your line.' : 'Not tied on.', act: btn(s.charm.on ? 'Untie' : 'Tie on', 'charmToggle', '', false, 'alt') });
      if (s.reel) slots.push({ k: 'brass_reel', name: "Angler's Brass Reel", on: true, note: 'A gift from Old Sal. Adds 2x to any rod.' });
      for (const p of Cozy.POTIONS) if (s.potions[p.id] > 0) slots.push({ k: p.id, n: s.potions[p.id], name: p.name, note: potionNote(p) + '.', act: drinkBtn(p) });
      for (const p of Cozy.PROPS) if (s.props[p.id]) slots.push({ k: p.id, n: s.props[p.id], name: p.name, note: p.note + '.', act: btn('Place', 'place', p.id, false, 'alt') });
      const cur = slots.find(x => x.k === picked) || slots[0]; picked = cur.k;
      const cells = Array.from({ length: Math.max(15, Math.ceil(slots.length / 5) * 5) }, (_, i) => { const x = slots[i]; return x ? `<button class="slot${x.k === cur.k ? ' sel' : ''}${x.on ? ' eq' : ''}" data-act="pick" data-arg="${x.k}" aria-label="${x.name}">${icon(x.k)}<span>${x.n ? short(x.n) : x.on ? 'On' : ''}</span></button>` : '<button class="slot" disabled aria-hidden="true"><span></span></button>'; }).join('');
      return `<div class="it pick">${icon(cur.k)}<div><b>${cur.name}</b><small>${cur.note}</small></div><div class="acts">${cur.act || ''}</div></div><div id="grid">${cells}</div>`;
    }],
    gear: ['Equipment', () => {
      const s = S(), key = JSON.stringify(s.gear.on); if (heroKey !== key) { heroKey = key; heroSrc = Cozy.heroPic(s.gear.on); }
      const rod = Cozy.RODS.find(r => r.id === s.rod), cell = (k, label, pic, on) => `<button class="slot gs${slot === k ? ' sel' : ''}" data-act="slot" data-arg="${k}" aria-label="${label}">${pic ? icon(pic) : ''}<span>${label}</span></button>`, g = k => { const on = Cozy.gear.get(s.gear.on[k]), v = k === 'gloves' ? '' : `<u>${plus(on?.speed || 0)}</u>`; return cell(k, Cozy.gear.SLOTS.find(x => x[0] === k)[1], s.gear.on[k]).replace('<span>', v + '<span>'); }, hot = Cozy.session.hot > 0, pot = Cozy.activePotion(s);
      const b = Cozy.gear.bonus(s), sum = `${rod.mult + (s.reel ? 2 : 0)}x rod` + (Cozy.gear.words({ ...b, speed: 0 }) ? ', ' + Cozy.gear.words({ ...b, speed: 0 }) : ''), lvl = Cozy.levelForXp(s.xp); let list;
      if (slot === 'rod') list = Cozy.RODS.map(r => item('rod_' + r.id, r.name, rodNote(r), s.rod === r.id ? btn('On', '', '', true) : s.rods.includes(r.id) ? btn('Use', 'rod', r.id, false, 'alt') : '<em>Make it at the Bench</em>', s.rods.includes(r.id) ? '' : 'dim'));
      else if (slot === 'charm') list = [item('charm', 'Cooked Trout Charm', s.charm.owned ? 'Bait for fish that ignore normal hooks.' : 'You can cook one at the Bench.', s.charm.owned ? btn(s.charm.on ? 'Take off' : 'Wear', 'charmToggle', '', false, 'alt') : '', s.charm.owned ? '' : 'dim')];
      else list = Cozy.gear.GEAR.filter(x => x.slot === slot && (Cozy.bond.offered(s, x) || s.gear.own.includes(x.id))).map(x => { const own = s.gear.own.includes(x.id), low = (x.level || 1) > lvl; return item(x.id, x.name, (Cozy.gear.words(x) || 'Plain and simple') + (x.level && !own ? `. Level ${x.level}` : ''), !own ? `<em>${x.from ? (x.from === 'sal' ? 'Gift from Sal' : 'Gift from Mara') : "At Mara's shop"}</em>` : s.gear.on[slot] === x.id ? (x.start ? btn('On', '', '', true) : btn('Take off', 'strip', slot, false, 'alt')) : btn(low ? `Lv ${x.level}` : 'Wear', 'wear', x.id, low), own ? '' : 'dim'); });
      return `<div class="speed"><b>${secs(Cozy.castMs(s, hot))} / cast</b><small>${[`Gear ${plus(b.speed)}`, pot && `${pot.short} ${plus(pot.speed)}`, hot && 'Hot streak +15%'].filter(Boolean).join(', ')}</small></div><div id="doll"><div>${g('hat')}${g('top')}${g('gloves')}</div><img alt="Your character" src="${heroSrc}"><div>${cell('rod', 'Rod', 'rod_' + s.rod)}${g('bag')}${g('boots')}</div></div><p class="sum">${sum ? sum[0].toUpperCase() + sum.slice(1) + '.' : 'No bonuses yet. Better gear helps you catch more.'}</p><div class="btns">${btn(s.charm.on ? 'Charm: on' : 'Charm', 'slot', 'charm', false, 'alt')}</div>` + list.join('');
    }],
    // Overview: every skill as a tile with its level, and the total. Tapping one opens its details.
    skills: ['Skills', () => skill ? detail(skill) : `<div id="tiles">${SKILLS.map(([id, name, pic]) => `<button class="tile${id === 'fishing' ? '' : ' idle'}" data-act="skill" data-arg="${id}" aria-label="${name}, level ${levelOf(id)}">${icon(pic)}<strong>${full(levelOf(id))}</strong></button>`).join('')}</div><div class="total"><span>Total level</span><strong>${full(SKILLS.reduce((t, x) => t + levelOf(x[0]), 0))}</strong></div>`],
    shop: ["Mara's stall", () => {
      const s = S(), have = Cozy.FISH.filter(f => s.stacks[f.id] > 0), sum = have.filter(f => !f.secret).reduce((a, f) => a + Cozy.market.value(s, f.id, s.stacks[f.id]), 0);
      const gearRow = g => { const low = g.level > Cozy.levelForXp(s.xp); return item(g.id, g.name, Cozy.gear.words(g), btn(low ? `Lv ${g.level}` : short(g.cost) + ' g', 'gearBuy', g.id, low || s.gold < g.cost)); }, private1 = Cozy.gear.GEAR.filter(g => g.trust && !s.gear.own.includes(g.id)), kept = private1.filter(g => Cozy.bond.offered(s, g)), secret = private1.length > kept.length;
      return btn('Talk to Mara and haggle', 'talk', 'mara', false, 'alt wide') + btn(sum ? `Sell all fish for ${short(sum)} gold` : 'Nothing to sell yet', 'sellAll', '', !sum, 'wide')
        + have.map(f => item(f.id, `${f.name} x${short(s.stacks[f.id])}`, pays(s, f), btn(`${short(Cozy.market.value(s, f.id, s.stacks[f.id]))} g`, 'sell', f.id))).join('')
        + (kept.length || secret ? '<h3>Kept for you</h3>' : '') + kept.map(gearRow).join('') + (secret ? `<div class="it dim"><i class="cloth" aria-hidden="true">?</i><div><b>Under a cloth</b><small>Mara only shows this to people she trusts</small></div></div>` : '')
        + '<h3>Potions</h3>' + Cozy.POTIONS.map(p => item(p.id, p.name + (s.potions[p.id] ? ` x${s.potions[p.id]}` : ''), potionNote(p), (s.potions[p.id] ? drinkBtn(p) : '') + btn(short(p.cost) + ' g', 'potion', p.id, s.gold < p.cost))).join('')
        + '<h3>Gear</h3>' + Cozy.gear.GEAR.filter(g => g.cost && !g.trust && !s.gear.own.includes(g.id)).sort((a, b) => a.level - b.level).map(gearRow).join('')
        + '<h3>Props</h3>' + Cozy.PROPS.map(p => item(p.id, p.name + (s.props[p.id] ? ` x${s.props[p.id]}` : ''), p.note, (s.props[p.id] ? btn('Place', 'place', p.id, false, 'alt') : '') + btn(p.cost + ' g', 'prop', p.id, s.gold < p.cost))).join('')
        + (s.placed.length ? btn('Turn or pick up placed props', 'edit', '', false, 'alt wide') : '');
    }],
    // Two tabs: rods to craft, and the dock and ship to build.
    bench: ['The Bench', () => {
      const s = S(), tabs = `<div class="tabs" role="tablist">${[['rods', 'Rods'], ['build', 'Dock & Ship']].map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-act="tab" data-arg="${k}">${n}</button>`).join('')}</div>`;
      if (tab === 'build') { const next = Cozy.act.nextUpgrade(s); return tabs + Cozy.UPGRADES.map(u => { const done = s.up[u.kind] >= u.to, now = u === next; return `<div class="it ${done || now ? '' : 'dim'}">${icon({ extend: 'pier', lanterns: 'oak_lantern', ship: 'boat1', hull: 'boat2', sails: 'boat3' }[u.id])}<div><b>${u.name}</b><small>${u.note}</small>${done ? '' : `<small class="cost">${price(u)}</small>`}</div><div class="acts">${done ? '<em>Built</em>' : now ? btn('Build', 'upgrade', u.id, !Cozy.act.canPay(s, u)) : '<em>Locked</em>'}</div></div>`; }).join(''); }
      const best = Cozy.bestFish(s, Cozy.env(s), Cozy.session.pool), n = s.stacks.river_trout || 0, c = s.charm;
      return tabs + `<p class="how">${best.name}: ${sumUp(Cozy.catchMath(s, best, false))}</p>` + Cozy.RODS.map(r => { const own = s.rods.includes(r.id), on = s.rod === r.id; return `<div class="it rodrow">${icon('rod_' + r.id)}<div><b>${r.name}</b><small class="cost">${own ? (on ? 'In your hand' : 'You own this') : (Cozy.levelForXp(s.xp) < r.level ? `Level ${r.level}. ` : '') + price(r)}</small></div><strong class="mult m${r.id}">${r.mult}x</strong><div class="acts">${on ? btn('In use', '', '', true) : own ? btn('Use', 'rod', r.id, false, 'alt') : btn('Craft', 'rod', r.id, !Cozy.act.canPay(s, r))}</div></div>`; }).join('')
        + '<h3>Bait</h3>' + item('charm', 'Cooked Trout Charm', c.owned ? (c.on ? 'Tied to your line.' : 'Not tied on.') : `For fish that ignore normal hooks. Takes ${Cozy.CHARM_TROUT} River Trout (${short(n)}).`, c.owned ? btn(c.on ? 'Untie' : 'Tie on', 'charmToggle', '', false, 'alt') : btn('Cook', 'charm', '', n < Cozy.CHARM_TROUT));
    }],
    sail: ['Set sail', () => {
      const s = S(), here = Cozy.place || 'home', l = Cozy.levelForXp(s.xp); return '<p>Where should Sal take you?</p>' + Cozy.PLACES.map(p => { const ok = s.up.ship >= p.ship, pool = Cozy.POOLS.find(q => q.place === p.id), fish = Cozy.FISH.filter(f => f.pool === pool.id), low = fish[0].req, up = Cozy.UPGRADES.find(u => u.kind === 'ship' && u.to === p.ship); return item(p.id === 'home' ? 'pier' : { reef: 'coral', trench: 'spire', whirlpool: 'crystal' }[p.id], p.name, !ok ? `Needs "${up.name}"` : p.id === 'home' ? 'Back to Mara and the shore' : `${fish.map(f => f.name).join(', ')}. Level ${low}${l < low ? ` (you're ${full(l)})` : ''}`, here === p.id ? '<em>You are here</em>' : ok ? btn('Go', 'go', p.id) : '<em>Locked</em>', ok ? '' : 'dim'); }).join('');
    }],
    test: ['Tester tools', () => {
      const s = S(), f = s.force, b = (l, a, v, on) => btn(l, a, v, false, on ? '' : 'alt');
      return '<h3>Time</h3><div class="btns">' + b('Natural', 'time', '', !f.time) + b('Day', 'time', 'day', f.time === 'day') + b('Midnight', 'time', 'midnight', f.time === 'midnight') + '</div><h3>Weather</h3><div class="btns">' + b('Natural', 'weather', '', !f.weather) + b('Clear', 'weather', 'clear', f.weather === 'clear') + b('Rain', 'weather', 'rain', f.weather === 'rain')
        + '</div>' + brains() + '<h3>Skip ahead</h3><div class="btns">' + btn('+1 level', 'levels', 1, false, 'alt') + btn('+10 levels', 'levels', 10, false, 'alt') + btn('+100 levels', 'levels', 100, false, 'alt') + btn('+1,000 levels', 'levels', 1000, false, 'alt') + btn('+1 friendship', 'trust', '', false, 'alt') + btn('+25K gold', 'gold', 25000, false, 'alt') + btn('+1M gold', 'gold', 1000000, false, 'alt') + btn('+50 of each fish', 'stock', '', false, 'alt') + btn('+3 of each potion', 'brew', '', false, 'alt') + btn('Build next upgrade', 'free', '', !Cozy.act.nextUpgrade(s), 'alt') + '</div><h3>Level-up parties</h3><div class="btns">' + ['One level', 'Every 10', 'Every 100', 'Every 1,000'].map((x, i) => btn(x, 'party', i, false, 'alt')).join('') + '</div><h3>Save</h3>' + btn(Date.now() < sureT ? 'Tap again to erase everything' : 'Reset save', 'reset', '', false, 'wide');
    }],
  };

  // Updates only what changed, so a button is never swapped out under a finger.
  const morph = (a, b) => {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b.cloneNode(true));
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    const x = [...a.childNodes], y = [...b.childNodes];
    y.forEach((n, i) => x[i] ? morph(x[i], n) : a.append(n.cloneNode(true))); x.slice(y.length).forEach(n => n.remove());
  };
  const cover = () => { const f = $('foot').getBoundingClientRect(); Cozy.coverBottom = innerHeight - f.top; };
  // While a finger is on the panel the list holds still, so a fish landing can't slide another button under it.
  let held = false; addEventListener('pointerup', () => { held = false; }); addEventListener('pointercancel', () => { held = false; });
  const draw = () => {
    if (held) return;
    if (open && open !== 'talk') { const t = $('body').cloneNode(false); t.innerHTML = panels[open][1](); morph($('body'), t); }
  };
  const show = (name, who) => {
    Cozy.placing = Cozy.turning = null; $('placing').hidden = true; Cozy.scene?.syncProps();
    if (open === 'talk') Cozy.chat.leave();
    open = name; $('sheet').hidden = !name;
    document.querySelectorAll('nav [data-open]').forEach(b => b.setAttribute('aria-expanded', b.dataset.open === name));
    if (name) {
      const talk = name === 'talk'; $('sheethead').hidden = talk; $('sheet').classList.toggle('talk', talk); $('body').hidden = talk; $('chat').hidden = !talk;
      if (talk) Cozy.chat.open(who || 'mara'); else { $('title').textContent = panels[name][0]; skill = ''; $('back').hidden = true; $('body').replaceChildren(); draw(); $('body').scrollTop = 0; }
    }
    cover();
  };
  Cozy.show = show; Cozy.panelOpen = () => open;
  // Placing: tap a marked spot, then spin the prop with the slider, the buttons, or a drag anywhere on the screen.
  Cozy.turnProp = i => { const p = S().placed.find(q => q.spot === i); if (!p) return; if (!Cozy.placing) { show(null); Cozy.placing = 'edit'; } Cozy.turning = i; $('placing').hidden = false; $('placing').classList.add('turn'); $('ptext').textContent = Cozy.PROPS.find(q => q.id === p.item_id).name; $('angle').value = Math.round(p.rot * 180 / Math.PI); Cozy.scene.syncProps(); cover(); };
  const spin = rad => { if (Cozy.turning == null) return; Cozy.act.turn(S(), Cozy.turning, rad); const p = S().placed.find(q => q.spot === Cozy.turning); $('angle').value = Math.round(p.rot * 180 / Math.PI); Cozy.scene.syncProps(); }, facing = () => S().placed.find(q => q.spot === Cozy.turning)?.rot || 0;
  Cozy.spinBy = d => spin(facing() + d);
  // After one prop is set, carry on with the next of the same kind, or finish.
  const settled = () => { const id = Cozy.placing; Cozy.turning = null; Cozy.save(S()); if (id === 'edit' ? S().placed.length : S().props[id] > 0) place(id, id === 'edit' ? 'Tap a prop to turn it' : 'Tap a marked spot'); else show(null); };
  const place = (id, text) => { if (Cozy.place && Cozy.place !== 'home') { toast('Sail back to the Home Dock first'); return; } show(null); $('placing').classList.remove('turn'); Cozy.placing = id; $('placing').hidden = false; $('ptext').textContent = text; Cozy.scene.syncProps(); cover(); };

  const done = (ok, say, snd = 'buy') => { Cozy.audio.play(ok ? snd : 'no'); if (ok && say) toast(say); };
  const acts = {
    pick(k) { picked = k; }, slot(k) { slot = k; }, skill(k) { skill = k; $('back').hidden = !k; $('body').replaceChildren(); draw(); $('body').scrollTop = 0; }, wear(id) { done(Cozy.gear.wear(S(), id), `${Cozy.gear.get(id).name} on`); }, strip(k) { S().gear.on[k] = k === 'hat' ? 'straw_hat' : k === 'top' ? 'plain_shirt' : null; Cozy.audio.play('buy'); },
    gearBuy(id) { const s = S(), g = Cozy.gear.get(id); if (Cozy.bond.offered(s, g) && s.gold >= g.cost && (g.level || 1) <= Cozy.levelForXp(s.xp) && Cozy.gear.gain(s, id)) { s.gold -= g.cost; Cozy.gear.wear(s, id); Cozy.bond.trade(s, true); done(true, `${g.name} on`); } else done(false); }, talk(id) { show('talk', id); },
    sellAll() { const g = Cozy.act.sellAll(S()); done(g, `Sold for ${short(g)} gold`); },
    sell(id) { const g = Cozy.act.sell(S(), id); done(g, `Sold for ${short(g)} gold`); },
    rod(id) { done(Cozy.act.rod(S(), id), `${Cozy.RODS.find(r => r.id === id).name} in hand`); },
    potion(id) { done(Cozy.act.buyPotion(S(), id)); }, brew() { for (const p of Cozy.POTIONS) S().potions[p.id] = (S().potions[p.id] || 0) + 3; Cozy.audio.play('buy'); },
    drink(id) { done(Cozy.act.drink(S(), id), '', 'hot'); },
    prop(id) { if (Cozy.act.prop(S(), id)) { done(true); place(id, 'Tap a marked spot'); } else done(false); },
    place(id) { place(id, 'Tap a marked spot'); },
    edit() { place('edit', 'Tap a prop to turn it'); }, tab(k) { tab = k; $('body').scrollTop = 0; },
    upgrade(id) { const u = Cozy.UPGRADES.find(x => x.id === id); if (Cozy.act.upgrade(S(), id)) { show(null); Cozy.scene.built(u); done(true, `${u.name}: done!`, 'party'); } else done(false); },
    go(id) { show(null); Cozy.scene.sail(id); }, stock() { for (const f of Cozy.FISH) S().stacks[f.id] = (S().stacks[f.id] || 0) + 50; Cozy.audio.play('buy'); },
    free() { const u = Cozy.act.nextUpgrade(S()); if (!u) return; S().up[u.kind] = u.to; show(null); Cozy.scene.built(u); done(true, `${u.name}: done!`, 'party'); },
    charm() { done(Cozy.act.charm(S()), 'Charm cooked and tied on', 'hot'); },
    charmToggle() { const c = S().charm; c.on = !c.on; Cozy.audio.play('buy'); },
    time(v) { S().force.time = v || null; }, weather(v) { S().force.weather = v || null; },
    trust() { for (const who of ['sal', 'mara']) { const m = S().npc[who]; if (m.friendship < 10) Cozy.bond.add(S(), who, Cozy.bond.NEED[m.friendship + 1] - m.trust); } done(true, 'Go and talk to them'); },
    brain(k) { Cozy.ai.choose(k); }, wipe() { Cozy.ai.wipe(); done(true, 'Downloads deleted'); },
    levels(v) { const s = S(), a = Cozy.levelForXp(s.xp); s.xp = Math.max(s.xp, Cozy.xpForLevel(Math.min(Cozy.MAX_LEVEL, a + +v))); const b = Cozy.levelForXp(s.xp); if (b > a) Cozy.celebrate(a, b); }, party(v) { Cozy.celebrate(1, [7, 20, 300, 2000][v], +v); show(null); },
    gold(v) { S().gold = Cozy.addXp(S().gold, +v); Cozy.audio.play('buy'); },
    reset() { if (Date.now() > sureT) { sureT = Date.now() + 4000; setTimeout(draw, 4100); return; } sureT = 0; const m = S().mute; Cozy.state = Cozy.freshState(); Cozy.state.mute = m; Cozy.session = Cozy.newSession(); picked = ''; Cozy.scene.reset(); show(null); toast('Fresh start'); },
  };

  Cozy.hud = {
    draw() {
      cover();
      const s = S(), q = Cozy.session, l = Cozy.levelForXp(s.xp), a = Cozy.xpForLevel(l), b = Cozy.xpForLevel(l + 1), max = l >= Cozy.MAX_LEVEL, e = Cozy.env(s);
      const set = (id, t) => { const n = $(id); if (n.textContent !== t) n.textContent = t; };
      set('level', 'Lv ' + full(l)); set('xp', max ? short(s.xp) + ' XP' : `${short(s.xp)} / ${short(b)}`); $('xpbar').style.width = (max ? 100 : (s.xp - a) / (b - a) * 100) + '%';
      set('gold', short(s.gold)); const m = Math.floor(e.min / 10) * 10, h = m / 60 | 0;
      set('clock', `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`); set('sky', `Day ${s.clock.day}, ${e.rain ? 'rain' : 'clear'}`);
      for (const who of ['sal', 'mara']) { const n = $('q_' + who), qs = Cozy.quest.status(s, who), g = Cozy.quest.now(s, who), on = qs === 'on' || qs === 'ready'; n.hidden = !on; if (on) { const [x, y] = Cozy.quest.progress(s, who); set('q_' + who, qs === 'ready' ? (g.type === 'give' ? `Take the ${Cozy.FISH.find(f => f.id === g.item).name.split(' ').pop().toLowerCase()} to ${Cozy.NPC[who].name}` : `Tell ${Cozy.NPC[who].name} it's done`) : `${Cozy.quest.goal(g)}${y > 1 ? ` ${short(x)}/${y}` : ''}`); n.classList.toggle('ready', qs === 'ready'); } }
      { const p = Cozy.activePotion(s), n = $('buff'); n.hidden = !p; if (p) { if (n.dataset.id !== p.id) { n.dataset.id = p.id; $('buffpic').innerHTML = icon(p.id); $('buffname').textContent = plus(p.speed); n.setAttribute('aria-label', p.name); } set('bufftime', clock(p.left)); } }
      if (open === 'talk') Cozy.chat.tick();
      const hot = q.hot > 0; $('hot').hidden = !hot && !q.streak; $('hot').classList.toggle('on', hot); $('hotbar').style.width = (hot ? q.hot / Cozy.HOT_MS * 100 : q.streak) + '%'; set('hottext', hot ? `Hot streak ${Math.ceil(q.hot / 1000)}s` : 'Hot streak');
      const was = $('claim').hidden; $('claim').hidden = !Cozy.reelReady(s); if (was && !$('claim').hidden) { Cozy.audio.play('secret'); cover(); } else if (!was && $('claim').hidden) cover();
      $('mute').setAttribute('aria-pressed', !s.mute); $('mute').setAttribute('aria-label', s.mute ? 'Turn sound on' : 'Turn sound off');
      Cozy.audio.ambience(e.rain, s.up.dock >= 2 && Cozy.spectralReady(s, e)); draw();
    },
    init() {
      Cozy.chat.init();
      document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { Cozy.audio.wake(); show(open === b.dataset.open ? null : b.dataset.open); }));
      for (const who of ['sal', 'mara']) $('q_' + who).addEventListener('click', () => show('talk', who));
      $('back').addEventListener('click', () => acts.skill(''));
      $('close').addEventListener('click', () => show(null));
      $('body').addEventListener('pointerdown', () => { held = true; });
      $('body').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled || !b.dataset.act) return; const a = b.dataset.act; acts[a](b.dataset.arg); if (a !== 'tab' && a !== 'pick' && a !== 'slot' && a !== 'skill') Cozy.scene.syncProps(); Cozy.save(S()); Cozy.hud.draw(); });
      $('pdone').addEventListener('click', () => { if (Cozy.turning != null) settled(); else show(null); }); $('angle').addEventListener('input', e => spin(e.target.value * Math.PI / 180)); $('tl').addEventListener('click', () => Cozy.spinBy(-Math.PI / 8)); $('tr').addEventListener('click', () => Cozy.spinBy(Math.PI / 8)); $('pup').addEventListener('click', () => { const i = Cozy.turning; if (Cozy.placing !== 'edit') Cozy.placing = 'edit'; Cozy.act.lift(S(), i); Cozy.audio.play('buy'); Cozy.turning = null; Cozy.scene.syncProps(); settled(); });
      $('mute').addEventListener('click', () => { Cozy.audio.wake(); S().mute = !S().mute; Cozy.audio.mute(S().mute); Cozy.hud.draw(); });
      $('claim').addEventListener('click', () => { if (Cozy.claimReel(S())) { Cozy.scene.syncProps(); Cozy.save(S()); $('reelpic').innerHTML = icon('brass_reel'); $('modal').hidden = false; $('keep').focus(); Cozy.audio.play('hot'); Cozy.hud.draw(); } });
      $('keep').addEventListener('click', () => { $('modal').hidden = true; });
      document.querySelectorAll('#tags button').forEach(b => b.addEventListener('click', () => { Cozy.audio.wake(); Cozy.emit('npc', b.dataset.npc); }));
      $('fresh').addEventListener('click', () => { acts.reset(); acts.reset(); $('ask').hidden = true; Cozy.save(S()); Cozy.hud.draw(); });
      $('keepold').addEventListener('click', () => { $('ask').hidden = true; Cozy.save(S()); });
      addEventListener('resize', cover); $('coin').innerHTML = icon('coin'); cover();
    },
  };
}
