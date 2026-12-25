// Runs the chat model on the player's own device, off the main thread. Nothing typed here leaves the phone.
// Loaded as a module worker by brain.js. The model files are downloaded once and kept in the browser's cache.
import { AutoTokenizer, Qwen3_5ForCausalLM, Gemma4ForCausalLM, TextStreamer, InterruptableStoppingCriteria, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const CLASSES = { Qwen3_5ForCausalLM, Gemma4ForCausalLM };
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../vendor/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('../vendor/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href,
};
let tokenizer, model, stop = new InterruptableStoppingCriteria();

const load = async ({ id, cls, dtype, warm }) => {
  const files = {}; let last = 0;
  const progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const now = Date.now(); if (now - last < 200) return; last = now;
    postMessage({ type: 'progress', loaded: Object.values(files).reduce((a, f) => a + f[0], 0) });
  };
  tokenizer = await AutoTokenizer.from_pretrained(id, { progress_callback });
  // The "ForCausalLM" class loads only the text parts and skips the image encoder.
  model = await CLASSES[cls].from_pretrained(id, { device: 'webgpu', dtype: { embed_tokens: dtype, decoder_model_merged: dtype }, progress_callback });
  postMessage({ type: 'progress', warm: true });
  // Compiles the GPU programs ahead of the first chat. It has to look like a real one, with a few words written
  // back, because reading a prompt and writing a reply use different programs.
  if (warm) await model.generate({ ...tokenizer.apply_chat_template(warm, { add_generation_prompt: true, enable_thinking: false, return_dict: true }), max_new_tokens: 6 });
  postMessage({ type: 'ready' });
};

const write = async ({ n, messages, max, temperature }) => {
  if (dropped.delete(n)) return postMessage({ type: 'error', n, message: 'skipped' });
  stop.reset(); now = n; let text = '';
  const inputs = tokenizer.apply_chat_template(messages, { add_generation_prompt: true, enable_thinking: false, return_dict: true });
  const streamer = new TextStreamer(tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: t => { text += t; postMessage({ type: 'text', n, text }); } });
  await model.generate({ ...inputs, max_new_tokens: max, do_sample: temperature > 0, ...(temperature > 0 ? { temperature, top_p: .8, top_k: 20 } : {}), repetition_penalty: 1.05, streamer, stopping_criteria: [stop] });
  now = 0; postMessage({ type: 'done', n, text });
};

let queue = Promise.resolve(), now = 0; const dropped = new Set();
onmessage = ({ data }) => {
  if (data.type === 'stop') return data.n === now ? stop.interrupt() : dropped.add(data.n);   // still waiting its turn: skip it
  queue = queue.then(() => data.type === 'load' ? load(data) : write(data)).catch(e => postMessage({ type: data.type === 'load' ? 'loadError' : 'error', n: data.n, message: String(e?.message || e) }));
};
