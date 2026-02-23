// Procrastination Engine — script.js (AI + REAL-TIME wasted + fixed timer reset + Hell of Shame)
// Backend: http://localhost:8787
// Endpoints: POST /api/excuse, POST /api/micro
/*
Procrastination Engine

Core features:
- Real-time procrastination tracking
- Snapshot-based Shame Score
- Daily "Hell of Shame" leaderboard
- Action Mode with micro-step generation
- Required local AI via Ollama (no external API)

State is persisted in localStorage.
*/
// -------------------- Config --------------------
const LS_KEY = "pe_state_v4";
const API_BASE = "http://localhost:8787";

const CAPS = {
  time: 180,
  streak: 20,
  debt: 60,
};

//State
let state = {
  task: "",
  savage: false,
  timeWastedMin: 0,  
  streak: 0,
  debt: 0,
  history: [],    
  lastTs: null,
};

let timerSec = 600;
let presetSec = 600;
let timerHandle = null;

//DOM
const $ = (id) => document.getElementById(id);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

//Persistence
function save(msg = "Saved.") {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch {}
  const el = $("saved");
  if (el) {
    el.textContent = msg;
    clearTimeout(save._t);
    save._t = setTimeout(() => (el.textContent = "Ready."), 900);
  }
}

function load() {
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    state = { ...state, ...parsed };
  } catch {}

  if (!Array.isArray(state.history)) state.history = [];
  if (typeof state.lastTs !== "number") state.lastTs = null;

  state.timeWastedMin = Number(state.timeWastedMin) || 0;
  state.streak = Number(state.streak) || 0;
  state.debt = Number(state.debt) || 0;

  state.savage = !!state.savage;
  state.task = String(state.task || "");
}

//Sections
function show(sectionId) {
  ["start", "engine", "action"].forEach(id => $(id)?.classList.add("hidden"));
  $(sectionId)?.classList.remove("hidden");
}

//UI sync
function setBar(id, pct) {
  const el = $(id);
  if (!el) return;
  el.style.width = `${clamp(pct, 3, 100)}%`;
}

function updateModePill() {
  const pillMode = $("pillMode");
  if (!pillMode) return;
  pillMode.textContent = state.savage ? "SAVAGE" : "LIGHT";
  pillMode.classList.toggle("hot", !!state.savage);
}

function updateChars() {
  const taskEl = $("task");
  const charsEl = $("chars");
  if (!taskEl || !charsEl) return;
  charsEl.textContent = `${(taskEl.value || "").length} / 120`;
}

function updateTaskEcho() {
  const echo = $("taskEcho");
  if (!echo) return;
  const t = (state.task || "").trim();
  echo.textContent = t ? `Task: “${t}”` : "";
}

function syncStatsUI() {
  $("timeWasted").textContent = `${state.timeWastedMin} min`;
  $("streak").textContent = `${state.streak}`;
  $("debt").textContent = `${state.debt}`;

  setBar("barTime", (state.timeWastedMin / CAPS.time) * 100);
  setBar("barStreak", (state.streak / CAPS.streak) * 100);
  setBar("barDebt", (state.debt / CAPS.debt) * 100);
}

function syncUI() {
  const taskEl = $("task");
  if (taskEl) taskEl.value = state.task || "";
  const modeEl = $("mode");
  if (modeEl) modeEl.checked = !!state.savage;

  updateChars();
  updateModePill();
  updateTaskEcho();
  syncStatsUI();
  updateShame();
}

//REAL time wasted
function touchNow() {
  state.lastTs = Date.now();
}

function addRealTimeWastedMin() {
  const now = Date.now();
  const prev = (typeof state.lastTs === "number") ? state.lastTs : now;

  //minimum 1 minute
  const deltaMin = Math.max(1, Math.round((now - prev) / 60000));

  state.timeWastedMin += deltaMin;
  state.lastTs = now;
  return deltaMin;
}

//Fallback content
const LIGHT_FALLBACK = [
  { h: "Warm-up first.", d: "Open the file, then rearrange everything until it feels like progress." },
  { h: "Just one small break.", d: "Five minutes. No timer needed. Trust your future self." },
  { h: "Research the method.", d: "Watch one guide on starting. Then five more to be sure." },
  { h: "Optimize the setup.", d: "Fix fonts, tabs, desk alignment. The task can wait." },
];

const SAVAGE_FALLBACK = [
  { h: "Wait for motivation.", d: "Because your future is obviously scheduled around your mood." },
  { h: "Stay busy, not effective.", d: "Do 12 tiny tasks to avoid the one that matters." },
  { h: "Start tomorrow (again).", d: "Tomorrow: the mythical land where you’re disciplined and invincible." },
  { h: "Protect your ego.", d: "If you don’t start, you can’t fail. Genius. Cowardly, but genius." },
];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

//Text normalization (fix [object Object])
function normalizeText(x) {
  if (x == null) return "";

  if (typeof x === "string") return x.trim();

  if (typeof x === "object") {
    const candidates = [
      x.microStep, x.step, x.text, x.value,
      x.detail, x.message, x.output, x.result,
      x.headline, x.tag
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.trim()) return c.trim();
    }
    for (const c of candidates) {
      const s = normalizeText(c);
      if (s) return s;
    }
    try { return JSON.stringify(x).slice(0, 220); } catch { return ""; }
  }

  return String(x).trim();
}

//Date helpers
function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

//Hell of Shame
function computeShameScoreSnapshot({ savage, streak, debt, timeWastedMin, headline, detail }) {
  const lenBoost = clamp(((headline?.length || 0) + (detail?.length || 0)) / 180, 0, 1);
  const base = savage ? 6 : 3;
  const score =
    base +
    streak * 1.6 +
    debt * 0.35 +
    timeWastedMin * 0.08 +
    lenBoost * 1.2;
  return Math.round(score * 10) / 10;
}

function updateShame() {
  const listEl = $("shameList");
  const boxEl = $("shame");
  if (!listEl || !boxEl) return;

  const day = todayKey();

  const items = (state.history || [])
    .filter(e => e && e.day === day)
    .map(e => ({
      ...e,
      score: typeof e.score === "number" ? e.score : 0,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  listEl.innerHTML = "";

  if (items.length === 0) {
    listEl.innerHTML = `<div class="shame-item"><strong>Empty.</strong><div class="score">Generate a few excuses to earn your place.</div></div>`;
    return;
  }

  items.forEach((it, idx) => {
    const div = document.createElement("div");
    div.className = "shame-item";
    div.innerHTML = `
      <strong>#${idx + 1} — ${escapeHTML(it.h || "")}</strong>
      <div class="score">Shame score: ${Number(it.score).toFixed(1)} • ${it.savage ? "SAVAGE" : "LIGHT"}</div>
    `;
    listEl.appendChild(div);
  });
}

function escapeHTML(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

//API
async function postJSON(path, body) {
  const r = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const ct = r.headers.get("content-type") || "";
  const payload = ct.includes("application/json")
    ? await r.json().catch(() => null)
    : await r.text().catch(() => "");

  if (!r.ok) {
    const msg = (typeof payload === "string")
      ? payload
      : (payload?.error || JSON.stringify(payload));
    throw new Error(msg || `HTTP ${r.status}`);
  }

  return payload;
}

//Engine (AI)
async function generateExcuse() {
  const task = (state.task || "").trim() || "that thing";

  $("tag").textContent = state.savage ? "SAVAGE EXCUSE" : "EXCUSE";
  $("headline").textContent = "Generating...";
  $("detail").textContent = state.savage ? "Sharpening the excuse..." : "Cooking an excuse...";

  try {
    const data = await postJSON("/api/excuse", {
      task,
      savage: state.savage,
      streak: state.streak,
      debt: state.debt,
      timeWastedMin: state.timeWastedMin,
      history: state.history,
    });

    const headline = normalizeText(data?.headline);
    const detail = normalizeText(data?.detail);
    const tag = normalizeText(data?.tag) || (state.savage ? "SAVAGE EXCUSE" : "EXCUSE");

    if (!headline || !detail) throw new Error("Bad AI output");

    $("tag").textContent = tag;
    $("headline").textContent = headline;
    $("detail").textContent = detail;

    const entry = {
      h: headline,
      d: detail,
      t: Date.now(),
      day: todayKey(),
      savage: state.savage,
      task,
      score: computeShameScoreSnapshot({
        savage: state.savage,
        streak: state.streak,
        debt: state.debt,
        timeWastedMin: state.timeWastedMin,
        headline,
        detail,
      }),
    };

    state.history.unshift(entry);
    state.history = state.history.slice(0, 40);

    updateTaskEcho();
    updateShame();
    save("Generated.");
  } catch {
    const item = pick(state.savage ? SAVAGE_FALLBACK : LIGHT_FALLBACK);

    $("tag").textContent = state.savage ? "SAVAGE EXCUSE" : "EXCUSE";
    $("headline").textContent = item.h;
    $("detail").textContent = `About "${task}": ${item.d}`;

    const entry = {
      h: item.h,
      d: `About "${task}": ${item.d}`,
      t: Date.now(),
      day: todayKey(),
      savage: state.savage,
      task,
      score: computeShameScoreSnapshot({
        savage: state.savage,
        streak: state.streak,
        debt: state.debt,
        timeWastedMin: state.timeWastedMin,
        headline: item.h,
        detail: item.d,
      }),
    };

    state.history.unshift(entry);
    state.history = state.history.slice(0, 40);

    updateTaskEcho();
    updateShame();
    save("AI offline (fallback).");
  }
}

//Micro-step(AI)
function microFallback(task) {
  const t = (task || "").trim() || "your task";
  const mins = presetSec === 300 ? 5 : 10;
  const templates = [
    (x) => `Open the doc and write ONE ugly first sentence for: ${x}`,
    (x) => `Write 3 bullet points for: ${x}`,
    (x) => `Find ONE example/source you need for: ${x}`,
    (x) => `Create a 3-part outline for: ${x}`,
    (x) => `Work ${mins} minutes only on the first tiny step of: ${x}`,
  ];
  return templates[Math.floor(Math.random() * templates.length)](t);
}

async function generateMicroStep() {
  const task = (state.task || "").trim() || "your task";
  $("microStep").textContent = "Generating micro-step...";

  try {
    const minutes = presetSec === 300 ? 5 : 10;
    const data = await postJSON("/api/micro", {
      task,
      savage: state.savage,
      minutes,
    });

    const micro = normalizeText(data?.microStep);
    if (!micro || micro === "{}" || micro === "[object Object]") throw new Error("Bad micro output");

    $("microStep").textContent = micro;
    save("Micro-step generated.");
  } catch {
    $("microStep").textContent = microFallback(task);
    save("Micro fallback.");
  }
}

//Timer
function fmt(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function timerRender() {
  $("timer").textContent = fmt(timerSec);
}

function timerStart() {
  if (timerHandle) return;
  timerHandle = setInterval(() => {
    timerSec = Math.max(0, timerSec - 1);
    timerRender();
    if (timerSec === 0) timerStop();
  }, 1000);
}

function timerStop() {
  if (!timerHandle) return;
  clearInterval(timerHandle);
  timerHandle = null;
}

function timerResetToPreset() {
  timerStop();
  timerSec = presetSec;
  timerRender();
}

function setPreset(min) {
  presetSec = (min === 5) ? 300 : 600;
  timerResetToPreset();

  const p5 = $("pill5");
  const p10 = $("pill10");
  if (p5 && p10) {
    p5.classList.toggle("active", presetSec === 300);
    p10.classList.toggle("active", presetSec === 600);
  }

  if (!$("action")?.classList.contains("hidden")) {
    generateMicroStep();
  }
}

//Navigation/actions
function goEngine() {
  show("engine");
  touchNow();
  syncUI();
  generateExcuse();
}

function goAction() {
  show("action");
  touchNow();
  timerResetToPreset();
  generateMicroStep();
}

function doProcrastinate() {
  state.streak += 1;
  addRealTimeWastedMin();
  state.debt += state.savage ? 3 : 2;

  syncStatsUI();
  updateShame();
  generateExcuse();
}

function doDone() {
  state.debt = Math.max(0, state.debt - 5);
  state.streak = 0;

  touchNow();
  save("Nice. Progress logged.");

  show("engine");
  syncUI();
  generateExcuse();
}

function doBail() {
  addRealTimeWastedMin();
  state.debt += 1;

  save("Back to excuses.");
  show("engine");
  syncUI();
  generateExcuse();
}

function resetAll() {
  if (!confirm("Reset all progress?")) return;
  state = {
    task: "",
    savage: false,
    timeWastedMin: 0,
    streak: 0,
    debt: 0,
    history: [],
    lastTs: null,
  };
  timerStop();
  presetSec = 600;
  timerSec = 600;
  save("Reset.");
  show("start");
  syncUI();
  timerRender();
}

//Boot
load();
syncUI();

if ((state.task || "").trim()) {
  show("engine");
  touchNow();
  syncUI();
  generateExcuse();
} else {
  show("start");
}

setPreset(10);
timerRender();

//Wire up
$("task")?.addEventListener("input", updateChars);

$("mode")?.addEventListener("change", () => {
  state.savage = $("mode").checked;
  updateModePill();
  save("Mode changed.");
  if (!$("engine")?.classList.contains("hidden")) generateExcuse();
  if (!$("action")?.classList.contains("hidden")) generateMicroStep();
});

$("btnGenerate")?.addEventListener("click", () => {
  state.task = $("task").value;
  state.savage = $("mode").checked;
  touchNow();
  save("Task set.");
  goEngine();
});

$("btnProcrastinate")?.addEventListener("click", doProcrastinate);
$("btnAct")?.addEventListener("click", goAction);

$("btnReset")?.addEventListener("click", resetAll);

$("btnBack")?.addEventListener("click", () => {
  show("start");
  touchNow();
  syncUI();
});

$("btnStartTimer")?.addEventListener("click", timerStart);
$("btnStopTimer")?.addEventListener("click", timerStop);
$("btnResetTimer")?.addEventListener("click", timerResetToPreset);

$("pill5")?.addEventListener("click", () => setPreset(5));
$("pill10")?.addEventListener("click", () => setPreset(10));

$("btnDone")?.addEventListener("click", doDone);
$("btnBail")?.addEventListener("click", doBail);