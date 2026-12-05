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
  hullKnocks: '/audio/hull-knocks.wav',
};
const LOOPS = {
  ocean:  new URL('../audio-review/ambience/amb_shallows.wav', import.meta.url).href,
  rocket: new URL('../audio-review/ambience/amb_rocket_interior.wav', import.meta.url).href,
  story: '/audio/ocean-bed.wav',
};

let unlocked = false, ctx = null, loop = null, loopKey = null;
const lastPlayed = {};

export function unlock() {
  if (unlocked) return;
  unlocked = true;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (loopKey) setLoop(loopKey, true);
}

export function play(key, { volume = 0.7, throttle = 0 } = {}) {
  if (!unlocked || !SOUNDS[key]) return;
  const now = performance.now();
  if (throttle && now - (lastPlayed[key] || 0) < throttle * 1000) return;
  lastPlayed[key] = now;
  const a = new Audio(SOUNDS[key]);
  a.volume = volume;
  a.play().catch(() => {});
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
