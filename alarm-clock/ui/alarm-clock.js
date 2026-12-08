/**
 * Alarm Clock — Civ VII UI script
 *
 * A circuit-breaker for "one more turn". Ctrl+K sets a named alarm ("Washing")
 * for a number of turns from now, a number of minutes from now, or a time on
 * the clock. When it's due, it covers the game with a notice that can't be
 * dismissed for five seconds, so you stop and look up.
 *
 * Display only: it sends nothing to the game, so it's safe in multiplayer.
 * Turn alarms belong to the game they were set in; clock alarms ring whatever
 * game is open. Every engine call is wrapped so a wrong guess logs and skips
 * rather than breaking the game UI.
 */
(() => {

const LOG = "[Alarm]";
let DEBUG = true;   // also in the Book of Ages panel's Settings

// ---------------------------------------------------------------- Settings
const SETTINGS = {
  hotkey: "KeyK",       // Ctrl + this key opens the alarm clock
  lockSeconds: 5,       // how long a ringing alarm can't be dismissed
  snoozeTurns: 1,       // Snooze on a turn alarm: this many turns
  snoozeMinutes: 5,     // Snooze on a clock alarm: this many minutes
  clickClock: true,     // clicking the game's own clock (top right) opens the alarm clock
};
const SECTION = "tg-alarms";
const MAX_ALARMS = 20;

// ---------------------------------------------------------------- Helpers
const logCounts = new Map();
function log(...a) {
  if (!DEBUG) return;
  const key = a.map(String).join(" ").replace(/\d+/g, "#");
  const n = (logCounts.get(key) ?? 0) + 1;
  if (logCounts.has(key) || logCounts.size < 2000) logCounts.set(key, n);   // known messages keep counting once the map is full
  // console.warn, not console.log: the game only writes warnings and errors to UI.log.
  if (n <= 3) console.warn(`${LOG} ${a.map(String).join(" ")}`);
  else if (n === 4) console.warn(`${LOG} (that message keeps repeating; further copies hidden)`);
}

function safe(label, fn, fallback) {
  try { return fn(); } catch (e) { log(`${label} failed:`, e?.message ?? e); return fallback; }
}

let fingerprintCache = null;
function gameFingerprint() {
  if (fingerprintCache) return fingerprintCache;
  try {
    const w = GameplayMap.getGridWidth(), h = GameplayMap.getGridHeight();
    if (!w || !h) return null;
    let hash = 2166136261 >>> 0;
    const mix = (v) => { const s = String(v); for (let i = 0; i < s.length; i++) { hash ^= s.charCodeAt(i); hash = Math.imul(hash, 16777619) >>> 0; } };
    mix(w); mix(h);
    for (let i = 0; i < 400; i++) {
      const x = (i * 7919 + 13) % w, y = (i * 104729 + 7) % h;
      mix(GameplayMap.isWater(x, y) ? 1 : 0);
    }
    try { mix(Players.get(GameContext.localPlayerID)?.leaderType); } catch (e) { /* map alone */ }
    fingerprintCache = "m" + hash.toString(36);
    return fingerprintCache;
  } catch (e) { return null; }
}
function seedKey(prefix) {
  try {
    const g = Configuration.getGame();
    const seed = g?.startSeed ?? g?.mapSeed ?? g?.gameSeed;
    return seed !== undefined && seed !== null ? `${prefix}:${seed}` : null;
  } catch (e) { return null; }
}
// ----------------------------------------------------------- Shared storage
// This section and the next are the same, word for word, in all four mods
// (copy changes across to keep them so), which is why a few helpers in them
// go unused in one mod or another.
// Civ VII's storage can only read back one entry (its reads ignore the key and
// return the first entry), so mods keep everything in a single shared entry,
// "modSettings", each in its own section. The mod-options helper many mods use
// wipes the whole store if it finds a second entry, so these mods never add
// one of their own.
const SHARED_KEY = "modSettings";
// Reading the shared entry means parsing all of its text, which can run to
// megabytes on a big map. The last parse is kept and reused for as long as the
// text in storage is unchanged (another mod writing changes it, and then it is
// read afresh), and dropped after a quiet spell so it doesn't sit in memory.
let cacheRaw = null, cacheObj = null, cacheTimer = null, cacheGen = 0;
// The four mods run side by side, so they share one reading of the entry too:
// once one has read it (or written it), the others use that reading for as
// long as the text in storage is the same, rather than each parsing it again,
// which on a store holding several long games is most of the work of a turn.
// A write that fails moves the generation on, so no mod goes on using a
// reading that was changed in memory but never saved.
const SHARED_CACHE = (globalThis.tgSharedCache ??= { raw: null, obj: null, gen: 0, timer: null });
function shareReading(raw, obj) {
  SHARED_CACHE.raw = raw; SHARED_CACHE.obj = obj;
  try {
    if (SHARED_CACHE.timer) clearTimeout(SHARED_CACHE.timer);
    SHARED_CACHE.timer = setTimeout(() => { SHARED_CACHE.timer = null; SHARED_CACHE.raw = null; SHARED_CACHE.obj = null; }, 30000);
  } catch (e) { /* none */ }
}
function spoilReadings() { SHARED_CACHE.raw = null; SHARED_CACHE.obj = null; SHARED_CACHE.gen++; }
// Nothing is ever written over a shared entry these mods can't read or don't
// understand (damaged text, or another mod's entry in another shape): saving
// it would replace other mods' settings, and every game's history, with a
// blank. storeBlocked is set while that's so, and saving waits until it
// isn't; storeUnreadable stays set for the session once the storage itself
// can't be read.
let storeBlocked = false, storeUnreadable = false;
function dropCache() { cacheRaw = null; cacheObj = null; }
function armCache() {
  try { if (cacheTimer) clearTimeout(cacheTimer); cacheTimer = setTimeout(() => { cacheTimer = null; dropCache(); }, 30000); } catch (e) { /* none */ }
}
// The shared entry's text: null when there's none yet, undefined when the
// storage can't be read at all.
function readRaw() {
  try { const v = localStorage.getItem(SHARED_KEY); return v === undefined ? null : v; }
  catch (e) { return undefined; }
}
function parseShared(raw) {
  try {
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o === "object" && !Array.isArray(o) ? o : null;
  } catch (e) { return null; }
}
// Shared settings are sections (objects); anything else (an old entry of
// ours, say) isn't the shared entry.
function isSections(o) { return !!o && !Object.values(o).some((v) => !v || typeof v !== "object"); }
function sharedAll() {
  const raw = readRaw();
  if (raw === undefined) {
    if (!storeUnreadable) log("Couldn't read the game's storage; nothing will be saved this session");
    storeUnreadable = true; storeBlocked = true;
    return {};
  }
  if (raw !== null && raw === cacheRaw && cacheObj && cacheGen === SHARED_CACHE.gen) { armCache(); return cacheObj; }
  if (raw !== null && raw === SHARED_CACHE.raw && SHARED_CACHE.obj) {
    storeBlocked = storeUnreadable;
    cacheRaw = raw; cacheObj = SHARED_CACHE.obj; cacheGen = SHARED_CACHE.gen; armCache();
    return cacheObj;
  }
  const o = raw === null || raw === "" ? {} : parseShared(raw);
  const ok = isSections(o);
  storeBlocked = storeUnreadable || !ok;
  if (!ok) log(`Left the shared settings entry alone: it isn't in a form these mods can read safely (${String(raw).length} characters), so saving is paused`);
  const all = ok ? o : {};
  cacheRaw = raw; cacheObj = all; cacheGen = SHARED_CACHE.gen; armCache();
  if (ok && raw !== null) shareReading(raw, all);
  return all;
}
// More than one entry: only the first can ever be read back, so keep the
// shared entry and clear the rest (the same tidy-up the common mod-options
// helper does), freeing the space old entries take. It only does so when the
// shared entry is plainly in good order, and puts back the very same text, so
// it can't wipe settings it doesn't understand.
const TIDY_OTHER_ENTRIES = true;
function tidyStorage() {
  if (!TIDY_OTHER_ENTRIES) return;
  let n = 0;
  try { n = localStorage.length; } catch (e) { return; }
  if (!(n > 1)) return;
  const raw = readRaw();
  if (!raw || !isSections(parseShared(raw))) { log(`Left storage alone: ${n} entries, and the shared one isn't something to tidy`); return; }
  try { localStorage.clear(); localStorage.setItem(SHARED_KEY, raw); }
  catch (e) { try { localStorage.setItem(SHARED_KEY, raw); } catch (e2) { /* nothing more to do */ } dropCache(); spoilReadings(); return; }
  dropCache(); spoilReadings();
  log(`Tidied storage: ${n} entries -> 1 (only one can be read back)`);
}
function sharedGet(section) { return sharedAll()[section] ?? null; }
// Throws if storage is full, or if the shared entry mustn't be written over.
function sharedPut(section, value) {
  const all = sharedAll();
  if (storeBlocked) throw new Error("the shared settings entry can't be read safely; not writing over it");
  all[section] = value;
  let raw;
  try { raw = JSON.stringify(all); localStorage.setItem(SHARED_KEY, raw); }
  catch (e) { dropCache(); spoilReadings(); throw e; }   // what we changed in memory never reached storage
  cacheRaw = raw; cacheObj = all; cacheGen = SHARED_CACHE.gen; armCache();
  shareReading(raw, all);
}
// This game's data in a section, keeping only the `keep` most recently played
// games. If storage is full, Book of Ages frees room and it tries again.
function getGame(section, id) { return sharedGet(section)?.games?.[id] ?? null; }
function putGame(section, id, data, keep, who) {
  const health = (globalThis.tgSaveHealth ??= {});
  for (let tries = 0; tries < 6; tries++) {
    const sec = sharedGet(section) ?? {};
    if (storeBlocked) break;
    sec.games ??= {}; sec.played ??= {};
    sec.games[id] = data; sec.played[id] = Date.now();
    for (const old of Object.keys(sec.games).sort((a, b) => (sec.played[b] ?? 0) - (sec.played[a] ?? 0)).slice(keep)) {
      if (old !== id) { delete sec.games[old]; delete sec.played[old]; }
    }
    try { sharedPut(section, sec); health[who] = "ok"; return true; }
    catch (e) {
      if (storeBlocked) break;
      let freed = false;
      try { freed = !!globalThis.tgChronicle?.makeRoom?.(); } catch (e2) { /* none */ }
      if (!freed) break;
    }
  }
  health[who] = storeBlocked ? "blocked" : "failed";
  log(storeBlocked ? "Couldn't save: the game's storage can't be read safely, so it's left untouched" : "Couldn't save: storage is full");
  return false;
}
// ------------------------------------------------------------ Settings page
// Each mod lists the settings it offers in globalThis.tgSettingsRegistry, and
// the Book of Ages panel shows them all (Tools, then Settings). A choice is
// kept in the shared entry's "tg-settings" section, a part for each mod, and
// applied each time the game loads; only choices that differ from the
// default are kept. (This section is the same in each mod.)
// An item: { key, label, type: "bool" | "number" | "choice", get(), set(v),
//   min, max, step (numbers), choices: [[value, label], ...] (choices),
//   note (optional), later: true if it only takes effect on the next load }.
const SETTINGS_SECTION = "tg-settings";
function settingOk(item, v) {
  if (item.type === "bool") return typeof v === "boolean";
  if (item.type === "number") return typeof v === "number" && Number.isFinite(v) && v >= item.min && v <= item.max;
  if (item.type === "choice") return (item.choices ?? []).some(([c]) => c === v);
  return false;
}
function offerSettings(id, title, items) {
  let stored = {};
  try { stored = sharedGet(SETTINGS_SECTION)?.[id] ?? {}; } catch (e) { stored = {}; }
  if (!stored || typeof stored !== "object") stored = {};
  for (const item of items) {
    try { item.def = item.get(); } catch (e) { item.def = undefined; }
    if (Object.prototype.hasOwnProperty.call(stored, item.key) && settingOk(item, stored[item.key])) {
      try { item.set(stored[item.key]); } catch (e) { /* keeps its default */ }
    }
  }
  const save = (key, value) => {
    const sec = sharedGet(SETTINGS_SECTION) ?? {};
    const mine = { ...(sec[id] && typeof sec[id] === "object" ? sec[id] : {}) };
    if (value === undefined) delete mine[key]; else mine[key] = value;
    sec[id] = mine;
    sharedPut(SETTINGS_SECTION, sec);
  };
  (globalThis.tgSettingsRegistry ??= {})[id] = {
    title, items,
    // Applies a new value now and keeps it; false if it couldn't be kept
    // (it still applies for this session).
    change(key, value) {
      const item = items.find((i) => i.key === key);
      if (!item || !settingOk(item, value)) return false;
      try { item.set(value); } catch (e) { return false; }
      try { save(key, value === item.def ? undefined : value); return true; } catch (e) { return false; }
    },
  };
}
// Keyboard shortcuts, listed on the Book of Ages key card: a function
// giving [{ keys: "Ctrl+L", what: "..." }], so it follows the settings.
function offerHotkeys(id, list) { (globalThis.tgHotkeys ??= {})[id] = list; }
const keyLabel = (code) => (code ? `Ctrl+${String(code).replace(/^Key|^Digit/, "")}` : null);
// ------------------------------------------------------- Across the ages
// The turn count starts again each age, so a turn alarm is kept as a point in
// the whole game's timeline (age * 1000 + turn). One set to ring after an age
// ends rings on the new age's first turn.
const AGE_RANK = { AGE_ANTIQUITY: 0, AGE_EXPLORATION: 1, AGE_MODERN: 2 };
function ageRank() {
  try {
    const row = GameInfo.Ages.lookup(Game.age);
    if (row && AGE_RANK[row.AgeType] !== undefined) return AGE_RANK[row.AgeType];
    if (typeof row?.ChronologyIndex === "number") return row.ChronologyIndex;
  } catch (e) { /* unknown */ }
  return 0;
}
function tickNow() {
  let t = 0;
  try { t = Number(Game.turn) || 0; } catch (e) { /* none */ }
  return ageRank() * 1000 + t;
}
function turnNow() { try { return Number(Game.turn) || 0; } catch (e) { return 0; } }
function gameId() {
  const fp = gameFingerprint();
  if (fp) return fp;
  const k = seedKey("g");
  return k ? k.slice(2) : null;
}

// ------------------------------------------------------------ Alarm Clock
// An alarm: { id, n: name, k: "turns" | "time", due: tick or epoch ms,
//   g: game id (turn alarms only), set: epoch ms when set, setTurn, span: text
//   like "3 turns" or "20 minutes" or "14:30" }.
let alarms = [];
let loaded = false, loadTries = 0;
const ringing = [];      // due alarms waiting their turn on screen
let overlay = null;      // the notice on screen now

function el(tag, style, text) {
  const e = document.createElement(tag);
  if (style) Object.assign(e.style, style);
  if (text !== undefined) e.textContent = text;
  return e;
}
const pad2 = (n) => String(n).padStart(2, "0");
const clockOf = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function untilText(ms) {
  const s = Math.max(0, Math.round((ms - Date.now()) / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad2(m % 60)} min`;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function load() {
  if (!gameFingerprint() && loadTries++ < 15) { setTimeout(load, 1000); return; }   // map not ready yet
  const sec = safe("load", () => sharedGet(SECTION), null);
  const list = Array.isArray(sec?.list) ? sec.list : [];
  alarms = list.filter((a) => a && typeof a === "object" && (a.k === "turns" || a.k === "time") && Number.isFinite(a.due)).slice(0, MAX_ALARMS);
  loaded = true;
  log(`Loaded ${alarms.length} alarm(s)`);
  check();
}
function save() {
  try { sharedPut(SECTION, { list: alarms }); }
  catch (e) { log("Couldn't keep the alarms (they still ring this session):", e?.message ?? e); }
}

// Parses the box's text for each kind; null if it doesn't make sense.
function parseWhen(kind, text) {
  const t = String(text ?? "").trim().toLowerCase();
  if (kind === "turns" || kind === "minutes") {
    const n = Number(t.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) return null;
    if (kind === "turns") { const k = Math.min(500, Math.round(n)); return k >= 1 ? { due: tickNow() + k, span: plural(k, "turn") } : null; }
    const m = Math.min(24 * 60, n);
    return { due: Date.now() + m * 60000, span: m < 1 ? `${Math.round(m * 60)} seconds` : plural(Math.round(m * 10) / 10, "minute") };
  }
  // A time on the clock: 14:30, 1430, 2:30pm, 9pm, 9.15
  const m = t.match(/^(\d{1,2})(?:[:.h]?(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]); const min = Number(m[2] ?? 0);
  if (m[3] === "pm" && h < 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  const d = new Date(); d.setSeconds(0, 0); d.setHours(h, min);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);   // already past today: tomorrow
  return { due: d.getTime(), span: clockOf(d.getTime()) };
}

function addAlarm(name, kind, text) {
  const w = parseWhen(kind, text);
  if (!w) return "That doesn't look like a " + (kind === "turns" ? "number of turns." : kind === "minutes" ? "number of minutes." : "time (try 14:30 or 9pm).");
  if (alarms.length >= MAX_ALARMS) return `That's ${MAX_ALARMS} alarms already; cancel one first.`;
  const a = { id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), n: String(name || "").trim().slice(0, 40) || "Alarm",
    k: kind === "turns" ? "turns" : "time", due: w.due, set: Date.now(), setTurn: turnNow(), span: w.span };
  if (a.k === "turns") { a.g = gameId(); if (!a.g) return "This game isn't ready yet; try again in a moment."; }
  alarms.push(a);
  save();
  log(`Set "${a.n}" (${a.k}, ${a.span})`);
  return null;
}
function cancelAlarm(id) { alarms = alarms.filter((a) => a.id !== id); save(); }

// Due alarms leave the list and queue up to ring, one at a time.
function check() {
  if (!loaded) return;
  const g = gameId(), tick = tickNow(), now = Date.now();
  const due = alarms.filter((a) => (a.k === "time" ? now >= a.due : a.g === g && tick >= a.due));
  if (!due.length) return;
  alarms = alarms.filter((a) => !due.includes(a));
  save();
  ringing.push(...due.sort((x, y) => x.set - y.set));
  if (!overlay) ringNext();
}

// --------------------------------------------------------------- Ringing
// Covers the screen and swallows clicks and keys. The buttons only wake once
// the lock runs out; a hidden text box holds keyboard focus (with the game's
// "consume-keyboard-input" mark) so key presses don't reach the game's shortcuts.
let swallowKeys = null;
function ringNext() {
  const a = ringing.shift();
  if (!a) return;
  log(`Ringing "${a.n}"`);
  if (panel) togglePanel(false);
  overlay = el("div", { position: "fixed", left: "0", top: "0", right: "0", bottom: "0", width: "100%", height: "100%", zIndex: "100050",
    backgroundColor: "rgba(10,8,6,0.62)", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "auto" });
  const stop = (e) => { e.stopPropagation?.(); };
  for (const t of ["mousedown", "mouseup", "click", "dblclick", "wheel", "contextmenu"]) overlay.addEventListener(t, stop);
  const card = el("div", { width: "30rem", backgroundColor: "rgba(28,22,16,0.97)", border: "1px solid rgba(214,190,140,0.8)", borderRadius: "0.5rem",
    padding: "1.1rem 1.4rem", color: "#f3e6c8", fontFamily: "BodyFont, serif", display: "flex", flexDirection: "column", alignItems: "center",
    boxShadow: "0 0 2rem rgba(0,0,0,0.7)" });
  card.appendChild(el("div", { fontSize: "0.8rem", letterSpacing: "0.2rem", opacity: "0.75", textTransform: "uppercase" }, "Alarm"));
  card.appendChild(el("div", { fontSize: "2.2rem", fontFamily: "TitleFont, serif", color: "#ffe2a0", margin: "0.3rem 0 0.4rem", textAlign: "center" }, a.n));
  const late = a.k === "time" && Date.now() - a.due > 120000 ? ` (due at ${clockOf(a.due)})` : "";
  const when = a.k === "turns" ? `Set on turn ${a.setTurn}, ${a.span} ago.` : a.span.includes(":") ? `Set for ${a.span}${late}.` : `Set at ${clockOf(a.set)}, for ${a.span}${late}.`;
  card.appendChild(el("div", { fontSize: "0.9rem", opacity: "0.85", marginBottom: "0.8rem" }, when));
  const track = el("div", { width: "100%", height: "0.35rem", backgroundColor: "rgba(214,190,140,0.2)", borderRadius: "0.2rem", overflow: "hidden", marginBottom: "0.8rem" });
  const bar = el("div", { width: "0%", height: "100%", backgroundColor: "rgba(255,226,160,0.85)" });
  track.appendChild(bar); card.appendChild(track);
  const row = el("div", { display: "flex", flexDirection: "row", justifyContent: "center" });
  const button = (label) => el("div", { padding: "0.35rem 1.1rem", margin: "0 0.4rem", border: "1px solid rgba(214,190,140,0.6)", borderRadius: "0.3rem",
    fontSize: "1rem", cursor: "default", opacity: "0.35" }, label);
  const dismiss = button(`Wait ${SETTINGS.lockSeconds}`);
  const snoozeLabel = a.k === "turns" ? `Snooze ${plural(SETTINGS.snoozeTurns, "turn")}` : `Snooze ${SETTINGS.snoozeMinutes} min`;
  const snooze = button(snoozeLabel);
  row.appendChild(dismiss); row.appendChild(snooze); card.appendChild(row);
  // The hidden box that holds keyboard focus.
  const sink = document.createElement("input");
  sink.type = "text"; sink.setAttribute("consume-keyboard-input", "true"); sink.setAttribute("tabindex", "-1"); sink.readOnly = true;
  Object.assign(sink.style, { position: "absolute", width: "1px", height: "1px", opacity: "0", pointerEvents: "none" });
  card.appendChild(sink);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  safe("focus", () => sink.focus(), null);
  safe("game focus", () => {
    import("/core/ui-next/services/focus-manager.js")
      .then((m) => { if (sink.isConnected) { m.FocusManager.get().setFocus(sink); sink.focus(); } })
      .catch(() => {});
  }, null);

  const start = Date.now(), lockMs = SETTINGS.lockSeconds * 1000;
  let open = false;
  const close = (andThen) => {
    if (!overlay) return;
    clearInterval(tick);
    safe("close", () => overlay.parentElement?.removeChild(overlay), null);
    overlay = null;
    andThen?.();
    if (ringing.length) setTimeout(ringNext, 400);
  };
  const doDismiss = () => { if (open) close(); };
  const doSnooze = () => {
    if (!open) return;
    close(() => {
      const b = { ...a, id: a.id + "s", set: Date.now(), setTurn: turnNow() };
      if (a.k === "turns") { b.due = tickNow() + SETTINGS.snoozeTurns; b.span = plural(SETTINGS.snoozeTurns, "turn"); }
      else { b.due = Date.now() + SETTINGS.snoozeMinutes * 60000; b.span = plural(SETTINGS.snoozeMinutes, "minute"); }
      alarms.push(b); save();
    });
  };
  dismiss.addEventListener("click", doDismiss);
  snooze.addEventListener("click", doSnooze);
  const tick = setInterval(() => {
    const t = Date.now() - start;
    bar.style.width = `${Math.min(100, (t / lockMs) * 100)}%`;
    if (!open && t >= lockMs) {
      open = true;
      for (const b of [dismiss, snooze]) { b.style.opacity = "1"; b.style.cursor = "pointer"; }
      dismiss.textContent = "Dismiss";
      dismiss.style.color = "#ffe2a0";
    } else if (!open) dismiss.textContent = `Wait ${Math.ceil((lockMs - t) / 1000)}`;
  }, 100);
  // Keys: none reach the game while the notice is up; once open, Enter or
  // Escape dismisses it.
  swallowKeys = (e) => {
    if (!overlay) return;
    e.stopPropagation?.(); e.preventDefault?.();
    if (e.type === "keyup" && open && (e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter" || e.key === "Escape" || e.code === "Escape")) doDismiss();
  };
}
function keyGuard(e) { if (overlay && swallowKeys) swallowKeys(e); }

// ---------------------------------------------------------- The clock panel
let panel = null, kind = "turns", nameBox = null, whenBox = null, note = null, listBox = null, kindRow = null, picks = null, refresher = null;
const KINDS = [["turns", "Turns"], ["minutes", "Minutes"], ["time", "At a time"]];
const PICKS = { turns: ["1", "3", "5", "10"], minutes: ["5", "15", "30", "60"], time: [] };
function textBox(value, width, onEnter) {
  const input = document.createElement("input");
  input.type = "text";
  input.setAttribute("consume-keyboard-input", "true");
  input.setAttribute("tabindex", "-1");
  input.value = value;
  input.maxLength = 40;
  Object.assign(input.style, { width, fontSize: "1rem", padding: "0.3rem 0.5rem", color: "#2a1f12",
    backgroundColor: "#f3e6c8", border: "1px solid rgba(90,60,28,0.8)", borderRadius: "0.2rem", pointerEvents: "auto" });
  input.addEventListener("keyup", (ev) => {
    ev.stopPropagation?.();
    if (ev.key === "Enter" || ev.code === "Enter" || ev.code === "NumpadEnter") onEnter();
    else if (ev.key === "Escape" || ev.code === "Escape") togglePanel(false);
  });
  input.addEventListener("keydown", (ev) => ev.stopPropagation?.());
  input.addEventListener("keypress", (ev) => ev.stopPropagation?.());
  return input;
}
function focusBox(input) {
  safe("focus", () => { input.focus(); input.setSelectionRange?.(0, -1); }, null);
  safe("game focus", () => {
    import("/core/ui-next/services/focus-manager.js")
      .then((m) => { if (input.isConnected) { m.FocusManager.get().setFocus(input); input.focus(); } })
      .catch(() => {});
  }, null);
}
function smallButton(label, onClick, extra) {
  const b = el("div", { padding: "0.2rem 0.7rem", cursor: "pointer", border: "1px solid rgba(214,190,140,0.55)", borderRadius: "0.3rem", fontSize: "0.85rem", marginRight: "0.4rem", ...extra }, label);
  b.addEventListener("click", onClick);
  return b;
}
function togglePanel(force) {
  const open = force ?? !panel;
  if (!open) {
    if (panel) safe("close", () => panel.parentElement?.removeChild(panel), null);
    panel = null; clearInterval(refresher); refresher = null;
    return;
  }
  if (panel || overlay) return;
  panel = el("div", { position: "fixed", left: "50%", top: "8rem", width: "30rem", marginLeft: "-15rem", zIndex: "100001",
    backgroundColor: "rgba(28,22,16,0.96)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem", padding: "0.9rem 1.1rem",
    color: "#f3e6c8", pointerEvents: "auto", fontFamily: "BodyFont, serif", display: "flex", flexDirection: "column" });
  const head = el("div", { display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" });
  head.appendChild(el("div", { fontSize: "1.25rem", fontFamily: "TitleFont, serif" }, "Alarm clock"));
  head.appendChild(smallButton("Close", () => togglePanel(false), { marginRight: "0" }));
  panel.appendChild(head);

  const label = (t) => el("div", { fontSize: "0.8rem", opacity: "0.75", margin: "0.3rem 0 0.2rem" }, t);
  panel.appendChild(label("Name"));
  nameBox = textBox("", "100%", submit);
  nameBox.placeholder = "Alarm (e.g. Washing)";
  panel.appendChild(nameBox);

  panel.appendChild(label("Ring after"));
  kindRow = el("div", { display: "flex", flexDirection: "row", marginBottom: "0.4rem" });
  panel.appendChild(kindRow);
  const whenRow = el("div", { display: "flex", flexDirection: "row", alignItems: "center" });
  whenBox = textBox("", "7rem", submit);
  whenRow.appendChild(whenBox);
  picks = el("div", { display: "flex", flexDirection: "row", marginLeft: "0.6rem" });
  whenRow.appendChild(picks);
  panel.appendChild(whenRow);

  const go = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginTop: "0.7rem" });
  go.appendChild(smallButton("Set alarm", submit, { fontSize: "1rem", color: "#ffe2a0" }));
  note = el("div", { fontSize: "0.8rem", opacity: "0.85" }, "");
  go.appendChild(note);
  panel.appendChild(go);

  panel.appendChild(el("div", { borderTop: "1px solid rgba(214,190,140,0.3)", margin: "0.8rem 0 0.4rem" }));
  listBox = el("div", { display: "flex", flexDirection: "column" });
  panel.appendChild(listBox);

  document.body.appendChild(panel);
  setKind(kind);
  renderList();
  refresher = setInterval(() => safe("list", renderList, null), 1000);
  focusBox(nameBox);
}
function setKind(k) {
  kind = k;
  kindRow.innerHTML = "";
  for (const [v, t] of KINDS) {
    kindRow.appendChild(smallButton(t, () => setKind(v), v === kind ? { backgroundColor: "rgba(214,190,140,0.3)", color: "#ffe2a0" } : {}));
  }
  picks.innerHTML = "";
  for (const p of PICKS[k]) picks.appendChild(smallButton(p, () => { whenBox.value = p; }, { padding: "0.2rem 0.5rem" }));
  whenBox.value = k === "turns" ? "5" : k === "minutes" ? "30" : clockOf(Date.now() + 60 * 60000);
  whenBox.placeholder = k === "time" ? "14:30" : "";
  if (k === "time") picks.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.7" }, "24-hour, or 9pm"));
  note.textContent = "";
}
function submit() {
  const err = addAlarm(nameBox.value, kind, whenBox.value);
  if (err) { note.textContent = err; note.style.color = "#ffb08a"; return; }
  note.textContent = "Set."; note.style.color = "#cfe8b0";
  nameBox.value = "";
  renderList();
  focusBox(nameBox);
}
function renderList() {
  if (!listBox) return;
  listBox.innerHTML = "";
  const g = gameId(), tick = tickNow();
  const mine = alarms.filter((a) => a.k === "time" || a.g === g).sort((x, y) => whenSort(x, tick) - whenSort(y, tick));
  if (!mine.length) { listBox.appendChild(el("div", { fontSize: "0.85rem", opacity: "0.6" }, "No alarms set.")); return; }
  for (const a of mine) {
    const r = el("div", { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: "0.15rem 0" });
    const left = a.due - tick;
    const when = a.k === "turns"
      ? (Math.floor(a.due / 1000) > ageRank() ? "next age" : `in ${plural(Math.max(0, left), "turn")} (turn ${a.due % 1000})`)
      : `at ${clockOf(a.due)} (in ${untilText(a.due)})`;
    r.appendChild(el("div", { fontSize: "0.9rem" }, `${a.n}: ${when}`));
    r.appendChild(smallButton("Cancel", () => { cancelAlarm(a.id); renderList(); }, { marginRight: "0", fontSize: "0.75rem" }));
    listBox.appendChild(r);
  }
}
// ------------------------------------------------------- The game's clock
// Clicking the game's own clock (top right, when it's switched on in the
// options) opens the alarm clock too. The clock is found by what it shows: a
// short bit of text reading as a time ("10:27", "10:27 PM") in the top-right
// corner of the screen. Once found it's only checked to see it's still there;
// while it isn't, the screen is looked over every few seconds, which costs a
// millisecond or two. A class with "clock" in it is tried first.
// The game's web view has no TreeWalker, so the page is walked by hand, and
// anything lying wholly outside the top-right corner (the map's unit flags
// and city banners, most panels) is passed over without looking inside it.
const TIME_TEXT = /^\s*\d{1,2}[:.]\d{2}(\s*[AaPp]\.?\s?[Mm]\.?)?\s*$/;
let gameClock = null, clockMisses = 0;
function inTopRight(node) {
  const r = node.getBoundingClientRect?.();
  if (!r || !r.width || !r.height) return false;
  const w = window.innerWidth || document.documentElement.clientWidth || 1920;
  const h = window.innerHeight || document.documentElement.clientHeight || 1080;
  return r.left > w * 0.55 && r.top < h * 0.25;
}
const ours = (node) => !!node && ((panel && panel.contains(node)) || (overlay && overlay.contains(node)));
// The text an element holds itself, not inside its children.
function ownText(node) {
  let t = "";
  for (const n of Array.from(node.childNodes ?? [])) if (n.nodeType === 3) t += n.nodeValue ?? n.textContent ?? "";
  return t;
}
const childElements = (node) => Array.from(node.children ?? Array.from(node.childNodes ?? []).filter((n) => n.nodeType === 1));
// True only for something with a size that lies wholly outside the top-right
// corner (a holder of no size can still have children showing anywhere).
function awayFromTopRight(node, w, h) {
  const r = node.getBoundingClientRect?.();
  if (!r || !r.width || !r.height) return false;
  return r.right <= w * 0.55 || r.top >= h * 0.25;
}
function findGameClock() {
  for (const c of document.querySelectorAll('[class*="clock"], [class*="Clock"], [id*="clock"]')) {
    if (!ours(c) && TIME_TEXT.test(c.textContent ?? "") && inTopRight(c)) return c;
  }
  if (!document.body) return null;
  const w = window.innerWidth || document.documentElement.clientWidth || 1920;
  const h = window.innerHeight || document.documentElement.clientHeight || 1080;
  const stack = [document.body];
  for (let budget = 6000; stack.length && budget > 0; budget--) {
    const node = stack.pop();
    if (node !== document.body && (ours(node) || awayFromTopRight(node, w, h))) continue;
    const s = ownText(node);
    if (s && s.length <= 12 && TIME_TEXT.test(s) && inTopRight(node)) return node;
    const kids = childElements(node);
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  return null;
}
function hookGameClock() {
  if (gameClock && gameClock.isConnected && inTopRight(gameClock)) { updateClockTip(); return; }
  if (gameClock) log("The game's clock went away; looking for it again");
  gameClock = null;
  // Look every 3 s at first, then every 15 s once it's plainly switched off.
  if (clockMisses > 20 && clockMisses++ % 5) return;
  const c = findGameClock();
  if (!c) { clockMisses++; return; }
  clockMisses = 0;
  gameClock = c;
  if (!c.__tgAlarm) {
    c.__tgAlarm = true;
    c.style.pointerEvents = "auto";
    c.style.cursor = "pointer";
    const open = (e) => { e.stopPropagation?.(); if (!overlay) togglePanel(); };
    c.addEventListener("click", open);
    c.addEventListener("mouseenter", () => { c.style.textShadow = "0 0 0.4rem rgba(255,226,160,0.9)"; });
    c.addEventListener("mouseleave", () => { c.style.textShadow = ""; });
  }
  updateClockTip();
  log(`Found the game's clock: <${c.tagName}> class "${c.className}" showing "${(c.textContent ?? "").trim()}"`);
}
function updateClockTip() {
  if (!gameClock) return;
  const n = alarms.filter((a) => a.k === "time" || a.g === gameId()).length;
  const tip = n ? `Alarm clock: ${plural(n, "alarm")} set (click)` : "Alarm clock (click)";
  if (gameClock.getAttribute("title") !== tip) gameClock.setAttribute("title", tip);
}

// Turn alarms sort as if each turn were three minutes, just to interleave them.
function whenSort(a, tick) { return a.k === "time" ? a.due - Date.now() : (a.due - tick) * 180000; }

// ------------------------------------------------------------------- Start
engine.whenReady.then(() => {
  offerSettings("alarm", "Alarm Clock", [
    { key: "lockSeconds", label: "Seconds before a ringing alarm can be dismissed", type: "number", min: 1, max: 30, step: 1, get: () => SETTINGS.lockSeconds, set: (v) => { SETTINGS.lockSeconds = v; } },
    { key: "snoozeTurns", label: "Snooze a turn alarm by (turns)", type: "number", min: 1, max: 20, step: 1, get: () => SETTINGS.snoozeTurns, set: (v) => { SETTINGS.snoozeTurns = v; } },
    { key: "snoozeMinutes", label: "Snooze a clock alarm by (minutes)", type: "number", min: 1, max: 60, step: 1, get: () => SETTINGS.snoozeMinutes, set: (v) => { SETTINGS.snoozeMinutes = v; } },
    { key: "clickClock", label: "Clicking the game's clock (top right) opens the alarm clock", type: "bool", get: () => SETTINGS.clickClock, set: (v) => { SETTINGS.clickClock = v; }, later: true },
    { key: "debug", label: "Log to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]);
  offerHotkeys("alarm", () => (SETTINGS.hotkey ? [{ keys: keyLabel(SETTINGS.hotkey), what: "Alarm clock: set or cancel alarms" }] : []));
  setTimeout(load, 1500);
  setInterval(() => safe("check", check, null), 1000);
  setInterval(() => { if (SETTINGS.clickClock) safe("game clock", hookGameClock, null); }, 3000);
  safe("events", () => { engine.on("TurnBegin", () => setTimeout(() => safe("check", check, null), 300)); }, null);
  const typingIn = (e) => [e.target, document.activeElement].some((x) => !!x && (x.tagName === "INPUT" || x.tagName === "TEXTAREA" || x.isContentEditable === true));
  const onKey = (e) => {
    if (overlay) { keyGuard(e); return; }
    if (e.type !== "keydown" || e.__tgAlarm) return;
    e.__tgAlarm = true;
    if ((e.key === "Escape" || e.code === "Escape") && panel) { togglePanel(false); return; }
    if (!SETTINGS.hotkey || !e.ctrlKey || typingIn(e)) return;
    if (e.code === SETTINGS.hotkey || (e.key || "").toLowerCase() === SETTINGS.hotkey.slice(-1).toLowerCase()) togglePanel();
  };
  safe("hotkey", () => {
    for (const t of ["keydown", "keyup", "keypress"]) { window.addEventListener(t, onKey, true); document.addEventListener(t, onKey, true); }
  }, null);
  globalThis.tgAlarm = { open: () => togglePanel(true), add: addAlarm, get list() { return alarms.slice(); } };
  log("Alarm Clock ready");
});

})();
