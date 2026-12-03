/** UI用の短い効果音。ファイルは使わず、操作の瞬間だけ鳴らす。 */

const KEY = "dsc-muted";
let ctx = null;
let muted = false;

try {
  muted = localStorage.getItem(KEY) === "1";
} catch {
  muted = false;
}

function audio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slide) {
  if (muted) return;
  const a = audio();
  const osc = a.createOscillator();
  const amp = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), a.currentTime + dur);
  amp.gain.setValueAtTime(gain, a.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + dur);
  osc.connect(amp);
  amp.connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + dur + 0.02);
}

function rustle(dur, gain, cutoff) {
  if (muted) return;
  const a = audio();
  const n = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, n, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const amp = a.createGain();
  amp.gain.setValueAtTime(gain, a.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(a.destination);
  src.start();
}

export const sfx = {
  isMuted() {
    return muted;
  },
  label() {
    return muted ? "音オフ" : "音オン";
  },
  toggle() {
    muted = !muted;
    try {
      localStorage.setItem(KEY, muted ? "1" : "0");
    } catch {
      /* 保存できなくても切替自体は効く */
    }
    if (!muted) tone(660, 0.05, "sine", 0.04);
  },
  tap() {
    tone(620, 0.035, "sine", 0.03);
  },
  place() {
    rustle(0.09, 0.05, 280);
    tone(180, 0.08, "triangle", 0.04, 90);
  },
  remove() {
    rustle(0.07, 0.03, 500);
    tone(340, 0.06, "sine", 0.025, 180);
  },
  deny() {
    tone(160, 0.08, "sine", 0.04);
  },
  paper() {
    rustle(0.1, 0.03, 1400);
    tone(520, 0.05, "sine", 0.015);
  },
  close() {
    tone(440, 0.05, "sine", 0.02, 260);
  },
  page() {
    rustle(0.05, 0.025, 1800);
  },
  tick() {
    tone(740, 0.025, "sine", 0.02);
  },
  foot() {
    rustle(0.04, 0.014, 320);
  },
  back() {
    tone(360, 0.07, "sine", 0.02, 200);
  },
  coin() {
    tone(880, 0.06, "sine", 0.035);
    setTimeout(() => tone(1175, 0.08, "sine", 0.03), 45);
  },
  hurt() {
    tone(230, 0.09, "sine", 0.04, 110);
  },
  death() {
    tone(320, 0.22, "sine", 0.045, 70);
  },
  ok() {
    tone(523, 0.07, "sine", 0.035);
    setTimeout(() => tone(784, 0.1, "sine", 0.03), 70);
  },
  chime() {
    tone(392, 0.08, "sine", 0.035);
    setTimeout(() => tone(523, 0.12, "sine", 0.03), 80);
  },
  act(name) {
    if (name === "start") this.chime();
    else if (name === "dawn") this.ok();
    else if (name === "modal") this.paper();
    else if (name === "close-modal") this.close();
    else if (name === "adv") this.page();
    else if (name === "speed" || name === "pause") this.tick();
    else if (name === "tool") this.tick();
    else if (name === "mute" || name === "room" || name === "remove" || name === "unlock" || name === "skip" || name === "skip-adv") return;
    else this.tap();
  },
  step(step, speed) {
    if (!step || muted) return;
    const loud = step.kind === "death" || (step.purchases > 0);
    if (speed >= 4 && !loud && step.kind !== "enter") return;
    if (step.kind === "death") this.death();
    else if (step.purchases > 0) this.coin();
    else if (step.kind === "fight" || step.kind === "trap" || step.kind === "poison" || step.kind === "curse") this.hurt();
    else if (step.kind === "clear") this.ok();
    else if (step.kind === "retreat" || step.kind === "leave" || step.kind === "turnaway") {
      if (speed <= 2) this.back();
    } else if (step.kind === "enter") this.tap();
    else if (speed <= 1 && ["empty", "rest", "lure", "regen"].includes(step.kind)) this.foot();
  },
};
