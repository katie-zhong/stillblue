// Sound playback using the audio-review pack. Files load lazily on first play.
const SOUNDS = {
  swing:    new URL('../audio-review/effects/attack_swing.wav', import.meta.url).href,
  hit:      new URL('../audio-review/effects/attack_hit.wav', import.meta.url).href,
  hurt:     new URL('../audio-review/effects/player_damage.wav', import.meta.url).href,
  airlock:  new URL('../audio-review/effects/airlock_cycle.wav', import.meta.url).href,
  splash:   new URL('../audio-review/effects/water_entry.wav', import.meta.url).href,
  lock:     new URL('../audio-review/effects/repair_lock.wav', import.meta.url).href,
  pickup:   new URL('../audio-review/interface/artifact_pickup.wav', import.meta.url).href,
  repaired: new URL('../audio-review/interface/repair_complete.wav', import.meta.url).href,
  photo:    new URL('../audio-review/interface/journal_found.wav', import.meta.url).href,
  o2_50:    new URL('../audio-review/interface/oxygen_50.wav', import.meta.url).href,
  o2_25:    new URL('../audio-review/interface/oxygen_25.wav', import.meta.url).href,
  o2_10:    new URL('../audio-review/interface/oxygen_10.wav', import.meta.url).href,
  blackout: new URL('../audio-review/interface/level_restart.wav', import.meta.url).href,
  denied:   new URL('../audio-review/interface/ui_denied.wav', import.meta.url).href,
  confirm:  new URL('../audio-review/interface/ui_confirm.wav', import.meta.url).href,
  focus:    new URL('../audio-review/interface/ui_focus.wav', import.meta.url).href,
  chitter:  new URL('../audio-review/creatures/creature_shallows_chitter.wav', import.meta.url).href,
  growl:    new URL('../audio-review/creatures/creature_wreckage_growl.wav', import.meta.url).href,
  close:    new URL('../audio-review/creatures/creature_close_growl.wav', import.meta.url).href,
  wounded:  new URL('../audio-review/creatures/creature_wounded_cry.wav', import.meta.url).href,
  deepcall: new URL('../audio-review/creatures/creature_deep_call.wav', import.meta.url).href,
};
const LOOPS = {
  ocean:  new URL('../audio-review/ambience/amb_shallows.wav', import.meta.url).href,
  rocket: new URL('../audio-review/ambience/amb_rocket_interior.wav', import.meta.url).href,
};

let unlocked = false, ctx = null, loop = null, loopKey = null;
const lastPlayed = {};

export function unlock() {
  if (unlocked) return;
  unlocked = true;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (loopKey) setLoop(loopKey, true);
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

export function setLoop(key, force = false) {
  if (key === loopKey && !force) return;
  loopKey = key;
  if (!unlocked) return;
  if (loop) loop.pause();
  loop = new Audio(LOOPS[key]);
  loop.loop = true; loop.volume = 0.28;
  loop.play().catch(() => {});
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
