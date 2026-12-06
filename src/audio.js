// Sound playback using the audio-review pack. Files load lazily on first play.
const pack = path => new URL(`../audio-review/${path}.wav`, import.meta.url).href;
const SOUNDS = {
  swing:    pack('effects/attack_swing'),
  hit:      pack('effects/attack_hit'),
  hurt:     pack('effects/player_damage'),
  airlock:  pack('effects/airlock_cycle'),
  splash:   pack('effects/water_entry'),
  lock:     pack('effects/repair_lock'),
  turn:     pack('effects/repair_turn'),
  creak:    pack('effects/hull_creak'),
  impact:   pack('effects/distant_hull_impact'),
  step1:    pack('effects/metal_step_1'),
  step2:    pack('effects/metal_step_2'),
  stroke1:  pack('effects/swim_stroke_1'),
  stroke2:  pack('effects/swim_stroke_2'),
  stroke3:  pack('effects/swim_stroke_3'),
  pickup:   pack('interface/artifact_pickup'),
  repaired: pack('interface/repair_complete'),
  photo:    pack('interface/journal_found'),
  o2_50:    pack('interface/oxygen_50'),
  o2_25:    pack('interface/oxygen_25'),
  o2_10:    pack('interface/oxygen_10'),
  alert:    pack('interface/base_alert'),
  blackout: pack('interface/level_restart'),
  denied:   pack('interface/ui_denied'),
  confirm:  pack('interface/ui_confirm'),
  focus:    pack('interface/ui_focus'),
  radioOpen:  pack('interface/radio_open'),
  radioClose: pack('interface/radio_close'),
  chitter:  pack('creatures/creature_shallows_chitter'),
  lunge:    pack('creatures/creature_shallows_lunge'),
  growl:    pack('creatures/creature_wreckage_growl'),
  close:    pack('creatures/creature_close_growl'),
  wounded:  pack('creatures/creature_wounded_cry'),
  deepcall: pack('creatures/creature_deep_call'),
  roar:     pack('creatures/creature_distant_roar'),
  boss:     pack('creatures/creature_boss_warning'),
  hullKnocks: '/audio/hull-knocks.wav',
};
// Radio voice lines (audio-review/radio). Subtitles live in audio-review/manifest.json.
const RADIO = Object.fromEntries(['intro', 'shallows', 'wreckage', 'deep', 'oxygen_50', 'oxygen_25', 'oxygen_10',
  'base_damage', 'artifact', 'return', 'retry', 'say_again'].map(k => [k, pack(`radio/radio_${k}`)]));
const LOOPS = {
  ocean:    pack('ambience/amb_shallows'),
  shallows: pack('ambience/amb_shallows'),
  wreckage: pack('ambience/amb_wreckage'),
  deep:     pack('ambience/amb_deep'),
  rocket:   pack('ambience/amb_rocket_interior'),
  story: '/audio/ocean-bed.wav',
};
const MUSIC = {
  harbor: pack('music/music_safe_harbor'),
  depths: pack('music/music_uncertain_depths'),
};

let unlocked = false, ctx = null, loop = null, loopKey = null;
const lastPlayed = {};

export const isUnlocked = () => unlocked;

export function unlock() {
  if (unlocked) return;
  unlocked = true;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (loopKey) setLoop(loopKey, true);
  if (musicKey) setMusic(musicKey, true);
}

export function play(key, { volume = 0.7, throttle = 0, rate = 1 } = {}) {
  if (!unlocked || !SOUNDS[key]) return;
  const now = performance.now();
  if (throttle && now - (lastPlayed[key] || 0) < throttle * 1000) return;
  lastPlayed[key] = now;
  const a = new Audio(SOUNDS[key]);
  a.volume = volume;
  if (rate !== 1) { a.preservesPitch = false; a.playbackRate = rate; }   // pitch-shift samples per creature
  a.play().catch(() => {});
}

// ---------- creature voices: a distinct attack and hurt sound per creature ----------
let echoBus = null;
function echo() {
  if (echoBus) return echoBus;
  echoBus = ctx.createGain();
  const delay = ctx.createDelay(1), fb = ctx.createGain(), out = ctx.createGain();
  delay.delayTime.value = 0.27; fb.gain.value = 0.45; out.gain.value = 0.6;
  echoBus.connect(delay).connect(fb).connect(delay);
  delay.connect(out).connect(ctx.destination);
  return echoBus;
}
function envelope(at, vol, dur, rise = 0.008) {
  const g = ctx.createGain(), t = ctx.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}
function route(node, g, { filter, echo: wet }) {
  let n = node;
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; n = n.connect(f); }
  n.connect(g).connect(ctx.destination);
  if (wet) g.connect(echo());
}
function tone({ type = 'sine', f, f2 = f, dur, vol = 0.2, at = 0, rise, vib = 0, ...rest }) {
  const o = ctx.createOscillator(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = f * 0.04; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
  route(o, envelope(at, vol, dur, rise), rest);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise({ dur, vol = 0.2, at = 0, band = 'bandpass', f = 1000, q = 1, ...rest }) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), t = ctx.currentTime + at;
  src.buffer = buf; bf.type = band; bf.frequency.value = f; bf.Q.value = q;
  route(src.connect(bf), envelope(at, vol, dur, 0.004), rest);
  src.start(t); src.stop(t + dur + 0.05);
}

const VOICES = {
  buttonback: {   // heavy shell landing / hollow knocks
    attack() { tone({ f: 210, f2: 50, dur: .32, vol: .5 }); noise({ dur: .2, vol: .3, band: 'lowpass', f: 500 }); tone({ type: 'triangle', f: 330, f2: 290, dur: .1, vol: .15, at: .02 }); },
    hurt() { tone({ type: 'triangle', f: 520, f2: 470, dur: .08, vol: .28 }); tone({ type: 'triangle', f: 430, f2: 370, dur: .1, vol: .24, at: .1 }); play('chitter', { volume: .25, rate: 1.25 }); },
  },
  shellskip: {    // two quick pincer clicks / tiny squeak
    attack() { for (const at of [0, .12]) { noise({ dur: .04, vol: .45, at, band: 'highpass', f: 3500 }); tone({ type: 'square', f: 1800, f2: 900, dur: .035, vol: .07, at }); } },
    hurt() { tone({ type: 'square', f: 900, f2: 1700, dur: .13, vol: .09, filter: 3000 }); play('chitter', { volume: .3, rate: 1.7 }); },
  },
  glasswalker: {  // glass bell chime over a low thump / glass crack
    attack() { for (const [f, vol] of [[1250, .16], [1870, .11], [2660, .08]]) tone({ f, dur: .9, vol }); noise({ dur: .25, vol: .22, band: 'highpass', f: 4000 }); tone({ f: 95, f2: 40, dur: .3, vol: .35 }); },
    hurt() { noise({ dur: .12, vol: .35, band: 'highpass', f: 5000 }); tone({ f: 3100, f2: 2900, dur: .35, vol: .1, at: .02 }); tone({ f: 2210, dur: .25, vol: .08, at: .06 }); },
  },
  choir_eel: {    // swelling choir chord / dissonant warble
    attack() { for (const f of [220, 277, 330, 440]) tone({ type: 'sawtooth', f: f * .985, f2: f, dur: .95, vol: .05, rise: .3, filter: 1500, echo: true }); },
    hurt() { tone({ f: 620, f2: 380, dur: .45, vol: .16, vib: 14 }); tone({ f: 660, f2: 405, dur: .45, vol: .1, vib: 11 }); },
  },
  lantern_maw: {  // growl into a jaw snap / deep gurgling cry
    attack() { play('close', { volume: .5, rate: .85 }); tone({ type: 'sawtooth', f: 90, f2: 45, dur: .35, vol: .18, filter: 500 }); noise({ dur: .07, vol: .45, at: .3, f: 1400 }); },
    hurt() { play('wounded', { volume: .45, rate: .6 }); tone({ f: 70, f2: 40, dur: .5, vol: .25, vib: 8 }); },
  },
  listener: {     // rising echoing call / ringing wounded tone
    attack() { tone({ f: 70, f2: 280, dur: .7, vol: .25, echo: true }); tone({ type: 'triangle', f: 140, f2: 560, dur: .7, vol: .07, echo: true }); play('deepcall', { volume: .25, rate: 1.2 }); },
    hurt() { play('wounded', { volume: .4, rate: .45 }); tone({ f: 150, dur: .8, vol: .14, vib: 5, echo: true }); },
  },
};
const lastVoice = {};
export function creature(type, kind) {
  const voice = ctx && VOICES[type]?.[kind], key = `${type}:${kind}`, now = performance.now();
  if (!voice || now - (lastVoice[key] || 0) < 90) return;
  lastVoice[key] = now;
  voice();
}

// Looping beds crossfade so zone changes in the ocean are not abrupt.
function fadeTo(el, target, secs, then) {
  const from = el.volume, t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
    el.volume = from + (target - from) * k;
    if (k < 1) requestAnimationFrame(step); else then?.();
  };
  step();
}
function swapLoop(old, url, volume, fade) {
  if (old) fadeTo(old, 0, fade, () => old.pause());
  if (!url) return null;
  const el = new Audio(url);
  el.loop = true; el.volume = 0;
  el.play().catch(() => {});
  fadeTo(el, volume, fade);
  return el;
}

export function setLoop(key, force = false) {
  if (key === loopKey && !force) return;
  loopKey = key;
  if (!unlocked) return;
  loop = swapLoop(loop, LOOPS[key], 0.28, 1.2);
}

let music = null, musicKey = null;
export function setMusic(key, force = false) {
  if (key === musicKey && !force) return;
  musicKey = key;
  if (!unlocked) return;
  music = swapLoop(music, MUSIC[key], 0.16, 2.5);
}

// Radio: a click, the voice line, a click. One line at a time; repeats are throttled per line.
let radioBusy = false;
const radioLast = {};
export function radio(key, { throttle = 0, force = false } = {}) {
  if (!unlocked || !RADIO[key]) return;
  const now = performance.now();
  if (throttle && now - (radioLast[key] || -Infinity) < throttle * 1000) return;
  if (radioBusy && !force) return;
  radioLast[key] = now; radioBusy = true;
  play('radioOpen', { volume: .35 });
  const line = new Audio(RADIO[key]);
  line.volume = .85;
  const done = () => { if (!radioBusy) return; radioBusy = false; play('radioClose', { volume: .3 }); };
  line.addEventListener('ended', done); line.addEventListener('error', done);
  setTimeout(() => line.play().catch(done), 180);
}

// Alternating swim strokes while the diver is moving.
let strokeT = 0, strokeI = 0;
export function swim(dt, speed) {
  strokeT -= dt;
  if (speed < 60 || strokeT > 0) return;
  strokeT = .75 + Math.random() * .2;
  play(`stroke${strokeI++ % 3 + 1}`, { volume: .16 + Math.min(.12, speed / 2000) });
}

// Synthesised rising hiss for the oxygen tank refill.
export function refillHiss(duration) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 1.4;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  filter.frequency.setValueAtTime(500, t); filter.frequency.exponentialRampToValueAtTime(3200, t + duration);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.22, t + 0.25);
  gain.gain.setValueAtTime(0.22, t + duration - 0.3); gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t); src.stop(t + duration);
  const ping = ctx.createOscillator(), pg = ctx.createGain();
  ping.frequency.value = 880; pg.gain.setValueAtTime(0.0001, t + duration);
  pg.gain.exponentialRampToValueAtTime(0.15, t + duration + 0.02); pg.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.5);
  ping.connect(pg).connect(ctx.destination); ping.start(t + duration); ping.stop(t + duration + 0.55);
}
