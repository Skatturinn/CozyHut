// The villagers' voice. Free and on the player's device: Qwen3.5 (Apache 2.0) in a worker, or the
// scripted lines in prompts.js when the model isn't there. No server and no paid service is ever called.
{
  // Players are offered one that suits their device; the Test panel can switch between all of them.
  // Sizes are the text parts only, in bytes. Gemma is close to what a phone browser can hold.
  const MODELS = {
    qwen08: { name: 'Qwen3.5 0.8B', id: 'onnx-community/Qwen3.5-0.8B-ONNX', cls: 'Qwen3_5ForCausalLM', q4f16: 586e6, q4: 650e6 },
    qwen2: { name: 'Qwen3.5 2B', id: 'onnx-community/Qwen3.5-2B-ONNX', cls: 'Qwen3_5ForCausalLM', q4f16: 1386e6, q4: 1538e6 },
    gemma: { name: 'Gemma 4 E2B', id: 'onnx-community/gemma-4-E2B-it-ONNX', cls: 'Gemma4ForCausalLM', q4f16: 3110e6, q4: 3620e6 },
  };
  const KEY = 'cozy-local-model', flag = v => { try { return v === undefined ? localStorage.getItem(KEY) : v === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch { return null; } };
  // state: checking, preview (no downloads allowed here), unsupported, offer, loading, ready, failed
  const ai = Cozy.ai = { state: 'checking', pct: 0, size: 0, warm: false, pick: null, key: '', dtype: '', why: '', last: null, MODELS }, set = s => { ai.state = s; Cozy.emit?.('brain'); };
  let worker = null, n = 0; const waiting = new Map();

  ai.check = async () => {
    if (document.querySelector('meta[name=cozy-build]')?.content !== 'standalone') return set('preview');
    try {
      const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!gpu) return set('unsupported');
      const phone = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /mac/i.test(navigator.platform)) || (navigator.deviceMemory || 8) < 8;
      ai.dtype = gpu.features.has('shader-f16') ? 'q4f16' : 'q4'; const saved = Object.keys(MODELS).find(k => MODELS[k].id === flag());
      aim(saved || (phone ? 'qwen08' : 'qwen2')); set('offer'); if (saved) ai.start();
    } catch { set('unsupported'); }
  };
  const aim = key => { const m = MODELS[key]; ai.key = key; ai.pick = { id: m.id, cls: m.cls, dtype: ai.dtype }; ai.size = m[ai.dtype]; };
  const drop = () => { worker?.terminate(); worker = null; for (const w of waiting.values()) w.end(null); waiting.clear(); };
  // Used by the Test panel: switch models, go back to scripted lines (no key), or delete every download.
  ai.choose = key => { if (!ai.dtype) return; drop(); ai.last = null; ai.why = ''; if (key) aim(key); else flag(null); set('offer'); if (key) ai.start(); };
  ai.wipe = async () => { ai.choose(''); try { await caches.delete('transformers-cache'); } catch { /* nothing stored */ } };
  ai.start = () => {
    if (ai.state !== 'offer' && ai.state !== 'failed') return; ai.pct = 0; ai.warm = false; set('loading'); navigator.storage?.persist?.().catch(() => {});
    worker?.terminate(); worker = new Worker('ai/localWorker.js', { type: 'module' });
    const mine = worker, fail = why => { if (worker !== mine) return; console.warn('Local model:', why); ai.why = String(why || 'The browser stopped it, most likely out of memory').slice(0, 160); drop(); set('failed'); };
    worker.onerror = e => fail(e.message);
    worker.onmessage = ({ data: d }) => {
      if (worker !== mine) return;
      if (d.type === 'progress') { if (d.warm) ai.warm = true; else ai.pct = Math.max(ai.pct, Math.min(99, d.loaded / ai.size * 100)); Cozy.emit?.('brain'); }
      else if (d.type === 'ready') { flag(ai.pick.id); set('ready'); }
      else if (d.type === 'loadError') fail(d.message);
      else { const w = waiting.get(d.n); if (!w) return; if (d.type === 'text') w.text?.(d.text); else { waiting.delete(d.n); w.end(d.type === 'done' ? d.text : null); } }
    };
    worker.postMessage({ type: 'load', ...ai.pick, warm: Cozy.chatMessages(Cozy.state, 'sal', 'Hi Sal, how are you today?') });
  };
  // ms is the longest wait for the first words; once they're coming, there's `more` time to finish.
  const write = (messages, { max, temperature, ms, more = 12000, text }) => new Promise(done => {
    const id = ++n; let got = '', timer; const end = v => { clearTimeout(timer); done(v); }, late = () => { waiting.delete(id); worker?.postMessage({ type: 'stop', n: id }); end(got || null); }; timer = setTimeout(late, ms);
    waiting.set(id, { end, text: t => { if (!got) { clearTimeout(timer); timer = setTimeout(late, more); } got = t; text?.(t); } }); worker.postMessage({ type: 'write', n: id, messages, max, temperature });
  });

  // Small models ramble, so replies are tidied, kept short, and thrown away if they invent a price.
  const tidy = (t, who) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(new RegExp(`^\\s*(${Cozy.NPC[who].name}|Player)\\s*:\\s*`, 'i'), '').replace(/\*[^*]*\*/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').split(/\n\s*(?:Player|Old Sal|Mara)\s*:/i)[0].replace(/\s+/g, ' ').replace(/^["“]|["”]$/g, '').trim();
  const short = t => (t.match(/[^.!?]+[.!?]+/g) || [t]).slice(0, 3).join('').trim().slice(0, 260);
  const honest = (t, facts) => (t.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) || []).every(x => facts.includes(x));

  Cozy.brainLive = () => ai.state === 'ready';
  // Only asked when the game's own rules didn't recognise what the player typed, and it looks like a request.
  Cozy.understand = async (who, text, ctx) => {
    if (!Cozy.brainLive() || !/\d|\b(take|give|bring|sell|buy|want|need|pay|gold|price|deal|cheaper|job|done|finish(ed)?|accept)\b/i.test(text)) return [];
    const out = await write(Cozy.intentMessages(Cozy.state, who, text, ctx), { max: 70, temperature: 0, ms: 5000, more: 4000 });
    try {
      const a = JSON.parse(out.match(/\{[\s\S]*?\}/)[0]), said = Cozy.quest.digits(text); if (!Cozy.actions.ACTIONS.includes(a.action)) return [];
      // Fish only change hands if the player really mentioned fish or a number.
      if (/give_fish|sell_fish/.test(a.action) && !/\d|fish|trout|perch|salmon|tuna|shark|carp|coelacanth|koi|marlin|ray|leviathan|sovereign|catch/.test(said)) return [];
      const nums = said.match(/\d+/g) || []; if (a.qty && !nums.includes(String(a.qty))) a.qty = 0; if (a.price && !nums.includes(String(a.price))) a.price = 0;
      return [a];
    } catch { return []; }
  };
  Cozy.ask = async (who, text, onText) => {
    const s = Cozy.state, spare = Cozy.fallback(s, who, text); if (!Cozy.brainLive()) return spare;
    let first = 0; const t0 = performance.now(), m = Cozy.chatMessages(s, who, text), raw = await write(m, { max: 80, temperature: .7, ms: 9000, text: t => { first ||= performance.now() - t0; const c = short(tidy(t, who)); if (c) onText?.(c); } });
    ai.last = { first, total: performance.now() - t0, slow: !raw, words: (raw || '').split(/\s+/).filter(Boolean).length };
    const reply = raw && short(tidy(raw, who)); return reply && honest(reply, m.map(x => x.content).join(' ').replace(/(\d),(?=\d{3})/g, '$1')) ? { reply, note: spare.note } : spare;
  };
}
