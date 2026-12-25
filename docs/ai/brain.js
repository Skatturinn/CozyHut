// The villagers' voice. Free and on the player's device: Qwen3.5 (Apache 2.0) in a worker, or the
// scripted lines in prompts.js when the model isn't there. No server and no paid service is ever called.
{
  // Players are offered one that suits their device; the Test panel can switch between all of them.
  // Sizes are the text parts only, in bytes. Gemma is only for computers: a phone's browser closes the page at that size.
  const MODELS = {
    qwen08: { name: 'Qwen3.5 0.8B', id: 'onnx-community/Qwen3.5-0.8B-ONNX', cls: 'Qwen3_5ForCausalLM', q4f16: 586e6, q4: 650e6 },
    qwen2: { name: 'Qwen3.5 2B', id: 'onnx-community/Qwen3.5-2B-ONNX', cls: 'Qwen3_5ForCausalLM', q4f16: 1386e6, q4: 1538e6 },
    gemma: { name: 'Gemma 4 E2B', id: 'onnx-community/gemma-4-E2B-it-ONNX', cls: 'Gemma4ForCausalLM', big: true, q4f16: 3110e6, q4: 3620e6 },
  };
  // Left behind only when the page was killed while a model was loading, which means the device ran out of memory.
  const TRY = 'cozy-model-trying', trying = v => { try { return v === undefined ? localStorage.getItem(TRY) : v ? localStorage.setItem(TRY, v) : localStorage.removeItem(TRY); } catch { return null; } };
  addEventListener('pagehide', () => trying(''));
  const KEY = 'cozy-local-model', flag = v => { try { return v === undefined ? localStorage.getItem(KEY) : v === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch { return null; } };
  // state: checking, preview (no downloads allowed here), unsupported, offer, loading, ready, failed
  const ai = Cozy.ai = { state: 'checking', pct: 0, size: 0, warm: false, pick: null, key: '', dtype: '', why: '', last: null, busy: 0, took: 0, saved: false, phone: false, MODELS }, set = s => { ai.state = s; Cozy.emit?.('brain'); };
  const heard = new Map();   // the last chat line each villager's memory already has
  let worker = null, n = 0; const waiting = new Map();

  ai.check = async () => {
    if (document.querySelector('meta[name=cozy-build]')?.content !== 'standalone') return set('preview');
    try {
      const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!gpu) return set('unsupported');
      const phone = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /mac/i.test(navigator.platform)) || (navigator.deviceMemory || 8) < 8;
      ai.dtype = gpu.features.has('shader-f16') ? 'q4f16' : 'q4'; ai.phone = phone; let saved = Object.keys(MODELS).find(k => MODELS[k].id === flag() && !(phone && MODELS[k].big));
      if (phone) tidyUp();
      aim(saved || (phone ? 'qwen08' : 'qwen2')); set('offer'); const died = trying(); trying('');
      if (died) { flag(null); ai.why = 'Loading it closed the game last time, probably because the device ran out of memory. A smaller model may work.'; aim(Object.keys(MODELS).find(k => MODELS[k].id === died) || ai.key); return set('failed'); }
      if (saved) ai.start();
    } catch { set('unsupported'); }
  };
  const aim = key => { const m = MODELS[key]; ai.key = key; ai.pick = { id: m.id, cls: m.cls, dtype: ai.dtype }; ai.size = m[ai.dtype]; };
  const drop = () => { worker?.terminate(); worker = null; for (const w of waiting.values()) w.end(null); waiting.clear(); ai.busy = 0; heard.clear(); };
  // Used by the Test panel: switch models, go back to scripted lines (no key), or delete every download.
  ai.choose = key => { if (!ai.dtype || (ai.phone && MODELS[key]?.big)) return; trying(''); drop(); ai.last = null; ai.why = ''; if (key) aim(key); else flag(null); set('offer'); if (key) ai.start(); };
  // Removes a model that's too big for phones, along with a half-finished download of it.
  const tidyUp = async () => { try { const c = await caches.open('transformers-cache'); for (const r of await c.keys()) if (/gemma/i.test(r.url)) await c.delete(r); } catch { /* nothing stored */ } };
  ai.wipe = async () => { ai.choose(''); try { await caches.delete('transformers-cache'); } catch { /* nothing stored */ } };
  ai.start = () => {
    if (ai.state !== 'offer' && ai.state !== 'failed') return; ai.pct = 0; ai.warm = false; ai.saved = flag() === ai.pick.id; const began = performance.now(); trying(ai.pick.id); set('loading'); navigator.storage?.persist?.().catch(() => {});
    worker?.terminate(); worker = new Worker('ai/localWorker.js', { type: 'module' });
    const mine = worker, fail = why => { if (worker !== mine) return; console.warn('Local model:', why); ai.why = String(why || 'The browser stopped it, most likely out of memory').slice(0, 160); trying(''); drop(); set('failed'); };
    worker.onerror = e => fail(e.message);
    worker.onmessage = ({ data: d }) => {
      if (worker !== mine) return;
      if (d.type === 'progress') { if (d.warm) ai.warm = true; else ai.pct = Math.max(ai.pct, Math.min(99, d.loaded / ai.size * 100)); Cozy.emit?.('brain'); }
      else if (d.type === 'ready') {
        trying(''); ai.took = performance.now() - began; flag(ai.pick.id); set('ready');
        worker.postMessage({ type: 'read', key: 'mara', head: Cozy.personaHead('mara') }); worker.postMessage({ type: 'read', key: 'reader', head: Cozy.readerHead() });
      }
      else if (d.type === 'loadError') fail(d.message);
      else { const w = waiting.get(d.n); if (!w) return; if (d.type === 'text') w.text?.(d.text); else { waiting.delete(d.n); w.end(d.type === 'done' ? d.text : null, d.stats); } }
    };
    worker.postMessage({ type: 'load', ...ai.pick, key: 'sal', head: Cozy.personaHead('sal') });
  };
  // A slow phone still gets its answer: ms is only there for a model that has truly stopped. While it's thinking,
  // ai.busy tells the 3D view to take it easy, because both need the same graphics chip.
  const write = (key, turn, { max, temperature, ms, once, text }) => new Promise(done => {
    const id = ++n; let got = ''; ai.busy++; const end = (v, stats) => { clearTimeout(timer); ai.busy = Math.max(0, ai.busy - 1); done({ text: v, stats }); }, timer = setTimeout(() => { waiting.delete(id); worker?.postMessage({ type: 'stop', n: id }); end(got || null); }, ms);
    waiting.set(id, { end, text: t => { got = t; text?.(t); } }); worker.postMessage({ type: 'write', n: id, key, text: turn, max, temperature, once });
  });
  // Resolves once the model can answer, or can't. Waking up again after the first visit is worth waiting for.
  ai.whenReady = async () => { while (ai.state === 'loading' && ai.saved) await new Promise(r => setTimeout(r, 200)); return ai.state === 'ready'; };

  // Small models ramble, so replies are tidied, kept short, and thrown away if they invent a price.
  const tidy = (t, who) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(new RegExp(`^\\s*(${Cozy.NPC[who].name}|Player)\\s*:\\s*`, 'i'), '').replace(/\*[^*]*\*/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').split(/\n\s*(?:Player|Old Sal|Mara)\s*:/i)[0].replace(/\s+/g, ' ').replace(/^["“]|["”]$/g, '').trim();
  const short = t => (t.match(/[^.!?]+[.!?]+/g) || [t]).slice(0, 3).join('').trim().slice(0, 260);
  // A sentence that promises an amount of gold nobody mentioned is dropped; the rest of the reply stays.
  const plain = t => t.replace(/(\d),(?=\d{3})/g, '$1');
  const honest = (t, facts) => { const known = plain(facts).match(/\d+/g) || []; return (t.match(/[^.!?]+[.!?]*/g) || []).filter(x => [...plain(x).matchAll(/(\d+)\s*(?:gold|coins?|g\b)/gi)].every(m => known.includes(m[1]))).join('').trim(); };

  Cozy.brainLive = () => ai.state === 'ready';
  // Only asked when the game's own rules didn't recognise what the player typed, and it looks like a request.
  Cozy.understand = async (who, text, ctx) => {
    if (!Cozy.brainLive() || !/\d|\b(take|give|bring|sell|buy|want|need|pay|gold|price|deal|cheaper|job|done|finish(ed)?|accept)\b/i.test(text)) return [];
    const { text: out } = await write('reader', Cozy.readerTurn(Cozy.state, who, text, ctx), { max: 70, temperature: 0, ms: 45000, once: true });
    try {
      const a = JSON.parse(out.match(/\{[\s\S]*?\}/)[0]), said = Cozy.quest.digits(text); if (!Cozy.actions.ACTIONS.includes(a.action)) return [];
      // Fish only change hands if the player really mentioned fish or a number.
      if (/give_fish|sell_fish/.test(a.action) && !/\d|fish|trout|perch|salmon|tuna|shark|carp|coelacanth|koi|marlin|ray|leviathan|sovereign|catch/.test(said)) return [];
      const nums = said.match(/\d+/g) || []; if (a.qty && !nums.includes(String(a.qty))) a.qty = 0; if (a.price && !nums.includes(String(a.price))) a.price = 0;
      return [a];
    } catch { return []; }
  };
  // Free conversation. onText gets the reply as it's written.
  Cozy.ask = async (who, text, onText) => {
    const s = Cozy.state, spare = Cozy.fallback(s, who, text); if (!await ai.whenReady()) return spare;
    const log = s.npc[who].log, at = log.lastIndexOf(heard.get(who)), news = (at < 0 ? log.slice(-5, -1) : log.slice(at + 1, -1)), turn = Cozy.chatTurn(s, who, text, news), t0 = performance.now();
    const { text: raw, stats } = await write(who, turn, { max: 80, temperature: .7, ms: 90000, text: t => { const c = short(tidy(t, who)); if (c) onText?.(c); } });
    ai.last = { first: stats?.first || 0, total: performance.now() - t0, slow: !raw, read: stats?.read || 0, words: (raw || '').split(/\s+/).filter(Boolean).length };
    if (!raw) return { reply: 'Sorry, my mind wandered for a moment. What did you say?', note: spare.note };
    const known = s.npc[who].log.map(x => x.t).join(' ') + turn; return { reply: honest(short(tidy(raw, who)), known) || "I'd rather not promise an amount just now. What did you have in mind?", note: spare.note };
  };
  // Called once the reply is in the chat log, so the next message only brings what's new.
  ai.said = (who, entry) => heard.set(who, entry);
}
