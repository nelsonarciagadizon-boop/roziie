const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  }
};

const rnd = (a, b) => a + Math.random() * (b - a);

// --- Day / Night Theme ---
const root = document.documentElement;
const themeBtn = $("#theme");

function applyTheme(mode) {
  if (mode === "light" || mode === "dark") {
    root.dataset.theme = mode;
    store.set("theme", mode);
  } else {
    delete root.dataset.theme;
    store.del("theme");
  }
  const isDark =
    root.dataset.theme === "dark" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  themeBtn.textContent = isDark ? "☀" : "☾";
  themeBtn.setAttribute("aria-label", isDark ? "Switch to day" : "Switch to night");
}

applyTheme(store.get("theme"));
themeBtn?.addEventListener("click", () => {
  const isDark =
    root.dataset.theme === "dark" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  applyTheme(isDark ? "light" : "dark");
  setTimeout(makePetalSprite, 0);
});

// --- Soft Web Audio Chimes & Ambient Melody ---
const soundBtn = $("#sound");
let audioCtx = null;
let chimesEnabled = false;
let melodyTimer = null;
let noteIndex = 0;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

// iOS needs audio to be unlocked inside a real tap, and the "playback" session
// lets sound play even when the silent switch is on (iOS 17+).
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch {}
  const c = getAudioContext();
  if (!c) return;
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {}
}
["touchend", "pointerdown", "click"].forEach((ev) =>
  document.addEventListener(ev, unlockAudio, { once: true, passive: true })
);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && chimesEnabled) getAudioContext();
});

function playChime(freq = 523.25, duration = 1.1, volume = 0.14) {
  if (!chimesEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  } catch {}
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const MELODY = [659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33];
const playRandomChime = () =>
  playChime(SCALE[Math.floor(Math.random() * SCALE.length)], rnd(0.85, 1.4), 0.13);

function startAmbientMelody() {
  stopAmbientMelody();
  melodyTimer = setInterval(() => {
    if (!chimesEnabled) return;
    const freq = MELODY[noteIndex % MELODY.length];
    noteIndex++;
    playChime(freq, 1.4, 0.07);
  }, 1600);
}

function stopAmbientMelody() {
  if (melodyTimer) {
    clearInterval(melodyTimer);
    melodyTimer = null;
  }
}

soundBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  chimesEnabled = !chimesEnabled;
  soundBtn.setAttribute("aria-pressed", String(chimesEnabled));
  if (chimesEnabled) {
    unlockAudio();
    playChime(659.25, 1.0, 0.15);
    setTimeout(() => playChime(783.99, 1.1, 0.15), 180);
    setTimeout(() => playChime(1046.5, 1.3, 0.15), 360);
    startAmbientMelody();
  } else {
    stopAmbientMelody();
  }
});

// --- Sky Canvas (Fireflies / Twinkles) ---
const canvas = $("#sky");
const ctx = canvas?.getContext("2d");
const stars = [];

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function initStars(count = 28) {
  stars.length = 0;
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rnd(0, innerWidth),
      y: rnd(0, innerHeight * 0.85),
      r: rnd(1, 2.4),
      phase: rnd(0, TAU),
      speed: rnd(0.008, 0.022),
      vx: rnd(-0.15, 0.15),
      vy: rnd(-0.12, 0.08)
    });
  }
}

resizeCanvas();
initStars();
let resizeTimer;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizeCanvas();
    initStars();
  }, 150);
});

// --- Butterflies ---
const fliesLayer = $("#flies");
const butterflies = [];
const MAX_BUTTERFLIES = 12;

class Butterfly {
  constructor(x, y, targetX = null, targetY = null) {
    this.x = x ?? rnd(innerWidth * 0.15, innerWidth * 0.85);
    this.y = y ?? rnd(innerHeight * 0.15, innerHeight * 0.75);
    this.vx = rnd(-1.4, 1.4);
    this.vy = rnd(-1.1, 1.1);
    this.tx = targetX;
    this.ty = targetY;
    this.angle = rnd(0, TAU);
    this.free = false;
    this.flapDur = rnd(0.22, 0.36).toFixed(2) + "s";

    this.el = document.createElement("div");
    this.el.className = "butterfly";
    this.el.style.setProperty("--flap", this.flapDur);
    this.el.innerHTML = `
      <svg viewBox="0 0 100 84" aria-hidden="true">
        <g class="wings">
          <use href="#wing" />
          <use href="#wing" transform="translate(100 0) scale(-1 1)" />
        </g>
        <ellipse cx="50" cy="43" rx="2.2" ry="13" fill="#2b4c6f" />
        <path d="M49 30Q44 21 39 19M51 30Q56 21 61 19" fill="none" stroke="#2b4c6f" stroke-width="1.2" stroke-linecap="round" />
      </svg>
    `;
    fliesLayer?.appendChild(this.el);
    this.render();
  }

  step(t) {
    this.angle += rnd(-0.14, 0.14);

    if (this.tx !== null && this.ty !== null) {
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 28) {
        this.tx = null;
        this.ty = null;
        this.free = false;
      } else {
        this.vx += (dx / dist) * 0.14;
        this.vy += (dy / dist) * 0.14;
      }
    } else {
      this.vx += Math.cos(this.angle) * 0.05;
      this.vy += Math.sin(this.angle * 1.3 + t * 0.001) * 0.05;
    }

    const pad = 40;
    if (this.x < pad) this.vx += 0.18;
    if (this.x > innerWidth - pad) this.vx -= 0.18;
    if (this.y < pad && !this.free) this.vy += 0.18;
    if (this.y > innerHeight - pad) this.vy -= 0.18;

    const speed = Math.hypot(this.vx, this.vy);
    const maxSpeed = this.tx !== null ? 4.2 : 2.3;
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx;
    this.y += this.vy;
    this.render();
  }

  render() {
    const tilt = Math.max(-28, Math.min(28, this.vx * 8));
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
  }

  destroy() {
    this.el.remove();
  }
}

function spawnButterflyBurst(x, y, count = 4) {
  for (let i = 0; i < count; i++) {
    if (butterflies.length >= MAX_BUTTERFLIES) {
      const oldest = butterflies.shift();
      oldest?.destroy();
    }
    const angle = (TAU / count) * i + rnd(-0.3, 0.3);
    const dist = rnd(70, 170);
    butterflies.push(
      new Butterfly(
        x + rnd(-16, 16),
        y + rnd(-16, 16),
        x + Math.cos(angle) * dist,
        y + Math.sin(angle) * dist
      )
    );
  }
  playRandomChime();
}

// Initial butterflies
for (let i = 0; i < 4; i++) {
  butterflies.push(new Butterfly());
}

// --- Petals & Hearts ---
// --- Petals (drawn on a lightweight canvas, sprite pre-rendered at 2x for crisp edges) ---
const petalCanvas = document.createElement("canvas");
petalCanvas.setAttribute("aria-hidden", "true");
petalCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1";
document.body.appendChild(petalCanvas);
const pctx = petalCanvas.getContext("2d");
const PETAL_DPR = 1;
const MAX_PETALS = 44;
const petals = [];
const sprite = document.createElement("canvas");
sprite.width = 48;
sprite.height = 72;

function resizePetalCanvas() {
  petalCanvas.width = Math.floor(innerWidth * PETAL_DPR);
  petalCanvas.height = Math.floor(innerHeight * PETAL_DPR);
  pctx.setTransform(PETAL_DPR, 0, 0, PETAL_DPR, 0, 0);
}

function makePetalSprite() {
  const cs = getComputedStyle(root);
  const c1 = cs.getPropertyValue("--petal1").trim() || "#eef7ff";
  const c2 = cs.getPropertyValue("--petal2").trim() || "#8dbde8";
  const g = sprite.getContext("2d");
  const w = sprite.width - 4;
  const h = sprite.height - 4;
  g.clearRect(0, 0, sprite.width, sprite.height);
  g.save();
  g.translate(2, 2);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, h);
  g.bezierCurveTo(-w * 0.1, h * 0.3, w * 0.3, 0, w, 0);
  g.bezierCurveTo(w * 1.05, h * 0.7, w * 0.7, h, 0, h);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(w * 0.08, h * 0.92);
  g.quadraticCurveTo(w * 0.4, h * 0.5, w * 0.9, h * 0.08);
  g.stroke();
  g.restore();
}

function newPetal(x, y) {
  const w = rnd(10, 20);
  return {
    x: x ?? rnd(0, innerWidth),
    y: y ?? -30,
    w,
    h: w * 1.5,
    vy: rnd(0.35, 0.9),
    sway: rnd(0.4, 1.2),
    swayPhase: rnd(0, TAU),
    swaySpeed: rnd(0.0008, 0.0018),
    rot: rnd(0, TAU),
    vr: rnd(-0.0025, 0.0025),
    tumble: rnd(0, TAU),
    tumbleSpeed: rnd(0.001, 0.003)
  };
}

function spawnPetal(x = rnd(0, innerWidth)) {
  if (RM || document.hidden) return;
  if (petals.length >= MAX_PETALS) petals.shift();
  petals.push(newPetal(x));
}

function updatePetals(dt, now) {
  if (!pctx) return;
  pctx.clearRect(0, 0, innerWidth, innerHeight);
  if (RM) return;
  if (petals.length < MAX_PETALS && Math.random() < 0.12) petals.push(newPetal());
  pctx.globalAlpha = 0.88;
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.y += p.vy * dt * 0.06 * 2;
    p.x += Math.sin(now * p.swaySpeed + p.swayPhase) * p.sway * dt * 0.06;
    p.rot += p.vr * dt;
    p.tumble += p.tumbleSpeed * dt;
    if (p.y > innerHeight + 30) {
      petals.splice(i, 1);
      continue;
    }
    const flip = Math.max(0.35, Math.abs(Math.cos(p.tumble)));
    pctx.setTransform(PETAL_DPR, 0, 0, PETAL_DPR, p.x * PETAL_DPR, p.y * PETAL_DPR);
    pctx.rotate(p.rot);
    pctx.scale(flip, 1);
    pctx.drawImage(sprite, -p.w / 2, -p.h / 2, p.w, p.h);
  }
  pctx.globalAlpha = 1;
  pctx.setTransform(PETAL_DPR, 0, 0, PETAL_DPR, 0, 0);
}

makePetalSprite();
resizePetalCanvas();
for (let i = 0; i < 22; i++) petals.push(newPetal(undefined, rnd(0, innerHeight)));
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resizePetalCanvas, 150);
});

function spawnHeart(x, y, dx = rnd(-45, 45), dy = rnd(-90, -45), size = `${rnd(14, 24)}px`) {
  if (RM) return;
  const h = document.createElement("span");
  h.className = "heart";
  h.textContent = "♡";
  h.style.setProperty("--x", `${x}px`);
  h.style.setProperty("--y", `${y}px`);
  h.style.setProperty("--dx", `${dx}px`);
  h.style.setProperty("--dy", `${dy}px`);
  h.style.setProperty("--s", size);
  document.body.appendChild(h);
  h.addEventListener("animationend", () => h.remove(), { once: true });
}


// --- Heart Swirl Button ---
$("#swirl")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const cx = innerWidth * 0.5;
  const cy = innerHeight * 0.42;
  const scale = Math.min(innerWidth, innerHeight) * 0.14;
  const points = 24;

  for (let i = 0; i < points; i++) {
    const a = (TAU * i) / points;
    const hx = 16 * Math.pow(Math.sin(a), 3);
    const hy = -(
      13 * Math.cos(a) -
      5 * Math.cos(2 * a) -
      2 * Math.cos(3 * a) -
      Math.cos(4 * a)
    );
    const px = cx + (hx / 16) * scale;
    const py = cy + (hy / 16) * scale;
    setTimeout(() => {
      spawnHeart(px, py, rnd(-20, 20), rnd(-55, -20), "18px");
    }, i * 35);
  }

  butterflies.forEach((b, idx) => {
    const a = (TAU * idx) / Math.max(1, butterflies.length);
    const hx = 16 * Math.pow(Math.sin(a), 3);
    const hy = -(
      13 * Math.cos(a) -
      5 * Math.cos(2 * a) -
      2 * Math.cos(3 * a) -
      Math.cos(4 * a)
    );
    b.tx = cx + (hx / 16) * scale * 1.25;
    b.ty = cy + (hy / 16) * scale * 1.25;
  });

  playChime(783.99, 1.2, 0.15);
});

const tip = $("#tip");

// --- Toast ---
const toast = $("#toast");
let toastTimer;
function showToast(text, ms = 3600, long = false) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.toggle("long", long);
  // inline styles so the long message still fits even if style.css is outdated
  toast.style.cssText = long
    ? "max-width:min(88vw,460px);max-height:72vh;overflow-y:auto;padding:20px 24px;text-align:left;white-space:pre-line;font-weight:500;font-size:clamp(1rem,3.4vw,1.2rem);line-height:1.55;pointer-events:auto;cursor:pointer;-webkit-overflow-scrolling:touch;"
    : "";
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), ms);
}
toast?.addEventListener("click", (e) => {
  e.stopPropagation();
  toast.classList.remove("show");
});

// --- Secret message card: wide (landscape) card, one page at a time ---
function openSecretCard(text) {
  if (!document.getElementById("secretCardStyle")) {
    const st = document.createElement("style");
    st.id = "secretCardStyle";
    st.textContent = `
#secretCard{position:fixed;left:50%;top:50%;z-index:7;width:min(92vw,880px);max-height:88vh;display:flex;flex-direction:column;gap:14px;padding:clamp(18px,3vw,30px);border-radius:18px;background:linear-gradient(var(--paper1),var(--paper2));color:var(--ink);border:1px solid rgba(111,169,222,.3);box-shadow:0 24px 70px rgba(20,50,95,.45);opacity:0;transform:translate(-50%,-50%) scale(.96);pointer-events:none;transition:opacity .5s,transform .5s;user-select:text}
#secretCard.open{opacity:1;transform:translate(-50%,-50%) scale(1);pointer-events:auto}
#secretCard .sc-body{min-height:clamp(130px,26vh,230px);overflow-y:auto;display:flex;flex-direction:column;justify-content:center;gap:.8em;text-align:center;font:italic 500 clamp(1.05rem,2.3vw,1.4rem)/1.55 "Cormorant Garamond",Georgia,serif}
#secretCard .sc-body p{margin:0}
#secretCard .sc-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}
#secretCard .sc-count{font:italic 1rem "Cormorant Garamond",Georgia,serif;color:var(--ink2)}
#secretCard .sc-btn{padding:8px 18px;border:0;border-radius:999px;background:#6fa9de;color:#fff;font:600 1.05rem "Cormorant Garamond",Georgia,serif;cursor:pointer;box-shadow:0 4px 12px rgba(40,90,140,.22)}
#secretCard .sc-btn.ghost{background:transparent;color:var(--ink2);box-shadow:none}
#secretCard .sc-btn:focus-visible{outline:2px solid #6fa9de}`;
    document.head.appendChild(st);
  }

  // group paragraphs into pages
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const pages = [];
  let cur = [];
  let len = 0;
  for (const p of paras) {
    if (cur.length && len + p.length > 520) {
      pages.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += p.length;
  }
  if (cur.length) pages.push(cur);

  let card = document.getElementById("secretCard");
  if (card) card.remove();
  card = document.createElement("div");
  card.id = "secretCard";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Secret message");
  card.innerHTML =
    '<div class="sc-body" aria-live="polite"></div>' +
    '<div class="sc-foot"><button type="button" class="sc-btn ghost" data-act="back">‹ Back</button>' +
    '<span class="sc-count"></span>' +
    '<button type="button" class="sc-btn" data-act="next">Next ›</button></div>';
  document.body.appendChild(card);
  card.addEventListener("click", (e) => e.stopPropagation());

  const body = card.querySelector(".sc-body");
  const count = card.querySelector(".sc-count");
  const back = card.querySelector('[data-act="back"]');
  const next = card.querySelector('[data-act="next"]');
  let i = 0;

  function render() {
    body.replaceChildren(
      ...pages[i].map((t) => {
        const p = document.createElement("p");
        p.textContent = t;
        return p;
      })
    );
    body.scrollTop = 0;
    count.textContent = `${i + 1} / ${pages.length}`;
    back.style.visibility = i === 0 ? "hidden" : "visible";
    next.textContent = i === pages.length - 1 ? "Close ♡" : "Next ›";
  }

  function close() {
    card.classList.remove("open");
    removeEventListener("keydown", onKey);
  }

  function go(d) {
    if (d > 0 && i === pages.length - 1) return close();
    i = Math.max(0, Math.min(pages.length - 1, i + d));
    render();
  }

  function onKey(e) {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "Escape") close();
  }

  back.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  addEventListener("keydown", onKey);

  render();
  requestAnimationFrame(() => card.classList.add("open"));
  return card;
}

// --- Side Note + Easter Egg (tap 5 times quickly) ---
const SECRET_MESSAGE = `hello, anneee!!

hahahahahahahahaha kung makita mo itong secret message, well, congrats cuz mababasa mo how i care abt u. wuhahahahaha. so yeahhh.

u know naman na i like you, wuahahahahaha, and honestly, idk bakit hanggang ngayon may feelings pa rin ako sa'yo. hindi ko rin maintindihan eh. akala ko before, eventually mawawala rin, pero here i am, still having these feelings for you. hahahahaha.

but kidding aside, i just want you to know na i genuinely appreciate you. even the simplest conversations we have can make my day better. hindi ko alam kung aware ka, pero somehow, you became someone na i look forward to talking to. there's just something about you that makes ordinary days feel a little more special.

and kahit hindi ko alam kung ano ba talaga ang thoughts mo about my confession before, i hope you know na i'm not expecting anything from you. i don't want you to feel pressured to say something or give me an answer just because i shared my feelings. i respect whatever you feel, and i understand naman na everyone has their own pace when it comes to these things.

and if ever you have those days na everything feels overwhelming, i hope you remember na you're doing better than you think. you deserve good things, genuine happiness, and all the peace that life can offer.

i don't know what the future holds, and honestly, i'm not trying to figure everything out right now. i'm just happy that i got to know you, and i'm grateful that somehow, our paths crossed.

so ayun lang muna. hahahahaha. ang haba na pala nito, parang essay na ata instead of a secret message. 

anyway, please take care of yourself always, anneee! keep being you, and don't forget to smile. i wish you nothing but the best, always.

wuhahahahahaha, end of secret message. byeeeeee!!`;
let secretTaps = 0;
let secretTimer;
$("#sideNote")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const rect = e.currentTarget.getBoundingClientRect();
  spawnButterflyBurst(rect.right, rect.top + rect.height / 2, 5);
  spawnHeart(rect.left + rect.width / 2, rect.top, 0, -60, "20px");

  secretTaps++;
  clearTimeout(secretTimer);
  secretTimer = setTimeout(() => (secretTaps = 0), 2000);
  if (secretTaps >= 5) {
    secretTaps = 0;
    tip?.classList.add("gone");
    const secretEl = openSecretCard(SECRET_MESSAGE);

    // butterflies come out of the message itself
    const tr = secretEl.getBoundingClientRect();
    spawnButterflyBurst(tr.left + tr.width / 2, tr.top + tr.height / 2, 8);

    // petal rain
    if (!RM) {
      for (let i = 0; i < 32; i++) petals.push(newPetal(rnd(0, innerWidth), rnd(-320, -30)));
    }

    // rising hearts
    for (let i = 0; i < 14; i++) {
      setTimeout(
        () => spawnHeart(rnd(innerWidth * 0.15, innerWidth * 0.85), innerHeight * 0.75, rnd(-25, 25), rnd(-260, -160), `${rnd(16, 26)}px`),
        i * 80
      );
    }

    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => playChime(f, 1.3, 0.14), i * 160));
  }
});

// --- Bouquet Subtle Parallax (throttled to one update per frame) ---
const bouquet = $("#bouquet");
let parallaxQueued = false;
let pointerX = 0;
let pointerY = 0;
addEventListener("pointermove", (e) => {
  if (RM || !bouquet) return;
  pointerX = e.clientX;
  pointerY = e.clientY;
  if (parallaxQueued) return;
  parallaxQueued = true;
  requestAnimationFrame(() => {
    parallaxQueued = false;
    const nx = (pointerX / innerWidth - 0.5) * -14;
    const ny = (pointerY / innerHeight - 0.5) * -8;
    bouquet.style.setProperty("--px", `${nx.toFixed(1)}px`);
    bouquet.style.setProperty("--py", `${ny.toFixed(1)}px`);
  });
});

// --- Tap Anywhere for Butterflies & Tip Dismiss ---
document.addEventListener("click", (e) => {
  if (e.target.closest("button, dialog, .envelope, .side-note")) return;
  tip?.classList.add("gone");
  spawnButterflyBurst(e.clientX, e.clientY, 3);
  spawnPetal(e.clientX);
});

// --- Letter Dialog, Date & Reply Box ---
const envelope = $("#envelope");
const dialog = $("#letter");
const dateEl = $("#date");
const replyInput = $("#replyInput");
const replyStatus = $("#replyStatus");
const copyReplyBtn = $("#copyReplyBtn");

if (dateEl) {
  dateEl.textContent = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

const savedReply = store.get("rozzie_reply_text");
if (savedReply && replyInput) {
  replyInput.value = savedReply;
}

replyInput?.addEventListener("input", () => {
  store.set("rozzie_reply_text", replyInput.value);
  if (replyStatus) replyStatus.textContent = "Saved in browser ✓";
});

copyReplyBtn?.addEventListener("click", async () => {
  const text = replyInput?.value.trim();
  if (!text) {
    if (replyStatus) replyStatus.textContent = "Write a message first ✦";
    replyInput?.focus();
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    if (replyStatus) replyStatus.textContent = "Copied! Paste it in chat to send ♡";
    playChime(880.0, 0.9, 0.14);
  } catch {
    replyInput?.select();
    document.execCommand("copy");
    if (replyStatus) replyStatus.textContent = "Copied! Paste it in chat to send ♡";
  }
});

envelope?.addEventListener("click", (e) => {
  e.stopPropagation();
  envelope.classList.add("open");
  playChime(587.33, 0.95, 0.14);
  setTimeout(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, 360);
});

dialog?.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});

dialog?.addEventListener("close", () => {
  envelope?.classList.remove("open");
});

// --- Bouquet: rasterize the SVG once at a lower resolution (much lighter to animate) ---
(function rasterizeBouquet() {
  const svg = $("#bouquet svg");
  if (!svg || !bouquet) return;

  const clone = svg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "600");
  clone.setAttribute("height", "720");
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent =
    ".stem{fill:none;stroke:#5a8a69;stroke-width:9;stroke-linecap:round}" +
    ".stem-hi{fill:none;stroke:#8dbb9a;stroke-width:2.6;stroke-linecap:round;stroke-opacity:.6}";
  clone.insertBefore(style, clone.firstChild);

  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" })
  );
  const img = new Image();
  const flat = document.createElement("canvas");
  flat.setAttribute("role", "img");
  flat.setAttribute("aria-label", svg.getAttribute("aria-label") || "Bouquet of light blue lilies");
  flat.style.cssText =
    "display:block;width:100%;height:100%;transform-origin:50% 100%;will-change:transform;" +
    (RM ? "" : "animation:sway 7.5s ease-in-out infinite;");
  const fctx = flat.getContext("2d");

  function draw() {
    const scale = Math.min(window.devicePixelRatio || 1, 1.25);
    const w = Math.max(1, Math.round(bouquet.clientWidth * scale));
    const h = Math.round((w * 720) / 600);
    if (flat.width === w && flat.height === h) return;
    flat.width = w;
    flat.height = h;
    fctx.imageSmoothingQuality = "high";
    fctx.clearRect(0, 0, w, h);
    fctx.drawImage(img, 0, 0, w, h);
  }

  img.onload = () => {
    draw();
    svg.replaceWith(flat);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;

  let t;
  addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(() => img.complete && draw(), 200);
  });
})();

// --- Animation Loop (pauses when tab hidden or letter is open) ---
let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);

  const dt = Math.min(40, now - lastTime);
  lastTime = now;

  if (document.hidden || dialog?.open) return;

  if (ctx) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = "rgb(180, 220, 255)";
    for (const s of stars) {
      s.phase += s.speed * dt * 0.06;
      s.x = (s.x + s.vx * dt * 0.06 + innerWidth) % innerWidth;
      s.y = (s.y + s.vy * dt * 0.06 + innerHeight) % innerHeight;
      ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  updatePetals(dt, now);

  if (!RM) {
    for (const b of butterflies) b.step(now);
  }
}

requestAnimationFrame(frame);

// --- Intro: sound reminder (shown on open) ---
const intro = $("#intro");
if (intro && typeof intro.showModal === "function") {
  intro.showModal();
  $("#introSound")?.addEventListener("click", () => {
    unlockAudio();
    if (soundBtn && soundBtn.getAttribute("aria-pressed") !== "true") soundBtn.click();
    intro.close();
  });
  $("#introSkip")?.addEventListener("click", () => intro.close());
}
