'use strict';

/* ============================================================
   Ember — a pomodoro you can shape
   Settings, timer, tasks, soundscape, scenes, celebrations.
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const byId = (id) => document.getElementById(id);

/* ---------- elements ---------- */
const els = {
  stage: byId('stage'), bg: byId('bg'),
  clockTime: byId('clockTime'), clockPhase: byId('clockPhase'), clockRound: byId('clockRound'),
  startBtn: byId('startBtn'), startLabel: byId('startLabel'),
  resetBtn: byId('resetBtn'), skipBtn: byId('skipBtn'),
  dialProgress: byId('dialProgress'), dialHead: byId('dialHead'),
  phasePill: byId('phasePill'), roundDots: byId('roundDots'),
  hintLine: byId('hintLine'), hintGoal: byId('hintGoal'),
  taskList: byId('taskList'), taskForm: byId('taskForm'), taskInput: byId('taskInput'),
  taskMeta: byId('taskMeta'), taskEmpty: byId('taskEmpty'), taskFocusLabel: byId('taskFocusLabel'),
  clearDone: byId('clearDone'),
  mixer: byId('mixer'), ambientToggle: byId('ambientToggle'),
  streakText: byId('streakText'), footCount: byId('footCount'), announcer: byId('announcer'),
  toast: byId('toast'),
  drawer: byId('drawer'), drawerScrim: byId('drawerScrim'),
  settingsOpen: byId('settingsOpen'), settingsClose: byId('settingsClose'),
  themeSwatches: byId('themeSwatches'), sceneGrid: byId('sceneGrid'),
  fontChoice: byId('fontChoice'), motionChoice: byId('motionChoice'), chimeChoice: byId('chimeChoice'),
  bgUpload: byId('bgUpload'), bgClear: byId('bgClear'),
  focusVeil: byId('focusVeil'), focusTime: byId('focusTime'), focusModeName: byId('focusModeName'), focusExit: byId('focusExit'),
  fx: byId('fx'), weekChart: byId('weekChart'),
  statRounds: byId('statRounds'), statMinutes: byId('statMinutes'), statStreak: byId('statStreak'),
  exportBtn: byId('exportBtn'), importBtn: byId('importBtn'), importFile: byId('importFile'), resetAll: byId('resetAll'),
  testChime: byId('testChime'),
  soundToggle: byId('soundToggle'), themeToggle: byId('themeToggle'), fullscreenToggle: byId('fullscreenToggle'),
};

/* ---------- constants ---------- */
const STORE_KEY = 'ember.pomodoro.v1';
const STATS_KEY = 'ember.stats.v2';
const TASKS_KEY = 'ember.tasks.v1';
const MIX_KEY = 'ember.mix.v1';
const IMG_KEY = 'ember.bgimage.v1';
const THEME_KEYS = ['ember', 'dusk', 'paper', 'ink'];
const THEME_NAMES = ['Ember', 'Dusk', 'Paper', 'Ink'];
const THEME_HUE = { ember: 14, dusk: 262, paper: 30, ink: 74 };
const SCENE_KEYS = ['aurora', 'embers', 'mesh', 'horizon', 'rings', 'stars', 'image', 'none'];
const SCENE_NAMES = ['Aurora', 'Embers', 'Mesh', 'Horizon', 'Rings', 'Stars', 'Image', 'None'];
const AMBIENTS = ['rain', 'waves', 'cafe', 'wind'];
const PHASES = ['focus', 'short', 'long'];
const MODE_LABEL = { focus: 'Focus', short: 'Short break', long: 'Long break' };

/* storage that never throws (private mode, sandboxed previews) */
function readLS(k) { try { return localStorage.getItem(k); } catch { return null; } }
function writeLS(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
function delLS(k) { try { localStorage.removeItem(k); } catch {} }

/* ---------- settings store ---------- */
const defaults = () => ({
  theme: 'ember', scene: 'aurora', font: 'grotesk', motion: 'full', chime: 'bell',
  focusMin: 25, shortMin: 5, longMin: 15, roundInterval: 4,
  autoStartBreaks: false, autoStartFocus: false, dailyGoal: 0, tickSound: false,
  tabular: true, hideSeconds: false, showRing: true, showRounds: true,
  grain: true, focusVeil: false, wash: false, celebrate: true,
  alarm: true, quiet: false, notify: false, volume: 80, ambientVol: 55,
  hue: null, glow: 55,
  lastPhase: 'focus', cyclePos: 0, pausedRemaining: null,
});
let S = (() => {
  try { return { ...defaults(), ...JSON.parse((readLS(STORE_KEY) || '{}')) }; }
  catch { return defaults(); }
})();
const save = () => writeLS(STORE_KEY, JSON.stringify(S));
const set = (key, val) => { S[key] = val; save(); };

/* ---------- dates ---------- */
const dayKey = (d = new Date()) => {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- history ---------- */
const history = (() => {
  let data = { minutes: {}, rounds: {} };
  const load = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(STATS_KEY) || 'null');
      if (raw && raw.minutes) data = { minutes: {}, rounds: {}, ...raw };
      else {
        // migrate the flat legacy map, if present
        const legacy = JSON.parse(localStorage.getItem('ember.stats') || 'null');
        if (legacy && typeof legacy === 'object') {
          Object.entries(legacy).forEach(([k, v]) => { if (typeof v === 'number') data.minutes[k] = v; });
        }
      }
    } catch { data = { minutes: {}, rounds: {} }; }
  };
  const store = () => localStorage.setItem(STATS_KEY, JSON.stringify(data));
  const add = (mins) => {
    const k = dayKey();
    data.minutes[k] = (data.minutes[k] || 0) + mins;
    data.rounds[k] = (data.rounds[k] || 0) + 1;
    store();
  };
  const today = () => data.minutes[dayKey()] || 0;
  const roundsToday = () => data.rounds[dayKey()] || 0;
  const last7 = () => Array.from({ length: 7 }, (_, i) => {
    const k = dayKey(addDays(new Date(), i - 6));
    return { key: k, mins: data.minutes[k] || 0 };
  });
  const total = () => Object.values(data.minutes).reduce((a, b) => a + b, 0);
  const streak = () => {
    let n = 0, d = new Date();
    if (!data.minutes[dayKey(d)]) d = addDays(d, -1);
    while (data.minutes[dayKey(d)]) { n++; d = addDays(d, -1); }
    return n;
  };
  const snapshot = () => ({ minutes: data.minutes, rounds: data.rounds });
  const restore = (blob) => {
    if (blob && blob.minutes) data = { minutes: blob.minutes, rounds: blob.rounds || {} };
    store();
  };
  return { load, add, today, roundsToday, last7, total, streak, snapshot, restore };
})();

/* ---------- tasks ---------- */
const tasks = (() => {
  let list = [];
  let activeId = null;
  const load = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(TASKS_KEY) || 'null');
      list = raw && Array.isArray(raw.list) ? raw.list : [];
      activeId = raw ? raw.activeId : null;
    } catch { list = []; }
    const today = dayKey();
    list = list.filter(t => !t.done || t.doneOn === today);
  };
  const store = () => localStorage.setItem(TASKS_KEY, JSON.stringify({ list, activeId }));
  const all = () => list;
  const replace = (arr, active) => { list = Array.isArray(arr) ? arr : []; activeId = active || null; store(); };
  const add = (text) => {
    const t = { id: uid(), text: text.trim(), done: false, poms: 0, doneOn: null };
    list.unshift(t);
    if (!activeId) activeId = t.id;
    store();
  };
  const remove = (id) => { list = list.filter(t => t.id !== id); if (activeId === id) activeId = null; store(); };
  const toggle = (id) => {
    const t = list.find(t => t.id === id); if (!t) return;
    t.done = !t.done; t.doneOn = t.done ? dayKey() : null;
    if (t.done && activeId === id) activeId = null;
    store();
  };
  const setActive = (id) => { activeId = id; store(); };
  const clearDone = () => { list = list.filter(t => !t.done); store(); };
  const bumpPom = () => { const t = active(); if (t) { t.poms++; store(); } };
  const active = () => list.find(t => t.id === activeId && !t.done) || null;
  return { load, all, add, remove, toggle, setActive, clearDone, bumpPom, active, replace };
})();

/* ---------- audio engine ---------- */
const audio = (() => {
  let ctx = null, master = null, ambientBus = null;
  const live = {};            // ambient id -> { nodes: [], gains: [{g, base}] }
  let collecting = null;

  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = S.volume / 100;
      master.connect(ctx.destination);
      ambientBus = ctx.createGain();
      ambientBus.gain.value = ambientLevel();
      ambientBus.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const ambientLevel = () => (S.quiet ? 0 : S.ambientVol / 100);
  const setAmbientVolume = (v) => { S.ambientVol = v; if (ambientBus) ambientBus.gain.setTargetAtTime(ambientLevel(), ctx.currentTime, .08); };
  const setMasterVolume = (v) => { S.volume = v; if (master) master.gain.setTargetAtTime(v / 100, ctx.currentTime, .08); };

  const track = (node) => { if (collecting) collecting.nodes.push(node); return node; };
  const gainNode = (base) => {
    const g = ctx.createGain(); g.gain.value = base;
    if (collecting) collecting.gains.push({ g, base });
    return g;
  };
  const noise = (secs = 2) => {
    const buf = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  const GEN = {
    rain(c) {
      const src = track(c.createBufferSource()); src.buffer = noise(); src.loop = true;
      const hp = track(c.createBiquadFilter()); hp.type = 'highpass'; hp.frequency.value = 500;
      const lp = track(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 5200;
      const g = gainNode(.22); src.connect(hp).connect(lp).connect(g).connect(ambientBus);
      const src2 = track(c.createBufferSource()); src2.buffer = noise(); src2.loop = true;
      const bp = track(c.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = .6;
      const g2 = gainNode(.1); src2.connect(bp).connect(g2).connect(ambientBus);
      src.start(); src2.start();
    },
    waves(c) {
      const src = track(c.createBufferSource()); src.buffer = noise(4); src.loop = true;
      const lp = track(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = .9;
      const g = gainNode(.3); src.connect(lp).connect(g).connect(ambientBus);
      const lfo = track(c.createOscillator()); lfo.frequency.value = .11;
      const lfoG = track(c.createGain()); lfoG.gain.value = 280;
      lfo.connect(lfoG).connect(lp.frequency); lfo.start();
      const sw = track(c.createOscillator()); sw.frequency.value = .11;
      const swG = track(c.createGain()); swG.gain.value = .12;
      sw.connect(swG).connect(g.gain); sw.start();
      src.start();
    },
    cafe(c) {
      const src = track(c.createBufferSource()); src.buffer = noise(); src.loop = true;
      const bp = track(c.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = .5;
      const g = gainNode(.18); src.connect(bp).connect(g).connect(ambientBus); src.start();
      for (let i = 0; i < 3; i++) {
        const o = track(c.createOscillator()); o.type = 'triangle'; o.frequency.value = 110 + i * 37;
        const m = track(c.createOscillator()); m.frequency.value = .7 + i * .4;
        const mG = track(c.createGain()); mG.gain.value = 18;
        m.connect(mG).connect(o.frequency); m.start(); o.start();
        const og = gainNode(.012); o.connect(og).connect(ambientBus);
      }
    },
    wind(c) {
      const src = track(c.createBufferSource()); src.buffer = noise(); src.loop = true;
      const lp = track(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 700;
      const g = gainNode(.16); src.connect(lp).connect(g).connect(ambientBus); src.start();
      const lfo = track(c.createOscillator()); lfo.frequency.value = .08;
      const lfoG = track(c.createGain()); lfoG.gain.value = 380;
      lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    },
  };

  const startAmbient = (id) => {
    const c = ensure(); if (!c || live[id]) return;
    collecting = { nodes: [], gains: [] };
    GEN[id](c);
    live[id] = collecting; collecting = null;
    applyMixLevel(id, sound.vols[id] ?? 70);
  };
  const stopAmbient = (id) => {
    const entry = live[id]; if (!entry) return;
    entry.nodes.forEach(n => {
      try { if (n.stop) n.stop(); } catch {}
      try { n.disconnect(); } catch {}
    });
    delete live[id];
  };
  const applyMixLevel = (id, v) => {
    const entry = live[id]; if (!entry) return;
    entry.gains.forEach(({ g, base }) => g.gain.setTargetAtTime(base * (v / 100), ctx.currentTime, .06));
  };
  const stopAll = () => Object.keys(live).forEach(stopAmbient);

  const tone = ({ freq, type = 'sine', dur = .6, gain = .3, when = 0, end = null }) => {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + .02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0); o.stop(t0 + dur + .05);
  };
  const playChime = (chime) => {
    if (!S.alarm) return;
    if (chime === 'bell') {
      tone({ freq: 659, dur: 1.2, gain: .3 });
      tone({ freq: 880, when: .12, dur: 1.5, gain: .16 });
      tone({ freq: 659, when: 1.1, dur: 1.2, gain: .22 });
    } else if (chime === 'gong') {
      tone({ freq: 196, dur: 3, gain: .35, end: 96 });
      tone({ freq: 294, when: .04, dur: 2.2, gain: .12 });
    } else if (chime === 'chime') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, when: i * .12, dur: 1, gain: .22 }));
    } else {
      [0, .16, .32, .64, .8, .96].forEach(w => tone({ freq: 880, when: w, dur: .08, gain: .4, type: 'square' }));
    }
  };
  const tick = () => { if (!S.quiet) tone({ freq: 1046, dur: .03, gain: .08, type: 'triangle' }); };

  return { ensure, setAmbientVolume, setMasterVolume, startAmbient, stopAmbient, applyMixLevel, stopAll, playChime, tick };
})();

/* ---------- soundscape state ---------- */
const sound = { mix: { rain: true, waves: false, cafe: false, wind: false }, vols: { rain: 70, waves: 70, cafe: 70, wind: 70 } };
const loadMix = () => {
  try {
    const m = JSON.parse(localStorage.getItem(MIX_KEY) || 'null');
    if (m) {
      if (m.mix) AMBIENTS.forEach(k => { if (typeof m.mix[k] === 'boolean') sound.mix[k] = m.mix[k]; });
      if (m.vols) AMBIENTS.forEach(k => { if (typeof m.vols[k] === 'number') sound.vols[k] = m.vols[k]; });
    }
  } catch {}
};
const saveMix = () => localStorage.setItem(MIX_KEY, JSON.stringify({ mix: sound.mix, vols: sound.vols }));

/* ---------- timer ---------- */
const timer = {
  running: false,
  phase: PHASES.includes(S.lastPhase) ? S.lastPhase : 'focus',
  total: 0,
  remaining: 0,
  endsAt: null,
  cyclePos: S.cyclePos || 0,
  iv: null,
  lastSec: null,

  duration(phase = this.phase) {
    return { focus: S.focusMin, short: S.shortMin, long: S.longMin }[phase] * 60;
  },
  secondsLeft() {
    if (this.running) return Math.max(0, Math.ceil((this.endsAt - Date.now()) / 1000));
    return Math.ceil(this.remaining);
  },
  init() {
    this.total = this.duration();
    this.remaining = S.pausedRemaining != null ? Math.min(S.pausedRemaining, this.total) : this.total;
  },
  start() {
    if (this.running) return;
    audio.ensure();
    if (this.remaining <= 0) this.remaining = this.total;
    this.running = true;
    this.lastSec = null;
    this.endsAt = Date.now() + this.remaining * 1000;
    clearInterval(this.iv);
    this.iv = setInterval(() => this.frame(), 200);
    renderAll();
    updateHint();
  },
  pause() {
    if (!this.running) return;
    this.remaining = Math.max(0, (this.endsAt - Date.now()) / 1000);
    this.running = false;
    clearInterval(this.iv); this.iv = null;
    S.pausedRemaining = Math.ceil(this.remaining); save();
    renderAll();
    updateHint();
  },
  toggle() { this.running ? this.pause() : this.start(); },
  reset() {
    this.pause();
    this.remaining = this.total;
    this.lastSec = null;
    S.pausedRemaining = null; save();
    renderAll();
    updateHint();
  },
  setPhase(phase) {
    this.phase = phase;
    this.total = this.duration(phase);
    this.remaining = this.total;
    this.lastSec = null;
    S.lastPhase = phase; S.pausedRemaining = null; save();
    renderAll();
    flashClock();
  },
  frame() {
    const left = this.secondsLeft();
    if (left <= 0) { this.finish(); return; }
    if (left !== this.lastSec) {
      this.lastSec = left;
      renderClock();
      if (S.tickSound && timer.phase === 'focus' && left > 0) audio.tick();
    }
  },
  finish(countIt = true) {
    clearInterval(this.iv); this.iv = null;
    const donePhase = this.phase;
    this.running = false;
    if (donePhase === 'focus' && countIt) {
      history.add(Math.round(this.total / 60));
      tasks.bumpPom();
      this.cyclePos++;
      S.cyclePos = this.cyclePos % Math.max(1, S.roundInterval);
      save();
      renderTasks();
    }
    renderStats(); renderWeek(); updateStreak();
    if (countIt) celebrateAndChime(donePhase);

    let next;
    if (donePhase === 'focus') {
      next = countIt && this.cyclePos % S.roundInterval === 0 ? 'long' : 'short';
    } else {
      next = 'focus';
    }
    this.setPhase(next);
    const shouldAuto = next === 'focus' ? S.autoStartFocus : S.autoStartBreaks;
    if (shouldAuto) this.start();
    else { els.startLabel.textContent = 'Start'; }
  },
};
function flashClock() {
  const clock = els.clockTime.closest('.clock');
  clock.classList.add('is-switching');
  setTimeout(() => clock.classList.remove('is-switching'), 200);
}
function celebrateAndChime(donePhase) {
  if (S.celebrate) celebration.burst(donePhase === 'focus' ? 140 : 60);
  audio.playChime(S.chime);
  if (S.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(`${MODE_LABEL[donePhase]} finished`, { body: timer.phase === 'focus' ? 'Back to work.' : 'Take a breath.' });
  }
}

/* ---------- formatting & clock render ---------- */
const two = (n) => String(n).padStart(2, '0');
function fmt(sec) {
  sec = Math.max(0, Math.floor(sec));
  if (S.hideSeconds) return String(Math.ceil(sec / 60));
  return `${two(Math.floor(sec / 60))}:${two(sec % 60)}`;
}
function renderClock() {
  const left = timer.secondsLeft();
  els.clockTime.textContent = fmt(left);
  els.clockPhase.textContent = MODE_LABEL[timer.phase];
  const round = (timer.cyclePos % S.roundInterval) + 1;
  els.clockRound.textContent = `Round ${round} of ${S.roundInterval}`;
  if (S.showRing) {
    const C = 2 * Math.PI * 148;
    const frac = timer.total ? 1 - left / timer.total : 0;
    els.dialProgress.style.strokeDasharray = C;
    els.dialProgress.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
    els.dialHead.style.transform = `rotate(${(360 * frac).toFixed(2)}deg)`;
  }
  if (els.focusVeil.classList.contains('on')) els.focusTime.textContent = fmt(left);
  document.title = timer.running ? `${fmt(left)} · ${MODE_LABEL[timer.phase]} · Ember` : 'Ember · a pomodoro you can shape';
}
function renderPhases() {
  const btns = $$('.phase[data-phase-btn]');
  btns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.phaseBtn === timer.phase)));
  const btn = btns.find(b => b.dataset.phaseBtn === timer.phase);
  if (btn) {
    els.phasePill.style.left = `${btn.offsetLeft}px`;
    els.phasePill.style.width = `${btn.offsetWidth}px`;
  }
}
function renderRounds() {
  els.roundDots.innerHTML = '';
  const n = S.roundInterval;
  const pos = timer.phase === 'long' ? n : timer.cyclePos % n;
  for (let i = 1; i <= n; i++) {
    const d = document.createElement('span');
    d.className = 'dot' + (i <= pos ? ' done' : '') + (i === pos + 1 && timer.phase !== 'long' ? ' current' : '');
    els.roundDots.appendChild(d);
  }
}
function updateHint() {
  if (timer.running) els.hintLine.innerHTML = 'Running &middot; <kbd>Space</kbd> to pause';
  else if (timer.phase === 'focus') els.hintLine.innerHTML = 'Press <kbd>Space</kbd> to start';
  else els.hintLine.innerHTML = 'On a break &middot; <kbd>Space</kbd> to resume';
  els.hintGoal.textContent = S.dailyGoal > 0
    ? `${Math.min(history.roundsToday(), S.dailyGoal)} / ${S.dailyGoal} rounds today`
    : '';
}
function updateStreak() {
  els.streakText.textContent = `${history.today()} min today`;
  els.footCount.textContent = `${history.total()} min all time · ${history.streak()} day streak`;
}
function updateSoundButtons() {
  const any = AMBIENTS.some(a => sound.mix[a]);
  els.ambientToggle.setAttribute('aria-pressed', String(any));
  els.soundToggle.setAttribute('aria-pressed', String(!S.quiet));
  els.soundToggle.style.opacity = S.quiet ? '.5' : '';
}
function renderAll({ phase = false } = {}) {
  els.stage.dataset.running = String(timer.running);
  els.startLabel.textContent = timer.running ? 'Pause' : (timer.remaining < timer.total ? 'Resume' : 'Start');
  renderClock(); renderPhases(); renderRounds(); renderTasks(); renderMixer(); updateHint(); updateStreak(); updateSoundButtons(); updateFocusVeil();
  if (phase) flashClock();
}

/* ---------- task rendering ---------- */
function renderTasks() {
  const list = tasks.all();
  const active = tasks.active();
  els.taskList.innerHTML = '';
  list.forEach(t => {
    const li = document.createElement('li');
    li.className = 'task-item' + (t.done ? ' done' : '') + (active === t ? ' active' : '');

    const check = document.createElement('button');
    check.className = 'task-check';
    check.setAttribute('aria-label', `${t.done ? 'Reopen' : 'Complete'} ${t.text}`);
    check.innerHTML = '<svg viewBox="0 0 16 16" fill="none"><path d="m2.5 8.5 3.4 3.4L13.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    check.addEventListener('click', (e) => { e.stopPropagation(); tasks.toggle(t.id); renderTasks(); });

    const text = document.createElement('span');
    text.className = 'task-text'; text.textContent = t.text; text.title = t.text;

    const poms = document.createElement('span');
    poms.className = 'task-pom';
    if (t.poms > 0) { poms.textContent = `${t.poms}`; poms.title = `${t.poms} pomodoro${t.poms === 1 ? '' : 's'}`; }

    const del = document.createElement('button');
    del.className = 'task-del';
    del.setAttribute('aria-label', `Delete ${t.text}`);
    del.innerHTML = '<svg viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    del.addEventListener('click', (e) => { e.stopPropagation(); tasks.remove(t.id); renderTasks(); });

    if (!t.done) li.addEventListener('click', () => { tasks.setActive(t.id); renderTasks(); });
    li.append(check, text, poms, del);
    els.taskList.appendChild(li);
  });
  const done = list.filter(t => t.done).length;
  els.taskMeta.textContent = `${done} done · ${list.length - done} left`;
  els.taskEmpty.style.display = list.length ? 'none' : 'block';
  els.taskFocusLabel.textContent = active ? `On: ${active.text}` : '';
}

/* ---------- mixer ---------- */
const MIX_ICONS = {
  rain: '<path d="M7 16a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5 3.5 3.5 0 0 1 17.5 16H7Z"/><path d="M9 19l-.8 2M13 19l-.8 2M17 19l-.8 2" stroke-linecap="round"/>',
  waves: '<path d="M2 9c2-1.6 4 1.6 6 0s4 1.6 6 0 4 1.6 6 0M2 13c2-1.6 4 1.6 6 0s4 1.6 6 0 4 1.6 6 0M2 17c2-1.6 4 1.6 6 0s4 1.6 6 0 4 1.6 6 0"/>',
  cafe: '<path d="M4 8h12v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z"/><path d="M16 9h1.5a2 2 0 0 1 0 4H16M8 3.5V2M12 3.5V2"/>',
  wind: '<path d="M2 9h10a2.4 2.4 0 1 0-2.4-2.4M2 12h14a2.4 2.4 0 1 1-2.4 2.4M2 15h7"/>',
};
function renderMixer() {
  els.mixer.innerHTML = '';
  AMBIENTS.forEach(id => {
    const m = document.createElement('div');
    m.className = 'mix' + (sound.mix[id] ? ' on' : '');
    m.innerHTML = `
      <div class="mix-top">
        <svg class="mix-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${MIX_ICONS[id]}</svg>
        <span class="mix-name">${id[0].toUpperCase() + id.slice(1)}</span>
        <button class="mix-power" aria-label="${sound.mix[id] ? 'Stop' : 'Play'} ${id}" aria-pressed="${sound.mix[id]}"></button>
      </div>
      <input type="range" min="0" max="100" value="${sound.vols[id]}" class="mix-vol" aria-label="${id} volume">`;
    m.querySelector('.mix-power').addEventListener('click', () => toggleAmbient(id));
    const vol = m.querySelector('.mix-vol');
    const fill = () => vol.style.setProperty('--fill', `${vol.value}%`);
    fill();
    vol.addEventListener('input', () => {
      sound.vols[id] = +vol.value;
      fill(); saveMix();
      audio.applyMixLevel(id, sound.vols[id]);
    });
    els.mixer.appendChild(m);
  });
}
function toggleAmbient(id) {
  sound.mix[id] = !sound.mix[id];
  if (sound.mix[id]) audio.startAmbient(id);
  else audio.stopAmbient(id);
  saveMix(); renderMixer(); updateSoundButtons();
}

/* ---------- themes & scenes ---------- */
function applyTheme() {
  document.body.dataset.theme = S.theme;
  const hue = S.hue == null ? THEME_HUE[S.theme] : S.hue;
  document.documentElement.style.setProperty('--hue', hue);
  $$('.swatch', els.themeSwatches).forEach(b => {
    const on = b.dataset.theme === S.theme;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const hueInput = byId('setHue');
  if (hueInput) hueInput.value = hue;
}
function buildThemeSwatches() {
  els.themeSwatches.innerHTML = '';
  THEME_KEYS.forEach((key, i) => {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.dataset.theme = key;
    b.innerHTML = `<span class="chip chip-${key}"></span><span>${THEME_NAMES[i]}</span>`;
    b.addEventListener('click', () => { set('theme', key); applyTheme(); });
    els.themeSwatches.appendChild(b);
  });
}
function applyScene() {
  els.bg.dataset.scene = S.scene;
  if (S.scene === 'image') {
    const img = localStorage.getItem(IMG_KEY);
    els.bg.style.backgroundImage = img ? `url(${img})` : '';
  } else {
    els.bg.style.backgroundImage = '';
  }
  $$('.scene', els.sceneGrid).forEach(b => {
    const on = b.dataset.scene === S.scene;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function buildSceneGrid() {
  els.sceneGrid.innerHTML = '';
  SCENE_KEYS.forEach((key, i) => {
    const b = document.createElement('button');
    b.className = 'scene';
    b.dataset.scene = key;
    b.innerHTML = `<span class="preview pv-${key}"></span><span>${SCENE_NAMES[i]}</span>`;
    b.addEventListener('click', () => { set('scene', key); applyScene(); });
    els.sceneGrid.appendChild(b);
  });
}

/* ---------- app-wide flags ---------- */
function applyFlags() {
  document.body.dataset.font = S.font;
  document.body.dataset.motion = S.motion;
  document.body.dataset.grain = S.grain ? 'on' : 'off';
  document.body.dataset.ring = S.showRing ? 'on' : 'off';
  document.body.dataset.rounds = S.showRounds ? 'on' : 'off';
  document.body.dataset.tabular = S.tabular ? 'on' : 'off';
  document.body.dataset.wash = S.wash ? 'on' : 'off';
  document.documentElement.style.setProperty('--glow', S.glow / 100);
  applyTheme();
  applyScene();
}

/* ---------- celebrations ---------- */
const celebration = (() => {
  let raf = null, parts = [];
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  const fit = () => {
    if (!els.fx) return;
    els.fx.width = innerWidth * dpr();
    els.fx.height = innerHeight * dpr();
    els.fx.style.width = innerWidth + 'px';
    els.fx.style.height = innerHeight + 'px';
  };
  window.addEventListener('resize', fit);
  const burst = (n = 120) => {
    fit();
    const cx = innerWidth / 2, cy = innerHeight * .42;
    const hue = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hue'), 10) || 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 6.5;
      parts.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.2,
        r: 1.5 + Math.random() * 4, life: 1, decay: .007 + Math.random() * .02,
        hue: hue + Math.round(Math.random() * 80) - 30,
        sat: 60 + Math.random() * 40, lit: 50 + Math.random() * 22,
        rect: Math.random() < .35, spin: Math.random() * Math.PI,
      });
    }
    if (!raf) loop();
  };
  const loop = () => {
    const ctx = els.fx.getContext('2d');
    ctx.clearRect(0, 0, els.fx.width, els.fx.height);
    ctx.globalCompositeOperation = 'lighter';
    const d = dpr();
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += .11; p.vx *= .986; p.life -= p.decay; p.spin += .05;
      ctx.save();
      ctx.translate(p.x * d, p.y * d);
      ctx.rotate(p.spin);
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = `hsl(${p.hue} ${p.sat}% ${p.lit}%)`;
      ctx.beginPath();
      if (p.rect) ctx.rect(-p.r / 2, -p.r / 2, p.r, p.r * .6);
      else ctx.arc(0, 0, p.r / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    parts = parts.filter(p => p.life > 0);
    if (parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; ctx.clearRect(0, 0, els.fx.width, els.fx.height); }
  };
  return { burst };
})();

/* ---------- stats panel ---------- */
function renderWeek() {
  const week = history.last7();
  const max = Math.max(6, ...week.map(d => d.mins));
  els.weekChart.innerHTML = '';
  week.forEach(d => {
    const col = document.createElement('div');
    col.className = 'week-col' + (d.key === dayKey() ? ' today' : '');
    const bar = document.createElement('div');
    bar.className = 'week-bar';
    bar.style.height = `${Math.max(3, Math.round((d.mins / max) * 100))}%`;
    bar.title = `${d.mins} min`;
    const lab = document.createElement('span');
    lab.className = 'week-lab';
    lab.textContent = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(d.key + 'T00:00:00').getDay()];
    col.append(bar, lab);
    els.weekChart.appendChild(col);
  });
}
function renderStats() {
  els.statRounds.textContent = history.roundsToday();
  els.statMinutes.textContent = history.today();
  els.statStreak.textContent = history.streak();
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
}

/* ---------- drawer ---------- */
function openDrawer() {
  els.drawer.classList.add('open');
  els.drawer.setAttribute('aria-hidden', 'false');
  els.drawerScrim.hidden = false;
  requestAnimationFrame(() => els.drawerScrim.classList.add('on'));
}
function closeDrawer() {
  els.drawer.classList.remove('open');
  els.drawerScrim.classList.remove('on');
  els.drawer.setAttribute('aria-hidden', 'true');
  setTimeout(() => { els.drawerScrim.hidden = true; }, 250);
}

/* ---------- keyboard & shortcuts ---------- */
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t.matches && t.matches('input, textarea, select')) {
    if (e.key === 'Escape') t.blur();
    return;
  }
  if (e.key === 'Escape') { closeDrawer(); return; }
  if (t.closest && t.closest('button, a') && e.key === ' ') return;
  switch (e.key) {
    case ' ': e.preventDefault(); timer.toggle(); break;
    case 's': case 'S': timer.pause(); timer.finish(false); break;
    case 'r': case 'R': timer.reset(); break;
    case 't': case 'T': cycleTheme(); break;
    case ',': openDrawer(); break;
    case 'm': case 'M': toggleMute(); break;
    case 'a': case 'A': toggleAmbient('rain'); break;
    case 'n': case 'N': e.preventDefault(); els.taskInput.focus(); break;
  }
}
function cycleTheme() {
  const i = (THEME_KEYS.indexOf(S.theme) + 1) % THEME_KEYS.length;
  set('theme', THEME_KEYS[i]);
  applyTheme();
  toast(`Theme: ${THEME_NAMES[i]}`);
}
function toggleMute() {
  set('quiet', !S.quiet);
  audio.setAmbientVolume(S.ambientVol);
  byId('setQuiet').checked = S.quiet;
  updateSoundButtons();
  toast(S.quiet ? 'Muted' : 'Sound on');
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

/* ---------- import / export / reset ---------- */
function doExport() {
  const blob = { app: 'ember', version: 1, timestamp: Date.now(), settings: S, tasks: tasks.all(), history: history.snapshot() };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(blob, null, 2)], { type: 'application/json' }));
  a.download = `ember-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Exported to your downloads');
}
function doImport(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const blob = JSON.parse(r.result);
      if (blob.settings) { S = { ...defaults(), ...blob.settings }; save(); }
      if (blob.tasks) tasks.replace(blob.tasks);
      if (blob.history) history.restore(blob.history);
      location.reload();
    } catch { toast('That file did not read as Ember data'); }
  };
  r.readAsText(file);
}
function resetEverything() {
  if (!confirm('Reset all settings, tasks and history? This deletes everything Ember has stored on this device.')) return;
  [STORE_KEY, STATS_KEY, TASKS_KEY, MIX_KEY, IMG_KEY, 'ember.stats'].forEach(k => localStorage.removeItem(k));
  location.reload();
}

/* ---------- boot ---------- */
function boot() {
  history.load();
  tasks.load();
  loadMix();

  timer.init();
  applyFlags();
  buildThemeSwatches();
  buildSceneGrid();
  applyTheme();
  applyScene();
  renderAll();
  renderWeek();
  renderStats();
  updateStreak();
  updateFocusVeil();

  /* top bar */
  els.soundToggle.addEventListener('click', toggleMute);
  els.ambientToggle.addEventListener('click', () => toggleAmbient('rain'));
  els.themeToggle.addEventListener('click', cycleTheme);
  els.fullscreenToggle.addEventListener('click', toggleFullscreen);
  els.settingsOpen.addEventListener('click', openDrawer);
  els.settingsClose.addEventListener('click', closeDrawer);
  els.drawerScrim.addEventListener('click', closeDrawer);

  /* transport */
  els.startBtn.addEventListener('click', () => timer.toggle());
  els.resetBtn.addEventListener('click', () => timer.reset());
  els.skipBtn.addEventListener('click', () => { timer.pause(); timer.finish(false); });
  $$('.phase[data-phase-btn]').forEach(b => b.addEventListener('click', () => {
    timer.pause();
    timer.setPhase(b.dataset.phaseBtn);
  }));

  /* tasks */
  els.taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = els.taskInput.value.trim();
    if (!v) return;
    tasks.add(v);
    els.taskInput.value = '';
    renderTasks();
  });
  els.clearDone.addEventListener('click', () => { tasks.clearDone(); renderTasks(); });

  /* focus veil exit */
  els.focusExit.addEventListener('click', () => {
    set('focusVeil', false);
    byId('setFocusVeil').checked = false;
    updateFocusVeil();
  });

  /* drawer tabs */
  $$('.dt').forEach(tab => tab.addEventListener('click', () => {
    $$('.dt').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    $$('.panel').forEach(p => { p.hidden = p.dataset.panelId !== tab.dataset.panel; });
  }));

  /* segmented choices */
  const bindSeg = (row, key, onPick) => {
    row.querySelectorAll('.seg').forEach(seg => {
      const val = seg.dataset[key];
      const on = S[key] === val;
      seg.classList.toggle('active', on);
      seg.setAttribute('aria-pressed', String(on));
      seg.addEventListener('click', () => {
        row.querySelectorAll('.seg').forEach(s => { s.classList.remove('active'); s.setAttribute('aria-pressed', 'false'); });
        seg.classList.add('active'); seg.setAttribute('aria-pressed', 'true');
        set(key, val);
        onPick && onPick(val);
      });
    });
  };
  bindSeg(els.fontChoice, 'font', applyFlags);
  bindSeg(els.motionChoice, 'motion', applyFlags);
  bindSeg(els.chimeChoice, 'chime', () => audio.playChime(S.chime));

  /* number fields */
  const numBind = (id, key, min, max, after) => {
    const el = byId(id);
    el.addEventListener('change', () => {
      let v = Math.round(+el.value);
      if (!isFinite(v)) v = S[key];
      v = Math.max(min, Math.min(max, v));
      el.value = v;
      set(key, v);
      after && after(v);
      renderAll();
    });
  };
  numBind('setFocus', 'focusMin', 1, 180, () => { if (!timer.running) { timer.total = timer.duration(); timer.remaining = timer.total; } });
  numBind('setShort', 'shortMin', 1, 60, () => { if (!timer.running) { timer.total = timer.duration(); timer.remaining = timer.total; } });
  numBind('setLong', 'longMin', 1, 120, () => { if (!timer.running) { timer.total = timer.duration(); timer.remaining = timer.total; } });
  numBind('setInterval', 'roundInterval', 2, 12, () => { renderRounds(); });
  numBind('setGoal', 'dailyGoal', 0, 24, () => { updateHint(); });

  /* checkboxes */
  const chkBind = (id, key, after) => {
    const el = byId(id);
    el.checked = !!S[key];
    el.addEventListener('change', () => { set(key, el.checked); after && after(); });
  };
  chkBind('setAutoBreak', 'autoStartBreaks');
  chkBind('setAutoFocus', 'autoStartFocus');
  chkBind('setTick', 'tickSound');
  chkBind('setTabular', 'tabular', applyFlags);
  chkBind('setHideSeconds', 'hideSeconds', () => renderClock());
  chkBind('setRing', 'showRing', () => renderClock());
  chkBind('setRounds', 'showRounds', applyFlags);
  chkBind('setGrain', 'grain', applyFlags);
  chkBind('setFocusVeil', 'focusVeil', updateFocusVeil);
  chkBind('setWash', 'wash', applyFlags);
  chkBind('setCelebrate', 'celebrate');
  chkBind('setAlarm', 'alarm');
  chkBind('setQuiet', 'quiet', () => { audio.setAmbientVolume(S.ambientVol); updateSoundButtons(); });
  chkBind('setNotify', 'notify', () => {
    if (S.notify && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(p => {
        if (p !== 'granted') { set('notify', false); byId('setNotify').checked = false; toast('Notifications blocked by the browser'); }
      });
    }
  });

  /* ranges */
  const rangeBind = (id, key, after) => {
    const el = byId(id);
    el.value = S[key];
    const fill = () => el.style.setProperty('--fill', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
    fill();
    el.addEventListener('input', () => { set(key, +el.value); fill(); after && after(+el.value); });
  };
  rangeBind('setHue', 'hue', (v) => document.documentElement.style.setProperty('--hue', v));
  rangeBind('setGlow', 'glow', (v) => document.documentElement.style.setProperty('--glow', v / 100));
  rangeBind('setVolume', 'volume', (v) => audio.setMasterVolume(v));
  rangeBind('setAmbientVol', 'ambientVol', (v) => audio.setAmbientVolume(v));

  /* sound preview */
  els.testChime.addEventListener('click', () => audio.ensure() && audio.playChime(S.chime));

  /* background upload */
  els.bgUpload.addEventListener('change', () => {
    const file = els.bgUpload.files[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) { toast('Choose a PNG, JPG or WebP image'); return; }
    const r = new FileReader();
    r.onload = () => {
      try { localStorage.setItem(IMG_KEY, r.result); }
      catch { toast('That image is too large to store. Try a smaller one.'); return; }
      set('scene', 'image');
      applyScene();
      toast('Background set');
    };
    r.readAsDataURL(file);
  });
  els.bgClear.addEventListener('click', () => {
    localStorage.removeItem(IMG_KEY);
    set('scene', 'aurora');
    applyScene();
    toast('Custom image removed');
  });

  /* data */
  els.exportBtn.addEventListener('click', doExport);
  els.importBtn.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', (e) => { if (e.target.files[0]) doImport(e.target.files[0]); e.target.value = ''; });
  els.resetAll.addEventListener('click', resetEverything);

  /* global */
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', renderPhases);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderClock(); if (timer.running) timer.frame(); } });

  /* unlock audio on the first gesture, then start saved ambients */
  const prime = () => {
    audio.ensure();
    AMBIENTS.forEach(id => { if (sound.mix[id]) audio.startAmbient(id); });
    document.removeEventListener('pointerdown', prime);
    document.removeEventListener('keydown', prime);
  };
  document.addEventListener('pointerdown', prime);
  document.addEventListener('keydown', prime);

  /* pill after layout settles */
  requestAnimationFrame(renderPhases);
  setTimeout(renderPhases, 120);
}

/* ---------- focus veil ---------- */
function updateFocusVeil() {
  const on = !!S.focusVeil && timer.running;
  els.focusVeil.classList.toggle('on', on);
  els.focusModeName.textContent = S.focusVeil ? 'Dim' : 'Off';
  els.focusTime.textContent = fmt(timer.secondsLeft());
}

/* ---------- go ---------- */
boot();
