// The microphone: records a take, hands back 16 kHz mono samples for the scorer, and a WAV to play it again.
// Capture runs at the sample rate the device gives (Safari on iPhone ignores a requested rate),
// then the take is resampled to 16 kHz (OfflineAudioContext, linear fallback).

export const SAMPLE_RATE = 16000;
const CHUNK = 2048; // samples per block: about 20 level updates a second at 44.1 / 48 kHz
const MIN_SECONDS = 0.4;
const QUIET_PEAK = 0.03; // about -30 dBFS: a whisper from across the room
const CLIP_LEVEL = 0.99;
const CLIP_SHARE = 0.002; // same share as pronunciada's audio check

const IN_APP = [
  ["Zalo", /\bZalo/i],
  ["Messenger", /Messenger|FB_IAB\/MESSENGER|Orca-Android/i],
  ["Instagram", /Instagram/i],
  ["Facebook", /FBAN|FBAV|FB_IAB|FBIOS/i],
  ["TikTok", /TikTok|musical_ly|BytedanceWebview|Bytedance/i],
  ["Line", /\bLine\//i],
  ["WebView", /; wv\)/],
];

/** Name of the app whose built-in browser this is ("Facebook", "Zalo", ...), or null in a normal browser. */
export function inAppBrowser(ua = typeof navigator === "undefined" ? "" : navigator.userAgent) {
  for (const [name, pattern] of IN_APP) if (pattern.test(ua)) return name;
  return null;
}

/** Recording needs a secure page (https or localhost) and getUserMedia. */
export function micSupported() {
  return typeof window !== "undefined" && window.isSecureContext === true && typeof navigator?.mediaDevices?.getUserMedia === "function";
}

// ---- pure helpers (tested in node) ------------------------------------------------

export function mergeChunks(chunks) {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/** Loudness of a block, 0..1 (RMS scaled so normal speech reaches about the middle). */
export function levelOf(block) {
  if (!block.length) return 0;
  let sum = 0;
  for (let i = 0; i < block.length; i++) sum += block[i] * block[i];
  return Math.min(1, Math.sqrt(sum / block.length) * 5);
}

/** Linear resampling: the fallback where OfflineAudioContext is missing. */
export function resampleLinear(samples, from, to = SAMPLE_RATE) {
  if (from === to) return samples.slice();
  const length = Math.floor((samples.length * to) / from);
  const out = new Float32Array(length);
  const step = from / to;
  for (let i = 0; i < length; i++) {
    const pos = i * step;
    const j = Math.floor(pos);
    const next = samples[Math.min(j + 1, samples.length - 1)];
    out[i] = samples[j] + (next - samples[j]) * (pos - j);
  }
  return out;
}

// Port of pronunciada/quality.py (Apache-2.0): 20 ms frames, no overlap, levels in dB of the frame RMS power.
const FRAME = 320;
const DIGITAL_SILENCE_DB = -90;
const CLIP_RUN_PEAK_MIN = 0.1;
const MIN_SNR_DB = 12.1;
const MIN_SPEECH_DB = -69.1;
const MIN_SPEECH_SECONDS = 0.1; // quality.py says 0.3 s, but only with a prompt length: a lone word can have 0.1 s of speech frames

function frameLevels(samples) {
  const n = Math.floor(samples.length / FRAME);
  const out = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let mean = 0;
    for (let i = 0; i < FRAME; i++) mean += samples[f * FRAME + i];
    mean /= FRAME;
    let power = 0;
    for (let i = 0; i < FRAME; i++) { const x = samples[f * FRAME + i] - mean; power += x * x; }
    out[f] = 10 * Math.log10(power / FRAME + 1e-12);
  }
  return out;
}

/** Percentile with linear interpolation (numpy's default). */
function percentile(values, q) {
  const sorted = Float64Array.from(values).sort();
  const at = ((sorted.length - 1) * q) / 100;
  const lo = Math.floor(at);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

/** Share of samples at the rail, or in a run of 3 at the recording's own peak (clipped, then rescaled). */
function clippedShare(samples, peak) {
  const flat = new Uint8Array(samples.length);
  const near = peak >= CLIP_RUN_PEAK_MIN ? (i) => Math.abs(samples[i]) >= peak * 0.999 : () => false;
  for (let i = 2; i < samples.length; i++) {
    if (near(i) && near(i - 1) && near(i - 2)) flat[i] = flat[i - 1] = flat[i - 2] = 1;
  }
  let count = 0;
  for (let i = 0; i < samples.length; i++) if (flat[i] || Math.abs(samples[i]) >= CLIP_LEVEL) count++;
  return count / samples.length;
}

/** Frames of speech: loud frames, with gaps under 100 ms (5 frames) between them bridged. */
function speechFrames(db, p10, p95) {
  const threshold = Math.max(p95 - 30, p10 + 0.35 * (p95 - p10));
  const speech = Array.from(db, (x) => p95 >= DIGITAL_SILENCE_DB && x >= threshold);
  let last = -1;
  for (let i = 0; i < speech.length; i++) {
    if (!speech[i]) continue;
    if (last >= 0 && i - last > 1 && i - last <= 6) for (let j = last + 1; j < i; j++) speech[j] = true;
    last = i;
  }
  return speech;
}

/**
 * null, or the first thing wrong with a take: "short", "quiet", "clipped", "noisy" or "silence".
 * Rules and thresholds are pronunciada's audio check (docs/AUDIO_CHECK.md) without its prompt-length rule `too_short`:
 * the caller has no syllable count here, so "silence" only fires on under 0.1 s of speech (quality.py: 0.3 s, with the prompt length to excuse a short word).
 */
export function checkSamples(samples, rate = SAMPLE_RATE) {
  if (samples.length / rate < MIN_SECONDS) return "short";
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (clippedShare(samples, peak) > CLIP_SHARE) return "clipped";
  if (peak < QUIET_PEAK) return "quiet";
  const db = frameLevels(samples);
  const p10 = percentile(db, 10);
  const p95 = percentile(db, 95);
  const live = db.filter((x) => x > DIGITAL_SILENCE_DB);
  const floor = live.length >= 5 ? percentile(live, 10) : p10;
  const speech = speechFrames(db, p10, p95);
  const speechDb = db.filter((_, i) => speech[i]);
  if (speechDb.length * (FRAME / rate) < MIN_SPEECH_SECONDS) return "silence";
  if (p95 - floor < MIN_SNR_DB) return "noisy";
  if (speechDb.reduce((a, b) => a + b, 0) / speechDb.length < MIN_SPEECH_DB) return "quiet";
  return null;
}

/** A 16-bit mono PCM WAV file. */
export function encodeWav(samples, rate = SAMPLE_RATE) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at, s) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}

const wavUrl = (samples) => URL.createObjectURL(new Blob([encodeWav(samples)], { type: "audio/wav" }));

/** Object URL of a WAV with the part of a take between two times (to replay one word). */
export function cutClip(take, startSec, endSec) {
  const from = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const to = Math.min(take.samples.length, Math.ceil(endSec * SAMPLE_RATE));
  return wavUrl(take.samples.slice(from, Math.max(from, to)));
}

/** Seconds a take of this many words may last: 8 up to 6 words, then 1 more per word, at most 15. */
export const takeSeconds = (words) => Math.min(15, Math.max(8, words + 2));

// ---- recording ---------------------------------------------------------------------

export async function to16k(samples, rate) {
  if (rate === SAMPLE_RATE) return samples;
  try {
    const buffer = new AudioBuffer({ length: samples.length, sampleRate: rate, numberOfChannels: 1 });
    buffer.copyToChannel(samples, 0);
    const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil((samples.length * SAMPLE_RATE) / rate)), SAMPLE_RATE);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
    return (await ctx.startRendering()).getChannelData(0).slice();
  } catch {
    return resampleLinear(samples, rate);
  }
}

const WORKLET = `registerProcessor("vietify-rec", class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(${CHUNK}); this.n = 0; }
  process(inputs) {
    const ch = inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; }
    }
    return true;
  }
});`;

/** Connects the stream to `onBlock(Float32Array)`: AudioWorklet, else the older ScriptProcessor. Returns a disconnect function. */
async function tap(ctx, source, onBlock) {
  if (ctx.audioWorklet) {
    try {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const node = new AudioWorkletNode(ctx, "vietify-rec");
      node.port.onmessage = (e) => onBlock(e.data);
      const mute = ctx.createGain();
      mute.gain.value = 0; // some browsers only run a node that reaches the output
      source.connect(node);
      node.connect(mute).connect(ctx.destination);
      return () => { node.port.onmessage = null; node.disconnect(); };
    } catch { /* addModule refused (a strict page policy): use the fallback */ }
  }
  const node = ctx.createScriptProcessor(CHUNK, 1, 1);
  node.onaudioprocess = (e) => onBlock(e.inputBuffer.getChannelData(0).slice());
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(node);
  node.connect(mute).connect(ctx.destination);
  return () => { node.onaudioprocess = null; node.disconnect(); };
}

function fail(code, cause) {
  return Object.assign(new Error(`microphone: ${code}`), { code, cause });
}

/** Starts the microphone. Throws an Error with `.code` "unsupported", "denied" or "no-mic". */
export async function startRecording({ onLevel = () => {}, maxSeconds = 8 } = {}) {
  if (!micSupported()) throw fail("unsupported");
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    });
  } catch (error) {
    const denied = ["NotAllowedError", "SecurityError", "PermissionDeniedError"].includes(error?.name);
    throw fail(denied ? "denied" : "no-mic", error);
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  const ctx = new Context();
  if (ctx.state === "suspended") await ctx.resume().catch(() => {});
  const chunks = [];
  let samplesSeen = 0;
  let take = null;
  let finishing = null;
  const release = (disconnect) => {
    disconnect();
    for (const track of stream.getTracks()) track.stop();
    ctx.close().catch(() => {});
  };
  const disconnect = await tap(ctx, ctx.createMediaStreamSource(stream), (block) => {
    chunks.push(block);
    samplesSeen += block.length;
    onLevel(levelOf(block));
    if (samplesSeen >= maxSeconds * ctx.sampleRate) stop();
  });

  function stop() {
    finishing ??= (async () => {
      const rate = ctx.sampleRate;
      release(disconnect);
      const samples = await to16k(mergeChunks(chunks), rate);
      take = { samples, seconds: samples.length / SAMPLE_RATE, url: wavUrl(samples), problem: checkSamples(samples) };
      return take;
    })();
    return finishing;
  }
  function cancel() {
    if (finishing) return;
    finishing = Promise.resolve(null);
    release(disconnect);
  }
  return { stop, cancel };
}
