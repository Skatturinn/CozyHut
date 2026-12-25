// Runs the chat model on the player's own device, off the main thread. Nothing typed here leaves the phone.
// Loaded as a module worker by brain.js. The model files are downloaded once and kept in the browser's cache.
//
// Reading is the slow part on a phone, so nothing is read twice. Each "head" (who a villager is, or how to read a
// request) is read once and kept. A conversation keeps its own memory, so a new message only costs its own words.
import { AutoTokenizer, Qwen3_5ForCausalLM, Gemma4ForCausalLM, TextStreamer, InterruptableStoppingCriteria, DynamicCache, Tensor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const CLASSES = { Qwen3_5ForCausalLM, Gemma4ForCausalLM };
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../vendor/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('../vendor/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href,
};
const LONG = 1400, MARK = 'zqxmarkzqx';   // tokens before a conversation starts afresh; a stand-in for finding where text goes
let tokenizer, model, now = 0; const stop = new InterruptableStoppingCriteria(), dropped = new Set(), heads = new Map(), talks = new Map();

const render = messages => tokenizer.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true, enable_thinking: false });
const ids = text => Array.from(tokenizer(text, { add_special_tokens: false }).input_ids.data);
const run = (list, cache, more) => {
  const row = BigInt64Array.from(list, BigInt), dims = [1, list.length];
  return model.generate({ input_ids: new Tensor('int64', row, dims), attention_mask: new Tensor('int64', new BigInt64Array(list.length).fill(1n), dims), ...(cache ? { past_key_values: cache } : {}), return_dict_in_generate: true, ...more });
};
// A copy of the memory outside the graphics chip, which can be used again and again.
const copy = async cache => { const out = {}; for (const [k, t] of Object.entries(cache)) out[k] = new Tensor(t.type, (await t.ort_tensor.getData()).slice(), t.dims); return out; };

// Reads a head once. The text is everything up to where the player's first words go.
const read = async ({ key, head }) => {
  if (heads.get(key)?.head === head) return;
  const text = render([{ role: 'system', content: head }, { role: 'user', content: MARK }]).split(MARK)[0], list = ids(text);
  const { past_key_values: cache } = await run(list, null, { max_new_tokens: 1, do_sample: false });
  const kept = await copy(cache); await cache.dispose(); heads.set(key, { head, text, list, kept }); await forget(key);
};
const forget = async key => { const t = talks.get(key); talks.delete(key); await t?.cache?.dispose?.(); };

const load = async ({ id, cls, dtype, key, head, device = 'webgpu' }) => {
  const files = {}; let last = 0;
  const progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const t = Date.now(); if (t - last < 200) return; last = t;
    postMessage({ type: 'progress', loaded: Object.values(files).reduce((a, f) => a + f[0], 0) });
  };
  tokenizer = await AutoTokenizer.from_pretrained(id, { progress_callback });
  // The "ForCausalLM" class loads only the text parts and skips the image encoder.
  model = await CLASSES[cls].from_pretrained(id, { device, dtype: { embed_tokens: dtype, decoder_model_merged: dtype }, progress_callback });
  // Two library bugs (4.3.2) with a text-only Qwen. Continuing from saved memory leaves an empty picture in the inputs,
  // which it then tries to read. And the words it writes are numbered far past the prompt's end instead of following on.
  const prepare = model.prepare_inputs_for_generation.bind(model), qwen = cls.startsWith('Qwen');
  model.prepare_inputs_for_generation = (...a) => {
    const m = prepare(...a); if (m.pixel_values == null) delete m.pixel_values;
    if (qwen && m.position_ids) { const from = m.past_key_values?.get_seq_length() ?? 0, n = m.input_ids.dims[1]; m.position_ids = new Tensor('int64', BigInt64Array.from({ length: 3 * n }, (_, i) => BigInt(from + i % n)), [3, 1, n]); }
    return m;
  };
  postMessage({ type: 'progress', warm: true });
  // Reading the first villager and writing a few words also builds the graphics programs, so the first chat isn't slowed by it.
  await read({ key, head }); await write({ n: 0, key, text: 'Hi!', max: 4, temperature: 0, once: true });
  postMessage({ type: 'ready' });
};

// `once` answers from the head alone and remembers nothing (used for reading requests).
const write = async ({ n, key, text, max, temperature, once }) => {
  if (dropped.delete(n)) return postMessage({ type: 'error', n, message: 'skipped' });
  stop.reset(); now = n; const h = heads.get(key), t0 = performance.now(); let out = '', first = 0;
  if (!once && talks.get(key)?.list.length > LONG) await forget(key);
  const old = once ? null : talks.get(key); let list, cache;
  if (old) { list = [...old.list, ...ids(render([{ role: 'user', content: 'Hi' }, { role: 'assistant', content: MARK }, { role: 'user', content: text }]).split(MARK)[1])]; cache = old.cache; }
  else { list = [...h.list, ...ids(render([{ role: 'system', content: h.head }, { role: 'user', content: text }]).slice(h.text.length))]; cache = new DynamicCache({ ...h.kept }); }
  const streamer = new TextStreamer(tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: t => { first ||= performance.now() - t0; out += t; if (n) postMessage({ type: 'text', n, text: out }); } });
  const opts = { max_new_tokens: max, do_sample: temperature > 0, ...(temperature > 0 ? { temperature, top_p: .8, top_k: 20 } : {}), repetition_penalty: 1.05, streamer, stopping_criteria: [stop] };
  if (!once) talks.delete(key);
  // If saved memory ever fails on some device, read everything again rather than leave the player without an answer.
  let res; try { res = await run(list, cache, opts); } catch (e) { if (out) throw e; console.warn('Reading again:', e); res = await run(list, null, opts); }
  const all = Array.from(res.sequences.data, Number), made = all.length - list.length;
  if (once) await res.past_key_values.dispose();
  else { const ends = [].concat(model.generation_config?.eos_token_id ?? [], tokenizer.eos_token_id ?? []).map(Number); if (ends.includes(all.at(-1))) all.pop(); talks.set(key, { list: all, cache: res.past_key_values }); }
  now = 0; if (n) postMessage({ type: 'done', n, text: out, stats: { read: list.length - (old ? old.list.length : h.list.length), first, total: performance.now() - t0, made } });
};

let queue = Promise.resolve(); const JOBS = { load, read, write, forget: d => forget(d.key) };
onmessage = ({ data }) => {
  if (data.type === 'stop') return data.n === now ? stop.interrupt() : dropped.add(data.n);   // still waiting its turn: skip it
  queue = queue.then(() => JOBS[data.type](data)).catch(async e => { if (data.key) await forget(data.key).catch(() => {}); now = 0; postMessage({ type: data.type === 'load' ? 'loadError' : 'error', n: data.n, message: String(e?.message || e) }); });
};
