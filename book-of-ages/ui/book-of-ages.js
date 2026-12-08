/**
 * Book of Ages — Civ VII UI script
 *
 * Keeps a running history of YOUR empire by comparing the game state each
 * turn with what it saw last time:
 *   - settlements founded, renamed, captured, lost or razed
 *   - wonders completed
 *   - wars begun and ended, each named for what it was about ("The War to
 *     Reclaim Massalia", "The Great War") and its peace ("Treaty of Nova Toledo")
 *   - Age transitions, and which civ you became
 *
 * Diffing state rather than listening for specific engine events means it
 * keeps working even where event names are unknown, and it never misses
 * anything that happened while it wasn't watching.
 *
 * The chronicle is saved per game (in the game's storage, shared with the
 * other mods, under an id taken from the map and your leader), so it survives
 * save/load and Age transitions.
 *
 * Spots marked VERIFY depend on engine API details; every call is wrapped so
 * a wrong guess logs and skips rather than breaking the game UI.
 */
(() => {

const LOG = "[Book of Ages]";
let DEBUG = true;   // also in the panel's Settings

// ---------------------------------------------------------------- Settings
const SETTINGS = {
  showTab: true,          // the "Book of Ages" tab on the right edge of the screen
  settingsAtStart: true,  // show every mod's settings when a new game begins
  hotkey: "KeyH",         // Ctrl + this key toggles the panel (null to disable)
  panelWidth: "30rem",
  includeOtherWars: false, // also record wars between other civs
  empireTitles: true,      // your realm's title grows: Chiefdom, Kingdom, Republic, Empire...
  headlines: true,         // a newspaper front page at the start of each turn...
  headlinesFrom: "AGE_MODERN", // ...from this age on (null for every age)
  milestones: true,        // great moments (the first coins, a charter of liberties, the steam engine...) told when reached
  rulerEpithets: true,     // each age is a new reign ("Augustus II"), and the ruler earns an epithet by deeds ("Augustus Magnus")
  almanacEvery: 25,        // an almanac of the known world's greatest cities, early in each age and every so many turns (0 = off)
  almanacSize: 10,         // ...how many cities it ranks
  crises: true,            // the age's crisis (plague, invasion, revolts...) is named and recorded
  commanderNames: true,    // your new commanders take the names of your civ's famous generals and admirals
  voyages: true,           // great voyages: the first ocean crossing, distant lands sighted, round the world
  headlineSeconds: 14,     // how long the front page stays up (click it to dismiss sooner)
  paperFlavour: true,      // the paper's colour: section labels, bylines, readers' letters, odds and ends, adverts
  anniversaries: true,     // now and then, a great event's round anniversary is recalled at the start of a turn
  ageReview: true,         // when an age ends, a scroll sums it up (also in the Tools menu)
  honours: true,           // a settlement that holds out through a siege, or raises two wonders, is honoured by the crown
  treasure: true,          // treasure fleets coming home from the distant lands (Age of Exploration)
  memorials: true,         // after a costly war, a memorial to its fallen is raised in your capital
  poles: true,             // the first of your people to reach the northern or southern ice
  sisters: true,           // cities long joined by trade with a foreign city are twinned with it
};
const MEMORIAL_FELL = 15;  // units lost in one war (in its named battles) for a memorial
const SISTER_TURNS = 20;   // turns a trade route must run before its two cities are twinned
const POLE_ROWS = 2;       // rows from the map's top or bottom edge that count as the polar ice
// When a settlement earns an honour: the fighting around it in one war (units
// lost in battles named for it), how long that war ran, and how many wonders
// raised in it.
const HONOUR = { siegeFell: 8, siegeTurns: 4, royalWonders: 2 };

// ----------------------------------------------------------------- Helpers
// Each distinct message is logged at most 3 times, so a call that fails on
// every tile or every turn can never flood UI.log.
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
const compose = (loc) => safe("Locale.compose", () => (loc ? Locale.compose(loc) : ""), loc ?? "");
// A settlement's name as shown on the map (Geographic Titles may show a title
// on another civ's banner without the game renaming it).
const cityName = (c) => { const n = compose(c.name); return globalThis.tgDisplayNames?.get?.(n) ?? n; };

function hexDistance(x1, y1, x2, y2) {
  const toCube = (x, y) => { const q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
  const [a1, b1, c1] = toCube(x1, y1), [a2, b2, c2] = toCube(x2, y2);
  return Math.max(Math.abs(a1 - a2), Math.abs(b1 - b2), Math.abs(c1 - c2));
}
function distance(a, b) {
  // VERIFY: GameplayMap.getPlotDistance handles map wrap; the fallback doesn't.
  if (typeof GameplayMap?.getPlotDistance === "function") {
    const d = safe("getPlotDistance", () => GameplayMap.getPlotDistance(a.x, a.y, b.x, b.y), null);
    if (typeof d === "number") return d;
  }
  return hexDistance(a.x, a.y, b.x, b.y);
}

// --------------------------------------------------------------- Game info
const me = () => GameContext.localPlayerID;

function turnNow() { return safe("Game.turn", () => Game.turn, 0); }

function dateNow() {
  // VERIFY: the calendar date shown in the top bar.
  const d = safe("getTurnDate", () => (typeof Game.getTurnDate === "function" ? Game.getTurnDate() : null), null);
  return d ? plainDate(compose(String(d))) : `Turn ${turnNow()}`;
}
// Late in the game the date comes with a month ("January, 1774 CE"). A turn can
// span years, so the chronicle keeps the year alone.
const MONTH_RE = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December),?\s+(?=\d)/g;
function plainDate(s) {
  return String(s ?? "").replace(MONTH_RE, "").replace(/^[^\d,]+,\s*(?=\d)/, "");
}
// History written with the game's one name for city-states and independent
// peoples ("Villages"): a settlement lost to one is named for whoever holds it
// now (or as standing free), and the rest are "an independent people". Old
// gazette headlines are put right with them.
function nameIndependents(st) {
  const generic = genericMinorNames();
  const fixes = new Map();   // old headline -> new
  let n = 0;
  for (const e of st?.entries ?? []) {
    const before = ["lost", "captured", "war", "peace"].includes(e.type) ? safe("headline", () => headlineFor(e), "") : null;
    if (e.type === "battle" && generic.has(e.enemy)) { e.enemy = "an independent people"; n++; }
    else if ((e.type === "war" || e.type === "peace") && generic.has(e.enemy)) { e.enemy = "an independent people"; n++; }
    else if (e.type === "captured" && generic.has(e.from)) { e.from = "an independent people"; e.fromAdj = "independent"; n++; }
    else if (e.type === "lost" && generic.has(e.to)) {
      const owner = typeof e.x === "number" ? safe("owner", () => GameplayMap.getOwner(e.x, e.y), -1) : -1;
      const holder = owner >= 0 ? partyInfo(owner, e.name) : null;
      if (holder && Players.get(owner)?.isMajor === false && !generic.has(holder.name)) {
        if (holder.free) { delete e.to; delete e.toAdj; e.free = true; } else { e.to = holder.name; e.toAdj = holder.adj; }
      } else { e.to = "an independent people"; e.toAdj = "independent"; }
      n++;
    } else continue;
    if (before) fixes.set(before, headlineFor(e));
  }
  // Rivals: a town "taken by Villages" broke away; otherwise an independent people.
  for (const r of st?.rivals ?? []) {
    if (r.type === "rcaptured" && generic.has(r.to)) { r.to = null; n++; }
    if (r.type === "rcaptured" && generic.has(r.from)) { r.from = "an independent people"; n++; }
    for (const f of ["civ", "a", "b"]) if (generic.has(r[f])) { r[f] = "an independent people"; n++; }
  }
  for (const p of fixes.size ? st.papers ?? [] : []) {
    if (fixes.has(p.lead)) { const e = st.entries.find((x) => Math.abs((x.k ?? 0) - (p.k ?? 0)) <= 2 && headlineFor(x) === fixes.get(p.lead)); p.lead = fixes.get(p.lead); if (e) p.sub = sentence(e, null); }
    p.others = (p.others ?? []).map((l) => fixes.get(l) ?? l);
  }
  return n;
}
// Settlements given up before liberations and cessions were told apart: one
// taken and let go again in the same turn, to someone we weren't fighting,
// was liberated; one given up as a war with its new owner ended was ceded.
function explainHandovers(st) {
  const ents = st?.entries ?? [];
  const fixes = new Map();
  let n = 0;
  ents.forEach((e, i) => {
    if (e.type !== "lost" || e.how) return;
    const k = e.k ?? 0, to = e.to;
    const near = (x) => Math.abs((x.k ?? 0) - k) <= 1;
    const before = safe("headline", () => headlineFor(e), "");
    const raw = `${String(e.name).toUpperCase()} FALLS TO ${String(to ?? "").toUpperCase()}`;   // as printed before "the Normans"
    let warOn = false;
    for (const x of ents.slice(0, i)) {
      if (x.type === "war" && to && x.enemy === to) warOn = true;
      if (x.type === "peace" && to && x.enemy === to) warOn = false;
    }
    const fought = !!to && ents.slice(0, i).some((x) => x.type === "battle" && x.enemy === to && k - (x.k ?? 0) <= 5);
    const peace = to ? ents.find((x) => x.type === "peace" && x.enemy === to && near(x)) : null;
    if (ents.slice(0, i).some((x) => x.type === "captured" && x.name === e.name && near(x)) && !warOn && !fought) e.how = "liberated";
    else if (peace) { e.how = "ceded"; e.war = peace.war; }
    else return;
    n++;
    fixes.set(before, headlineFor(e));
    fixes.set(raw, headlineFor(e));
  });
  for (const p of fixes.size ? st.papers ?? [] : []) {
    if (fixes.has(p.lead)) { const e = ents.find((x) => Math.abs((x.k ?? 0) - (p.k ?? 0)) <= 2 && headlineFor(x) === fixes.get(p.lead)); p.lead = fixes.get(p.lead); if (e) p.sub = sentence(e, null); }
    p.others = (p.others ?? []).map((l) => fixes.get(l) ?? l);
  }
  return n;
}
// Named Regions used to report the last age's city-states as destroyed when a
// new age cleared them away. A razing takes turns, so nothing is truly
// destroyed on an age's first turn: those entries go. The replay map and wars
// count entries by position, so their counts move down to match.
function dropAgeStartRuins(st) {
  const ents = st?.entries;
  if (!Array.isArray(ents)) return 0;
  const drop = [];
  ents.forEach((e, i) => { if (i > 0 && e?.type === "ruins" && typeof e.k === "number" && e.k >= 1000 && e.k % 1000 <= 1) drop.push(i); });
  if (!drop.length) return 0;
  const shift = (n) => (typeof n === "number" ? n - drop.filter((i) => i < n).length : n);
  for (const f of st.map?.frames ?? []) if (f) f.e = shift(f.e);
  for (const w of [...Object.values(st.wars ?? {}), ...Object.values(st.rivalWars ?? {})]) if (w) w.from = shift(w.from);
  st.paperFrom = shift(st.paperFrom);
  const gone = new Set(drop);
  st.entries = ents.filter((e, i) => !gone.has(i));
  return drop.length;
}
// History saved before that, put right once when the game loads: dates lose
// their month, and so do names made from them ("the Great Flood of 1774").
const DATE_KEYS = new Set(["date", "endDate", "d", "since", "exportedAt"]);
function stripMonths(st) {
  let n = 0;
  const walk = (o, depth) => {
    if (!o || typeof o !== "object" || depth > 6) return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string") {
        const p = DATE_KEYS.has(k) ? plainDate(v) : v.replace(MONTH_RE, "");
        if (p !== v) { o[k] = p; n++; }
      } else if (v && typeof v === "object" && !(Array.isArray(v) && typeof v[0] !== "object" && typeof v[0] !== "string")) walk(v, depth + 1);
    }
  };
  walk(st, 0);   // (lists of numbers, such as the replay map's tiles, are skipped)
  return n;
}

function ageNow() {
  // VERIFY: Game.age is a hash into GameInfo.Ages.
  return safe("age", () => {
    const row = GameInfo.Ages.lookup(Game.age);
    return { type: row?.AgeType ?? String(Game.age), name: compose(row?.Name) || row?.AgeType || "a new age" };
  }, { type: "UNKNOWN", name: "a new age" });
}

function civInfo(playerId) {
  return safe("civInfo", () => {
    const p = Players.get(playerId);
    const row = GameInfo.Civilizations.lookup(p.civilizationType);
    const leader = safe("leader", () => compose(GameInfo.Leaders.lookup(p.leaderType)?.Name), "");
    return {
      type: row?.CivilizationType ?? "?",
      name: compose(row?.Name) || "an independent people",          // e.g. "Rome"
      adj: compose(row?.Adjective) || compose(row?.Name) || "",  // e.g. "Roman"
      full: compose(row?.FullName) || compose(row?.Name) || "",  // e.g. "the Roman Empire"
      leader,
    };
  }, { type: "?", name: "an independent people", adj: "", full: "", leader: "" });
}

// The other side, by name. City-states and independent peoples all share the
// game's one name for them ("Villages"); one with a settlement of its own
// goes by that ("Lisbon falls to Taunggyi"), and a settlement left with no
// one else, as when a treaty gives it up or it breaks away, stands free
// ({ free: true }). `place` is the settlement in question, if any.
function partyInfo(playerId, place) {
  const ci = civInfo(playerId);
  const p = safe("player", () => Players.get(playerId), null);
  if (!p || p.isMajor !== false) return ci;
  const towns = safe("their towns", () => p.Cities.getCities().map(cityName), []);
  const capital = safe("their capital", () => { const c = typeof p.Cities?.getCapital === "function" ? p.Cities.getCapital() : null; return c ? cityName(c) : null; }, null);
  const own = [capital, ...towns].find((n) => n && n !== place);
  if (own) return { ...ci, name: own, adj: own, full: own };
  const told = [p.civilizationFullName, p.civilizationName, p.name].map((n) => safe("their name", () => compose(n), ""))
    .find((n) => n && !/^LOC_/.test(n) && n !== ci.name);
  if (told) return { ...ci, name: told, adj: told, full: told };
  if (place && towns.includes(place)) return { ...ci, name: null, adj: null, full: null, free: true };
  return { ...ci, name: "an independent people", adj: "independent", full: "an independent people" };
}
// The game's one name for all of them, for history written before.
function genericMinorNames() {
  const names = new Set(["Villages", "Village"]);
  for (const p of safe("players", () => Players.getAlive(), [])) if (p.isMajor === false) { const n = civInfo(p.id); if (n.name) names.add(n.name); if (n.adj) names.add(n.adj); }
  return names;
}

function majorPlayers() {
  return safe("players", () => Players.getAlive().filter((p) => p.isMajor !== false), []);
}

function isDistantLands(player, loc) {
  if (typeof player?.isDistantLands === "function") return !!safe("isDistantLands", () => player.isDistantLands(loc), false);
  if (typeof GameplayMap?.isDistantLands === "function") return !!safe("isDistantLands", () => GameplayMap.isDistantLands(loc.x, loc.y, player.id), false);
  return false;
}

function geography(player, loc) {
  return {
    distant: isDistantLands(player, loc),
    coastal: !!safe("coastal", () => GameplayMap.isCoastalLand(loc.x, loc.y), false),
    river: !!safe("river", () => GameplayMap.isRiver(loc.x, loc.y), false),
  };
}

function atWar(a, b) {
  // VERIFY: the diplomacy query for war state.
  return !!safe("atWar", () => {
    const d = Players.get(a)?.Diplomacy;
    if (typeof d?.isAtWarWith === "function") return d.isAtWarWith(b);
    if (typeof d?.isAtWar === "function") return d.isAtWar(b);
    return false;
  }, false);
}

function wondersIn(city) {
  // VERIFY: how a city lists its built constructibles.
  return safe("wonders", () => {
    const ids = city.Constructibles?.getIds?.() ?? [];
    const out = [];
    for (const id of ids) {
      const c = Constructibles.getByComponentID(id);
      if (!c || c.complete === false) continue;
      const row = GameInfo.Constructibles.lookup(c.type);
      if (row?.ConstructibleClass === "WONDER") out.push({ type: row.ConstructibleType, name: compose(row.Name) });
    }
    return out;
  }, []);
}

// ------------------------------------------------------------ Persistence
// A game's identity for storage: a fingerprint of the map (its size and the
// land and water at fixed sample points; terrain types are left out, as each
// age may number them differently) and your leader. It's the same every time
// the game is loaded, and through every age, unlike the seed the game reports
// (which can differ when a save is reloaded). Data stored under that seed by
// earlier versions is taken over the first time.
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
// Multiplayer: each player runs these mods on their own computer, in the same
// game. Anything sent to the game (a rename, say) then goes out from every
// computer at once, so in multiplayer the mods only ever send commands for the
// local player's own things, and leave other players' (and the AI's) alone;
// what's only shown or kept (labels, banners, the history) stays on each
// computer as before. Decided once a session: a game doesn't change kind.
let multiplayerCache = null;
function isMultiplayer() {
  if (multiplayerCache !== null) return multiplayerCache;
  let mp = false;
  try {
    const g = Configuration.getGame();
    const flag = (k) => { const v = g?.[k]; return typeof v === "function" ? !!v.call(g) : !!v; };
    mp = flag("isAnyMultiplayer") || flag("isNetworkMultiplayer") || flag("isHotseat");
  } catch (e) { /* below */ }
  // Failing that, more than one human in the game.
  if (!mp) {
    try { mp = Players.getAlive().filter((p) => p.isHuman === true).length > 1; } catch (e) { /* single-player */ }
  }
  try { if (typeof Game !== "undefined" && Game.turn !== undefined) multiplayerCache = mp; } catch (e) { /* ask again */ }
  return mp;
}

// ------------------------------------------------------- Across the ages
// Each age the game reloads its rules and starts its turn count again. A
// game's records are kept under an id taken from the map's land and water and
// your leader, which stay the same; records from before (under an earlier id,
// or begun afresh at an age by an earlier version) are recognised by the
// settlements in them, where they stand and what they're called, and joined
// into one, oldest first. Every mod notes what it has carried over, so the
// others follow even without settlements of their own to compare.
const AGE_RANK = { AGE_ANTIQUITY: 0, AGE_EXPLORATION: 1, AGE_MODERN: 2 };
function rankOf(ageType) { return AGE_RANK[ageType] ?? 0; }
function ageRank() {
  try {
    const row = GameInfo.Ages.lookup(Game.age);
    if (row && AGE_RANK[row.AgeType] !== undefined) return AGE_RANK[row.AgeType];
    if (typeof row?.ChronologyIndex === "number") return row.ChronologyIndex;
  } catch (e) { /* unknown */ }
  return 0;
}
// A point in the game's timeline (the turn count starts again each age).
function tickNow() {
  let t = 0;
  try { t = Number(Game.turn) || 0; } catch (e) { /* none */ }
  return ageRank() * 1000 + t;
}
function settlementSpots() {
  const here = new Map();
  try {
    for (const p of Players.getAlive()) for (const c of p.Cities.getCities()) {
      let name = "";
      try { name = Locale.compose(c.name); } catch (e) { name = String(c.name ?? ""); }
      here.set(`${c.location.x},${c.location.y}`, name);
    }
  } catch (e) { /* none */ }
  return here;
}
function findGame(section, id, spotsOf, join) {
  let sec = null;
  try { sec = sharedGet(section); } catch (e) { return null; }
  if (!sec?.games) return null;
  if (sec.games[id]) return sec.games[id];
  let aliases = {};
  try { aliases = sharedGet("tg-ids")?.aliases ?? {}; } catch (e) { /* none */ }
  const here = settlementSpots();
  const alike = (a, b) => {
    a = String(a ?? "").toLowerCase(); b = String(b ?? "").toLowerCase();
    return !!a && !!b && (a === b || a.includes(b) || b.includes(a));
  };
  const fits = (rec) => {
    if (!spotsOf || here.size === 0) return false;
    let at = 0, named = 0;
    try {
      for (const [k, name] of spotsOf(rec)) { if (!here.has(k)) continue; at++; if (alike(here.get(k), name)) named++; }
    } catch (e) { return false; }
    return at >= Math.min(3, here.size) && named >= Math.min(2, here.size);
  };
  // The very start of a game is never matched to another (a restart on the
  // same map would look alike).
  let early = false;
  try { early = ageRank() === 0 && (Number(Game.turn) || 0) <= 5; } catch (e) { /* no */ }
  const from = Object.keys(sec.games).filter((k) => k !== id && (aliases[k] === id || (!early && fits(sec.games[k]))));
  if (!from.length) return null;
  from.sort((a, b) => (sec.played?.[a] ?? 0) - (sec.played?.[b] ?? 0));
  let rec = sec.games[from[0]];
  for (const k of from.slice(1)) {
    try { rec = join ? join(rec, sec.games[k]) : sec.games[k]; } catch (e) { rec = sec.games[k]; }
  }
  for (const k of from) { delete sec.games[k]; if (sec.played) delete sec.played[k]; }
  sec.games[id] = rec;
  (sec.played ??= {})[id] = Date.now();
  try { sharedPut(section, sec); } catch (e) { /* saved with the next save */ }
  try {
    const ids = sharedGet("tg-ids") ?? {};
    ids.aliases ??= {};
    for (const k of from) ids.aliases[k] = id;
    const keys = Object.keys(ids.aliases);
    for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete ids.aliases[k];
    sharedPut("tg-ids", ids);
  } catch (e) { /* none */ }
  log(`Carried this game's records over from ${from.length} earlier record${from.length > 1 ? "s" : ""} (a new age, or an update)`);
  return rec;
}
// The game's id: the map fingerprint, or the reported seed if that fails.
function gameId() {
  const fp = gameFingerprint();
  if (fp) return fp;
  const k = seedKey("g");
  return k ? k.slice(2) : null;
}

function storageKey() {
  return gameId();
}

function emptyState() {
  return { version: 1, entries: [], cities: {}, wars: {}, wonders: [], age: null, civ: null, names: [] };
}

let state = emptyState();

// How a settlement changed hands when it wasn't by force: we weren't at war
// with the other side, nor fighting them lately. Ours going out: "liberated"
// to a city-state, or handed straight back to its founders after we took it;
// otherwise "ceded" (in a treaty). Coming in: "joined" from a city-state,
// "ceded" from a civ. Null when it was taken in war.
function handover(pid, c, out) {
  if (atWar(me(), pid)) return null;
  const minor = safe("player", () => Players.get(pid)?.isMajor === false, false);
  const them = partyInfo(pid, c.name);
  const now = tickNow();
  const fought = state.entries.some((e) => e.type === "battle" && them.name && e.enemy === them.name && now - (e.k ?? 0) <= 5);
  if (fought) return null;
  if (!out) return minor ? "joined" : "ceded";
  if (minor) return "liberated";
  const justTaken = state.entries.some((e) => e.type === "captured" && e.name === c.name && now - (e.k ?? 0) <= 1);
  return justTaken ? "liberated" : "ceded";
}

// Nothing is recorded or saved until this game's chronicle has been loaded,
// so a slow start can never overwrite a game's history with a blank one.
let loaded = false, loadTries = 0, chronInfo = "not loaded yet", historyUnreadable = false;
// Entries earlier versions created outside the shared one are removed (a
// second entry makes other mods wipe everyone's settings).
function removeOldEntries() {
  const fp = gameFingerprint();
  const keys = ["tg-session-marker", "tg-chronicle:index", "tg-regions:index", "tg-titles:index", "tg-regions:showBattles"];
  for (const prefix of ["tg-chronicle", "tg-regions", "tg-titles", "tg-colonial-charter"]) {
    if (fp) keys.push(`${prefix}:${fp}`);
    const sk = seedKey(prefix);
    if (sk) keys.push(sk);
  }
  for (const k of keys) safe("remove", () => localStorage.removeItem(k), null);
}
function load() {
  if (!gameFingerprint() && loadTries++ < 15) { setTimeout(load, 1000); return; }   // map not ready yet
  const key = storageKey();
  loaded = true;
  safe("old entries", removeOldEntries, null);
  safe("tidy", tidyStorage, null);
  if (!key) { chronInfo = "no game id"; log("No game id found; chronicle kept for this session only"); return; }
  let parsed = null;
  try { parsed = unpackRecord(findGame("tg-chronicle", key, chronicleSpots, joinChronicles)); }
  catch (e) {
    // A stored history that can't be read is never written over.
    historyUnreadable = true;
    chronInfo = "this game's saved history couldn't be read";
    log(`Couldn't read this game's saved history (${e?.message ?? e}); it's left untouched, and nothing will be saved this session`);
    return;
  }
  safe("ticks", () => ensureTicks(parsed), null);
  chronInfo = parsed ? `found this game's history (${(parsed.stats ?? []).length} turns)` : "nothing saved yet for this game";
  log(`Loading: ${chronInfo}`);
  if (parsed) {
    const last = latestTick(parsed), now = tickNow();
    // A game at the very start of the first age, with history stored for this
    // map well beyond that, is a new game on the same map (a restart): start
    // afresh. (A new age starts the turn count again; that's not a restart.)
    if (parsed?.version === 1 && ageRank() === 0 && turnNow() <= 2 && last < 1000 && last > now + 3) log("New game on the same map: starting a fresh chronicle");
    else if (parsed?.version === 1) {
      state = parsed;
      safe("settlement keys", rekeyCities, null);
      const fixed = safe("months", () => stripMonths(state), 0);
      if (fixed) log(`Took the month out of ${fixed} saved dates and names`);
      const unruined = safe("age-start ruins", () => dropAgeStartRuins(state), 0);
      const tidied = safe("papers", () => {
        const r = tidyPapers(state.papers, (line, p) => {
          const e = state.entries.find((x) => Math.abs((x.k ?? 0) - (p.k ?? 0)) <= 2 && headlineFor(x) === line);
          return e ? sentence(e, null) : null;
        });
        if (r.changed) state.papers = r.papers;
        return r.changed;
      }, 0);
      if (tidied) log(`Tidied ship losses in ${tidied} old gazette issue(s)`);
      const inherited = safe("inherited wonders", () => markInheritedWonders(state), 0);
      if (inherited) log(`${inherited} wonder(s) that came with taken settlements are no longer told as built by us`);
      const reset = safe("papers", () => resetPapers(state), 0);
      if (reset) log(`Set ${reset} old front page(s) again: headlines with colour, decks without dates`);
      const named = safe("independents", () => nameIndependents(state), 0);
      if (named) log(`Named the independent peoples in ${named} entr${named === 1 ? "y" : "ies"} written as "Villages"`);
      const handed = safe("handovers", () => explainHandovers(state), 0);
      if (handed) log(`Told ${handed} settlement(s) given up as liberated or ceded`);
      const wars = safe("war names", () => tidyWarNames(state), 0);
      if (wars) log(`Put right ${wars} war name(s): world wars keep their names, years' wars only once an age and never in the Modern Age`);
      // Disasters printed under the names history gave them later ("DIE GROSSE
      // STURMFLUT VON 1907 STRIKES CAMPI SICCI"): put as the papers of the day had them.
      const disasters = safe("disaster headlines", () => {
        const olds = new Map();
        for (const e of state.entries) {
          if (e.type !== "disaster" || !e.name) continue;
          const old = `${String(mid(e.name)).toUpperCase()}${e.near ? ` STRIKES ${String(e.near).toUpperCase()}` : ""}`, now = headlineFor(e);
          if (old === now) continue;
          olds.set(`${e.k ?? ""}|${old}`, now);
          if (e.headline === old) e.headline = now;
        }
        let n = 0;
        const fix = (p, line) => { for (const d of [0, -1, 1, -2, 2]) { const now = olds.get(`${(p.k ?? 0) + d}|${line}`); if (now) { n++; return now; } } return line; };
        for (const p of olds.size ? state.papers ?? [] : []) { p.lead = fix(p, p.lead); p.others = (p.others ?? []).map((l) => fix(p, l)); }
        return n;
      }, 0);
      if (disasters) log(`Put ${disasters} disaster headline(s) as the papers of the day had them`);
      // A fleet commander beaten at sea, printed before as if beaten in the field.
      safe("fleet headlines", () => {
        const fleets = state.entries.filter((e) => e.type === "commanderFell" && e.kind === "sea");
        for (const p of fleets.length ? state.papers ?? [] : []) {
          const fix = (line) => {
            const e = fleets.find((x) => Math.abs((x.k ?? 0) - (p.k ?? 0)) <= 2 &&
              line === `${String(x.name).toUpperCase()} BEATEN${x.near ? ` NEAR ${String(x.near).toUpperCase()}` : ""}`);
            return e ? headlineFor(e) : line;
          };
          p.lead = fix(p.lead);
          p.others = (p.others ?? []).map(fix);
        }
      }, null);
      if (unruined) log(`Removed ${unruined} "was destroyed" entr${unruined === 1 ? "y" : "ies"} for settlements the game cleared away when an age began`);
      // An earlier save of this game: what came after it didn't happen.
      if (last > now) safe("rewind", () => rewindTo(now), null);
    }
  }
}

// Each record carries its point in the game's timeline (k: the age and the
// turn, as the turn count starts again each age). Records saved before that
// get theirs worked out from the order they were made in.
function ensureTicks(st) {
  if (!st) return st;
  const last = rankOf(st.age ?? ageNow().type);
  const ents = st.entries ?? [];
  if (ents.some((e) => e.k === undefined)) {
    let r = last - ents.filter((e) => e.type === "age").length;
    for (const e of ents) { if (e.type === "age") r++; if (e.k === undefined) e.k = Math.max(0, r) * 1000 + (e.turn ?? 0); }
  }
  const rows = (list, tf) => {
    if (!list?.length || !list.some((x) => x.k === undefined)) return;
    const resets = list.filter((x, i) => i > 0 && tf(x) < tf(list[i - 1])).length;
    if (resets) {
      let r = last - resets;
      list.forEach((x, i) => { if (i > 0 && tf(x) < tf(list[i - 1])) r++; if (x.k === undefined) x.k = Math.max(0, r) * 1000 + tf(x); });
    } else {
      let j = 0;
      for (const x of list) {
        while (j + 1 < ents.length && (ents[j + 1].turn ?? 0) <= tf(x)) j++;
        if (x.k === undefined) x.k = (ents.length ? Math.floor((ents[j].k ?? 0) / 1000) : last) * 1000 + tf(x);
      }
    }
  };
  rows(st.stats, (x) => x.t ?? 0);
  rows(st.map?.frames, (x) => x.t ?? 0);
  rows(st.papers, (x) => x.t ?? 0);
  return st;
}
const tickOf = (x) => x?.k ?? x?.turn ?? x?.t ?? 0;

// The latest point anything was recorded for this game.
function latestTick(st) {
  if (!st) return 0;
  return Math.max(tickOf(st.entries?.[st.entries.length - 1]), tickOf(st.stats?.[st.stats.length - 1]),
    tickOf(st.map?.frames?.[st.map.frames.length - 1]));
}

// Two records of one game, the older first: the history before an age began
// and the record an earlier version started afresh after it. The second's
// opening becomes the new age's entry, and its map turns follow on.
function chronicleSpots(rec) {
  return Object.values(rec?.cities ?? {}).map((c) => [`${c.x},${c.y}`, c.name]);
}
function joinChronicles(a, b) {
  a = unpackRecord(a); b = unpackRecord(b);
  ensureTicks(a); ensureTicks(b);
  const A = a.entries?.length ?? 0;
  const bEntries = [...(b.entries ?? [])];
  const begin = bEntries[0]?.type === "begin" ? bEntries[0] : null;
  if (begin) {
    bEntries[0] = { type: "age", turn: begin.turn, date: begin.date, age: begin.age, k: begin.k, ageName: begin.age,
      civ: begin.civ, adj: begin.adj, leader: begin.leader, changedCiv: !!a.civ && !!b.civ && a.civ !== b.civ, title: null };
  }
  const out = { ...b };
  out.entries = [...(a.entries ?? []), ...bEntries];
  out.names = [...new Set([...(a.names ?? []), ...(b.names ?? [])])];
  out.stats = [...(a.stats ?? []), ...(b.stats ?? [])];
  out.papers = [...(a.papers ?? []), ...(b.papers ?? [])];
  out.rivals = [...(a.rivals ?? []), ...(b.rivals ?? [])];
  out.natural = [...new Set([...(a.natural ?? []), ...(b.natural ?? [])])];
  out.majors = { ...(a.majors ?? {}), ...(b.majors ?? {}) };
  if (b.paperFrom !== undefined) out.paperFrom = b.paperFrom + A;
  out.wars = Object.fromEntries(Object.entries(b.wars ?? {}).map(([k, w]) => [k, { ...w, from: (w.from ?? 0) + A }]));
  out.map = joinMaps(a.map, b.map, A);
  return out;
}
function joinMaps(a, b, shift) {
  if (!a) return b;
  if (!b) return a;
  if (a.w !== b.w || a.h !== b.h) return b;
  const players = (a.players ?? []).map((p) => ({ ...p }));
  const idx = (b.players ?? []).map((p) => {
    let i = players.findIndex((q) => q.id === p.id);
    if (i < 0) { players.push({ ...p }); i = players.length - 1; } else Object.assign(players[i], { name: p.name, adj: p.adj, ages: { ...(players[i].ages ?? {}), ...(p.ages ?? {}) } });
    return i;
  });
  const re = (o) => (o < 0 ? o : idx[o] ?? o);
  // Settlements standing at the end of the first record.
  const had = new Map();
  for (const f of a.frames ?? []) for (const [i, o, n] of f.s ?? []) { if (o < 0) had.delete(i); else had.set(i, n); }
  const frames = (b.frames ?? []).map((f) => ({ ...f, e: (f.e ?? 0) + shift,
    c: (f.c ?? []).map((v, j) => (j % 3 === 2 ? re(v) : v)), s: (f.s ?? []).map(([i, o, n]) => [i, re(o), n]) }));
  if (frames.length) {
    const now = new Set(frames[0].s.filter((x) => x[1] >= 0).map((x) => x[0]));
    for (const i of had.keys()) if (!now.has(i)) frames[0].s.push([i, -1, ""]);
  }
  return { ...b, players, owner: (b.owner ?? []).map(re),
    cities: Object.fromEntries(Object.entries(b.cities ?? {}).map(([k, v]) => [k, [re(v[0]), v[1]]])),
    frames: [...(a.frames ?? []), ...frames],
    river: mergeRivers(a.river, b.river) };
}
// Rivers either record has seen.
function mergeRivers(a, b) {
  if (!a || !b || a.length !== b.length) return b ?? a;
  let out = "";
  for (let i = 0; i < a.length; i++) out += b[i] !== "0" ? b[i] : a[i];
  return out;
}

// Loading an earlier save: drop everything recorded after its turn, and
// rebuild the picture of the present from what remains, so the replayed turns
// are recorded afresh (no settlements wrongly "razed", no doubled chart).
function rewindTo(tick) {
  const turn = tick % 1000;
  const keepEntries = state.entries.filter((e, i) => i === 0 || tickOf(e) <= tick);
  // Milestones reached after that point can be reached (and told) again.
  const kept = new Set(keepEntries);
  const undone = new Set(state.entries.filter((e) => e.type === "milestone" && !kept.has(e)).map((e) => e.key));
  if (Array.isArray(state.milestones)) state.milestones = state.milestones.filter((k) => !undone.has(k));
  const dropped = state.entries.length - keepEntries.length;
  state.entries = keepEntries;
  if (state.stats) state.stats = state.stats.filter((r) => tickOf(r) <= tick);
  if (state.papers) state.papers = state.papers.filter((p) => tickOf(p) <= tick);
  if (state.rivals) {
    state.rivals = state.rivals.filter((r) => tickOf(r) <= tick);
    state.rivalWars = {};
    const ids = new Map(majorPlayers().map((p) => [civInfo(p.id).name, p.id]));
    for (const r of state.rivals) {
      const key = ids.has(r.a) && ids.has(r.b) ? [ids.get(r.a), ids.get(r.b)].sort((x, y) => x - y).join("-") : null;
      if (r.type === "rwar" && key) state.rivalWars[key] = { name: r.name, turn: r.turn, date: r.date, from: state.entries.length };
      else if (r.type === "rpeace" && key) delete state.rivalWars[key];
    }
    for (const rec of Object.values(state.majors ?? {})) if (rec.fallen && !state.rivals.some((r) => r.type === "fallen" && r.civ === rec.name)) rec.fallen = false;
  }
  const m = state.map;
  if (m?.frames?.length) {
    m.frames = m.frames.filter((f, i) => i === 0 || tickOf(f) <= tick);
    for (const f of m.frames) if (f.e > state.entries.length) f.e = state.entries.length;
    const { terrain, owner, cities } = mapAt(m.frames.length - 1);
    m.terrain = Array.from(terrain, encT).join("");
    m.owner = Array.from(owner);
    m.cities = Object.fromEntries([...cities].map(([idx, v]) => [idx, v]));
  }
  // Wars and alliances as they stood: open ones from the kept entries.
  const byName = new Map(majorPlayers().map((p) => [civInfo(p.id).name, p.id]));
  state.wars = {};
  for (const e of state.entries) {
    if (e.type === "war" && !e.other && byName.has(e.enemy)) {
      state.wars[String(byName.get(e.enemy))] = { name: e.name, turn: e.turn, date: e.date, from: state.entries.indexOf(e) };
    } else if (e.type === "peace" && !e.other) {
      // Wars fought at once can share a name: close the one with this enemy.
      for (const [k, w] of Object.entries(state.wars)) if (w.name === e.war && (!e.enemy || byName.get(e.enemy) === Number(k))) delete state.wars[k];
    }
  }
  state.alliances = {};
  for (const e of state.entries) {
    if (e.type === "alliance" && byName.has(e.other)) state.alliances[String(byName.get(e.other))] = { name: e.name, turn: e.turn };
    else if (e.type === "allianceEnd" && byName.has(e.other)) delete state.alliances[String(byName.get(e.other))];
  }
  // Reigns, crises, almanacs and voyages as they stood.
  let reign = 1;
  state.epithet = null;
  state.crisis = null;
  for (const e of state.entries) {
    if (e.type === "age") reign++;
    else if (e.type === "epithet") state.epithet = { reign, key: e.key };
    else if (e.type === "crisis") state.crisis = { kind: e.kind, name: e.name, age: e.ageType, k: tickOf(e) };
    else if (e.type === "crisisEnd" && state.crisis) state.crisis.ended = true;
  }
  if (state.almanacs) state.almanacs = state.almanacs.filter((a) => tickOf(a) <= tick);
  if (state.voyages) {
    state.voyages = state.voyages.filter((v) => tickOf(v) <= tick);
    state.records = Object.fromEntries(state.voyages.map((v) => [v.kind, true]));
  }
  if (state.crossings) state.crossings = state.crossings.filter((c) => tickOf(c) <= tick);
  state.ships = {};   // voyages under way are followed afresh from here
  // Settlements and wonders as they are now, without reporting them as news.
  state.cities = snapshotCities();
  const player = Players.get(me());
  state.wonders = safe("cities", () => player.Cities.getCities(), []).flatMap(wondersIn).map((w) => w.type);
  state.paperFrom = state.entries.length;
  log(`Loaded an earlier save: rewound the chronicle to turn ${turn} (${dropped} later entries dropped)`);
}

// The whole history is kept: these caps are only a backstop for a game far
// longer than any played.
const MAX_ENTRIES = 20000;

// ------------------------------------------------------- Packed records
// Each game's chronicle is stored packed (LZW, written in base64 letters),
// about a third of its plain size, so a huge map on an epic game played on
// and on keeps its whole history and map. The settlements stay unpacked, for
// recognising the game across ages. Records stored plain by earlier versions
// load as they are and are packed at the next save.
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64C = Array.from(B64, (ch) => ch.charCodeAt(0));
const LZW_LIMIT = 1 << 22;   // dictionary size at most; beyond it, codes already made are reused
const bitLength = (n) => (n < 1 ? 1 : Math.floor(Math.log2(n)) + 1);
function lzwPack(text) {
  // The alphabet in UTF-16 units, as the text is read.
  const units = new Set();
  for (let i = 0; i < text.length; i++) units.add(text.charCodeAt(i));
  const alpha = String.fromCharCode(...units);
  if (!text.length) return { a: alpha, n: 0, l: LZW_LIMIT, d: "" };
  const index = new Int32Array(65536).fill(-1);
  [...units].forEach((u, i) => { index[u] = i; });
  // The dictionary as an open-addressed table, (prefix code, unit) -> code,
  // sized to the text; it stops growing when 70% full (the limit is stored).
  let size = 1 << 12;
  while (size < text.length / 2 && size < LZW_LIMIT * 2) size <<= 1;
  const mask = size - 1, limit = Math.min(LZW_LIMIT, Math.floor(size * 0.7));
  const kw = new Int32Array(size).fill(-1), kc = new Uint16Array(size), val = new Int32Array(size);
  const out = [];
  let next = alpha.length, acc = 0, accBits = 0, count = 0, width = bitLength(alpha.length), cap = 1 << width;
  const emit = (code) => {
    count++;
    const most = Math.min(alpha.length + count - 1, limit);
    while (most >= cap) { width++; cap *= 2; }
    acc = (acc << width) | code; accBits += width;   // never more than 28 bits held
    while (accBits >= 6) { accBits -= 6; out.push(B64C[acc >>> accBits]); acc &= (1 << accBits) - 1; }
  };
  let w = index[text.charCodeAt(0)];
  for (let i = 1; i < text.length; i++) {
    const c = text.charCodeAt(i);
    let h = (Math.imul(w, 0x9E3779B1) ^ Math.imul(c, 0x85EBCA77)) & mask;
    let found = -1;
    while (kw[h] !== -1) { if (kw[h] === w && kc[h] === c) { found = val[h]; break; } h = (h + 1) & mask; }
    if (found !== -1) { w = found; continue; }
    emit(w);
    if (next < limit) { kw[h] = w; kc[h] = c; val[h] = next++; }
    w = index[c];
  }
  emit(w);
  if (accBits > 0) out.push(B64C[acc << (6 - accBits)]);
  let d = "";
  for (let i = 0; i < out.length; i += 8192) d += String.fromCharCode(...out.slice(i, i + 8192));
  return { a: alpha, n: count, l: limit, d };
}
function lzwUnpack(p) {
  const alpha = p.a, n = p.n, d = p.d, limit = p.l ?? LZW_LIMIT;
  if (!n) return "";
  const words = Array.from({ length: alpha.length }, (_, i) => alpha[i]);
  const val = new Map([...B64].map((ch, i) => [ch, i]));
  let pos = 0, acc = 0, accBits = 0;
  const read = (width) => {
    while (accBits < width) { const v = val.get(d[pos++]); if (v === undefined) throw new Error("damaged packed record"); acc = acc * 64 + v; accBits += 6; }
    accBits -= width;
    const code = Math.floor(acc / 2 ** accBits);
    acc -= code * 2 ** accBits;
    return code;
  };
  let prev = words[read(bitLength(Math.min(alpha.length, limit)))];
  if (prev === undefined) throw new Error("damaged packed record");
  const parts = [prev];
  for (let i = 2; i <= n; i++) {
    const code = read(bitLength(Math.min(alpha.length + i - 1, limit)));
    const word = code < words.length ? words[code] : code === words.length ? prev + prev[0] : undefined;
    if (word === undefined) throw new Error("damaged packed record");
    if (words.length < limit) words.push(prev + word[0]);
    parts.push(word);
    prev = word;
  }
  return parts.join("");
}
let packChecks = 0;
function packRecord(st) {
  const json = JSON.stringify(st);
  const z = lzwPack(json);
  // The first saves of a session read it back, to be sure nothing is lost; if
  // it doesn't come back exactly, the record is stored plain.
  if (packChecks < 3) {
    packChecks++;
    let same = false;
    try { same = lzwUnpack(z) === json; } catch (e) { same = false; }
    if (!same) { log("Packing the chronicle didn't read back exactly; saved it unpacked"); return st; }
  }
  return { packed: 1, cities: st.cities ?? {}, ...z };
}
function unpackRecord(rec) {
  if (!rec || rec.packed !== 1) return rec;
  return JSON.parse(lzwUnpack(rec));
}
// The stored size of this game's chronicle, as last saved.
let storedSize = 0;

// Storage full: drop the least recently played other game's chronicle.
function makeRoom() {
  const id = storageKey();
  const sec = sharedGet("tg-chronicle");
  if (!sec?.games) return false;
  const others = Object.keys(sec.games).filter((k) => k !== id).sort((a, b) => (sec.played?.[a] ?? 0) - (sec.played?.[b] ?? 0));
  if (!others.length) return false;
  delete sec.games[others[0]];
  if (sec.played) delete sec.played[others[0]];
  try { sharedPut("tg-chronicle", sec); } catch (e) { return false; }
  log("Removed the chronicle of a game not played for a while, to make room");
  return true;
}

function save() {
  if (!loaded || historyUnreadable) return;
  const key = storageKey();
  if (!key) return;
  if (state.entries.length > MAX_ENTRIES) {
    // Keep the opening entry and the most recent history.
    state.entries = [state.entries[0], ...state.entries.slice(-(MAX_ENTRIES - 1))];
    log(`Chronicle trimmed to its latest ${MAX_ENTRIES} entries`);
  }
  // Keep each game's chronicle within bounds (it shares one entry with every
  // mod's settings) by merging old map turns together, but only while that
  // makes room: the map's turns are small, and merging them when the entries
  // are what's grown only loses the replay's early map.
  let rec = packRecord(state);
  let size = JSON.stringify(rec).length;
  for (let i = 0; i < 6 && size > MAP_SETTINGS.maxBytes; i++) {
    const keep = state.map?.frames;
    if (!compactFrames()) break;
    const again = packRecord(state), now = JSON.stringify(again).length;
    if (size - now < MAP_SETTINGS.compactGain) { state.map.frames = keep; break; }
    log(`Compacted map frames: ${keep.length} -> ${state.map.frames.length}`);
    rec = again; size = now;
  }
  if (!storedSize) log(`Saving packed: ${Math.round(size / 1024)} KB for this game${rec.packed ? "" : " (unpacked)"}`);
  storedSize = size;
  putGame("tg-chronicle", key, rec, MAP_SETTINGS.keepGames, "the chronicle");
}

// Did this party hold this settlement before (so that taking it now is a
// reconquest)? who: a civ's name, or null for us. From the chronicle's own
// record, by the settlement's name (and, for ours, where it stands).
function heldBefore(name, who, at) {
  const here = (e) => !at || typeof e.x !== "number" || (e.x === at.x && e.y === at.y);
  for (const e of state.entries ?? []) {
    if (e.name !== name || !here(e)) continue;
    if (who === null && (e.type === "founded" || e.type === "captured")) return true;
    if (who !== null && (e.type === "captured" && e.from === who)) return true;
  }
  for (const r of state.rivals ?? []) {
    if (r.name !== name) continue;
    if (who !== null && ((r.type === "rfounded" && r.civ === who) || (r.type === "rcaptured" && (r.from === who || r.to === who)))) return true;
  }
  return false;
}
function add(type, data) {
  const entry = { type, turn: turnNow(), k: tickNow(), date: dateNow(), age: ageNow().name, ...data };
  state.entries.push(entry);
  log(type, JSON.stringify(data));
  renderPanel();
}

// ------------------------------------------------------- Naming wars/peace
function uniqueName(base) {
  // "The Massalia War" -> "The Second Massalia War"; "Treaty of X" -> "Second Treaty of X"
  const ord = ["", "Second ", "Third ", "Fourth ", "Fifth ", "Sixth "];
  for (const o of ord) {
    const n = base.startsWith("The ") ? `The ${o}${base.slice(4)}` : `${o}${base}`;
    if (!state.names.includes(n)) { state.names.push(n); return n; }
  }
  const n = `${base} (${turnNow()})`;
  state.names.push(n);
  return n;
}

// The closest pair of settlements between two empires: where a war starts
// and, usually, where it ends.
function frontier(aId, bId) {
  let best = null;
  const mine = safe("cities", () => Players.get(aId).Cities.getCities(), []);
  const theirs = safe("cities", () => Players.get(bId).Cities.getCities(), []);
  for (const m of mine) for (const t of theirs) {
    const d = distance(m.location, t.location);
    if (!best || d < best.d) best = { d, mine: cityName(m), theirs: cityName(t), mineAt: m.location, theirsAt: t.location };
  }
  return best;
}

// Wars are named for what they're about, in the manner of the age:
//  - a war in which the enemy holds a settlement taken from you: "The War
//    to Reclaim Massalia";
//  - in the Modern Age, when most of the world is fighting: "The Great War",
//    then "The Second World War";
//  - between empires of different faiths in the Age of Exploration: "The
//    Holy War against Spain";
//  - fought over the sea, against the enemy's distant holdings: "The Spanish
//    Colonial War", "The Havana Expedition";
//  - otherwise a form of the age: in Antiquity, by the towns where the fighting
//    is, as the ancients named their wars ("The Massalia War", "The War of
//    Massalia and Nemausus", "The Massalia Raids"), never by an adjective that
//    may not sound ancient ("The American Campaign"); "The War of the Spanish
//    Succession" or "The War
//    of the Dover Marches" in Exploration; "The English–French War" in the
//    Modern Age.
// The form is picked from the pair and the turn, so it's the same each time.
const WAR_FORMS = {
  AGE_ANTIQUITY: ["The {theirs} War", "The War of {theirs}", "The War of {mine} and {theirs}", "The {theirs} Raids",
    "The {mine}\u2013{theirs} War", "The Sacred War", "The Campaigns against {theirs}"],
  AGE_EXPLORATION: ["The War of the {adj} Succession", "The {theirs} War", "The War of the {mine} Marches", "The War of {theirs}",
    "The War of the {theirs} Succession", "The {theirs} Feud", "The Barons' War", "The {adj} War of {year}"],
  AGE_MODERN: ["The {myAdj}\u2013{adj} War", "The {theirs} War", "The {adj} Campaign", "The {theirs} Offensive",
    "The War of {year}", "The {adj} Frontier War"],
};
const OVERSEAS_FORMS = {
  AGE_ANTIQUITY: ["The {theirs} Expedition", "The War across the Sea"],
  AGE_EXPLORATION: ["The {adj} Colonial War", "The War for {theirs}", "The {theirs} Expedition"],
  AGE_MODERN: ["The {theirs} Expedition", "The {adj} Overseas Campaign", "The Gunboat War"],
};
const HOLY_WAR_FORMS = ["The Holy War against {them}", "The {adj} Crusade"];
// Now and then a war takes a name from history's odder corners (the War of the
// Oranges, the Pastry War, the War of the Cow). One war in ten or so, each
// name once in a game.
const ODD_WARS = {
  AGE_ANTIQUITY: ["The War of the Heavenly Horses", "The Champions' War", "The War of the Fetters"],
  AGE_EXPLORATION: ["The War of the Cow", "The War of the Oxen", "The Bread and Cheese War", "The Mad War", "The Salt War",
    "The Hunger War", "The War of the Outlaws"],
  AGE_MODERN: ["The Pastry War", "The Pig War", "The War of the Oranges", "The Sheep War", "The Guano War"],
};
const ODD_WAR_ODDS = 10;
// A war fought around a named sea, range or the Contested Lands can take the
// place's name, as the War of the Pacific did: the nearest such name within
// WAR_PLACE_RANGE tiles of the front, for about one war in three.
const WAR_PLACE_KINDS = ["sea", "bay", "strait", "range", "desert", "forest", "hills", "river", "island", "contested"];
const WAR_PLACE_RANGE = 5, WAR_PLACE_ODDS = 3;
function warPlace(f) {
  if (!f?.mineAt || !f?.theirsAt) return null;
  const labels = safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? [];
  let best = null;
  for (const l of labels) {
    if (!WAR_PLACE_KINDS.includes(l.kind) || l.retiredK || !/^the \S/i.test(l.name ?? "") || /\b(of|de|del|di|von)\s*$/i.test(l.name)) continue;
    const d = Math.min(distance(f.mineAt, l), distance(f.theirsAt, l));
    if (d <= WAR_PLACE_RANGE && (!best || d < best.d)) best = { d, name: l.name };
  }
  return best ? best.name.replace(/^the /i, "the ") : null;
}
// The world's wars, in order. History has given a Great War and a Second
// World War; after those, a world at war is named as the papers of the time
// might: no third or fourth "World War".
const WORLD_WARS = ["The Great War", "The Second World War", "The War of the Nations", "The Global War"];
function isWorldWar(name) {
  return WORLD_WARS.includes(name) || /^The .*World War$/.test(String(name ?? ""));
}
function warHash(a, b, salt = "") {
  let h = 2166136261;
  for (const ch of `${a}|${b}|${turnNow()}${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function warPick(list, a, b) { return list[warHash(a, b) % list.length]; }
function religionOf(id) {
  // VERIFY: the founded religion of a player (null when unknown).
  return safe("religion", () => {
    const r = Players.get(id)?.Religion;
    for (const fn of ["getReligionType", "getMajorityReligion", "getReligion"]) {
      if (typeof r?.[fn] === "function") { const v = r[fn](); if (v !== undefined && v !== null && v !== -1) return v; }
    }
    return null;
  }, null);
}
function belligerents() {
  const ids = majorPlayers().map((p) => p.id);
  const at = new Set();
  for (const x of ids) for (const y of ids) if (x < y && atWar(x, y)) { at.add(x); at.add(y); }
  return { at: at.size, of: ids.length };
}

function nameWar(aId, bId) {
  const f = frontier(aId, bId);
  const them = civInfo(bId), us = civInfo(aId);
  const age = ageNow().type;
  // With no frontier towns to go by, a side's capital, else its name.
  const capitalOf = (id) => safe("capital", () => { const c = Players.get(id)?.Cities?.getCapital?.(); return c ? cityName(c) : null; }, null);
  const fill = (form) => form.replace("{theirs}", f?.theirs ?? capitalOf(bId) ?? them.name).replace("{mine}", f?.mine ?? capitalOf(aId) ?? us.name)
    .replace("{adj}", them.adj || them.name).replace("{myAdj}", us.adj || us.name).replace("{year}", String(yearOf(dateNow())));
  // Taking back what was lost.
  if (aId === me()) {
    const lostTo = state.entries.filter((e) => e.type === "lost" && e.to === them.name && e.how !== "liberated").map((e) => e.name);
    const held = new Set(safe("cities", () => Players.get(bId).Cities.getCities().map(cityName), []));
    const town = lostTo.reverse().find((n) => held.has(n));
    if (town) return uniqueName(`The War to Reclaim ${town}`);
  }
  // A world at war.
  if (age === "AGE_MODERN") {
    // Everyone fighting at once is one war: join the one under way.
    const going = [...Object.values(state.wars ?? {}), ...Object.values(state.rivalWars ?? {})].find((x) => isWorldWar(x.name));
    if (going) return going.name;
    const w = belligerents();
    if (w.of >= 5 && w.at >= Math.ceil(w.of * 0.6)) {
      const name = WORLD_WARS.find((x) => !state.names.includes(x));
      if (name) { state.names.push(name); return name; }
    }
  }
  // Faith against faith.
  if (age === "AGE_EXPLORATION") {
    const ra = religionOf(aId), rb = religionOf(bId);
    if (ra !== null && rb !== null && ra !== rb) return uniqueName(warPick(HOLY_WAR_FORMS, aId, bId).replace("{them}", civRef(them.name)).replace("{adj}", them.adj || them.name));
  }
  // Over the sea.
  // Odd names, rarely, and each once.
  const odd = (ODD_WARS[age] ?? []).filter((n) => !state.names.includes(n));
  if (odd.length && warHash(aId, bId, "|odd") % ODD_WAR_ODDS === 0) {
    const name = warPick(odd, aId, bId);
    state.names.push(name);
    return name;
  }
  // Named for the sea or mountains it's fought over.
  // Each place names one war, or two at most ("The Second War of the Pacific").
  const place = warHash(aId, bId, "|place") % WAR_PLACE_ODDS === 0 ? warPlace(f) : null;
  if (place && !state.names.includes(`The Second War of ${place}`)) return uniqueName(`The War of ${place}`);
  const overseas = f?.theirsAt && isDistantLands(Players.get(aId), f.theirsAt);
  const year = yearOf(dateNow());
  const forms = ((overseas ? OVERSEAS_FORMS : WAR_FORMS)[age] ?? WAR_FORMS.AGE_ANTIQUITY)
    .filter((x) => !x.includes("{year}") || (year !== null && year > 0 && !state.names.includes(fill(x))));
  return uniqueName(fill(warPick(forms, aId, bId)));
}

// Once a war is over, history gives it the name it's remembered by, when it
// earned one: a war of conquest or invasion ("The Norman Conquest"; in the
// Modern Age "The Occupation of Prussia"), a long war by its length ("The
// Thirty Years' War"), or one in which nothing much happened ("The Phoney
// War"). Most wars keep the name they started with, and a world war always
// does. A war is named by its length only before the Modern Age, after a long
// war (YEARS_WAR_TURNS), once in each age, and never twice ("The Second Three
// Hundred Years' War"): the dates of the early ages run centuries to a few
// turns, and a years' war is rare enough in history.
const YEARS_WAR_TURNS = 8;
const YEAR_WORDS = [[3, "Three"], [5, "Five"], [7, "Seven"], [10, "Ten"], [12, "Twelve"], [15, "Fifteen"], [20, "Twenty"],
  [25, "Twenty-Five"], [30, "Thirty"], [40, "Forty"], [50, "Fifty"], [60, "Sixty"], [80, "Eighty"], [100, "Hundred"],
  [150, "Hundred and Fifty"], [200, "Two Hundred"], [300, "Three Hundred"], [500, "Five Hundred"]];
function yearOf(date) {
  const m = String(date ?? "").replace(/,/g, "").match(/(\d+)\s*(BCE|BC|CE|AD)?/i);
  if (!m || /^Turn /.test(String(date))) return null;
  const y = Number(m[1]);
  return m[2] && /^B/i.test(m[2]) ? -y : y;
}
function warEpithet(war, enemyName, enemyAdj) {
  const since = state.entries.slice(war.from ?? state.entries.length);
  const taken = since.filter((e) => e.type === "captured" && e.from === enemyName && !e.how).length;
  const lost = since.filter((e) => e.type === "lost" && e.to === enemyName && e.how !== "liberated").length;
  const battles = since.filter((e) => e.type === "battle").length;
  const turns = turnNow() - war.turn;
  const y0 = yearOf(war.date), y1 = yearOf(dateNow());
  const years = y0 !== null && y1 !== null ? y1 - y0 : null;
  const modern = ageNow().type === "AGE_MODERN" || ageRank() >= 2;
  if (isWorldWar(war.name)) return null;
  let name = null;
  if (taken >= 3) name = modern ? `The Occupation of ${civRef(enemyName)}` : `The ${enemyAdj || enemyName} Conquest`;
  if (!name && lost >= 2) name = `The ${enemyAdj || enemyName} Invasion`;
  // A conquest or an invasion can come round again ("The Second Norman Conquest").
  if (name) return name === war.name ? null : uniqueName(name);
  if (!modern && years !== null && years >= 3 && turns >= YEARS_WAR_TURNS && !yearsWarThisAge(state.entries, ageRank())) {
    let best = YEAR_WORDS[0];
    for (const yw of YEAR_WORDS) if (Math.abs(Math.log(yw[0] / years)) < Math.abs(Math.log(best[0] / years))) best = yw;
    if (Math.abs(Math.log(best[0] / years)) < 0.25) name = `The ${best[1]} Years' War`;
  }
  if (!name && turns >= 4 && taken === 0 && lost === 0 && battles === 0) name = modern ? "The Phoney War" : "The Quiet War";
  // A modern war of about three years ("The Thousand Days' War"), and a short,
  // sharp one that changed nothing ("The Little War"): each once in a game.
  if (!name && modern && years !== null && years >= 2.5 && years <= 3.5 && turns >= 3) name = "The Thousand Days' War";
  if (!name && turns <= 3 && battles >= 2 && taken === 0 && lost === 0) name = "The Little War";
  // The rest only once each.
  if (!name || name === war.name || state.names.includes(name)) return null;
  state.names.push(name);
  return name;
}
const YEARS_WAR = /Years' War$/;
function yearsWarThisAge(entries, rank) {
  return entries.some((e) => e.type === "peace" && YEARS_WAR.test(e.known ?? "") && Math.floor((e.k ?? 0) / 1000) === rank);
}
// Names given before these rules, put right once: a world war keeps its name;
// no years' war in the Modern Age, none with a number, one in each age; and a
// third or fourth world war takes the name the world now gives it. What the
// gazette printed is put right with them. Returns how many were changed.
function tidyWarNames(st) {
  let changed = 0;
  const strike = new Map();   // epithet -> war, for the gazette
  const keptYears = new Set();
  for (const e of st.entries ?? []) {
    if (e.type !== "peace" || !e.known) continue;
    const rank = Math.floor((e.k ?? 0) / 1000);
    const years = YEARS_WAR.test(e.known);
    const numbered = /^The (Second|Third|Fourth|Fifth|Sixth) /.test(e.known) && years;
    const drop = isWorldWar(e.war) || (years && (rank >= 2 || numbered || keptYears.has(rank)));
    if (years && !drop) keptYears.add(rank);
    if (drop) {
      strike.set(e.known, null);
      st.names = (st.names ?? []).filter((n) => n !== e.known);
      delete e.known;
      changed++;
    } else if (rank >= 2 && e.enemy && /^The (Second |Third |Fourth )?\S.* Conquest$/.test(e.known)) {
      // A conquest in the Modern Age is an occupation.
      const base = `The Occupation of ${civRef(e.enemy)}`;
      st.names = (st.names ?? []).filter((n) => n !== e.known);
      let to = base;
      for (const o of ["Second ", "Third ", "Fourth ", "Fifth "]) { if (!st.names.includes(to)) break; to = `The ${o}${base.slice(4)}`; }
      st.names.push(to);
      strike.set(e.known, to);
      e.known = to;
      changed++;
    }
  }
  if (strike.size) {
    const said = (k) => ` History would remember it as ${k.replace(/^The /, "the ")}.`;
    for (const p of st.papers ?? []) {
      if (typeof p.sub !== "string") continue;
      let sub = p.sub;
      for (const [k, to] of strike) sub = sub.replace(said(k), to ? said(to) : "");
      if (sub !== p.sub) p.sub = sub;
    }
  }
  // "The Third World War" -> "The War of the Nations", everywhere it was written.
  const renames = [];
  for (const [n, to] of [["Third", WORLD_WARS[2]], ["Fourth", WORLD_WARS[3]]]) {
    const from = `The ${n} World War`;
    if ((st.names ?? []).includes(from) && !(st.names ?? []).includes(to)) renames.push([from.slice(4), to.slice(4)]);
  }
  if (renames.length) {
    const swap = (s) => {
      let out = s;
      for (const [a, b] of renames) out = out.split(a).join(b).split(a.toUpperCase()).join(b.toUpperCase());
      return out;
    };
    const walk = (o) => {
      if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { if (typeof o[i] === "string") o[i] = swap(o[i]); else if (o[i] && typeof o[i] === "object") walk(o[i]); } return; }
      for (const k of Object.keys(o)) { if (typeof o[k] === "string") o[k] = swap(o[k]); else if (o[k] && typeof o[k] === "object") walk(o[k]); }
    };
    for (const part of ["entries", "papers", "wars", "rivalWars", "names", "rivals"]) if (st[part] && typeof st[part] === "object") walk(st[part]);
    changed += renames.length;
  }
  return changed;
}

// Treaties are signed at a settlement that changed hands in the war, or else
// one near the front that hasn't yet given its name to a treaty, in the
// manner of the age: a truce after a short war, a congress or the
// "Paris Accords" in later ages.
const TREATY_FORMS = {
  AGE_ANTIQUITY: ["Treaty of {p}", "Peace of {p}", "Treaty of {p}"],
  AGE_EXPLORATION: ["Treaty of {p}", "Peace of {p}", "Congress of {p}"],
  AGE_MODERN: ["Treaty of {p}", "{p} Accords", "Armistice of {p}"],
};
function nameTreaty(war, aId, bId) {
  const since = state.entries.slice(war.from ?? state.entries.length);
  // (Your own captures and losses only belong to your own wars.)
  const changed = aId !== me() ? [] : since.filter((e) => e.type === "captured" || e.type === "lost").map((e) => e.name).reverse();
  const near = (aId2, bId2) => {
    const theirs = safe("cities", () => Players.get(bId2).Cities.getCities(), []);
    return safe("cities", () => Players.get(aId2).Cities.getCities(), [])
      .map((m) => ({ n: cityName(m), d: Math.min(...theirs.map((t) => distance(m.location, t.location)), 999) }))
      .sort((x, y) => x.d - y.d).map((x) => x.n);
  };
  const places = [...changed, ...near(aId, bId).slice(0, 4), ...near(bId, aId).slice(0, 2), civInfo(bId).name];
  const used = (p) => state.names.some((n) => n.includes(p) && !/War|Campaign|Offensive|Expedition|Conquest|Invasion/.test(n));
  const place = places.find((p) => !used(p)) ?? places[0];
  const turns = turnNow() - war.turn;
  const forms = TREATY_FORMS[ageNow().type] ?? TREATY_FORMS.AGE_ANTIQUITY;
  const form = turns <= 2 && ageNow().type !== "AGE_MODERN" ? "Truce of {p}" : warPick(forms, aId, bId);
  return uniqueName(form.replace("{p}", place));
}

// ----------------------------------------------------------- Empire title
// The realm's title grows with it, within each age: a chiefdom becomes a
// kingdom (or a republic, a holy realm... with the government, where the game
// says which), and a large, conquering or overseas realm is proclaimed an
// empire. Titles only rise within an age; each new age starts afresh.
const RANK = { chiefdom: 0, kingdom: 1, republic: 1, holy: 1, state: 1, commonwealth: 1, empire: 2 };
const TITLE_FORMS = {
  chiefdom: "the Chiefdom of {name}", kingdom: "the Kingdom of {name}", republic: "the {adj} Republic",
  holy: "the Holy Realm of {name}", state: "the {adj} State", commonwealth: "the {adj} Commonwealth",
  empire: "the {adj} Empire",
};

function governmentForm() {
  // VERIFY: the current government (unconfirmed call; skipped if missing).
  const type = safe("government", () => {
    const c = Players.get(me())?.Culture;
    const g = c?.getGovernmentType?.() ?? c?.governmentType;
    return g === undefined || g === null ? "" : (GameInfo.Governments?.lookup?.(g)?.GovernmentType ?? String(g));
  }, "");
  if (/REPUBLIC|DEMOCRA/.test(type)) return "republic";
  if (/THEOCRA/.test(type)) return "holy";
  if (/AUTHORITAR|FASCI|COMMUN|SOVIET|TOTALIT/.test(type)) return "state";
  if (/OLIGARCH|PLUTO|MERCHANT/.test(type)) return "commonwealth";
  return "kingdom";
}

function titleForm() {
  const player = Players.get(me());
  const cities = safe("cities", () => player.Cities.getCities(), []);
  const n = cities.length;
  const distant = cities.filter((c) => geography(player, c.location).distant).length;
  const conquered = state.entries.filter((e) => e.type === "captured" && !e.how).length;
  const age = ageNow().type;
  const gov = governmentForm();
  if (age === "AGE_ANTIQUITY") return n <= 2 ? "chiefdom" : (n >= 7 || conquered >= 2) ? "empire" : gov;
  if (age === "AGE_EXPLORATION") return (n >= 8 || distant >= 2 || conquered >= 3) ? "empire" : gov;
  return (n >= 10 || distant >= 3 || conquered >= 3) ? "empire" : gov;
}

// Titles keep the civ's own words, as the game and the chronicle give them
// ("French Empire", "French Imperial"): a civ whose name is already a realm is
// titled by its adjective ("the French Imperial Kingdom"), never "the Kingdom
// of French Empire". An empire, at the height of its grandeur, takes an
// epithet in the manner of the age ("the Glorious French Empire", "the
// Eternal Roman Empire"), the same one each time for the same civ.
const REALM_WORDS = /\b(Empire|Kingdom|Republic|Realm|Sultanate|Caliphate|Shogunate|Khanate|Confederacy|Confederation|Dynasty|Union|Commonwealth)\b/i;
const TITLE_FORMS_BY_ADJ = { chiefdom: "the {adj} Chiefdom", kingdom: "the {adj} Kingdom", holy: "the Holy {adj} Realm" };
const EPITHETS = {
  AGE_ANTIQUITY: ["Great", "Eternal", "Mighty", "Exalted"],
  AGE_EXPLORATION: ["Most Serene", "Glorious", "Illustrious", "Sublime"],
  AGE_MODERN: ["Grand", "Glorious", "Mighty", "Victorious"],
};
function epithetFor(civType) {
  const list = EPITHETS[ageNow().type] ?? EPITHETS.AGE_EXPLORATION;
  let h = 0;
  for (const ch of String(civType)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
function titleText(form) {
  const civ = civInfo(me());
  const nameIsRealm = REALM_WORDS.test(civ.name);
  // With no adjective of its own, the civ's name stands in, less any realm word.
  const bare = nameIsRealm ? civ.name.replace(REALM_WORDS, "").replace(/\s+/g, " ").trim() : "";
  const adj = (civ.adj && civ.adj !== civ.name ? civ.adj : bare) || civ.name;
  if (form === "empire") {
    const ep = epithetFor(civ.type);
    // Its own name when it already calls itself an empire; never "Imperial ... Empire".
    if (/\bEmpire\b/i.test(civ.name)) return `the ${ep} ${civ.name}`;
    if (/\bImperial\b/i.test(adj)) return `the ${ep} ${adj} Realm`;
    return `the ${ep} ${adj} Empire`;
  }
  const tpl = nameIsRealm && TITLE_FORMS_BY_ADJ[form] ? TITLE_FORMS_BY_ADJ[form] : TITLE_FORMS[form];
  return tpl.replace("{name}", civ.name).replace("{adj}", adj);
}

// Returns true if the title changed (and was announced).
function updateTitle(silent) {
  if (!SETTINGS.empireTitles) return false;
  const form = titleForm();
  const prev = state.titleForm;
  if (prev && !silent && (RANK[form] < RANK[prev] || form === prev)) {
    state.title = titleText(prev);   // keep the wording current (civ names change by age)
    return false;
  }
  const from = state.title;
  state.titleForm = form;
  state.title = titleText(form);
  if (silent || !from || from === state.title) return false;
  add("title", { from, to: state.title, rise: RANK[form] > RANK[prev] });
  return true;
}

// "The History of the Roman Empire": the current title, or the civ's own.
function realmName() {
  const civ = civInfo(me());
  return state.title || (REALM_WORDS.test(civ.name) ? `the ${civ.name}` : `the ${civ.adj || civ.name} Empire`);
}

// -------------------------------------------------------------- Alliances
// Your alliances get names, as historical ones did, after the settlement of
// yours nearest the ally: "The Dover Accord", "The Compact of Varna".
function allied(a, b) {
  // VERIFY: the diplomacy query for an alliance (null if none is found).
  return safe("alliance", () => {
    const d = Players.get(a)?.Diplomacy;
    for (const fn of ["hasAllied", "isAlliedWith", "isAllied", "hasAlliance"]) {
      if (typeof d?.[fn] === "function") return !!d[fn](b);
    }
    return null;
  }, null);
}
const ALLIANCE_FORMS = ["The {p} Accord", "The Compact of {p}", "The {p} Concord", "The League of {p}", "The {p} Entente", "The Pact of {p}"];
function nameAlliance(b) {
  const f = frontier(me(), b);
  const place = f?.mine ?? civInfo(me()).name;
  const n = Object.keys(state.alliances ?? {}).length + state.entries.filter((e) => e.type === "alliance").length;
  return uniqueName(ALLIANCE_FORMS[n % ALLIANCE_FORMS.length].replace("{p}", place));
}
function updateAlliances(silent) {
  state.alliances ??= {};
  for (const p of majorPlayers()) {
    if (p.id === me()) continue;
    const al = allied(me(), p.id);
    if (al === null) return;   // the game doesn't say: leave alliances out
    const key = String(p.id), known = state.alliances[key];
    if (al && !known) {
      const name = nameAlliance(p.id);
      state.alliances[key] = { name, turn: turnNow() };
      if (!silent) add("alliance", { name, other: civInfo(p.id).name });
    } else if (!al && known) {
      add("allianceEnd", { name: known.name, other: civInfo(p.id).name, turns: Math.max(1, turnNow() - known.turn), war: atWar(me(), p.id) });
      delete state.alliances[key];
    }
  }
}

// -------------------------------------------------------------- Snapshot
// Settlements are kept by the tile they stand on ("x,y"), not by the game's
// id: that id includes the owner, so it changes when a settlement changes
// hands, and a capture would look like one settlement razed and another
// founded.
const tileKey = (x, y) => `${x},${y}`;
function snapshotCities() {
  const out = {};
  // All living players, so settlements taken from independents count as captures.
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      out[tileKey(c.location.x, c.location.y)] = { name: cityName(c), owner: p.id, x: c.location.x, y: c.location.y, ...(c.isCapital ? { cap: true } : {}) };
    }
  }
  return out;
}
// Chronicles saved by earlier versions keep settlements by id: move them over
// to tiles. One without a position can't be moved, so then the next look
// simply takes the settlements as they stand, without reporting any as news.
let resnapshot = false;
function rekeyCities() {
  const old = state.cities ?? {};
  const keys = Object.keys(old);
  if (keys.every((k) => /^\d+,\d+$/.test(k))) return;
  const out = {};
  for (const c of Object.values(old)) {
    if (typeof c?.x !== "number" || typeof c?.y !== "number") {
      state.cities = {};
      resnapshot = true;
      log("Older settlement records without positions: taking a fresh look at the settlements");
      return;
    }
    out[tileKey(c.x, c.y)] = c;
  }
  state.cities = out;
  log(`Moved ${keys.length} settlement records over to tiles`);
}

let polling = false;

// A cheap fingerprint of the things a poll can change without adding an entry,
// so a poll that found nothing new doesn't rewrite the whole save.
function stateSig() {
  return [Object.keys(state.cities ?? {}).length, Object.keys(state.wars ?? {}).join(","),
    Object.keys(state.alliances ?? {}).join(","), state.title ?? "", (state.wonders ?? []).length,
    (state.rivals ?? []).length, Object.keys(state.rivalWars ?? {}).length].join("|");
}
let lastMapTick = null;
function poll() {
  if (polling || !loaded) return;
  polling = true;
  const entriesBefore = state.entries.length;
  const sigBefore = safe("sig", stateSig, "");
  // News from Named Regions first, so a battle or sinking on a war's last turn
  // is recorded before (and as part of) the peace that follows.
  try { drainRegions(); } catch (e) { log("regions failed", e?.message ?? e); }
  try { doPoll(); } catch (e) { log("poll failed", e?.message ?? e); }
  // The map is walked tile by tile, so it's recorded once a turn, not on every
  // settlement the world founds along the way.
  let mapped = false;
  const tick = tickNow();
  if (tick !== lastMapTick || !state.map) {
    try { recordMap(); lastMapTick = tick; mapped = true; } catch (e) { log("map record failed", e?.message ?? e); }
  }
  polling = false;
  if (mapped || state.entries.length !== entriesBefore || safe("sig", stateSig, "") !== sigBefore) save();
}

// Names given by the Named Regions mod, if it's installed.
function drainRegions() {
  const inbox = globalThis.tgRegionsInbox;
  if (!Array.isArray(inbox) || !inbox.length || !state.entries.length) return;
  for (const item of inbox.splice(0)) {
    // Keep the date the name was given, not the turn the chronicle saw it.
    const when = item.date ? { date: item.date } : {};
    if (item.type === "named") add("named", { kind: item.kind, name: item.name, ...(item.foreign ? { foreign: true } : {}), ...when });
    else if (item.type === "canal") add("canal", { name: item.name, isthmus: item.isthmus ?? null, city: item.city ?? null, a: item.a ?? null, b: item.b ?? null, ...(item.foreign ? { foreign: true } : {}), ...when });
    else if (item.type === "road") add("road", { name: item.name, from: item.from, to: item.to, ...(item.sea ? { sea: true } : {}), ...(item.rail ? { rail: true, road: item.road ?? null } : {}), ...when });
    else if (item.type === "wreck") {
      const war = state.wars[String(item.enemy)]?.name ?? null;
      add("wreck", { ship: item.ship, name: item.name ?? null, mine: !!item.mine, adj: partyInfo(item.owner).adj ?? "",
        where: item.where ?? "at sea", war, ...when });
    }
    else if (item.type === "relabel") {
      // A label put into the right language: the entries naming it follow,
      // and nothing is added to the history.
      let n = 0;
      for (const e of state.entries) for (const [k, v] of Object.entries(e)) if (v === item.from) { e[k] = item.to; n++; }
      if (n) log(`Renamed ${item.from} to ${item.to} in ${n} place(s)`);
    }
    else if (item.type === "custom") add("custom", { name: item.name, renamed: item.renamed ?? null, ...when });
    else if (item.type === "charter") add("charter", { charter: item.charter, name: item.name, colony: item.colony ?? null, was: item.was ?? null, ...(item.modern ? { modern: true, lands: item.lands ?? null } : {}), ...when });
    else if (item.type === "frontier") add("frontier", { name: item.name, rival: item.rival ?? null, turns: item.turns ?? null, x: item.x, y: item.y, ...when });
    else if (item.type === "arms") add("arms", { city: item.city, blazon: item.blazon, after: item.after ?? null, spec: item.spec ?? null, shape: item.shape ?? null, ...(item.aug ? { aug: true } : {}), ...(item.for ? { for: item.for } : {}), ...(item.cmd ? { cmd: true, of: item.of ?? null } : {}), ...when });
    else if (item.type === "harbour") add("harbour", { name: item.name, city: item.city ?? null, x: item.x, y: item.y, ...when });
    else if (item.type === "seat") add("seat", { city: item.city, title: item.title, was: item.was ?? null, lands: item.lands ?? null, ...(Number.isFinite(item.x) ? { x: item.x, y: item.y } : {}), ...when });
    else if (item.type === "trade") add("trade", { name: item.name, from: item.from, to: item.to, ...(item.sea ? { sea: true } : {}), ...when });
    else if (item.type === "ruins") add("ruins", { name: item.name, city: item.city, mine: !!item.mine, ...when });
    else if (item.type === "quarter") add("quarter", { name: item.name, city: item.city, yield: item.yield, ...when });
    else if (item.type === "veteran") add("veteran", { name: item.name, unit: item.unit ?? null, battles: item.battles ?? [], ...when });
    else if (item.type === "veteranFell") add("veteranFell", { name: item.name, unit: item.unit ?? null, battles: item.battles ?? null, ...when });
    else if (item.type === "graveyard") add("graveyard", { name: item.name, region: item.region ?? null, ships: item.ships ?? null, x: item.x, y: item.y, ...when });
    else if (item.type === "contested") add("contested", { name: item.name, town: item.town ?? null, times: item.times ?? null, x: item.x, y: item.y, ...when });
    else if (item.type === "trace") add("trace", { name: item.name, event: item.event, role: item.role ?? null, region: item.region ?? null, ...when });
    else if (item.type === "disaster") add("disaster", { name: item.name, kind: item.kind, near: item.near ?? null, mine: !!item.mine, ...(item.gain ? { gain: item.gain } : {}),
      ...(item.count > 1 ? { count: item.count } : {}), ...(item.volcano ? { volcano: item.volcano } : {}), ...when });
    else if (item.type === "battle") {
      // Tie the battle to the war it belongs to, if the chronicle has named one.
      const war = state.wars[String(item.enemy)]?.name ?? null;
      add("battle", { name: item.name, fell: item.fell ?? 0, war, enemy: partyInfo(item.enemy).name, ...(item.veterans?.length ? { veterans: item.veterans } : {}), ...when });
    }
  }
}

const WATER_KINDS = ["sea", "ocean", "lake", "bay", "river", "strait", "searoute"];

function doPoll() {
  const myId = me();
  const player = Players.get(myId);
  if (!player) return;
  const civ = civInfo(myId);
  const age = ageNow();
  const now = snapshotCities();
  const first = state.entries.length === 0 && Object.keys(state.cities).length === 0;

  // First ever run in this game: record what already exists, quietly.
  if (first) {
    // A new game: show every mod's settings once, before play begins.
    if (SETTINGS.settingsAtStart) setTimeout(() => safe("settings at start", () => {
      view = "settings"; settingsTab = null; togglePanel(true);
      if (statusEl) statusEl.textContent = "The settings for this game's mods, one tab for each. Close the panel to play; Tools, then Settings, brings them back.";
    }, null), 4000);
    const existing = Object.values(now).filter((c) => c.owner === myId).map((c) => c.name);
    add("begin", { civ: civ.name, adj: civ.adj, leader: civ.leader, existing });
    state.cities = now;
    state.age = age.type;
    state.civ = civ.type;
    state.wonders = safe("cities", () => player.Cities.getCities(), []).flatMap(wondersIn).map((w) => w.type);
    for (const p of majorPlayers()) {
      if (p.id !== myId && atWar(myId, p.id)) state.wars[p.id] = { name: nameWar(myId, p.id), turn: turnNow(), date: dateNow(), from: state.entries.length };
    }
    safe("title", () => updateTitle(true), false);
    safe("alliances", () => updateAlliances(true), null);
    safe("milestones", () => checkMilestones(true), null);
    safe("commanders", () => checkCommanders(true), null);
    return;
  }

  // Age transition (the UI reloads, so this is seen on the first poll after).
  if (state.age && age.type !== state.age) {
    for (const [key, war] of Object.entries(state.wars)) {
      const known = key.includes("-") ? null : safe("epithet", () => warEpithet(war, partyInfo(Number(key)).name, partyInfo(Number(key)).adj), null);
      add("peace", { war: war.name, treaty: null, ageEnd: true, turns: Math.max(1, turnNow() - war.turn), known });
      delete state.wars[key];
    }
    // Others' wars end with the age too, under the names they were fought by.
    for (const [key, war] of Object.entries(state.rivalWars ?? {})) {
      const [a, b] = key.split("-").map(Number);
      rival("rpeace", { war: war.name, treaty: null, ageEnd: true, a: war.a ?? civInfo(a).name, b: war.b ?? civInfo(b).name, turns: Math.max(1, turnNow() - war.turn) });
      delete state.rivalWars[key];
    }
    // The age's crisis passes with it, and a new reign begins.
    safe("crisis", endCrisis, null);
    const prevRuler = SETTINGS.rulerEpithets ? safe("ruler", rulerName, null) : null;
    const ruler = SETTINGS.rulerEpithets ? safe("ruler", () => rulerFor(reignNumber() + 1), null) : null;
    state.age = age.type;
    const changedCiv = civ.type !== state.civ;
    state.civ = civ.type;
    state.titleForm = null;
    safe("title", () => updateTitle(true), false);
    add("age", { ageName: age.name, civ: civ.name, adj: civ.adj, leader: civ.leader, changedCiv, title: state.title ?? null,
      ...(ruler ? { ruler, prevRuler } : {}) });
    // The age just ended, summed up, once the new age's screens have settled.
    if (SETTINGS.ageReview) { const review = safe("age review", () => ageReview(state.entries.length - 1), null); setTimeout(() => safe("age review", () => showAgeReview(review), null), 6000); }
    // Settlement IDs may not survive the transition: take a fresh snapshot
    // rather than reporting every settlement as newly founded.
    state.cities = now;
    return;
  }
  state.age = age.type;
  state.civ = civ.type;
  if (resnapshot) { state.cities = now; resnapshot = false; }

  // Settlements (with where they stand, for settlement histories and the
  // atlas's monuments). Other civs' doings go to the rival chronicle.
  const majorIds = new Set(majorPlayers().map((p) => p.id));
  const lastLoss = {};   // civ -> its settlement taken or destroyed this turn
  const gained = new Map();   // tile -> the entry for a settlement that came to us this turn
  for (const [k, c] of Object.entries(now)) {
    const before = state.cities[k];
    const at = { x: c.x, y: c.y };
    if (!before) {
      if (c.owner === myId) add("founded", { name: c.name, ...geography(player, c), ...at, ...(c.cap ? { cap: true } : {}) });
      else if (majorIds.has(c.owner) && knownCiv(c.owner)) rival("rfounded", { name: c.name, civ: civInfo(c.owner).name });
      continue;
    }
    if (before.owner !== c.owner) {
      lastLoss[before.owner] = { name: c.name, by: partyInfo(c.owner, c.name).name ?? "its own people", ...at };
      if (c.owner === myId) {
        const from = partyInfo(before.owner, c.name);
        const how = handover(before.owner, c, false);
        const again = !how && !from.free && heldBefore(c.name, null, at);
        add("captured", { name: c.name, ...(from.free ? { fromFree: true } : { from: from.name, fromAdj: from.adj }), ...(how ? { how } : {}), ...(again ? { again: true } : {}), ...at });
        gained.set(k, state.entries[state.entries.length - 1]);
      } else if (before.owner === myId) {
        const to = partyInfo(c.owner, c.name);
        const how = handover(c.owner, c, true);
        const war = how === "ceded" ? state.wars[String(c.owner)]?.name ?? null : null;
        const again = !how && !to.free && heldBefore(c.name, to.name, at);
        add("lost", { name: c.name, ...(to.free ? { free: true } : { to: to.name, toAdj: to.adj }), ...(how ? { how } : {}), ...(war ? { war } : {}), ...(again ? { again: true } : {}), ...at });
      }
      else if ((majorIds.has(c.owner) && knownCiv(c.owner)) || (majorIds.has(before.owner) && knownCiv(before.owner))) {
        const from = partyInfo(before.owner, c.name), to = partyInfo(c.owner, c.name);
        const again = !from.free && !to.free && heldBefore(c.name, to.name, null);
        rival("rcaptured", { name: c.name, from: from.free ? null : from.name, to: to.free ? null : to.name, ...(again ? { again: true } : {}) });
      }
    } else if (before.name !== c.name && c.owner === myId) {
      add("renamed", { from: before.name, to: c.name });
    }
  }
  for (const [k, c] of Object.entries(state.cities)) {
    if (now[k]) continue;
    lastLoss[c.owner] = { name: c.name, by: null, x: c.x, y: c.y };
    if (c.owner === myId) add("razed", { name: c.name, x: c.x, y: c.y });
    else if (majorIds.has(c.owner) && knownCiv(c.owner)) rival("rrazed", { name: c.name, civ: civInfo(c.owner).name });
  }
  state.cities = now;
  safe("fallen", () => checkFallen(now, lastLoss), null);

  // Wonders
  // (A settlement taken this turn comes with whatever wonders stand in it:
  // those are told with its taking, not as built by us.)
  for (const city of safe("cities", () => player.Cities.getCities(), [])) {
    const taken = gained.get(tileKey(city.location.x, city.location.y));
    for (const w of wondersIn(city)) {
      if (state.wonders.includes(w.type)) continue;
      state.wonders.push(w.type);
      if (taken) (taken.wonders ??= []).push(w.name);
      else add("wonder", { wonder: w.name, city: cityName(city) });
    }
  }

  // Wars and peace
  const pairs = [];
  const majors = majorPlayers();
  for (const p of majors) if (p.id !== myId) pairs.push([myId, p.id]);
  if (SETTINGS.includeOtherWars) {
    for (const a of majors) for (const b of majors) if (a.id < b.id && a.id !== myId && b.id !== myId) pairs.push([a.id, b.id]);
  }
  safe("title", () => updateTitle(false), false);
  for (const [a, b] of pairs) {
    const key = a === myId ? String(b) : `${a}-${b}`;
    const war = atWar(a, b);
    const known = state.wars[key];
    if (war && !known) {
      const name = nameWar(a, b);
      state.wars[key] = { name, turn: turnNow(), date: dateNow(), from: state.entries.length };
      // Where the two sides are closest, for the Book of Ages Reader's war fronts.
      const f = safe("front", () => frontier(a, b), null);
      const front = f ? { a: [f.mineAt.x, f.mineAt.y], b: [f.theirsAt.x, f.theirsAt.y], mine: f.mine, theirs: f.theirs } : null;
      add("war", { name, enemy: partyInfo(b).name, enemyAdj: partyInfo(b).adj, other: a === myId ? null : partyInfo(a).name, ...(front ? { front } : {}) });
    } else if (!war && known) {
      const treaty = nameTreaty(known, a, b);
      const epithet = a === myId ? safe("epithet", () => warEpithet(known, partyInfo(b).name, partyInfo(b).adj), null) : null;
      add("peace", { war: known.name, treaty, enemy: partyInfo(b).name, turns: Math.max(1, turnNow() - known.turn), other: a === myId ? null : partyInfo(a).name, known: epithet });
      delete state.wars[key];
    }
  }
  safe("alliances", () => updateAlliances(false), null);
  safe("rival wars", rivalWars, null);
  safe("milestones", () => checkMilestones(false), null);
  safe("commanders", () => checkCommanders(false), null);
  safe("voyages", checkVoyages, null);
  safe("treasure", trackTreasure, null);
  safe("honours", checkHonours, null);
  safe("poles", checkPoles, null);
  safe("sisters", checkSisters, null);
  safe("rival epithets", checkRivalEpithets, null);
  safe("almanac", maybeAlmanac, null);
  safe("epithet", checkEpithet, null);
}

// ------------------------------------------------------------ The ruler
// Each age is a reign: the ruler of the first is the first of the name, the
// next age brings the second, and so on ("Napoleon II"). Within a reign the
// ruler earns an epithet from their deeds, in the manner of their people
// where there's a form for it: Rome's rulers are Magnus or Victor, France's
// le Grand or le Bâtisseur, Han and Ming emperors the Martial or the
// Cultured. An epithet only ever rises (a builder who goes on to conquer
// becomes the Conqueror; a great ruler stays great); a reign that loses more
// than it takes may be remembered as the Unfortunate.
const EPITHET_ORDER = ["great", "conqueror", "builder", "navigator", "lawgiver", "wise", "magnificent", "founder", "peacemaker", "unfortunate"];
const EPITHET_WORDS = {
  english: { great: "the Great", conqueror: "the Conqueror", builder: "the Builder", navigator: "the Navigator", lawgiver: "the Lawgiver",
    wise: "the Wise", magnificent: "the Magnificent", founder: "the Founder", peacemaker: "the Peacemaker", unfortunate: "the Unfortunate" },
  latin: { great: "Magnus", conqueror: "Victor", builder: "Aedificator", navigator: "Navigator", lawgiver: "Legislator", wise: "Sapiens",
    magnificent: "Magnificus", founder: "Conditor", peacemaker: "Pacificus", unfortunate: "Infelix" },
  french: { great: "le Grand", conqueror: "le Conquérant", builder: "le Bâtisseur", navigator: "le Navigateur", lawgiver: "le Législateur",
    wise: "le Sage", magnificent: "le Magnifique", founder: "le Fondateur", peacemaker: "le Pacifique", unfortunate: "l'Infortuné" },
  spanish: { great: "el Grande", conqueror: "el Conquistador", builder: "el Constructor", navigator: "el Navegante", lawgiver: "el Legislador",
    wise: "el Sabio", magnificent: "el Magnífico", founder: "el Fundador", peacemaker: "el Pacífico", unfortunate: "el Desdichado" },
  german: { great: "der Große", conqueror: "der Eroberer", builder: "der Baumeister", navigator: "der Seefahrer", lawgiver: "der Gesetzgeber",
    wise: "der Weise", magnificent: "der Prächtige", founder: "der Gründer", peacemaker: "der Friedfertige", unfortunate: "der Unglückliche" },
  greek: { great: "Megas", conqueror: "Nikator", founder: "Ktistes", wise: "Sophos" },
  arabic: { conqueror: "al-Mansur", wise: "al-Hakim", lawgiver: "al-Adil", great: "al-Azim" },
  chinese: { great: "the High Ancestor", conqueror: "the Martial", wise: "the Cultured", lawgiver: "the Upright", peacemaker: "the Benevolent",
    founder: "the Founding Ancestor", magnificent: "the Illustrious" },
  russian: { conqueror: "the Terrible", lawgiver: "the Liberator", wise: "the Wise" },
  british: { conqueror: "Lionheart", lawgiver: "the Lawgiver", unfortunate: "the Unready" },
  ottoman: { conqueror: "the Conqueror", lawgiver: "the Lawgiver", magnificent: "the Magnificent" },
};
const EPITHET_LANG = { CIVILIZATION_ROME: "latin", CIVILIZATION_GREECE: "greek", CIVILIZATION_NORMAN: "french", CIVILIZATION_FRENCH_EMPIRE: "french",
  CIVILIZATION_SPAIN: "spanish", CIVILIZATION_MEXICO: "spanish", CIVILIZATION_PRUSSIA: "german", CIVILIZATION_ABBASID: "arabic",
  CIVILIZATION_HAN: "chinese", CIVILIZATION_MING: "chinese", CIVILIZATION_QING: "chinese", CIVILIZATION_RUSSIA: "russian",
  CIVILIZATION_GREAT_BRITAIN: "british", CIVILIZATION_ENGLAND: "british", CIVILIZATION_OTTOMANS: "ottoman" };
const ROMAN = ["", "", " II", " III", " IV", " V", " VI", " VII", " VIII"];

function leaderName() {
  return String(civInfo(me()).leader || "the ruler").split(",")[0].trim();
}
function reignNumber() {
  const ages = state.entries.filter((e) => e.type === "age").length;
  return ages + 1;
}
function epithetWord(key) {
  if (!key) return "";
  const lang = EPITHET_LANG[civInfo(me()).type];
  return EPITHET_WORDS[lang]?.[key] ?? EPITHET_WORDS.english[key];
}
// "Napoleon II le Bâtisseur": the ruler's name, number and epithet.
function rulerFor(n) {
  return `${leaderName()}${n < ROMAN.length ? ROMAN[n] : ` ${n}`}`;
}
function rulerName() {
  const n = reignNumber();
  const ep = state.epithet?.reign === n ? epithetWord(state.epithet.key) : "";
  return `${rulerFor(n)}${ep ? ` ${ep}` : ""}`;
}
// The deeds of this reign (since the age began) decide its epithet.
function earnedEpithet() {
  const since = state.entries.length - 1 - [...state.entries].reverse().findIndex((e) => e.type === "age" || e.type === "begin");
  const reign = state.entries.slice(Math.max(0, since));
  const n = (t, f) => reign.filter((e) => e.type === t && (!f || f(e))).length;
  const ms = (keys) => reign.filter((e) => e.type === "milestone" && keys.includes(e.key)).length;
  const captured = n("captured"), lost = n("lost") + n("razed"), wonders = n("wonder", (e) => !e.inherited);
  const civName = civInfo(me()).name;
  const felled = n("fallen", (e) => e.by === civName);
  const learned = ms(["writing", "mathematics", "astronomy", "education", "naturalHistory", "electricity", "steamEngine", "radio", "flight", "rocketry"]);
  const laws = ms(["codeOfLaws", "citizenship", "sovereignty", "politicalTheory", "democracy"]);
  const empire = state.titleForm === "empire";
  const ok = {
    great: empire && (wonders >= 2 || captured >= 3) && (learned + laws) >= 2,
    conqueror: captured >= 3 || felled >= 1,
    builder: wonders >= 3,
    navigator: n("voyage") >= 2 || (n("voyage") >= 1 && n("founded", (e) => e.distant) >= 1) || n("founded", (e) => e.distant) >= 3,
    lawgiver: laws >= 2,
    wise: learned >= 2 || n("quarter", (e) => e.yield === "science") >= 1,
    magnificent: n("quarter") >= 2 || (wonders >= 2 && n("quarter") >= 1),
    founder: n("founded") >= 6,
    peacemaker: n("peace", (e) => !e.ageEnd) >= 2 && captured === 0,
    unfortunate: lost >= 3 && lost > captured,
  };
  return EPITHET_ORDER.find((k) => ok[k]) ?? null;
}
function checkEpithet() {
  if (!SETTINGS.rulerEpithets) return;
  const reign = reignNumber();
  const key = earnedEpithet();
  const cur = state.epithet?.reign === reign ? state.epithet.key : null;
  if (!key || key === cur) return;
  // Only ever rises: a lower one never replaces a higher.
  if (cur && EPITHET_ORDER.indexOf(key) > EPITHET_ORDER.indexOf(cur) && cur !== "unfortunate") return;
  const before = rulerName();
  state.epithet = { reign, key };
  add("epithet", { ruler: rulerName(), was: before, key });
}

// ------------------------------------------------------------- Almanac
// Now and then an almanac ranks the greatest settlements of the known world
// by population, noting which have risen and fallen since the last: once
// early in each age, then every so many turns.
function knownCities() {
  const out = [];
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      if (p.id !== me() && isRevealed(me(), c.location.x, c.location.y) !== true) continue;
      const pop = safe("population", () => Number(c.population) || 0, 0);
      if (pop > 0) out.push({ city: c, n: cityName(c), c: civInfo(p.id).name, p: pop, mine: p.id === me() });
    }
  }
  return out;
}
function knownSettlements(all = knownCities()) {
  return all.map(({ city, ...r }) => r).sort((a, b) => b.p - a.p || a.n.localeCompare(b.n)).slice(0, SETTINGS.almanacSize ?? 10);
}
// The almanac's other ledgers: the known world's cities by what they make
// each turn. Whichever the game lets us read; any it won't is left out.
const ALMANAC_YIELDS = [["science", "YIELD_SCIENCE"], ["culture", "YIELD_CULTURE"], ["gold", "YIELD_GOLD"], ["production", "YIELD_PRODUCTION"]];
const yieldWays = new Map();
function cityYield(c, key) {
  const t = safe("yield type", () => globalThis.YieldTypes?.[key] ?? GameInfo.Yields?.lookup?.(key)?.$index ?? key, key);
  const ways = [
    ["Yields.getNetYield", () => c.Yields?.getNetYield?.(t)],
    ["Yields.getYield", () => c.Yields?.getYield?.(t)],
    ["getYield", () => c.getYield?.(t)],
  ];
  const known = yieldWays.get(key);
  for (const [way, fn] of known ? ways.filter(([w]) => w === known) : ways) {
    const v = Number(safe(`city ${way}`, fn, NaN));
    if (Number.isFinite(v)) {
      if (!known) { yieldWays.set(key, way); console.warn(`${LOG} almanac: ${key} read with city.${way}`); }
      return v;
    }
  }
  if (!known && !yieldWays.has(`${key}?`)) { yieldWays.set(`${key}?`, true); console.warn(`${LOG} almanac: no way found to read ${key} for a city`); }
  return null;
}
function almanacYields(all, prev) {
  const out = {}, size = SETTINGS.almanacSize ?? 10;
  for (const [id, key] of ALMANAC_YIELDS) {
    const rows = [];
    for (const r of all) {
      const v = cityYield(r.city, key);
      if (v !== null && v > 0) rows.push({ n: r.n, c: r.c, v: Math.round(v * 10) / 10, mine: r.mine });
    }
    if (rows.length < 3) continue;
    const top = rows.sort((a, b) => b.v - a.v || a.n.localeCompare(b.n)).slice(0, size);
    const before = prev?.yields?.[id];
    if (before) top.forEach((r, i) => { const j = before.findIndex((q) => q.n === r.n); r.was = j < 0 ? null : j; });
    out[id] = top;
  }
  return Object.keys(out).length ? out : undefined;
}
// Whether our own capital's yields can be read at all.
const yieldsReadable = () => safe("yields readable", () => {
  const c = Players.get(me())?.Cities?.getCapital?.() ?? Players.get(me())?.Cities?.getCities?.()?.[0];
  return !!c && cityYield(c, "YIELD_SCIENCE") !== null;
}, false);
function maybeAlmanac() {
  if (!SETTINGS.almanacEvery) return;
  state.almanacs ??= [];
  const last = state.almanacs[state.almanacs.length - 1];
  const age = ageNow().type, turn = turnNow();
  // An almanac from before the ledgers were kept: the next comes sooner.
  const every = last && !last.yields && !state.almanacLedgers && yieldsReadable() ? Math.min(5, SETTINGS.almanacEvery) : SETTINGS.almanacEvery;
  const due = !last ? turn >= 3 : last.age !== age ? turn >= 3 : turn - last.t >= every;
  if (!due) return;
  const all = knownCities();
  const rows = knownSettlements(all);
  if (rows.length < 3) return;
  const prev = last?.rows ?? [];
  rows.forEach((r, i) => { const j = prev.findIndex((q) => q.n === r.n); r.was = j < 0 ? null : j; });
  const lastLedgers = [...state.almanacs].reverse().find((a) => a.yields);
  const yields = safe("almanac ledgers", () => almanacYields(all, lastLedgers), undefined);
  if (yields) state.almanacLedgers = true;
  state.almanacs.push(yields ? { t: turn, k: tickNow(), date: dateNow(), age, rows, yields } : { t: turn, k: tickNow(), date: dateNow(), age, rows });
  if (state.almanacs.length > 400) state.almanacs = state.almanacs.slice(-400);
  // Told in the chronicle when there's news: the first almanac, a new
  // greatest city, or one of ours entering or leaving the list.
  const oursNow = rows.filter((r) => r.mine).map((r) => r.n);
  const oursBefore = prev.filter((r) => r.mine).map((r) => r.n);
  const rose = oursNow.filter((n) => !oursBefore.includes(n));
  const fell = oursBefore.filter((n) => !oursNow.includes(n));
  const newTop = !prev.length || prev[0].n !== rows[0].n;
  if (!newTop && !rose.length && !fell.length) return;
  add("almanac", { top: rows[0].n, topCiv: rows[0].c, first: rows[0].mine, ours: oursNow.length, of: rows.length, debut: !prev.length,
    prevTop: prev.length && newTop ? prev[0].n : null, rose: prev.length ? rose.slice(0, 3) : [], fell: fell.slice(0, 3) });
}

// ------------------------------------------------------------- Crises
// Late in each age comes its crisis: plague, invasion, revolts, wars of
// religion, revolution. The game tells each through its own story events;
// when one is on screen the chronicle names the crisis in the manner of the
// age ("the Plague of 380 BCE", "the Black Death", "the Wars of Religion"),
// and it passes into memory with the turning of the age.
// VERIFY: the crisis stories' titles; others are taken from the game's own
// data where it shows them, and late in the age the story's words decide it.
const CRISIS_OPENINGS = [
  { title: "A Strange Year", kind: "plague" }, { title: "The Death Ship", kind: "plague" },
  { title: "The Rising Storm", kind: "invasion" }, { title: "Power at the Center", kind: "revolts" },
  { title: "Sacred and Profane", kind: "religion" },
];
const CRISIS_WORDS = [
  [/\b(plague|pestilence|black death|contagion)/i, "plague"],
  [/\b(invasion|invaders|barbarian horde|horde)/i, "invasion"],
  [/\b(schism|heresy|heretic|wars of religion)/i, "religion"],
  [/\brevolution/i, "revolution"],
  [/\b(revolt|rebellion|uprising|insurrection)/i, "revolts"],
];
const CRISIS_NAMES = {
  plague: { AGE_ANTIQUITY: ["the Plague of {year}", "the Great Pestilence of {cap}"], AGE_EXPLORATION: ["the Great Mortality of {year}", "the Black Death"],
    any: ["the Plague of {year}"] },
  invasion: { AGE_ANTIQUITY: ["the Barbarian Invasions", "the Great Migration of {year}"], any: ["the Great Invasion of {year}"] },
  revolts: { any: ["the Year of Revolts", "the Revolt of the Provinces"] },
  religion: { any: ["the Wars of Religion", "the Great Schism of {year}"] },
  revolution: { any: ["the Age of Revolutions", "the Revolution of {year}"] },
  crisis: { any: ["the Crisis of {year}", "the Time of Troubles"] },
};
let crisisTitles = null;
function crisisWatchList() {
  if (crisisTitles) return crisisTitles;
  crisisTitles = [...CRISIS_OPENINGS];
  safe("crisis stories", () => {
    for (const row of GameInfo.NarrativeStories ?? []) {
      const type = String(row.NarrativeStoryType ?? "");
      if (!/CRISIS/i.test(type)) continue;
      const kind = CRISIS_WORDS.find(([re]) => re.test(type.replace(/_/g, " ")))?.[1] ?? "crisis";
      for (const loc of [row.StoryTitle, row.Name]) {
        const t = loc ? compose(loc) : "";
        if (t && t !== loc && t.length > 4 && !crisisTitles.some((c) => c.title === t)) crisisTitles.push({ title: t, kind });
      }
    }
  }, null);
  return crisisTitles;
}
// How far through the age the world is (0 to 1), or null if unknown.
function ageProgress() {
  // VERIFY: the age progress calls the game's age screen uses.
  return safe("age progress", () => {
    const m = Game.AgeProgressManager;
    const cur = Number(m.getCurrentAgeProgressionPoints()), max = Number(m.getMaxAgeProgressionPoints());
    return max > 0 && Number.isFinite(cur) ? cur / max : null;
  }, null);
}
// The text of the game's story events on screen.
function storyText() {
  const out = [];
  const all = safe("elements", () => document.body.getElementsByTagName("*"), []);
  for (let i = 0; i < all.length && out.length < 6; i++) {
    const node = all[i];
    const cls = typeof node.className === "string" ? node.className : "";
    if (!`${node.tagName} ${cls}`.toLowerCase().includes("narrative")) continue;
    if (out.some((o) => o.node.contains?.(node))) continue;
    out.push({ node, text: String(node.textContent ?? "").slice(0, 4000) });
  }
  return out.map((o) => o.text).join(" ");
}
// Looks at what's on screen every few seconds, late in the age, for a crisis.
function watchCrises() {
  if (!SETTINGS.crises || !loaded || !state.entries.length) return;
  const age = ageNow().type;
  if (state.crisis && state.crisis.age === age) return;   // one crisis an age
  const p = ageProgress();
  if (p !== null && p < 0.6) return;
  const text = storyText();
  if (!text) return;
  let kind = crisisWatchList().find((c) => text.includes(c.title))?.kind ?? null;
  // Late in the age, a story about plague or revolt is the crisis.
  if (!kind && p !== null && p >= 0.65) kind = CRISIS_WORDS.find(([re]) => re.test(text))?.[1] ?? null;
  if (kind) startCrisis(kind);
}
function startCrisis(kind) {
  const age = ageNow().type;
  const forms = CRISIS_NAMES[kind]?.[age] ?? CRISIS_NAMES[kind]?.any ?? CRISIS_NAMES.crisis.any;
  const year = yearOf(dateNow());
  const yearText = year === null ? dateNow() : year < 0 ? `${-year} BCE` : `${year}`;
  const cap = capitalName() ?? "the capital";
  const name = uniqueName(warPick(forms, kind, age).replace("{year}", yearText).replace("{cap}", cap));
  state.crisis = { kind, name, age, k: tickNow() };
  add("crisis", { kind, name, cap, ageType: age });
  log(`Crisis: ${name}`);
}
function endCrisis() {
  if (!state.crisis || state.crisis.ended) return;
  state.crisis.ended = true;
  add("crisisEnd", { name: state.crisis.name, kind: state.crisis.kind });
}

// ----------------------------------------------------------- Commanders
// Your commanders take the names of your own people's famous generals and
// admirals (and, in the Modern Age, airmen): the first free name on the list
// for the kind of command, in order. Only a commander still carrying the
// game's default name is renamed; one you've named yourself keeps its name.
// The chronicle notes each appointment, and a commander lost in war.
const COMMANDERS = {
  CIVILIZATION_ROME: { land: ["Scipio Africanus", "Gaius Marius", "Pompeius Magnus", "Agrippa", "Germanicus", "Sulla", "Fabius Maximus", "Corbulo", "Stilicho", "Aetius",
      "Camillus", "Claudius Marcellus", "Aemilius Paullus", "Lucullus", "Sertorius", "Labienus", "Drusus", "Agricola", "Vespasianus", "Aurelianus", "Belisarius"],
    sea: ["Gaius Duilius", "Lutatius Catulus", "Agrippa", "Atilius Regulus", "Valerius Laevinus", "Sextus Pompeius", "Pliny the Elder", "Carausius"] },
  CIVILIZATION_GREECE: { land: ["Miltiades", "Leonidas", "Epaminondas", "Pelopidas", "Pericles", "Xenophon", "Brasidas", "Pausanias", "Alcibiades",
      "Cimon", "Iphicrates", "Demosthenes", "Nicias", "Agesilaus", "Gylippus", "Timoleon", "Cleomenes", "Philopoemen", "Aratus"],
    sea: ["Themistocles", "Lysander", "Phormio", "Conon", "Eurybiades", "Callicratidas", "Chabrias", "Timotheus", "Nearchus"] },
  CIVILIZATION_EGYPT: { land: ["Djehuty", "Ahmose", "Horemheb", "Kamose", "Seqenenre Tao", "Merneptah", "Weni", "Amenemheb", "Thutmose", "Mentuhotep", "Herihor", "Piankh",
      "Potasimto", "Amasis"],
    sea: ["Ahmose son of Ebana", "Ahmose Pen-Nekhebet", "Udjahorresnet"] },
  CIVILIZATION_HAN: { land: ["Wei Qing", "Huo Qubing", "Li Guang", "Han Xin", "Ban Chao", "Ma Yuan", "Zhou Yafu", "Zhao Chongguo", "Dou Xian",
      "Zhou Bo", "Fan Kuai", "Cao Shen", "Chen Tang", "Deng Yu", "Geng Yan", "Feng Yi", "Huangfu Song", "Duan Jiong"],
    sea: ["Yang Pu", "Ma Yuan", "Lu Bode", "Han Yue"] },
  CIVILIZATION_PERSIA: { land: ["Mardonius", "Datis", "Harpagus", "Hydarnes", "Megabyzus", "Artaphernes", "Pharnabazus", "Tissaphernes", "Masistius", "Artabazus",
      "Otanes", "Gobryas", "Mazaeus", "Ariobarzanes", "Memnon of Rhodes"],
    sea: ["Ariabignes", "Artemisia", "Megabates", "Achaemenes", "Prexaspes", "Autophradates", "Scylax"] },
  CIVILIZATION_MAURYA: { land: ["Chandragupta", "Pushyamitra", "Bindusara", "Chanakya", "Susima", "Kunala", "Samprati", "Agnimitra"] },
  CIVILIZATION_KHMER: { land: ["Suryavarman", "Jayavarman", "Yasovarman", "Rajendravarman", "Indravarman", "Udayadityavarman", "Sangrama"] },
  CIVILIZATION_MAYA: { land: ["Siyaj K'ak'", "Jasaw Chan K'awiil", "Yuknoom Ch'een", "Yik'in Chan K'awiil", "K'ak' Tiliw Chan Yopaat", "Itzamnaaj B'alam",
      "Yaxuun B'alam", "Yuknoom Yich'aak K'ak'", "Bajlaj Chan K'awiil"] },
  CIVILIZATION_MISSISSIPPIAN: { land: ["Tascalusa", "Quigualtam"] },
  CIVILIZATION_AKSUM: { land: ["Ezana", "Kaleb", "Abraha", "Gadarat", "Ousanas", "Wazeba", "Endubis", "Aphilas", "Zoskales", "Sembrouthes"], sea: ["Kaleb"] },
  CIVILIZATION_CARTHAGE: { land: ["Hannibal Barca", "Hamilcar Barca", "Hasdrubal", "Mago", "Xanthippus", "Maharbal", "Hanno the Great", "Hasdrubal the Fair",
      "Hasdrubal Gisco", "Gisco", "Malchus"],
    sea: ["Hanno the Navigator", "Himilco", "Adherbal", "Carthalo", "Bomilcar", "Hannibal Gisco"] },
  CIVILIZATION_ASSYRIA: { land: ["Dayyan-Assur", "Shamshi-ilu", "Tiglath-Pileser", "Shalmaneser", "Sargon", "Sennacherib", "Esarhaddon", "Ashurnasirpal",
      "Adad-nirari", "Sha-Nabu-shu"] },
  CIVILIZATION_ABBASID: { land: ["Abu Muslim", "Tahir ibn Husayn", "al-Afshin", "Abu Dulaf", "Qahtaba ibn Shabib", "Harthama ibn A'yan", "Abdallah ibn Tahir",
      "Yazid ibn Mazyad", "Ujayf ibn Anbasa", "Bugha al-Kabir", "Mu'nis al-Muzaffar", "al-Muwaffaq"],
    sea: ["Leo of Tripoli", "Damian of Tarsus", "Humayd ibn Ma'yuf", "Yazaman al-Khadim"] },
  CIVILIZATION_CHOLA: { land: ["Rajendra", "Krishnan Raman", "Araiyan Rajarajan", "Rajaraja", "Parantaka", "Aditya Karikala", "Kulottunga",
      "Karunakara Tondaiman", "Naralokaviran", "Vijayalaya"],
    sea: ["Rajendra", "Rajaraja", "Virarajendra"] },
  CIVILIZATION_HAWAII: { land: ["Kamehameha", "Kahekili", "Keōua", "Kaʻiana", "Kekūhaupiʻo", "Kalanikūpule", "Kīwalaʻō", "Kameʻeiamoku", "Kamanawa",
      "ʻUmi-a-Līloa", "Kekuaokalani"],
    sea: ["Kamehameha", "Kaʻiana", "Kameʻeiamoku"] },
  CIVILIZATION_INCA: { land: ["Túpac Yupanqui", "Huayna Capac", "Quizquiz", "Chalcuchímac", "Rumiñawi", "Ollantay", "Pachacuti", "Cápac Yupanqui",
      "Apo Mayta", "Vicaquirao", "Huaman Achachi", "Manco Inca", "Titu Cusi Yupanqui"],
    sea: ["Túpac Yupanqui"] },
  CIVILIZATION_MAJAPAHIT: { land: ["Gajah Mada", "Raden Wijaya", "Adityawarman", "Ranggalawe", "Lembu Sora", "Nambi", "Gajah Enggon", "Hayam Wuruk"],
    sea: ["Mpu Nala", "Kebo Anabrang"] },
  CIVILIZATION_MING: { land: ["Xu Da", "Chang Yuchun", "Lan Yu", "Qi Jiguang", "Yu Dayou", "Yuan Chonghuan", "Li Rusong", "Mu Ying", "Deng Yu", "Tang He",
      "Fu Youde", "Zhang Fu", "Yu Qian", "Wang Shouren", "Sun Chengzong", "Qin Liangyu"],
    sea: ["Zheng He", "Chen Lin", "Deng Zilong", "Wang Jinghong", "Hou Xian", "Zheng Chenggong"] },
  CIVILIZATION_MONGOLIA: { land: ["Subutai", "Jebe", "Muqali", "Bayan", "Jelme", "Kitbuqa", "Bo'orchu", "Chormaqan", "Baiju", "Uriyangkhadai", "Aju",
      "Qaidu", "Nogai"],
    sea: ["Ike Mese", "Hong Dagu", "Fan Wenhu", "Zhang Hongfan"] },
  CIVILIZATION_NORMAN: { land: ["Robert Guiscard", "Bohemond", "Tancred", "Roger of Sicily", "Odo of Bayeux", "William FitzOsbern", "Rollo",
      "William Iron Arm", "Drogo de Hauteville", "Humphrey de Hauteville", "Richard of Aversa", "Roger de Montgomery", "Hugh d'Avranches", "Robert Curthose"],
    sea: ["George of Antioch", "Margaritus of Brindisi", "Christodoulos", "Eugenius the Admiral"] },
  CIVILIZATION_SHAWNEE: { land: ["Blue Jacket", "Cornstalk", "Black Hoof", "Blackfish", "Puckeshinwa", "Chiksika", "Kekewepelethy"] },
  CIVILIZATION_SONGHAI: { land: ["Sonni Ali", "Askia Muhammad", "Askia Daoud", "Askia Ishaq", "Askia Musa", "Askia Bonkana", "Askia Nuh", "Balama Sadiq",
      "Amar Komdiagha"] },
  CIVILIZATION_SPAIN: { land: ["El Cid", "Gonzalo de Córdoba", "the Duke of Alba", "Ambrogio Spinola", "Alejandro Farnesio", "Hernán Cortés",
      "Francisco Pizarro", "Antonio de Leyva", "Pedro Navarro", "García de Paredes", "the Marquis of Pescara", "Bernardo de Gálvez"],
    sea: ["Álvaro de Bazán", "Blas de Lezo", "Juan de Austria", "Pedro Menéndez de Avilés", "Antonio de Oquendo", "Juan Sebastián Elcano",
      "Andrés de Urdaneta", "Federico Gravina", "Cosme Damián Churruca"] },
  CIVILIZATION_BULGARIA: { land: ["Krum", "Simeon", "Samuel", "Ivan Asen", "Kaloyan", "Tervel", "Omurtag", "Ivan Vladislav", "Petar Delyan", "Ivaylo", "Momchil"] },
  CIVILIZATION_DAI_VIET: { land: ["Trần Hưng Đạo", "Lý Thường Kiệt", "Lê Lợi", "Nguyễn Huệ", "Trần Quang Khải", "Phạm Ngũ Lão", "Trần Nhật Duật",
      "Trần Bình Trọng", "Lê Lai", "Nguyễn Trãi", "Đinh Lễ", "Bùi Thị Xuân", "Lê Văn Duyệt"],
    sea: ["Ngô Quyền", "Trần Khánh Dư", "Yết Kiêu"] },
  CIVILIZATION_ICELAND: { land: ["Egill Skallagrímsson", "Gunnar of Hlíðarendi", "Kolbeinn ungi", "Sturla Sighvatsson", "Þórður kakali",
      "Gizurr Þorvaldsson", "Skarphéðinn", "Flosi Þórðarson"],
    sea: ["Leif Erikson", "Erik the Red", "Bjarni Herjólfsson", "Þorfinnur karlsefni", "Þorvaldur Eiríksson"] },
  CIVILIZATION_AMERICA: { land: ["Ulysses S. Grant", "William T. Sherman", "Nathanael Greene", "John J. Pershing", "Dwight D. Eisenhower", "George S. Patton",
      "George Washington", "Anthony Wayne", "Daniel Morgan", "Winfield Scott", "Philip Sheridan", "George Meade", "Omar Bradley", "Douglas MacArthur",
      "Matthew Ridgway"],
    sea: ["John Paul Jones", "David Farragut", "Oliver Perry", "George Dewey", "Chester Nimitz", "Thomas Truxtun", "Stephen Decatur", "Isaac Hull",
      "William Halsey", "Raymond Spruance", "Arleigh Burke"],
    air: ["Billy Mitchell", "Hap Arnold", "Jimmy Doolittle", "Carl Spaatz", "Claire Chennault", "Ira Eaker", "Benjamin O. Davis Jr."] },
  CIVILIZATION_BUGANDA: { land: ["Semei Kakungulu", "Apolo Kagwa", "Kibuka", "Mawanda", "Junju", "Semakookiro"], sea: ["Gabunga"] },
  CIVILIZATION_FRENCH_EMPIRE: { land: ["Davout", "Ney", "Murat", "Masséna", "Lannes", "Soult", "Berthier", "Kléber", "Desaix", "Foch",
      "Du Guesclin", "Jeanne d'Arc", "Turenne", "Condé", "Vauban", "Maurice de Saxe", "Montcalm", "Rochambeau", "Hoche", "Marceau", "Suchet",
      "Bernadotte", "Augereau", "Gallieni", "Joffre", "Leclerc", "de Lattre"],
    sea: ["Suffren", "Tourville", "Duguay-Trouin", "Latouche-Tréville", "Surcouf", "Jean de Vienne", "Jean Bart", "Duquesne", "de Grasse", "d'Estaing",
      "La Galissonière", "Bougainville", "La Pérouse", "Linois", "Courbet"],
    air: ["Guynemer", "Fonck", "Roland Garros", "Nungesser", "Saint-Exupéry", "Clostermann"] },
  CIVILIZATION_GREAT_BRITAIN: { land: ["Wellington", "Marlborough", "Wolfe", "Kitchener", "Allenby", "Montgomery", "Slim", "Cromwell", "Clive", "Abercromby",
      "Moore", "Havelock", "Wolseley", "Roberts", "Gordon", "Plumer", "Wavell", "Alexander", "Auchinleck"],
    sea: ["Nelson", "Drake", "Jervis", "Rodney", "Hawke", "Jellicoe", "Cunningham", "Hawkins", "Blake", "Anson", "Vernon", "Boscawen", "Howe", "Hood",
      "Collingwood", "Cochrane", "Beatty"],
    air: ["Dowding", "Trenchard", "Keith Park", "Tedder", "Bader"] },
  CIVILIZATION_MEIJI: { land: ["Ōyama Iwao", "Nogi Maresuke", "Kuroki Tamemoto", "Yamagata Aritomo", "Saigō Takamori", "Kodama Gentarō", "Nozu Michitsura",
      "Oku Yasukata", "Kawakami Sōroku", "Akiyama Yoshifuru", "Ōmura Masujirō", "Kusunoki Masashige", "Takeda Shingen", "Uesugi Kenshin", "Sanada Yukimura"],
    sea: ["Tōgō Heihachirō", "Yamamoto Gonnohyōe", "Itō Sukeyuki", "Akiyama Saneyuki", "Kamimura Hikonojō", "Dewa Shigetō", "Enomoto Takeaki",
      "Kuki Yoshitaka"],
    air: ["Tokugawa Yoshitoshi", "Hino Kumazō"] },
  CIVILIZATION_MEXICO: { land: ["Ignacio Zaragoza", "Vicente Guerrero", "José María Morelos", "Porfirio Díaz", "Pancho Villa", "Emiliano Zapata",
      "Miguel Hidalgo", "Ignacio Allende", "Nicolás Bravo", "Guadalupe Victoria", "Mariano Escobedo", "Felipe Ángeles", "Álvaro Obregón"],
    sea: ["Pedro Sáinz de Baranda", "David Porter", "Tomás Marín", "Othón P. Blanco"],
    air: ["Alberto Salinas Carranza", "Emilio Carranza"] },
  CIVILIZATION_MUGHAL: { land: ["Bairam Khan", "Man Singh", "Mir Jumla", "Abdul Rahim Khan-i-Khanan", "Zulfiqar Khan", "Munim Khan", "Khan Zaman", "Todar Mal",
      "Asaf Khan", "Mahabat Khan", "Raja Jai Singh", "Shaista Khan"],
    sea: ["Siddi Yaqut", "Siddi Sambal"] },
  CIVILIZATION_NEPAL: { land: ["Amar Singh Thapa", "Bhimsen Thapa", "Balbhadra Kunwar", "Jang Bahadur Rana", "Kalu Pande", "Damodar Pande",
      "Abhiman Singh Basnyat", "Bhakti Thapa", "Ranajor Singh Thapa", "Ranodip Singh Kunwar"] },
  CIVILIZATION_OTTOMANS: { land: ["Köprülü Fazıl Ahmed", "Kara Mustafa", "Osman Nuri", "Mustafa Kemal", "Gazi Evrenos", "Lala Şahin", "Sokollu Mehmed",
      "Lala Mustafa", "Koca Sinan", "Kuyucu Murad", "Gazi Ahmed Muhtar", "Fevzi Çakmak"],
    sea: ["Hayreddin Barbarossa", "Turgut Reis", "Piri Reis", "Kemal Reis", "Salih Reis", "Kılıç Ali", "Seydi Ali Reis", "Murat Reis", "Cezayirli Hasan",
      "Rauf Orbay"] },
  CIVILIZATION_PRUSSIA: { land: ["Blücher", "Gneisenau", "Scharnhorst", "Moltke", "Seydlitz", "Zieten", "Yorck", "Leopold von Anhalt-Dessau", "Schwerin",
      "Bülow", "Kleist", "Clausewitz", "Roon", "Hindenburg", "Mackensen", "Lettow-Vorbeck"],
    sea: ["Tirpitz", "Scheer", "Hipper", "Brommy", "Spee", "Souchon", "Karl von Müller", "Luckner"],
    air: ["Richthofen", "Boelcke", "Immelmann", "Werner Voss", "Lilienthal"] },
  CIVILIZATION_QING: { land: ["Zuo Zongtang", "Zeng Guofan", "Li Hongzhang", "Nian Gengyao", "Fuk'anggan", "Zhao Hui", "Dorgon", "Oboi", "Hong Chengchou",
      "Yue Zhongqi", "Fuheng", "Agui", "Senggerinchin", "Feng Zicai", "Liu Mingchuan"],
    sea: ["Shi Lang", "Ding Ruchang", "Deng Shichang", "Guan Tianpei", "Liu Buchan", "Sa Zhenbing"] },
  CIVILIZATION_RUSSIA: { land: ["Suvorov", "Kutuzov", "Bagration", "Rumyantsev", "Barclay de Tolly", "Skobelev", "Brusilov", "Zhukov", "Alexander Nevsky",
      "Dmitry Donskoy", "Pozharsky", "Skopin-Shuisky", "Saltykov", "Platov", "Miloradovich", "Yermolov", "Paskevich", "Rokossovsky"],
    sea: ["Ushakov", "Nakhimov", "Makarov", "Spiridov", "Greig", "Senyavin", "Lazarev", "Kornilov", "Kruzenshtern", "Bellingshausen"],
    air: ["Pokryshkin", "Nesterov", "Kozhedub", "Grizodubova"] },
  CIVILIZATION_SIAM: { land: ["Taksin", "Chao Phraya Chakri", "Bodindecha", "Naresuan", "Phraya Phichai Dap Hak", "Maha Sura Singhanat", "Thao Suranari"],
    sea: ["Abhakara", "Sinthu Songkhramchai"] },
  CIVILIZATION_SILLA: { land: ["Kim Yu-sin", "Kim In-mun", "Gwanchang", "Ichabu", "Sadaham", "Geochilbu", "Kim Pum-il", "Kim Heum-chun", "Kim Won-sul"],
    sea: ["Jang Bogo", "Ichabu"] },
  CIVILIZATION_GORYEO: { land: ["Gang Gam-chan", "Seo Hui", "Yun Gwan", "Choe Yeong", "Yang Gyu", "Kim Chwi-ryeo", "Bak Seo", "Kim Yun-hu",
      "Kim Bang-gyeong", "Yi Seong-gye"],
    sea: ["Choe Mu-seon", "Jeong Ji", "Na Se"] },
  CIVILIZATION_JOSEON: { land: ["Gwon Yul", "Kim Si-min", "Yi Il", "Sin Rip", "Kim Jong-seo", "Kwak Jae-u", "Go Gyeong-myeong", "Song Sang-hyeon",
      "Choe Yun-deok", "Im Gyeong-eop"],
    sea: ["Yi Sun-sin", "Won Gyun", "Yi Eok-gi", "Jeong Un"] },
  CIVILIZATION_QAJAR: { land: ["Abbas Mirza", "Dowlatshah", "Agha Mohammad Khan", "Fath-Ali Khan Qajar", "Mohammad Vali Mirza", "Amir Kabir", "Reza Khan"],
    sea: [] },
  CIVILIZATION_PIRATE_REPUBLIC: { land: ["Henry Morgan", "Charles Vane", "François l'Olonnais", "Laurens de Graaf", "Jean Lafitte"],
    sea: ["Bartholomew Roberts", "Calico Jack", "Benjamin Hornigold", "Anne Bonny", "Mary Read", "Sam Bellamy", "Blackbeard", "Stede Bonnet",
      "Henry Every", "Edward England", "Howell Davis", "Olivier Levasseur"] },
  CIVILIZATION_GAULS: { land: ["Brennus", "Vercingetorix", "Ambiorix", "Commius", "Lucterius", "Bituitus", "Orgetorix", "Boiorix", "Indutiomarus",
      "Vercassivellaunus", "Drappes", "Viridovix"] },
  CIVILIZATION_BABYLON: { land: ["Nabopolassar", "Nebuzaradan", "Nabonidus", "Nebuchadnezzar", "Neriglissar", "Belshazzar", "Merodach-baladan"] },
  CIVILIZATION_TONGA: { land: ["Finau Ulukālala", "Tupouniua", "Tāufaʻāhau"], sea: ["Finau Ulukālala"] },
};
COMMANDERS.CIVILIZATION_ENGLAND = COMMANDERS.CIVILIZATION_GREAT_BRITAIN;
// Airfields. The commander that stands on an Airfield (the game's aerodrome
// commander, which never moves) takes the name of one of the civ's own
// airfields and airports, in order, written as they're known at home. Civs
// of the old world that last into the modern age take the airfields of the
// land they ruled. When a list runs out, see AIRFIELD_FORMS.
const CHINESE_AIRFIELDS = ["Nanyuan Jichang", "Longhua Jichang", "Jianqiao Jichang", "Hongqiao Jichang", "Minggugong Jichang", "Dachang Jichang",
  "Wangjiadun Jichang", "Baiyun Jichang", "Baishiyi Jichang", "Guangyangba Jichang", "Shuangliu Jichang", "Wujiaba Jichang", "Zhijiang Jichang",
  "Liangshan Jichang", "Xinjin Jichang"];
const KOREAN_AIRFIELDS = ["Yeouido Bihaengjang", "Gimpo Bihaengjang", "Suwon Bihaengjang", "Osan Bihaengjang", "Seongnam Bihaengjang", "Daegu Bihaengjang",
  "Gimhae Bihaengjang", "Sacheon Bihaengjang", "Gwangju Bihaengjang", "Cheongju Bihaengjang", "Seosan Bihaengjang", "Gangneung Bihaengjang",
  "Pohang Bihaengjang", "Yecheon Bihaengjang", "Wonju Bihaengjang"];
const FRENCH_AIRFIELDS = ["Le Bourget", "BA 107 Villacoublay", "BA 125 Istres", "BA 118 Mont-de-Marsan", "BA 113 Saint-Dizier", "BA 702 Avord",
  "BA 701 Salon-de-Provence", "BA 120 Cazaux", "BA 115 Orange", "BA 116 Luxeuil", "BA 709 Cognac", "BA 105 Évreux", "BA 102 Dijon", "BA 112 Reims",
  "BA 133 Nancy-Ochey", "Orly"];
const PERSIAN_AIRFIELDS = ["Forudgah-e Qal'eh Morghi", "Forudgah-e Doshan Tappeh", "Forudgah-e Mehrabad", "Forudgah-e Dezful", "Forudgah-e Hamadan",
  "Forudgah-e Tabriz", "Forudgah-e Bushehr", "Forudgah-e Esfahan", "Forudgah-e Shiraz", "Forudgah-e Mashhad", "Forudgah-e Bandar Abbas",
  "Forudgah-e Omidiyeh", "Forudgah-e Ahvaz"];
const AIRFIELDS = {
  CIVILIZATION_AMERICA: ["College Park", "Langley Field", "Kelly Field", "Bolling Field", "Mitchel Field", "Selfridge Field", "March Field", "Randolph Field",
    "Brooks Field", "Lowry Field", "Hamilton Field", "Edwards Air Force Base", "Andrews Air Force Base", "Nellis Air Force Base", "Offutt Air Force Base",
    "Travis Air Force Base"],
  CIVILIZATION_GREAT_BRITAIN: ["RAF Biggin Hill", "RAF Hendon", "RAF Duxford", "RAF Northolt", "RAF Kenley", "RAF Tangmere", "RAF Hornchurch", "RAF Upavon",
    "RAF Netheravon", "RAF Cranwell", "RAF Scampton", "RAF Coningsby", "RAF Marham", "RAF Leuchars", "RAF Lossiemouth", "RAF Brize Norton"],
  CIVILIZATION_FRENCH_EMPIRE: FRENCH_AIRFIELDS,
  CIVILIZATION_GAULS: FRENCH_AIRFIELDS,
  CIVILIZATION_NORMAN: ["Aérodrome de Carpiquet", "BA 105 Évreux", "Aérodrome de Deauville", "Aérodrome de Rouen-Boos", "Aérodrome du Havre-Octeville",
    "Aérodrome de Cherbourg-Maupertus", "Aérodrome de Granville", "Aérodrome d'Alençon", "Aérodrome de Bernay", "Aérodrome de Dieppe",
    "Aérodrome de Saint-Lô", "Aérodrome de Lessay"],
  CIVILIZATION_PRUSSIA: ["Flugplatz Johannisthal", "Flughafen Tempelhof", "Flugplatz Döberitz", "Flugplatz Staaken", "Fliegerhorst Gatow",
    "Erprobungsstelle Rechlin", "Fliegerhorst Jever", "Fliegerhorst Wunstorf", "Fliegerhorst Faßberg", "Fliegerhorst Wittmund", "Fliegerhorst Laage",
    "Fliegerhorst Holzdorf", "Fliegerhorst Nörvenich", "Fliegerhorst Lechfeld"],
  CIVILIZATION_RUSSIA: ["Aerodrom Khodynka", "Aerodrom Gatchina", "Aerodrom Komendantsky", "Aerodrom Kacha", "Aerodrom Kubinka", "Aerodrom Chkalovsky",
    "Aerodrom Monino", "Aerodrom Ramenskoye", "Aerodrom Lipetsk", "Aerodrom Engels", "Aerodrom Tushino", "Aeroport Vnukovo", "Aeroport Pulkovo",
    "Aeroport Sheremetyevo"],
  CIVILIZATION_SPAIN: ["Aeródromo de Cuatro Vientos", "Base Aérea de Getafe", "Base Aérea de Torrejón", "Base Aérea de Morón", "Base Aérea de Zaragoza",
    "Base Aérea de Los Llanos", "Base Aérea de Talavera la Real", "Base Aérea de Gando", "Base Aérea de Son San Juan", "Base Aérea de Alcantarilla",
    "Base Aérea de Armilla", "Base Aérea de Villanubla", "Base Aérea de Matacán"],
  CIVILIZATION_MEXICO: ["Campo de Balbuena", "Base Aérea de Santa Lucía", "Base Aérea de Ixtepec", "Base Aérea de El Ciprés", "Base Aérea de Cozumel",
    "Base Aérea de Zapopan", "Base Aérea de Pie de la Cuesta", "Base Aérea de Mérida", "Base Aérea de La Paz", "Base Aérea de Santa Gertrudis",
    "Aeropuerto Benito Juárez"],
  CIVILIZATION_MEIJI: ["Tokorozawa Hikōjō", "Kasumigaura Hikōjō", "Tachikawa Hikōjō", "Kagamigahara Hikōjō", "Akeno Hikōjō", "Hamamatsu Hikōjō",
    "Kanoya Hikōjō", "Tsuiki Hikōjō", "Chitose Hikōjō", "Haneda Hikōjō", "Itami Hikōjō", "Misawa Hikōjō", "Komaki Hikōjō"],
  CIVILIZATION_HAN: CHINESE_AIRFIELDS, CIVILIZATION_MING: CHINESE_AIRFIELDS, CIVILIZATION_QING: CHINESE_AIRFIELDS,
  CIVILIZATION_SILLA: KOREAN_AIRFIELDS, CIVILIZATION_GORYEO: KOREAN_AIRFIELDS, CIVILIZATION_JOSEON: KOREAN_AIRFIELDS,
  CIVILIZATION_MUGHAL: ["Air Force Station Agra", "Air Force Station Palam", "Air Force Station Hindon", "Air Force Station Ambala", "Air Force Station Gwalior",
    "Air Force Station Bareilly", "Air Force Station Jodhpur", "Air Force Station Halwara", "Air Force Station Adampur", "Air Force Station Pathankot",
    "Air Force Station Sirsa", "Safdarjung Airport", "Juhu Aerodrome"],
  CIVILIZATION_MAURYA: ["Air Force Station Bihta", "Air Force Station Gorakhpur", "Air Force Station Bamrauli", "Air Force Station Purnea",
    "Air Force Station Darbhanga", "Air Force Station Kalaikunda", "Air Force Station Panagarh", "Air Force Station Barrackpore",
    "Air Force Station Hasimara", "Air Force Station Bagdogra"],
  CIVILIZATION_CHOLA: ["Air Force Station Tambaram", "Air Force Station Thanjavur", "Air Force Station Sulur", "Air Force Station Avadi",
    "Air Force Station Yelahanka", "Air Force Station Hakimpet", "Air Force Station Dundigal", "Air Force Station Bidar", "Meenambakkam Aerodrome",
    "Jakkur Aerodrome"],
  CIVILIZATION_NEPAL: ["Gauchar Vimanasthal", "Tribhuvan Vimanasthal", "Simara Vimanasthal", "Biratnagar Vimanasthal", "Pokhara Vimanasthal",
    "Bhairahawa Vimanasthal", "Nepalgunj Vimanasthal", "Janakpur Vimanasthal", "Bharatpur Vimanasthal", "Jomsom Vimanasthal", "Lukla Vimanasthal"],
  CIVILIZATION_SIAM: ["Sanam Bin Sa Pathum", "Sanam Bin Don Mueang", "Sanam Bin Khok Kathiam", "Sanam Bin Khorat", "Sanam Bin Takhli", "Sanam Bin Udon",
    "Sanam Bin Ubon", "Sanam Bin U-Tapao", "Sanam Bin Chiang Mai", "Sanam Bin Phitsanulok", "Sanam Bin Prachuap"],
  CIVILIZATION_BUGANDA: ["Entebbe Airfield", "Kololo Airstrip", "Kajjansi Airfield", "Jinja Airfield", "Nakasongola Air Base", "Gulu Airfield",
    "Soroti Airfield", "Arua Airfield", "Masindi Airfield", "Kasese Airfield"],
  CIVILIZATION_OTTOMANS: ["Yeşilköy Tayyare Mektebi", "Eskişehir Hava Üssü", "Etimesgut Hava Üssü", "Mürted Hava Üssü", "Merzifon Hava Üssü",
    "Diyarbakır Hava Üssü", "Balıkesir Hava Üssü", "Bandırma Hava Üssü", "Konya Hava Üssü", "Erhaç Hava Üssü", "Çiğli Hava Üssü", "Gaziemir Hava Üssü",
    "İncirlik Hava Üssü"],
  CIVILIZATION_PERSIA: PERSIAN_AIRFIELDS, CIVILIZATION_QAJAR: PERSIAN_AIRFIELDS,
  CIVILIZATION_ABBASID: ["Matar al-Muthanna", "Qa'idat al-Rashid", "Matar Baghdad", "Qa'idat al-Mazza", "Matar Dimashq", "Matar Halab", "Qa'idat Kuwayris",
    "Qa'idat al-Dumayr", "Qa'idat Tiyas", "Matar al-Mawsil", "Qa'idat Balad"],
  CIVILIZATION_BABYLON: ["Matar Hinaidi", "Qa'idat al-Habbaniyya", "Qa'idat Tallil", "Qa'idat al-Shu'aiba", "Matar al-Basra", "Matar al-Najaf",
    "Qa'idat al-Kut", "Qa'idat al-Taqaddum"],
  CIVILIZATION_ASSYRIA: ["Matar al-Mawsil", "Matar Arbil", "Qa'idat al-Hurriya", "Qa'idat al-Qayyara", "Matar al-Sulaymaniyya", "Matar Duhok"],
  CIVILIZATION_EGYPT: ["Matar Heliopolis", "Matar Almaza", "Qa'idat Inshas", "Qa'idat Bilbeis", "Qa'idat Abu Suweir", "Qa'idat Fayed", "Qa'idat Kibrit",
    "Qa'idat Beni Suef", "Qa'idat al-Mansura", "Qa'idat Gianaclis", "Matar al-Uqsur", "Matar Aswan", "Matar al-Ghardaqa"],
  CIVILIZATION_CARTHAGE: ["Matar Tunis-Carthage", "Qa'idat Sidi Ahmed", "Matar Sfax-Thyna", "Matar Monastir", "Matar Djerba", "Matar Gabès", "Matar Tozeur",
    "Matar Gafsa", "Matar Tabarka", "Matar Enfidha", "Qa'idat Remada"],
  CIVILIZATION_ROME: ["Aeroporto di Centocelle", "Aeroporto dell'Urbe", "Aeroporto di Ciampino", "Aeroporto di Pratica di Mare", "Aeroporto di Guidonia",
    "Aeroporto di Furbara", "Aeroporto di Vigna di Valle", "Aeroporto di Grosseto", "Aeroporto di Pisa San Giusto", "Aeroporto di Gioia del Colle",
    "Aeroporto di Amendola", "Aeroporto di Ghedi", "Aeroporto di Aviano", "Aeroporto di Trapani-Birgi", "Aeroporto di Decimomannu"],
  CIVILIZATION_GREECE: ["Aerodromio Tatoiou", "Aerodromio Elefsinas", "Aerodromio Tanagras", "Aerolimenas Ellinikou", "Aerodromio Larisas",
    "Aerodromio Soudas", "Aerodromio Araxou", "Aerodromio Andravidas", "Aerodromio Neas Anchialou", "Aerodromio Kalamatas", "Aerodromio Skyrou"],
  CIVILIZATION_BULGARIA: ["Letishte Bozhurishte", "Letishte Vrazhdebna", "Letishte Graf Ignatievo", "Letishte Bezmer", "Letishte Dobroslavtsi",
    "Letishte Krumovo", "Letishte Dolna Mitropoliya", "Letishte Balchik", "Letishte Uzundzhovo", "Letishte Cheshnegirovo", "Letishte Ravnets"],
  CIVILIZATION_ICELAND: ["Reykjavíkurflugvöllur", "Keflavíkurflugvöllur", "Akureyrarflugvöllur", "Egilsstaðaflugvöllur", "Ísafjarðarflugvöllur",
    "Vestmannaeyjaflugvöllur", "Húsavíkurflugvöllur", "Sauðárkróksflugvöllur", "Hornafjarðarflugvöllur", "Þórshafnarflugvöllur"],
  CIVILIZATION_DAI_VIET: ["Sân bay Bạch Mai", "Sân bay Gia Lâm", "Sân bay Kép", "Sân bay Kiến An", "Sân bay Cát Bi", "Sân bay Nội Bài", "Sân bay Hòa Lạc",
    "Sân bay Thọ Xuân", "Sân bay Yên Bái", "Sân bay Đà Nẵng", "Sân bay Phù Cát", "Sân bay Biên Hòa", "Sân bay Tân Sơn Nhất"],
  CIVILIZATION_KHMER: ["Pochentong Airfield", "Battambang Airfield", "Siem Reap Airfield", "Kampong Chhnang Airfield", "Kampong Cham Airfield",
    "Kampot Airfield", "Kratie Airfield", "Stung Treng Airfield", "Kang Keng Airfield"],
  CIVILIZATION_MAJAPAHIT: ["Lapangan Udara Kalijati", "Lapangan Udara Andir", "Lapangan Udara Cililitan", "Lapangan Udara Maguwo", "Lapangan Udara Maospati",
    "Lapangan Udara Bugis", "Lapangan Udara Kemayoran", "Lapangan Udara Panasan", "Lapangan Udara Kalibanteng", "Lapangan Udara Morokrembangan",
    "Lapangan Udara Halim Perdanakusuma", "Lapangan Udara Adisutjipto", "Lapangan Udara Iswahyudi", "Lapangan Udara Juanda"],
  CIVILIZATION_AKSUM: ["Lideta Ayer Marefiya", "Harar Meda Ayer Marefiya", "Bole Ayer Marefiya", "Axum Ayer Marefiya", "Asmara Ayer Marefiya",
    "Gura Ayer Marefiya", "Mekelle Ayer Marefiya", "Gondar Ayer Marefiya", "Bahir Dar Ayer Marefiya", "Lalibela Ayer Marefiya", "Dire Dawa Ayer Marefiya"],
  CIVILIZATION_SONGHAI: ["Aérodrome de Gao", "Aérodrome de Tombouctou", "Aéroport de Bamako-Sénou", "Aérodrome de Mopti", "Aéroport de Niamey",
    "Aérodrome de Kidal", "Aérodrome de Ségou", "Aérodrome de Kayes", "Aérodrome d'Agadez", "Aérodrome de Tillabéri", "Aérodrome de Sikasso"],
  CIVILIZATION_INCA: ["Aeropuerto de Cusco", "Base Aérea de Las Palmas", "Aeródromo de Limatambo", "Aeropuerto Jorge Chávez", "Base Aérea de Pisco",
    "Base Aérea de Chiclayo", "Base Aérea de Talara", "Base Aérea de La Joya", "Base Aérea de Iquitos", "Base Aérea de Piura", "Aeropuerto de Juliaca"],
  CIVILIZATION_MAYA: ["Aeropuerto La Aurora", "Aeródromo de Santa Elena", "Aeródromo de Tikal", "Aeropuerto de Mérida", "Aeropuerto de Campeche",
    "Aeropuerto de Palenque", "Aeropuerto de Chetumal", "Aeropuerto de Cozumel", "Aeropuerto de Villahermosa", "Aeropuerto de Tapachula",
    "Aeródromo de Quetzaltenango", "Aeropuerto de Puerto Barrios"],
  CIVILIZATION_MISSISSIPPIAN: ["Scott Field", "Lambert Field", "Chanute Field", "Barksdale Field", "Keesler Field", "Columbus Field", "Millington Field",
    "Maxwell Field", "Gunter Field", "Craig Field", "Blytheville Field", "Stuttgart Field", "Smyrna Field"],
  CIVILIZATION_SHAWNEE: ["Huffman Prairie", "McCook Field", "Wright Field", "Patterson Field", "Lockbourne Field", "Bowman Field", "Godman Field",
    "Stout Field", "Baer Field", "Bunker Hill"],
  CIVILIZATION_HAWAII: ["Luke Field", "Wheeler Field", "Hickam Field", "Bellows Field", "John Rodgers Field", "Haleiwa Field", "Dillingham Airfield",
    "Barbers Point", "Kaneohe Bay", "Burns Field", "Morse Field", "General Lyman Field", "Upolu Airport"],
  CIVILIZATION_TONGA: ["Fua'amotu Airport", "Lupepau'u Airport", "Salote Pilolevu Airport", "Kaufana Airport", "Mata'aho Airport", "Kuini Lavinia Airport"],
  CIVILIZATION_PIRATE_REPUBLIC: ["Oakes Field", "Windsor Field", "Palisadoes", "Vernam Field", "Coolidge Field", "Waller Field", "Carlsen Field", "Piarco",
    "Seawell", "Beane Field", "Atkinson Field"],
  CIVILIZATION_MONGOLIA: ["Buyant-Ukhaa Airfield", "Nalaikh Airfield", "Choir Airfield", "Khovd Airfield", "Dalanzadgad Airfield", "Mörön Airfield",
    "Choibalsan Airfield", "Ölgii Airfield", "Altai Airfield", "Bayankhongor Airfield", "Arvaikheer Airfield"],
};
AIRFIELDS.CIVILIZATION_ENGLAND = AIRFIELDS.CIVILIZATION_GREAT_BRITAIN;
// When a civ's airfields run out, or it has none: the settlement it stands in,
// in the civ's own manner ("RAF Hull", "Base aérienne d'Orléans", "Fliegerhorst
// Kiel", "Luoyang Jichang"); otherwise "Hull Airfield". By civ first, then by
// the civ's language (RANK_LANG). {de} as for ranks.
const AIRFIELD_CIV_FORMS = {
  CIVILIZATION_GREAT_BRITAIN: "RAF {home}", CIVILIZATION_ENGLAND: "RAF {home}",
  CIVILIZATION_AMERICA: "{home} Field", CIVILIZATION_HAWAII: "{home} Field", CIVILIZATION_MISSISSIPPIAN: "{home} Field", CIVILIZATION_SHAWNEE: "{home} Field",
  CIVILIZATION_PIRATE_REPUBLIC: "{home} Field",
  CIVILIZATION_NORMAN: "Aérodrome {de}{home}", CIVILIZATION_SONGHAI: "Aérodrome {de}{home}", CIVILIZATION_GAULS: "Base aérienne {de}{home}",
  CIVILIZATION_INCA: "Aeródromo de {home}", CIVILIZATION_MAYA: "Aeródromo de {home}",
  CIVILIZATION_RUSSIA: "Aerodrom {home}", CIVILIZATION_ROME: "Aeroporto di {home}", CIVILIZATION_BULGARIA: "Letishte {home}",
  CIVILIZATION_EGYPT: "Matar {home}", CIVILIZATION_CARTHAGE: "Matar {home}", CIVILIZATION_ASSYRIA: "Matar {home}", CIVILIZATION_BABYLON: "Matar {home}",
  CIVILIZATION_MUGHAL: "Air Force Station {home}", CIVILIZATION_MAURYA: "Air Force Station {home}", CIVILIZATION_CHOLA: "Air Force Station {home}",
  CIVILIZATION_NEPAL: "{home} Vimanasthal", CIVILIZATION_SIAM: "Sanam Bin {home}", CIVILIZATION_MAJAPAHIT: "Lapangan Udara {home}",
  CIVILIZATION_AKSUM: "{home} Ayer Marefiya",
};
const AIRFIELD_FORMS = {
  french: "Base aérienne {de}{home}", spanish: "Base Aérea de {home}", german: "Fliegerhorst {home}", arabic: "Matar {home}",
  turkish: "{home} Hava Üssü", persian: "Forudgah-e {home}", chinese: "{home} Jichang", japanese: "{home} Hikōjō", korean: "{home} Bihaengjang",
  vietnamese: "Sân bay {home}",
};
// When a civ's list runs out, or it has none: a rank and the settlement the
// command was raised in, in the civ's own language where it has a form for
// it ("Amiral d'Ajaccio", "Qa'id Dimashq", "Nagasaki Teitoku"). {home} is the
// settlement; {de} is French "de"/"d'" before it.
const COMMAND_RANK = {
  AGE_ANTIQUITY: { land: "Strategos", sea: "Navarch", air: "Marshal" },
  AGE_EXPLORATION: { land: "Marshal", sea: "Admiral", air: "Marshal" },
  AGE_MODERN: { land: "General", sea: "Admiral", air: "Air Marshal" },
};
const RANK_LANG = {
  CIVILIZATION_NORMAN: "french", CIVILIZATION_FRENCH_EMPIRE: "french", CIVILIZATION_SPAIN: "spanish", CIVILIZATION_MEXICO: "spanish",
  CIVILIZATION_PRUSSIA: "german", CIVILIZATION_ABBASID: "arabic", CIVILIZATION_OTTOMANS: "turkish",
  CIVILIZATION_PERSIA: "persian", CIVILIZATION_QAJAR: "persian", CIVILIZATION_MUGHAL: "persian",
  CIVILIZATION_HAN: "chinese", CIVILIZATION_MING: "chinese", CIVILIZATION_QING: "chinese", CIVILIZATION_MEIJI: "japanese",
  CIVILIZATION_SILLA: "korean", CIVILIZATION_GORYEO: "korean", CIVILIZATION_JOSEON: "korean", CIVILIZATION_DAI_VIET: "vietnamese",
};
const RANK_FORMS = {
  french:     { land: "Maréchal {de}{home}", sea: "Amiral {de}{home}", air: "Général {de}{home}", alone: { land: "Maréchal", sea: "Amiral", air: "Général" } },
  spanish:    { land: "Mariscal de {home}", sea: "Almirante de {home}", air: "General de {home}", alone: { land: "Mariscal", sea: "Almirante", air: "General" } },
  german:     { land: "General von {home}", sea: "Admiral von {home}", air: "General von {home}", alone: { land: "Feldmarschall", sea: "Admiral", air: "General" } },
  arabic:     { land: "Qa'id {home}", sea: "Ra'is {home}", air: "Qa'id {home}", alone: { land: "al-Qa'id", sea: "al-Ra'is", air: "al-Qa'id" } },
  turkish:    { land: "{home} Beyi", sea: "{home} Kaptanı", air: "{home} Komutanı", alone: { land: "Serasker", sea: "Kaptan-ı Derya", air: "Komutan" } },
  persian:    { land: "Sepahsalar-e {home}", sea: "Daryasalar-e {home}", air: "Sepahsalar-e {home}", alone: { land: "Sepahsalar", sea: "Daryasalar", air: "Sepahsalar" } },
  chinese:    { land: "{home} Jiangjun", sea: "{home} Shuishi Tidu", air: "{home} Jiangjun", alone: { land: "Da Jiangjun", sea: "Shuishi Tidu", air: "Jiangjun" } },
  japanese:   { land: "{home} Taishō", sea: "{home} Teitoku", air: "{home} Taishō", alone: { land: "Taishō", sea: "Teitoku", air: "Taishō" } },
  korean:     { land: "{home} Janggun", sea: "{home} Sugun Jeoldosa", air: "{home} Janggun", alone: { land: "Janggun", sea: "Sugun Jeoldosa", air: "Janggun" } },
  vietnamese: { land: "Tướng quân {home}", sea: "Đô đốc {home}", air: "Tướng quân {home}", alone: { land: "Tướng quân", sea: "Đô đốc", air: "Tướng quân" } },
};
function rankTitle(kind, home) {
  const forms = RANK_FORMS[RANK_LANG[civInfo(me()).type]];
  if (forms) {
    if (!home) return forms.alone[kind] ?? forms.alone.land;
    return (forms[kind] ?? forms.land).replace("{de}", deFor(home)).replace("{home}", home);
  }
  const rank = (COMMAND_RANK[ageNow().type] ?? COMMAND_RANK.AGE_EXPLORATION)[kind];
  return home ? `${rank} of ${home}` : rank;
}
function deFor(home) {
  return /^[aeiouyhàâéèêëîïôûüœAEIOUYHÀÂÉÈÊËÎÏÔÛÜŒ]/.test(home) ? "d'" : "de ";
}
function airfieldTitle(home) {
  if (!home) return null;
  const civ = civInfo(me()).type;
  const form = AIRFIELD_CIV_FORMS[civ] ?? AIRFIELD_FORMS[RANK_LANG[civ]] ?? "{home} Airfield";
  return form.replace("{de}", deFor(home)).replace("{home}", home);
}
const unitTypeRows = new Map();
function unitRow(u) {
  if (!unitTypeRows.has(u.type)) unitTypeRows.set(u.type, safe("unit type", () => GameInfo.Units.lookup(u.type), null));
  return unitTypeRows.get(u.type);
}
function ownUnits() {
  return safe("units", () => {
    const comp = Players.get(me())?.Units;
    const list = comp?.getUnitIds?.() ?? comp?.getUnits?.() ?? [];
    return list.map((u) => (u && u.location ? u : Units.get(u))).filter(Boolean);
  }, []);
}
// "base" is the commander that stands on an Airfield and never moves (the
// game's aerodrome commander); "air" is a squadron commander that flies.
function commandKind(row) {
  const type = String(row?.UnitType ?? "");
  if (/AERODROME|AIRFIELD|AIRBASE/i.test(type) || (row?.StaticConstructibleUnit === true && /AIR/i.test(String(row?.Domain ?? "")))) return "base";
  const s = `${type} ${row?.Domain ?? ""} ${row?.FormationClass ?? ""}`;
  return /AIR|SQUADRON|AERO/i.test(s) ? "air" : /SEA|FLEET|NAVAL/i.test(s) ? "sea" : "land";
}
function nearestOwnSettlement(loc) {
  let best = null;
  for (const c of safe("cities", () => Players.get(me()).Cities.getCities(), [])) {
    const d = distance(c.location, loc);
    if (!best || d < best.d) best = { d, name: cityName(c) };
  }
  return best?.name ?? null;
}
// VERIFY: the rename command for units (the one the game's pen icon uses).
let unitRenameWarned = false, lastRenameRefusal = null;
function renameUnit(u, name) {
  // Multiplayer: only the local player's own units (see isMultiplayer).
  if (isMultiplayer() && u?.owner !== undefined && u.owner !== me()) return false;
  const args = { Name: name };
  const tries = [
    [() => Game.UnitCommands, () => (typeof UnitCommandTypes !== "undefined" ? UnitCommandTypes : null)],
    [() => Game.UnitOperations, () => (typeof UnitOperationTypes !== "undefined" ? UnitOperationTypes : null)],
  ];
  for (const [opsOf, typesOf] of tries) {
    const done = safe("rename unit", () => {
      const ops = opsOf(), types = typesOf();
      const t = types?.NAME_UNIT ?? types?.RENAME_UNIT ?? types?.RENAME;
      if (!ops || t === undefined) return false;
      const check = ops.canStart(u.id, t, args, false);
      if (check && check.Success === false) { lastRenameRefusal = safe("why", () => JSON.stringify(check.FailureReasons ?? check).slice(0, 200), "?"); return false; }
      ops.sendRequest(u.id, t, args);
      return true;
    }, false);
    if (done) return true;
  }
  if (!unitRenameWarned) { unitRenameWarned = true; log(`Commanders: the game didn't accept a rename (to ${name}${lastRenameRefusal ? `: ${lastRenameRefusal}` : ""}); trying again each turn`); }
  return false;
}
function pickCommanderName(kind, home) {
  state.commanderNames ??= [];
  const civ = civInfo(me()).type;
  if (kind === "base") {
    const n = (AIRFIELDS[civ] ?? []).find((x) => !state.commanderNames.includes(x));
    const name = n ?? airfieldTitle(home);
    return name ? claimName(name) : null;
  }
  const lists = COMMANDERS[civ] ?? {};
  const list = lists[kind] ?? (kind === "air" ? lists.land : null) ?? [];
  const n = list.find((x) => !state.commanderNames.includes(x));
  return claimName(n ?? rankTitle(kind, home));
}
function claimName(name) {
  let unique = name;
  for (let i = 2; state.commanderNames.includes(unique); i++) unique = `${name} ${ROMAN[i]?.trim() ?? i}`;
  state.commanderNames.push(unique);
  return unique;
}
// An airfield named before airfields had names of their own (after a general
// or an airman) takes an airfield's name, if it still carries the one the
// chronicle gave it; what was written about it is put right, and the old name
// is free for a commander again.
function renameAirfield(u, rec, home) {
  const old = rec.name;
  const name = pickCommanderName("base", home);
  if (!name) return;
  renameUnit(u, name);
  rec.name = name;
  rec.kind = "base";
  state.commanderNames = state.commanderNames.filter((x) => x !== old);
  for (const e of state.entries) {
    if (e.type !== "commander" || e.name !== old || e.kind === "base") continue;
    const was = { head: headlineFor(e), text: sentence(e, null) };
    e.name = name;
    e.kind = "base";
    const now = { head: headlineFor(e), text: sentence(e, null) };
    for (const p of state.papers ?? []) {
      if (Math.abs((p.k ?? 0) - (e.k ?? 0)) > 2) continue;
      if (p.lead === was.head) p.lead = now.head;
      if (p.sub === was.text) p.sub = now.text;
      p.others = (p.others ?? []).map((l) => (l === was.head ? now.head : l));
    }
  }
  log(`Commanders: the airfield at ${home ?? "?"} was named after ${old}; now ${name}`);
}
// A commander beaten in the field is carried off and returns after a while
// (the game keeps it on its list, or brings it back); the chronicle says so
// once, and again when it returns.
function checkCommanders(silent) {
  if (!SETTINGS.commanderNames) return;
  state.commanders ??= {};
  const seen = new Set();
  const war = Object.keys(state.wars ?? {}).length > 0;
  for (const u of ownUnits()) {
    const row = unitRow(u);
    if (!/COMMANDER/i.test(String(row?.UnitType ?? "")) && u.isCommanderUnit !== true) continue;
    const key = JSON.stringify(u.id);
    const loc = u.location;
    const onMap = !!loc && loc.x >= 0 && loc.y >= 0;
    const current = compose(u.name);
    const typeName = compose(row?.Name);
    const isDefault = !current || current === typeName || /^LOC_/.test(String(u.name ?? ""));
    let rec = state.commanders[key];
    // Back under a new ID, still carrying its name.
    if (!rec && !isDefault) {
      const old = Object.entries(state.commanders).find(([k, r]) => r.name === current && !seen.has(k));
      if (old) { rec = old[1]; delete state.commanders[old[0]]; state.commanders[key] = rec; }
    }
    seen.add(key);
    if (rec && rec.kind !== "base" && onMap && commandKind(row) === "base") {
      if (current === rec.name && state.commanderNames?.includes(rec.name)) renameAirfield(u, rec, nearestOwnSettlement(loc));
      else rec.kind = "base";
    }
    if (rec) {
      // Named in the chronicle, but the game refused the rename at the time (a
      // commander just raised can't always be renamed at once): try again.
      // (Still on the default name on a later check: the rename didn't take, so again.)
      if (onMap && isDefault && rec.name && (rec.tries ?? 0) < 30) {
        rec.tries = (rec.tries ?? 0) + 1;
        if (renameUnit(u, rec.name)) { rec.unnamed = false; log(`Commanders: ${rec.name} renamed at last (try ${rec.tries})`); }
        else rec.unnamed = true;
      }
      if (onMap) {
        if (rec.down) {
          rec.down = false;
          if (rec.fell && !silent) add("commanderBack", { name: rec.name, kind: rec.kind });
          rec.fell = false;
        }
        rec.x = loc.x; rec.y = loc.y;
      } else if (!rec.down) {
        rec.down = true;
        rec.fell = war && rec.kind !== "base";
        if (rec.fell && !silent) add("commanderFell", { name: rec.name, kind: rec.kind, near: rec.x >= 0 ? nearestOwnSettlement({ x: rec.x, y: rec.y }) : null });
      }
      continue;
    }
    if (!onMap) continue;
    const kind = commandKind(row);
    const home = nearestOwnSettlement(loc);
    const picked = isDefault ? pickCommanderName(kind, home) : null;
    const name = picked ?? current;
    const took = picked ? renameUnit(u, picked) : true;
    state.commanders[key] = { name, kind, x: loc.x, y: loc.y, ...(took ? {} : { unnamed: true, tries: 1 }) };
    if (picked && !silent) add("commander", { name, kind, home });
  }
  for (const [key, rec] of Object.entries(state.commanders)) {
    if (seen.has(key)) continue;
    if (!rec.down) {
      rec.down = true;
      // An airfield isn't beaten; it goes with its settlement.
      rec.fell = war && rec.kind !== "base";
      rec.goneK = tickNow();
      if (rec.fell && !silent) add("commanderFell", { name: rec.name, kind: rec.kind, near: rec.x >= 0 ? nearestOwnSettlement({ x: rec.x, y: rec.y }) : null });
    }
    // Gone for good (disbanded, or never came back): forgotten after a long while.
    rec.goneK ??= tickNow();
    if (tickNow() - rec.goneK > 60) delete state.commanders[key];
  }
}

// --------------------------------------------------------------- Voyages
// Great voyages are remembered: the first of your ships to cross the open
// ocean, the first to reach the distant lands, the first to sail round the
// world. Each ship's course is followed turn by turn, so the voyage can be
// drawn on the replay map.
const ROUND_BANDS = 16;   // the world's width in bands; a ship that has sailed through all of them has gone round
const OPEN_OCEAN_TILES = 4;    // deep-ocean tiles in one voyage before it counts as striking out across the ocean
const MAX_CROSSINGS = 1000;    // crossings kept for the map (the oldest go first, only past this)
function isNavalUnit(u) {
  const row = unitRow(u);
  if (!row) return false;
  if (typeof row.Domain === "string" && row.Domain) return /SEA/.test(row.Domain) && !/COMMANDER/i.test(row.UnitType ?? "");
  return /NAVAL/.test(String(row.FormationClass ?? ""));
}
function isAirUnit(u) {
  const row = unitRow(u);
  return /AIR/.test(String(row?.Domain ?? "")) || /AIR|SQUADRON/.test(String(row?.FormationClass ?? ""));
}
function deepOcean(x, y) {
  const t = safe("terrain", () => GameInfo.Terrains.lookup(GameplayMap.getTerrainType(x, y))?.TerrainType ?? "", "");
  return /OCEAN|DEEP/.test(t);
}
function isWaterTile(x, y) {
  return !!safe("water", () => GameplayMap.isWater(x, y), false);
}
function adjacentTiles(x, y) {
  return [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }, { x: x + (y & 1 ? 1 : -1), y: y + 1 }, { x: x + (y & 1 ? 1 : -1), y: y - 1 }];
}
// Which shore a tile at sea lies off: "distant", "home", or null out of sight of land.
function shoreOf(x, y) {
  const player = Players.get(me());
  let home = false;
  for (const s of adjacentTiles(x, y)) {
    if (isWaterTile(s.x, s.y)) continue;
    if (isDistantLands(player, s)) return "distant";
    home = true;
  }
  return home ? "home" : null;
}
function sideOf(x, y) {
  return isDistantLands(Players.get(me()), { x, y }) ? "distant" : "home";
}
// A settlement of yours within a few tiles of a spot, if any.
function ownSettlementNear(loc, within = 3) {
  let best = null;
  for (const c of safe("cities", () => Players.get(me()).Cities.getCities(), [])) {
    const d = distance(c.location, loc);
    if (d <= within && (!best || d < best.d)) best = { d, name: cityName(c) };
  }
  return best?.name ?? null;
}
function thinPath(path, max) {
  if (path.length <= max) return path;
  const out = [];
  for (let i = 0; i < max; i++) out.push(path[Math.round(i * (path.length - 1) / (max - 1))]);
  return out;
}
// Voyages. Every unit of yours at sea is followed (ships, and land units
// carried across the water) from the shore it set out from. A crossing is
// made when one sets out from your homeland, or across the open ocean, and
// reaches the distant lands: a ship when it comes off their coast, anyone
// else when they step ashore (or found a settlement there). Crossings are
// drawn on the maps. The first of each kind of great voyage also goes in the
// chronicle: the first ship well out into the open ocean, the first to sight
// the distant lands, the first of our people ashore there, and the first ship
// round the world.
function checkVoyages() {
  if (!SETTINGS.voyages) return;
  const size = mapSize();
  if (!size?.w) return;
  state.ships ??= {};
  state.records ??= {};
  const seen = new Set();
  const at = (i) => ({ x: i % size.w, y: Math.floor(i / size.w) });
  const record = (kind, s, path) => {
    if (state.records[kind]) return;
    state.records[kind] = true;
    (state.voyages ??= []).push({ kind, k: tickNow(), path: thinPath([...path], 80) });
    add("voyage", { kind, ship: s.ship, home: s.trip?.from ?? s.home, v: state.voyages.length - 1 });
  };
  // A voyage that reached the distant lands: kept for the map.
  const crossing = (s, end, ashore) => {
    const t = s.trip;
    if (!t || t.side === "distant" || (t.side !== "home" && t.deep < 3)) return;
    const path = thinPath([...t.path, ...(t.path[t.path.length - 1] === end ? [] : [end])], 60);
    if (path.length < 2) return;
    const kind = s.naval ? "sail" : "landing";
    const c = { kind, k: tickNow(), unit: s.ship, from: t.from, to: ownSettlementNear(at(end), 4), deep: t.deep, path };
    state.crossings ??= [];
    // Ships and the people they carry arrive together: one course on the map.
    const start = at(path[0]), stop = at(end);
    const same = state.crossings.find((o) => Math.abs(tickOf(o) - c.k) <= 3 &&
      distance(at(o.path[o.path.length - 1]), stop) <= 3 && distance(at(o.path[0]), start) <= 4);
    if (same) { if (kind === "landing" && same.kind === "sail") Object.assign(same, { kind, unit: c.unit, to: c.to ?? same.to }); }
    else {
      state.crossings.push(c);
      if (state.crossings.length > MAX_CROSSINGS) state.crossings.splice(0, state.crossings.length - MAX_CROSSINGS);
    }
    if (ashore) record("landing", s, path);
  };
  for (const u of ownUnits()) {
    if (isAirUnit(u)) continue;
    const loc = u.location;
    if (!loc || !(loc.x >= 0)) continue;
    const key = JSON.stringify(u.id);
    seen.add(key);
    const idx = loc.y * size.w + loc.x;
    let s = state.ships[key];
    if (!s || s.path) {   // new, or followed by the old way (one long path): start afresh
      const row = unitRow(u);
      s = state.ships[key] = { ship: compose(row?.Name) || (isNavalUnit(u) ? "ship" : "company"), naval: isNavalUnit(u), home: nearestOwnSettlement(loc), bands: s?.bands ?? 0, trip: null, side: null, at: null };
    }
    const water = isWaterTile(loc.x, loc.y);
    if (!water) {
      // Ashore, or a ship in port: a voyage ends here.
      const side = sideOf(loc.x, loc.y);
      if (s.trip && s.trip.path.length && side === "distant") crossing(s, idx, !s.naval);
      s.trip = null; s.side = side; s.at = idx;
      continue;
    }
    if (!s.trip) {
      const shore = shoreOf(loc.x, loc.y);
      s.trip = { from: nearestOwnSettlement(s.at !== null ? at(s.at) : loc), side: s.side ?? shore, path: s.at !== null ? [s.at, idx] : [idx], deep: 0 };
    } else if (s.trip.path[s.trip.path.length - 1] !== idx) {
      s.trip.path.push(idx);
      // Long voyages are kept whole but coarser: the older half thinned out.
      if (s.trip.path.length > 160) {
        const half = Math.floor(s.trip.path.length / 2);
        s.trip.path = [...s.trip.path.slice(0, half).filter((_, i) => i % 2 === 0), ...s.trip.path.slice(half)];
      }
    } else continue;   // hasn't moved
    if (deepOcean(loc.x, loc.y)) s.trip.deep++;
    s.bands |= 1 << Math.min(ROUND_BANDS - 1, Math.floor(loc.x * ROUND_BANDS / size.w));
    const shore = shoreOf(loc.x, loc.y);
    if (s.naval && s.trip.deep >= OPEN_OCEAN_TILES) record("ocean", s, s.trip.path);
    if (shore === "distant") record("distant", s, s.trip.path);
    if (s.naval && s.bands === (1 << ROUND_BANDS) - 1) record("round", s, s.trip.path);
    if (s.naval && shore === "distant" && s.trip.side !== "distant") {
      // A ship off the distant coast: the crossing is made; it sails on from here.
      crossing(s, idx, false);
      s.trip = { from: s.trip.from, side: "distant", path: [idx], deep: 0 };
    } else if (shore === "home" && s.trip.side === "distant") {
      s.trip = { from: nearestOwnSettlement(loc), side: "home", path: [idx], deep: 0 };   // back home
    } else if (shore && !s.trip.side) s.trip.side = shore;
  }
  for (const key of Object.keys(state.ships)) {
    if (seen.has(key)) continue;
    // Gone from the water by the distant shore: most likely the people aboard
    // founded a settlement there the moment they landed.
    const s = state.ships[key];
    const last = s.trip?.path?.[s.trip.path.length - 1];
    if (!s.naval && last !== undefined && shoreOf(last % size.w, Math.floor(last / size.w)) === "distant") {
      const near = safe("cities", () => Players.get(me()).Cities.getCities(), [])
        .filter((c) => distance(c.location, at(last)) <= 2 && isDistantLands(Players.get(me()), c.location))
        .sort((a, b) => distance(a.location, at(last)) - distance(b.location, at(last)))[0];
      if (near) safe("landing", () => crossing(s, near.location.y * size.w + near.location.x, true), null);
    }
    delete state.ships[key];
  }
}
// ---------------------------------------------------------- Treasure fleets
// In the Age of Exploration the distant lands send treasure fleets home. Each
// of yours is followed while it sails; when one leaves the map on the home
// side of the ocean it has come in (the first, then every fifth, is told),
// and one lost at sea in wartime is told too. Followed for the session only:
// a fleet at sea when the game is loaded is picked up again where it is.
const treasureLive = new Map();   // unit -> { from, at: {x, y}, ship }
const unitKey = (id) => (id && typeof id === "object" ? `${id.owner ?? ""}:${id.id ?? ""}` : String(id));
const isTreasure = (u) => /TREASURE/i.test(String(unitRow(u)?.UnitType ?? ""));
function noteTreasure(u) {
  if (!u?.location || !(u.location.x >= 0) || !isTreasure(u)) return;
  const key = unitKey(u.id);
  let rec = treasureLive.get(key);
  if (!rec) {
    rec = { from: nearestOwnSettlement(u.location), ship: compose(unitRow(u)?.Name) || "treasure fleet" };
    treasureLive.set(key, rec);
  }
  rec.at = { x: u.location.x, y: u.location.y };
}
function trackTreasure() {
  if (!SETTINGS.treasure) return;
  const now = new Set();
  for (const u of ownUnits()) { if (!isTreasure(u)) continue; noteTreasure(u); now.add(unitKey(u.id)); }
  for (const key of [...treasureLive.keys()]) if (!now.has(key)) treasureGone(key);
}
function treasureGone(key) {
  const rec = treasureLive.get(key);
  treasureLive.delete(key);
  if (!rec?.at || !SETTINGS.treasure) return;
  const player = Players.get(me());
  const home = safe("cities", () => player.Cities.getCities(), []).filter((c) => !isDistantLands(player, c.location))
    .map((c) => ({ c, d: distance(c.location, rec.at) })).sort((a, b) => a.d - b.d)[0];
  const t = state.treasure ??= { home: 0, lost: 0 };
  if (sideOf(rec.at.x, rec.at.y) === "home" || (home && home.d <= 3)) {
    t.home++;
    if (t.home === 1 || t.home % 5 === 0) add("treasure", { n: t.home, from: rec.from, port: home ? cityName(home.c) : null, ...rec.at });
    log(`Treasure fleet ${t.home} home${home ? ` at ${cityName(home.c)}` : ""}`);
  } else if (isWaterTile(rec.at.x, rec.at.y) && Object.keys(state.wars ?? {}).some((k) => !k.includes("-"))) {
    t.lost++;
    const war = Object.entries(state.wars).find(([k]) => !k.includes("-"))?.[1]?.name ?? null;
    add("treasure", { lost: true, n: t.lost, from: rec.from, war, ...rec.at });
  }
}
function treasureText(e) {
  if (e.lost) return `the treasure fleet out of ${e.from ?? "the colonies"} was lost at sea${e.war ? ` in ${mid(e.war)}` : ""}, and its riches with it.`;
  if (e.n === 1) return `the first treasure fleet out of ${e.from ?? "the colonies"} came safe into ${e.port ?? "port"}, its holds full of the riches of the new lands.`;
  return `the ${ordinal(e.n)} treasure fleet came into ${e.port ?? "port"} from ${e.from ?? "the colonies"}.`;
}

// ----------------------------------------------------------------- Honours
// A settlement of yours that holds out through a siege (heavy fighting named
// for it, in a war it came through still yours), or that raises two wonders,
// is honoured by the crown, in the manner of the age: the Crown of the
// Steadfast Walls, an augmentation of honour to its arms, or a cross named for
// the ruler, as Malta was given the George Cross. The citation is printed on a
// card (and on the front page, where there are papers); with Geographic
// Settlement Titles the settlement may take an honoured name ("Royal ___",
// "Heroica ___"), if you accept it.
function honourAward(kind, era) {
  if (kind === "royal") return ["the rank of a royal city", "a royal charter", "the style of a royal city"][era] ?? "the style of a royal city";
  const first = leaderName().split(/\s+/)[0] || "Crown";
  return ["the Crown of the Steadfast Walls", "an augmentation of honour to its arms", `the ${first} Cross`][era] ?? `the ${first} Cross`;
}
function citationFor(e, realm) {
  const city = e.city, r = e.ruler, era = e.era ?? 2;
  const offer = e.title ? ` It may henceforth be known as ${e.title}.` : "";
  if (e.kind === "royal") {
    const w = listOf((e.wonders ?? []).map(theWonder));
    return [
      `Decree of ${r}: ${city}, which raised ${w}, is honoured above the cities of the realm and named a royal city.${offer}`,
      `Letters patent of ${r}: whereas ${city} has adorned the realm with ${w}, it shall from this day be a royal city, and bear the crown upon its arms.${offer}`,
      `By command of ${r}, in recognition of ${w} raised within its bounds, ${city} is granted the style of a royal city.${offer}`,
    ][era] ?? "";
  }
  const foe = e.enemy ?? "the enemy", war = e.war ? mid(e.war) : "the war";
  const toll = e.fell ? `, while ${e.fell} units fell about its walls` : "";
  return [
    `By decree of ${r}: the people of ${city}, who held their walls against ${foe} through ${war}${toll}, and did not yield, are granted the Crown of the Steadfast Walls, to be carved above their gates for all who enter to see.${offer}`,
    `Know all who read this, that ${r}, mindful of the loyalty of ${city}, which held out against ${foe} through ${war}${toll} and would not yield, grants to that city an augmentation of honour to its arms, to be borne by it for ever.${offer}`,
    `To honour the steadfast people of ${city}, who stood firm through ${war} while ${foe} beat upon their gates${e.fell ? ` and ${e.fell} units fell about their walls` : ""}, I award ${e.award} to the city, to bear witness to a courage that ${mid(realm ?? "the realm")} will not forget.${offer}`,
  ][era] ?? "";
}
function checkHonours() {
  const ents = state.entries;
  // Only what happens from here on: a chronicle begun before this isn't
  // combed for honours.
  // (The same look serves the war memorials, and sister cities at war.)
  if (!Number.isFinite(state.honourAt) || state.honourAt > ents.length) { state.honourAt = ents.length; return; }
  const from = state.honourAt, to = ents.length;
  state.honourAt = to;
  state.honours ??= {};
  for (let i = from; i < to; i++) {
    const e = ents[i];
    if (e.type === "peace" && !e.other) {
      if (SETTINGS.honours) safe("siege honour", () => siegeHonour(e, i), null);
      if (SETTINGS.memorials) safe("memorial", () => warMemorial(e, i), null);
    } else if (e.type === "wonder" && !e.inherited && SETTINGS.honours) safe("royal honour", () => royalHonour(e), null);
    else if (e.type === "war" && !e.other && SETTINGS.sisters) safe("sisters at war", () => sistersAtWar(e), null);
  }
  state.honourAt = ents.length;
}
// One of your settlements, by name: its tile and record.
function ownCity(name) {
  const hit = Object.entries(state.cities ?? {}).find(([, c]) => c.owner === me() && c.name === name);
  return hit ? { key: hit[0], c: hit[1] } : null;
}
function siegeHonour(peace, i) {
  const ents = state.entries;
  if ((peace.turns ?? 0) < HONOUR.siegeTurns) return;
  const start = sinceWar(ents, i, peace.war, peace.enemy);
  if (start < 0) return;
  const enemy = peace.enemy ?? ents[start].enemy ?? null;
  const battles = new Map((safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? []).filter((l) => l.kind === "battle").map((l) => [l.name, l]));
  const towns = new Map();
  for (let j = start; j <= i; j++) {
    const b = ents[j];
    if (b.type !== "battle" || b.war !== peace.war) continue;
    const l = battles.get(b.name);
    if (!l || l.land || !l.place) continue;
    const rec = towns.get(l.place) ?? { fell: 0, battles: [] };
    rec.fell += Number(l.fell ?? b.fell) || 0;
    rec.battles.push(b.name);
    towns.set(l.place, rec);
  }
  for (const [place, rec] of towns) {
    if (rec.fell < HONOUR.siegeFell) continue;
    if (ents.slice(start, i + 1).some((x) => (x.type === "lost" || x.type === "razed") && x.name === place)) continue;
    const own = ownCity(place);
    if (!own || state.honours[own.key]?.heroic) continue;
    grantHonour("heroic", place, own, { war: peace.war, enemy, fell: rec.fell, battles: rec.battles, turns: peace.turns });
  }
}
function royalHonour(e) {
  const wonders = state.entries.filter((x) => x.type === "wonder" && !x.inherited && x.city === e.city).map((x) => x.wonder);
  if (wonders.length < HONOUR.royalWonders) return;
  const own = ownCity(e.city);
  if (!own || state.honours[own.key]?.royal) return;
  grantHonour("royal", e.city, own, { wonders });
}
function grantHonour(kind, city, own, cause) {
  const era = Math.max(0, Math.min(2, safe("age", ageRank, 2)));
  const ruler = safe("ruler", rulerName, null) ?? leaderName();
  const title = safe("honour title", () => globalThis.tgTitles?.honourName?.(city, kind) ?? null, null);
  (state.honours[own.key] ??= {})[kind] = tickNow();
  const entry = { kind, city, era, ruler, award: honourAward(kind, era), ...(title ? { title } : {}), ...cause, x: own.c.x, y: own.c.y };
  entry.citation = citationFor(entry, state.title);
  add("honour", entry);
  const added = state.entries[state.entries.length - 1];
  setTimeout(() => safe("honour card", () => showHonour(added), null), 2500);
}
function honourText(e) {
  const why = e.kind === "royal" ? `for the wonders raised there (${listOf((e.wonders ?? []).map(theWonder))})`
    : `for holding out against ${e.enemy ?? "the enemy"}${e.war ? ` through ${mid(e.war)}` : ""}${e.fell ? `, while ${e.fell} units fell about its walls` : ""}`;
  const took = e.accepted && e.title ? `, and it took the name ${e.title}` : "";
  return `${e.ruler ?? "the crown"} ${e.era === 1 ? "granted" : "awarded"} ${e.city} ${e.award}, ${why}${took}.`;
}
// The citation on a card, in the manner of the age: a decree, letters patent,
// or a citation; with the honoured name on offer, if there is one.
let honourEl = null;
function showHonour(e) {
  if (!e?.citation) return;
  if (honourEl?.parentElement) honourEl.parentElement.removeChild(honourEl);
  const era = e.era ?? 2, ink = "#2f2110";
  honourEl = el("div", { position: "fixed", left: "50%", top: "9%", width: "33rem", transform: "translateX(-50%)", zIndex: "100003",
    backgroundColor: era === 0 ? "rgba(214,206,188,0.98)" : "rgba(238,227,198,0.98)", color: ink, pointerEvents: "auto", textAlign: "center",
    border: era === 2 ? `0.12rem solid ${ink}` : `0.25rem double ${ink}`, padding: "1rem 1.5rem 0.9rem",
    boxShadow: "0 0.6rem 2rem rgba(0,0,0,0.6)" });
  const head = e.kind === "royal" ? ["BY DECREE", "LETTERS PATENT", "BY COMMAND"][era] : ["BY DECREE", "LETTERS PATENT", "A CITATION"][era];
  honourEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.45rem", letterSpacing: "0.2em" }, head ?? "A CITATION"));
  honourEl.appendChild(el("div", { fontSize: "0.85rem", fontStyle: "italic", opacity: "0.75", margin: "0.1rem 0 0.5rem" },
    `${e.city} \u00b7 ${e.date ?? ""}`));
  honourEl.appendChild(el("div", { width: "40%", borderTop: `0.06rem solid rgba(47,33,16,0.55)`, margin: "0 auto 0.55rem" }));
  honourEl.appendChild(el("div", { fontSize: "0.98rem", lineHeight: "1.45", textAlign: "justify" }, e.citation));
  honourEl.appendChild(el("div", { fontSize: "0.92rem", fontStyle: "italic", textAlign: "right", marginTop: "0.45rem" }, `\u2014 ${e.ruler ?? ""}`));
  const close = () => { if (honourEl?.parentElement) honourEl.parentElement.removeChild(honourEl); honourEl = null; };
  const row = el("div", { marginTop: "0.7rem", display: "flex", justifyContent: "center", flexWrap: "wrap" });
  const btn = (label, fn) => {
    const b = el("div", { border: `0.06rem solid rgba(47,33,16,0.6)`, borderRadius: "0.2rem", padding: "0.3rem 0.8rem", margin: "0 0.3rem",
      cursor: "pointer", fontSize: "0.88rem", backgroundColor: "rgba(250,240,214,0.6)" }, label);
    b.addEventListener("click", (ev) => { ev.stopPropagation?.(); fn(); });
    row.appendChild(b);
  };
  if (e.title && e.accepted === undefined) {
    btn(`Take the name ${e.title}`, () => {
      const ok = !!safe("bestow", () => globalThis.tgTitles?.bestow?.(e.city, e.title, e.kind), false);
      e.accepted = ok;
      if (!ok) log(`Couldn't rename ${e.city} ${e.title}`);
      save(); close();
    });
    btn(`Keep the name ${e.city}`, () => { e.accepted = false; save(); close(); });
  } else btn("Close", close);
  honourEl.appendChild(row);
  document.body.appendChild(honourEl);
}

// ----------------------------------------------------------- War memorials
// A war that cost many lives (MEMORIAL_FELL units lost in its named battles)
// is remembered with a memorial in your capital, once it ends: a triumphal
// arch or the Tomb of the Fallen in Antiquity, a chapel of the fallen in the
// Age of Exploration, the Cenotaph or the Tomb of the Unknown Soldier in the
// Modern Age, and after those, a memorial named for the war. It's recorded,
// makes the paper, and is marked in atlas view.
const MEMORIAL_NAMES = {
  2: { english: ["the Cenotaph", "the Tomb of the Unknown Soldier"], french: ["le Monument aux Morts", "la Tombe du Soldat inconnu"],
    german: ["das Ehrenmal", "die Neue Wache"], spanish: ["el Monumento a los Caídos", "la Tumba del Soldado Desconocido"], russian: ["the Eternal Flame"] },
  1: { english: ["the Chapel of the Fallen", "the Abbey of the Fallen"], french: ["la Chapelle des Morts"], spanish: ["la Capilla de los Caídos"],
    german: ["die Gedächtniskapelle"] },
};
const MEMORIAL_LANG = { ...EPITHET_LANG, CIVILIZATION_GREAT_BRITAIN: "english", CIVILIZATION_ENGLAND: "english", CIVILIZATION_AMERICA: "english", CIVILIZATION_RUSSIA: "russian" };
function warFell(name, start, end) {
  const ents = state.entries;
  const battles = new Map((safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? []).filter((l) => l.kind === "battle").map((l) => [l.name, l]));
  let fell = 0;
  for (let j = start; j <= end; j++) {
    const b = ents[j];
    if (b.type === "battle" && b.war === name) fell += Number(battles.get(b.name)?.fell ?? b.fell) || 0;
  }
  return fell;
}
function warMemorial(peace, i) {
  const ents = state.entries;
  const start = sinceWar(ents, i, peace.war, peace.enemy);
  if (start < 0) return;
  const fell = warFell(peace.war, start, i);
  if (fell < MEMORIAL_FELL) return;
  const cap = Object.values(state.cities ?? {}).find((c) => c.owner === me() && c.cap);
  if (!cap) return;
  const era = Math.max(0, Math.min(2, safe("age", ageRank, 2)));
  const span = ents.slice(start, i + 1);
  const won = span.filter((x) => x.type === "captured" && !x.how).length >= span.filter((x) => x.type === "lost" && !x.how).length;
  const taken = new Set((state.memorials ?? []).map((m) => m.name));
  const ruler = safe("ruler", () => rulerFor(reignNumber()), null) ?? leaderName();
  const lang = MEMORIAL_LANG[civInfo(me()).type] ?? "english";
  const war = mid(peace.war);
  const options = era === 0
    ? (won ? [`the Arch of ${ruler}`, `the Column of ${ruler}`] : ["the Tomb of the Fallen", "the Mound of the Fallen"]).concat([`the Stele of ${war}`])
    : [...(MEMORIAL_NAMES[era][lang] ?? MEMORIAL_NAMES[era].english), era === 1 ? `the Chapel of ${war}` : `the Memorial of ${war}`];
  const name = options.find((n) => !taken.has(n));
  if (!name) return;
  (state.memorials ??= []).push({ name, war: peace.war, k: tickNow(), x: cap.x, y: cap.y });
  add("memorial", { name, war: peace.war, fell, city: cap.name, era, won, x: cap.x, y: cap.y });
}
function memorialText(e) {
  const n = mid(e.name), w = mid(e.war ?? "the war");
  if (e.era === 0 && /^the (Arch|Column) of/.test(e.name)) return `${n} was raised in ${e.city} to the victory in ${w}, and to the ${e.fell} units that fell to win it.`;
  return `${n} was raised in ${e.city} in memory of the fallen of ${w}, ${e.fell} units lost.`;
}

// ------------------------------------------------------- Polar expeditions
// The first of your people to reach the ice at the top or bottom of the map
// (within POLE_ROWS rows of its edge) is recorded, and leads the paper as a
// world first if no other people you know of had been there before. Other
// civilisations' units are looked at every few turns, to know who was first.
let poleLook = null;
function checkPoles() {
  if (!SETTINGS.poles || safe("age", ageRank, 0) < 1) return;
  const size = mapSize();
  if (!size?.h) return;
  state.poles ??= {};
  if (state.poles.north && state.poles.south) return;
  const sideOf = (y) => (y <= POLE_ROWS - 1 ? "low" : y >= size.h - POLE_ROWS ? "high" : null);
  const named = (side) => ((side === "low") === !!MAP_SETTINGS.flipY ? "south" : "north");
  // Others first (every few turns), so a world first is only claimed if it is one.
  const turn = turnNow();
  if (poleLook === null || turn - poleLook >= 3 || turn < poleLook) {
    poleLook = turn;
    for (const p of majorPlayers()) {
      if (p.id === me() || !knownCiv(p.id)) continue;
      const units = safe("units", () => { const c = p.Units; const l = c?.getUnitIds?.() ?? c?.getUnits?.() ?? []; return l.map((u) => (u && u.location ? u : Units.get(u))).filter(Boolean); }, []);
      for (const u of units) {
        const side = u.location ? sideOf(u.location.y) : null;
        if (!side) continue;
        const key = `by_${named(side)}`;
        if (!state.poles[named(side)] && !state.poles[key]) state.poles[key] = civInfo(p.id).name;
      }
    }
  }
  for (const u of ownUnits()) {
    const side = u.location && u.location.x >= 0 ? sideOf(u.location.y) : null;
    if (!side) continue;
    const pole = named(side);
    if (state.poles[pole]) continue;
    state.poles[pole] = tickNow();
    const row = unitRow(u);
    add("pole", { pole, unit: compose(row?.Name) || "expedition", naval: isNavalUnit(u), by: state.poles[`by_${pole}`] ?? null, era: safe("age", ageRank, 2), x: u.location.x, y: u.location.y });
  }
}
function poleText(e) {
  const ice = `the ${e.pole === "north" ? "northern" : "southern"} ice`;
  const first = e.by ? `, though ${e.by} had been there before us` : ", the first of any people known to stand there";
  if (e.era === 1 || e.naval) return `our ${e.unit} sailed to the edge of ${ice}, farther than any of our ships had gone${e.by ? `; ${e.by} had been there before us` : ""}.`;
  return `an expedition of ours reached ${ice}${first}.`;
}

// ---------------------------------------------------------- Sister cities
// A trade route of yours that runs for SISTER_TURNS turns to a foreign city
// twins the two: in Antiquity they swear guest-friendship, in the Age of
// Exploration a pact of friendship, in the Modern Age they're twinned. Each
// city has one sister at most. When war breaks out with the sister city's
// civilisation, the chronicle says so.
let sisterLook = null, epithetLook = null;   // once a turn is enough for these
function checkSisters() {
  if (!SETTINGS.sisters) return;
  const now = tickNow();
  if (sisterLook === now) return;
  sisterLook = now;
  const majorIds = new Set(majorPlayers().map((p) => p.id));
  state.sisters ??= [];
  for (const l of safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? []) {
    if (l.kind !== "trade" || !l.active || !Number.isFinite(l.runK) || !l.from || !l.to) continue;
    if (Math.floor(l.runK / 1000) !== Math.floor(now / 1000) || now - l.runK < SISTER_TURNS) continue;
    if (state.sisters.some((x) => x.mine === l.from || x.theirs === l.to)) continue;
    if (!ownCity(l.from)) continue;
    const far = Object.values(state.cities ?? {}).find((c) => c.name === l.to && c.owner !== me() && majorIds.has(c.owner));
    if (!far) continue;
    const civ = civInfo(far.owner).name;
    state.sisters.push({ mine: l.from, theirs: l.to, civ, k: now });
    add("sister", { mine: l.from, theirs: l.to, civ, route: l.name, turns: now - l.runK, era: safe("age", ageRank, 2), x: far.x, y: far.y });
  }
}
function sistersAtWar(war) {
  const pairs = (state.sisters ?? []).filter((x) => x.civ === war.enemy);
  if (pairs.length) add("sisterWar", { war: war.name, enemy: war.enemy, pairs: pairs.map((x) => [x.mine, x.theirs]) });
}
function sisterText(e) {
  const route = e.route ? mid(e.route) : "trade";
  if (e.era === 0) return `after ${e.turns} turns of trade along ${route}, ${e.mine} and ${e.theirs} of ${e.civ} swore guest-friendship, each bound to welcome the other's people as its own.`;
  if (e.era === 1) return `${e.mine} and ${e.theirs} of ${e.civ}, long joined by ${route}, sealed a pact of friendship between the two cities.`;
  return `${e.mine} was twinned with ${e.theirs}, in ${e.civ}, after ${e.turns} turns of trade along ${route}.`;
}
function sisterWarText(e) {
  const p = (e.pairs ?? []).map(([a, b]) => `${a} against its sister city ${b}`);
  return `${mid(e.war ?? "the war")} set ${listOf(p)}.`;
}

// ---------------------------------------------------------- Rival epithets
// Rival rulers earn epithets from their deeds within each age, as yours do:
// the Conqueror for three settlements taken, the Founder for five founded,
// the Great for both, the Unfortunate for losing more than they take. Shown
// in the Rivals view, and told there when earned; they only rise.
const RIVAL_EPITHET_RANK = { great: 0, conqueror: 1, founder: 2, unfortunate: 3 };
function rivalEpithetWord(key, civType) {
  const lang = EPITHET_LANG[civType];
  return EPITHET_WORDS[lang]?.[key] ?? EPITHET_WORDS.english[key];
}
const shortLeader = (n) => String(n || "").split(",")[0].trim();
function checkRivalEpithets() {
  if (!SETTINGS.rulerEpithets || epithetLook === tickNow()) return;
  epithetLook = tickNow();
  const age = safe("age", ageRank, 0), from = age * 1000;
  const rs = (state.rivals ?? []).filter((r) => (r.k ?? 0) >= from);
  const es = state.entries.filter((e) => (e.k ?? 0) >= from);
  state.rivalEpithets ??= {};
  for (const p of majorPlayers()) {
    if (p.id === me() || !knownCiv(p.id)) continue;
    const info = civInfo(p.id), name = info.name;
    const took = rs.filter((r) => r.type === "rcaptured" && r.to === name && r.from).length + es.filter((e) => e.type === "lost" && !e.how && e.to === name).length;
    const lost = rs.filter((r) => r.type === "rcaptured" && r.from === name && r.to).length + es.filter((e) => e.type === "captured" && !e.how && e.from === name).length;
    const founded = rs.filter((r) => r.type === "rfounded" && r.civ === name).length;
    const key = took >= 3 && founded >= 5 ? "great" : took >= 3 ? "conqueror" : founded >= 5 ? "founder" : lost >= 3 && lost > took ? "unfortunate" : null;
    if (!key) continue;
    const slot = `${p.id}|${age}`, prev = state.rivalEpithets[slot];
    if (prev && RIVAL_EPITHET_RANK[prev] <= RIVAL_EPITHET_RANK[key]) continue;
    if (prev && key === "unfortunate") continue;
    state.rivalEpithets[slot] = key;
    const leader = shortLeader(info.leader) || "their ruler";
    rival("repithet", { civ: name, leader, ruler: `${leader} ${rivalEpithetWord(key, info.type)}`, key });
  }
}
// A rival's ruler as known now, with an epithet if earned this age.
function rivalRuler(pid, info) {
  const key = state.rivalEpithets?.[`${pid}|${safe("age", ageRank, 0)}`];
  const leader = shortLeader(info.leader);
  return key && leader ? `${leader} ${rivalEpithetWord(key, info.type)}` : leader;
}

const VOYAGE_TELL = {
  ocean: "{a} out of {home} struck out across the open ocean, the first of our ships to leave the coasts behind.",
  distant: "{a} out of {home} sighted the distant lands, the first of our people to set eyes on them.",
  landing: "{a} out of {home} came ashore in the distant lands, the first of our people to set foot there.",
  round: "{a} out of {home} sailed round the world, and came home with tales of every sea.",
};
const VOYAGE_HEAD = { ocean: "THE OPEN OCEAN CROSSED", distant: "NEW LANDS SIGHTED!", landing: "ASHORE IN THE NEW LANDS!", round: "ROUND THE WORLD!" };
function shipPhrase(e) {
  const s = String(e.ship ?? "ship").toLowerCase();
  return `${/^[aeiou]/.test(s) ? "an" : "a"} ${s}`;
}

// ------------------------------------------------------- Rival chronicle
// What the other civilisations you know of have done: settlements founded,
// taken and destroyed, their wars with each other (named as yours are), and
// their fall. Kept apart from your own history, in the Rivals view.
function knownCiv(id) {
  if (id === me()) return true;
  // VERIFY: whether you've met a civ (else: one of its settlements is on your map).
  const met = safe("met", () => {
    const d = Players.get(me())?.Diplomacy;
    for (const fn of ["hasMet", "isMet"]) if (typeof d?.[fn] === "function") return !!d[fn](id);
    return null;
  }, null);
  if (met !== null) return met;
  return safe("seen", () => Players.get(id).Cities.getCities().some((c) => isRevealed(me(), c.location.x, c.location.y) === true), false);
}
function rival(type, data) {
  (state.rivals ??= []).push({ type, turn: turnNow(), k: tickNow(), date: dateNow(), ...data });
  if (state.rivals.length > 20000) state.rivals = state.rivals.slice(-20000);
}
function rivalWars() {
  const myId = me();
  const majors = majorPlayers().filter((p) => p.id !== myId).map((p) => p.id);
  state.rivalWars ??= {};
  for (const a of majors) for (const b of majors) {
    if (a >= b) continue;
    const key = `${a}-${b}`;
    const war = atWar(a, b);
    const known = state.rivalWars[key];
    if (war && !known && knownCiv(a) && knownCiv(b)) {
      const name = nameWar(a, b);
      state.rivalWars[key] = { name, turn: turnNow(), date: dateNow(), from: state.entries.length, a: civInfo(a).name, b: civInfo(b).name };
      rival("rwar", { name, a: civInfo(a).name, b: civInfo(b).name });
    } else if (!war && known) {
      const treaty = nameTreaty(known, a, b);
      rival("rpeace", { war: known.name, treaty, a: civInfo(a).name, b: civInfo(b).name, turns: Math.max(1, turnNow() - known.turn) });
      delete state.rivalWars[key];
    }
  }
}

// A civilisation that has lost its last settlement has fallen: an obituary
// in the chronicle (and the Gazette), wherever it last stood.
function checkFallen(now, lastLoss) {
  const myId = me();
  state.majors ??= {};
  const counts = {};
  for (const c of Object.values(now)) counts[c.owner] = (counts[c.owner] ?? 0) + 1;
  const alive = new Set(majorPlayers().map((p) => p.id));
  for (const id of alive) {
    if (id === myId) continue;
    const info = civInfo(id);
    const rec = (state.majors[id] ??= { since: dateNow() });
    if (counts[id]) Object.assign(rec, { name: info.name, adj: info.adj, leader: info.leader, cities: counts[id], known: rec.known || knownCiv(id) });
  }
  for (const [id, rec] of Object.entries(state.majors)) {
    const n = Number(id);
    if (rec.fallen || !rec.cities || (alive.has(n) && counts[n])) continue;
    rec.fallen = true;
    const last = lastLoss[n] ?? {};
    const data = { civ: rec.name, adj: rec.adj, leader: rec.leader, last: last.name ?? null, by: last.by ?? null,
      since: rec.since, ...(last.x !== undefined ? { x: last.x, y: last.y } : {}) };
    rival("fallen", data);
    if (rec.known) add("fallen", data);
    // Its wars end with it. The fallen civ drops off the majors list, so the
    // war-and-peace pass would otherwise never close them, leaving us "at war".
    const involves = (key) => key.split("-").map(Number).includes(n);
    for (const key of Object.keys(state.wars ?? {})) if (involves(key)) delete state.wars[key];
    for (const key of Object.keys(state.rivalWars ?? {})) if (involves(key)) delete state.rivalWars[key];
  }
}

// ------------------------------------------------------------- Discoveries
// Natural wonders, the first time they're seen, and who knew of them first.
function naturalWonderAt(x, y) {
  const ft = safe("feature", () => GameplayMap.getFeatureType(x, y), -1);
  if (ft === -1 || ft === null || ft === undefined) return null;
  const row = safe("feature", () => GameInfo.Features.lookup(ft), null);
  if (!row) return null;
  // VERIFY: how a natural wonder is marked in the game's feature data.
  const nw = row.NaturalWonder === true || row.NaturalWonder === 1 || /WONDER/.test(String(row.FeatureClassType ?? "")) ||
    safe("nw", () => { const t = GameInfo.Feature_NaturalWonders; if (!t) return false; for (const r of t) if (r.FeatureType === row.FeatureType) return true; return false; }, false);
  return nw ? { type: row.FeatureType, name: compose(row.Name) || row.FeatureType } : null;
}
// Every natural wonder you've seen, wherever it is, for the Reader's map:
// { name, type, x, y (its middle tile), tiles, entry (its discovery entry) }.
// Read at export, from the whole map.
function naturalWonders() {
  const w = safe("width", () => GameplayMap.getGridWidth(), 0), h = safe("height", () => GameplayMap.getGridHeight(), 0);
  if (!w || !h) return [];
  const isNw = new Map(), by = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ft = safe("feature", () => GameplayMap.getFeatureType(x, y), -1);
    if (ft === -1 || ft === null || ft === undefined) continue;
    if (!isNw.has(ft)) isNw.set(ft, naturalWonderAt(x, y));
    const nw = isNw.get(ft);
    if (!nw) continue;
    if (!by.has(nw.type)) by.set(nw.type, { ...nw, tiles: [], seen: false });
    const rec = by.get(nw.type);
    rec.tiles.push(y * w + x);
    if (!rec.seen && isRevealed(me(), x, y) === true) rec.seen = true;
  }
  const out = [];
  for (const rec of by.values()) {
    if (!rec.seen) continue;
    // The tile nearest the middle (allowing for the map wrapping east to west).
    const x0 = rec.tiles[0] % w;
    const dxOf = (t) => { let d = (t % w) - x0; if (d > w / 2) d -= w; else if (d < -w / 2) d += w; return d; };
    const mx = rec.tiles.reduce((a, t) => a + dxOf(t), 0) / rec.tiles.length, my = rec.tiles.reduce((a, t) => a + Math.floor(t / w), 0) / rec.tiles.length;
    const at = rec.tiles.reduce((a, t) => ((dxOf(t) - mx) ** 2 + (Math.floor(t / w) - my) ** 2 < (dxOf(a) - mx) ** 2 + (Math.floor(a / w) - my) ** 2 ? t : a));
    out.push({ name: rec.name, type: rec.type, x: at % w, y: Math.floor(at / w), tiles: rec.tiles,
      entry: state.entries.findIndex((e) => e.type === "discovery" && e.name === rec.name) });
  }
  return out;
}
function discovered(x, y, quiet) {
  const w = naturalWonderAt(x, y);
  if (!w) return;
  state.natural ??= [];
  if (state.natural.includes(w.type)) return;
  state.natural.push(w.type);
  if (quiet) return;
  const before = majorPlayers().filter((p) => p.id !== me() && isRevealed(p.id, x, y) === true && knownCiv(p.id)).map((p) => civInfo(p.id).name);
  add("discovery", { name: w.name, known: before, x, y });
}

// ------------------------------------------------------------- Milestones
// A few technologies and civics stand for moments the whole world remembers:
// the first written annals, the first coins, laws set in stone, a great
// charter of liberties, the first university, the steam engine, the rights of
// man, the first flight. When your realm reaches one, the chronicle tells it
// as that moment, set in your own capital (or your port), whichever civ you
// are. The rest of the trees pass without comment, as do civilisation-specific
// civics. A node is recognised by its type (NODE_TECH_AQ_WRITING and the
// like) or else by its English name.
// Each: key, tree, type pattern, English name, ways of telling it ({cap},
// {port}, {realm}, {leader}), and the newspaper's headline. Where the moment
// is a building going up (the first university, the first factory), `built`
// names it: the moment waits until the first one stands, and {cap} is the
// city it stands in. A building the game doesn't have (checked once) is no
// gate, and the moment comes with the discovery as before.
const MILESTONES = [
  // Antiquity
  { key: "writing", tree: "tech", type: /_WRITING$/, name: "Writing", tell: [
    "scribes in {cap} pressed the first written words into clay, and the annals of {realm} began.",
    "the first letters were set down in {cap}; from that day the deeds of {realm} would be remembered in writing."],
    head: "THE FIRST WRITTEN WORDS SET DOWN AT {CAP}" },
  { key: "currency", tree: "tech", type: /_CURRENCY$/, name: "Currency", tell: [
    "the first coins were struck at {cap}, stamped with the likeness of {leader}, and trade began to run on silver.",
    "the mint of {cap} struck its first coins, and the markets of {realm} rang with them."],
    head: "FIRST COINS STRUCK AT {CAP}" },
  { key: "mathematics", tree: "tech", type: /_MATHEMATICS$/, name: "Mathematics", tell: [
    "the scholars of {cap} measured the circle of the earth by the length of a shadow.",
    "geometers at {cap} set down the proofs on which all later learning would stand."],
    head: "SCHOLARS OF {CAP} MEASURE THE EARTH" },
  { key: "codeOfLaws", tree: "civic", type: /_CODE_OF_LAWS$/, name: "Code of Laws", tell: [
    "the laws of {realm} were carved in stone and set up in {cap} for all to read.",
    "a code of laws was proclaimed at {cap}, one law for great and small alike."],
    head: "LAWS OF THE REALM SET IN STONE AT {CAP}" },
  { key: "citizenship", tree: "civic", type: /_CITIZENSHIP$/, name: "Citizenship", tell: [
    "the people of {cap} gathered in assembly and cast their votes, citizens now and not subjects.",
    "citizenship was granted to the free people of {realm}, and the assembly at {cap} heard their voice."],
    head: "CITIZENS OF {CAP} MEET IN ASSEMBLY" },
  { key: "literacy", tree: "civic", type: /_LITERACY$/, built: /^BUILDING_LIBRARY$/, name: "Literacy", tell: [
    "a great library was founded at {cap}, and scrolls from every known land were gathered there.",
    "the library of {cap} opened its doors, gathering the wisdom of the known world under one roof."],
    head: "GREAT LIBRARY FOUNDED AT {CAP}" },
  // Exploration
  { key: "cartography", tree: "tech", type: /_CARTOGRAPHY$/, name: "Cartography", tell: [
    "the chart-makers of {port} drew seas no one had sailed, and navigators set out beyond the edge of the known world.",
    "from {port}, ships sailed out past the last known headland: the age of discovery had begun."],
    head: "NAVIGATORS SAIL BEYOND THE KNOWN WORLD" },
  { key: "astronomy", tree: "tech", type: /_ASTRONOMY$/, built: /^BUILDING_OBSERVATORY$/, name: "Astronomy", tell: [
    "the astronomers of {cap} set the sun at the centre of the heavens, and the wisdom of the ancients was overturned.",
    "a new instrument at {cap} showed moons circling another world, and the heavens were never the same again."],
    head: "THE SUN AT THE CENTRE: ASTRONOMERS OF {CAP} OVERTURN THE ANCIENTS" },
  { key: "education", tree: "tech", type: /_EDUCATION$/, built: /^BUILDING_UNIVERSITY$/, name: "Education", tell: [
    "a university was founded at {cap}, and scholars came from far and wide to dispute there.",
    "the first university of {realm} received its charter at {cap}."],
    head: "UNIVERSITY FOUNDED AT {CAP}" },
  { key: "gunpowder", tree: "tech", type: /_GUNPOWDER$/, name: "Gunpowder", tell: [
    "gunpowder thundered for the first time from the walls of {cap}, and the age of the armoured knight drew to its close.",
    "the first great guns were cast for {realm}; no wall would be safe again."],
    head: "GREAT GUNS THUNDER AT {CAP}" },
  { key: "sovereignty", tree: "civic", type: /_SOVEREIGNTY$/, name: "Sovereignty", tell: [
    "at {cap} the great lords compelled the crown to seal a charter of their liberties: from that day even the sovereign stood beneath the law.",
    "a great charter was sealed at {cap}, and no free subject of {realm} could be seized but by the lawful judgement of their peers."],
    head: "GREAT CHARTER SEALED AT {CAP}" },
  { key: "reformation", tree: "civic", type: /_REFORMATION$/, name: "Reformation", tell: [
    "a reformer nailed his theses to a church door in {cap}, and the faith of the age was broken in two.",
    "printed tracts poured from the presses of {cap}, and a reformation swept the churches of {realm}."],
    head: "REFORMATION! THESES POSTED AT {CAP}" },
  // Modern
  { key: "steamEngine", tree: "tech", type: /_STEAM_ENGINE$/, built: /^BUILDING_FACTORY$/, name: "Steam Engine", tell: [
    "the first steam engine was set to work at {cap}, and the industrial age began.",
    "engines of iron and steam began to turn in the mills of {cap}; the world would never again move at walking pace."],
    head: "STEAM ENGINE AT WORK IN {CAP}" },
  { key: "electricity", tree: "tech", type: /_ELECTRICITY$/, name: "Electricity", tell: [
    "electric light shone for the first time in the streets of {cap}.",
    "the lamps of {cap} were lit by electricity, and the night retreated."],
    head: "ELECTRIC LIGHT IN THE STREETS OF {CAP}" },
  { key: "radio", tree: "tech", type: /_RADIO$/, built: /^BUILDING_RADIO_STATION$/, name: "Radio", tell: [
    "the first wireless message crossed the sea from {port}, and news began to travel at the speed of light.",
    "a voice carried by radio was heard across {realm} for the first time."],
    head: "WIRELESS MESSAGE CROSSES THE SEA" },
  { key: "flight", tree: "tech", type: /_FLIGHT$/, built: /^BUILDING_(AERODROME|AIRPORT)$/, name: "Flight", tell: [
    "a flying machine rose over the fields near {cap} and stayed aloft: people had taken to the air.",
    "aviators of {realm} flew the first powered aeroplane near {cap}."],
    head: "MAN FLIES! AEROPLANE ALOFT NEAR {CAP}" },
  { key: "rocketry", tree: "tech", type: /_ROCKETRY$/, built: /^BUILDING_LAUNCH_PAD$/, name: "Rocketry", tell: [
    "a rocket climbed from {realm} beyond the sky, and the race for space began.",
    "engineers of {realm} launched a rocket to the very edge of space."],
    head: "ROCKET REACHES THE EDGE OF SPACE" },
  { key: "politicalTheory", tree: "civic", type: /_POLITICAL_THEORY$/, name: "Political Theory", tell: [
    "philosophers at {cap} declared the rights of man and of the citizen, and the old order trembled.",
    "a declaration of the rights of the people was read aloud in {cap}: all are born free and equal in rights."],
    head: "RIGHTS OF MAN DECLARED AT {CAP}" },
  { key: "naturalHistory", tree: "civic", type: /_NATURAL_HISTORY$/, name: "Natural History", tell: [
    "a naturalist came home to {cap} from a long voyage with a theory of the origin of species.",
    "the museum of {cap} opened its halls, and fossils told a history older than any chronicle."],
    head: "ON THE ORIGIN OF SPECIES: NATURALIST'S THEORY STIRS {CAP}" },
  { key: "nationalism", tree: "civic", type: /_NATIONALISM$/, name: "Nationalism", tell: [
    "crowds filled the squares of {cap} singing a new anthem: the people of {realm} had become a nation.",
    "flags and anthems stirred the people of {realm}, and a springtime of nations began."],
    head: "A NATION RISES: CROWDS SING IN {CAP}" },
  { key: "capitalism", tree: "civic", type: /_CAPITALISM$/, built: /^BUILDING_STOCK_EXCHANGE$/, name: "Capitalism", tell: [
    "a stock exchange opened its doors in {cap}, and shares in great companies changed hands.",
    "the bourse of {cap} was founded, and the wealth of {realm} began to flow through markets of paper."],
    head: "STOCK EXCHANGE OPENS IN {CAP}" },
  { key: "democracy", tree: "civic", type: /_DEMOCRACY$/, name: "Democracy", tell: [
    "the vote was extended to all the people of {realm}, and the government answered to the many."],
    head: "THE VOTE FOR ALL" },
  { key: "communism", tree: "civic", type: /_COMMUNISM$/, name: "Communism", tell: [
    "revolutionaries in {cap} proclaimed a workers' state, and the red flag flew over the palace."],
    head: "WORKERS' STATE PROCLAIMED IN {CAP}" },
  { key: "fascism", tree: "civic", type: /_FASCISM$/, name: "Fascism", tell: [
    "a single party took hold of the state in {cap}, and columns marched beneath its banners."],
    head: "ONE PARTY TAKES THE STATE" },
];
const MILESTONE_BY_KEY = new Map(MILESTONES.map((m) => [m.key, m]));
// What a famous quarter (named by Named Regions) was famous for.
const QUARTER_FAME = { science: "learning", culture: "arts", gold: "trade and wealth", production: "industry",
  food: "markets", happiness: "pleasures", influence: "embassies and statecraft" };

// This age's tree nodes for each milestone (looked up once per session).
let milestoneRows = null;
function milestoneNodes() {
  if (milestoneRows) return milestoneRows;
  milestoneRows = new Map();
  const table = safe("tree nodes", () => GameInfo.ProgressionTreeNodes, null);
  if (!table) { log("Milestones: the game's tree nodes can't be read"); return milestoneRows; }
  for (const row of table) {
    const type = String(row.ProgressionTreeNodeType ?? "");
    const tree = `${type} ${row.ProgressionTree ?? ""}`;
    const name = compose(row.Name).toLowerCase();
    for (const m of MILESTONES) {
      // A tech never matches a civic milestone, nor a civic a tech one.
      if (m.tree === "tech" ? /CIVIC|CULTURE/i.test(tree) : /TECH/i.test(tree)) continue;
      if (m.type.test(type) || name === m.name.toLowerCase()) {
        if (!milestoneRows.has(m.key)) milestoneRows.set(m.key, []);
        milestoneRows.get(m.key).push(row);
      }
    }
  }
  log(`Milestones: ${milestoneRows.size} of this age's great moments found in the trees (${[...milestoneRows.keys()].join(", ") || "none"})`);
  return milestoneRows;
}

// Whether a player has unlocked a tree node: true, false, or null when the
// game doesn't say.
let nodeProbeLogged = false;
function nodeDone(pid, row, tree) {
  const id = row.$hash ?? row.ProgressionTreeNodeType;
  // VERIFY: Game.ProgressionTrees.getNode(player, node).depthUnlocked, else the
  // player's Techs / Culture isNodeUnlocked().
  const viaTree = safe("tree node", () => {
    const n = Game.ProgressionTrees?.getNode?.(pid, id);
    if (!n) return null;
    if (typeof n.depthUnlocked === "number") return n.depthUnlocked > 0;
    const S = typeof ProgressionTreeNodeState !== "undefined" ? ProgressionTreeNodeState : null;
    if (S && n.state !== undefined) return n.state === S.NODE_STATE_RESEARCHED || n.state === S.NODE_STATE_FULLY_UNLOCKED;
    return null;
  }, null);
  if (viaTree !== null) { if (!nodeProbeLogged) { nodeProbeLogged = true; log("Milestones: reading progress with Game.ProgressionTrees.getNode"); } return viaTree; }
  const viaPlayer = safe("node unlocked", () => {
    const p = Players.get(pid);
    const holder = tree === "tech" ? p?.Techs : p?.Culture;
    const v = holder?.isNodeUnlocked?.(id);
    return typeof v === "boolean" ? v : null;
  }, null);
  if (viaPlayer !== null && !nodeProbeLogged) { nodeProbeLogged = true; log("Milestones: reading progress with isNodeUnlocked"); }
  return viaPlayer;
}

// Whether you're the first of the peoples you know to reach it: true, false,
// or null when that can't be told (or you know no one yet).
function firstAmongKnown(m, rows) {
  let asked = 0;
  for (const p of majorPlayers()) {
    if (p.id === me() || !knownCiv(p.id)) continue;
    const r = rows.map((row) => nodeDone(p.id, row, m.tree));
    if (r.some((v) => v === true)) return false;
    if (r.every((v) => v === null)) return null;
    asked++;
  }
  return asked ? true : null;
}

function capitalName() {
  const cities = safe("cities", () => Players.get(me()).Cities.getCities(), []);
  const cap = cities.find((c) => c.isCapital) ?? cities[0];
  return cap ? cityName(cap) : null;
}
// The capital if it's on the coast, else the first settlement that is.
function portName() {
  const player = Players.get(me());
  const cities = safe("cities", () => player.Cities.getCities(), []);
  const coastal = (c) => geography(player, c.location).coastal;
  const port = cities.find((c) => c.isCapital && coastal(c)) ?? cities.find(coastal);
  return port ? cityName(port) : capitalName();
}

// Each turn: any milestone newly reached becomes an entry. The first look in a
// game (or the first after this was added) only notes what's already done.
// Which buildings the game has, by type: a milestone waits on one only if it exists.
let buildingTypes = null;
function gateOf(m) {
  if (!m.built) return null;
  buildingTypes ??= safe("building types", () => { const out = []; for (const row of GameInfo.Constructibles) out.push(String(row.ConstructibleType)); return out; }, []);
  const ok = buildingTypes.some((t) => m.built.test(t));
  if (!ok && !gateOf.told?.has(m.key)) { (gateOf.told ??= new Set()).add(m.key); log(`Milestone ${m.key}: no building ${m.built} in this game, told on discovery`); }
  return ok ? m.built : null;
}
// The first of our cities where a building of the type stands, finished.
function cityWithBuilding(re) {
  return safe("built", () => {
    for (const city of Players.get(me()).Cities.getCities()) {
      for (const id of city.Constructibles?.getIds?.() ?? []) {
        const c = Constructibles.getByComponentID(id);
        if (!c || c.complete === false) continue;
        if (re.test(String(GameInfo.Constructibles.lookup(c.type)?.ConstructibleType ?? ""))) return cityName(city);
      }
    }
    return null;
  }, null);
}
function checkMilestones(silent) {
  if (!SETTINGS.milestones) return;
  const rows = milestoneNodes();
  if (!rows.size) return;
  const firstLook = !Array.isArray(state.milestones);
  if (firstLook) state.milestones = [];
  for (const m of MILESTONES) {
    const list = rows.get(m.key);
    if (!list || state.milestones.includes(m.key)) continue;
    if (!list.some((row) => nodeDone(me(), row, m.tree) === true)) continue;
    // A university founded wants a university: wait for the first to stand.
    const gate = gateOf(m), at = gate ? cityWithBuilding(gate) : null;
    if (gate && !at) continue;
    state.milestones.push(m.key);
    if (silent || firstLook) continue;
    const first = safe("first", () => firstAmongKnown(m, list), null);
    add("milestone", { key: m.key, node: compose(list[0].Name) || m.name, cap: at ?? capitalName(), port: portName(),
      realm: state.title ?? null, leader: civInfo(me()).leader || null, ...(first !== null ? { first } : {}) });
  }
}

// The milestone told as its moment ("scribes in Lutetia pressed the first
// written words into clay..."), the same way each time for the same entry.
function milestoneText(e) {
  const m = MILESTONE_BY_KEY.get(e.key);
  if (!m) return `${e.node ?? "a great advance"} was mastered.`;
  const realm = e.realm ? mid(e.realm) : "the realm";
  let h = 0;
  for (const ch of `${e.key}|${e.k ?? e.turn ?? 0}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const tell = m.tell[h % m.tell.length]
    .replace(/\{cap\}/g, e.cap ?? "the capital").replace(/\{port\}/g, e.port ?? e.cap ?? "the capital")
    .replace(/\{realm\}/g, realm).replace(/\{leader\}/g, e.leader ?? "the ruler");
  return tell + (e.first === true ? " No other people in the known world had yet done so." : "");
}
function milestoneHeadline(e) {
  const m = MILESTONE_BY_KEY.get(e.key);
  const head = (m?.head ?? `${e.node ?? "A GREAT ADVANCE"}`).replace(/\{CAP\}/g, String(e.cap ?? "THE CAPITAL").toUpperCase());
  return (e.first === true ? "FIRST IN THE WORLD: " : "") + head.toUpperCase();
}

// ------------------------------------------------------------- Map replay
// Each turn, every tile YOU have discovered is checked for terrain and owner.
// Only changes are stored, as frames:
//   { t: turn, d: date, a: age, e: number of chronicle entries so far,
//     c: [tileIndex, terrainCode, ownerIndex, ...],   // tile changes
//     s: [[tileIndex, ownerIndex, name], ...] }       // settlements (-1 = gone)
// Terrain codes (TERRAIN below): 0 undiscovered; 1 water, 2 land, 3 hills and
// 4 mountains are the broad kinds older versions recorded (still drawn for
// those records); 5 and up are the terrain in detail. In map.terrain each
// tile is one character, String.fromCharCode(48 + code).
// Owner index points into map.players; -1 = unowned.

const MAP_SETTINGS = {
  enabled: true,
  maxBytes: 900000,   // packed storage per game (about five times that of history); older map turns are merged beyond this…
  compactGain: 20000, // …but only while each merge saves at least this much
  keepGames: 6,       // the most recently played games whose chronicles are kept…
  flipY: true,        // VERIFY: draw row 0 at the bottom (south). Flip if the map looks upside down.
  territoryTint: 0.3, // how strongly owned tiles are washed in the owner's colour (0 to 1); the terrain shows through
  borders: true,      // a line in the owner's colour round each realm's territory
  legend: true,       // a key to the terrain colours under the map
  voyages: true,      // great voyages' courses dotted across the sea
  // Names drawn on the replay map, most important first (any other kind is
  // left to the game map). Remove a kind to leave it out.
  labelKinds: ["ocean", "continent", "sea", "custom", "range", "desert", "forest", "island"],
};
const PALETTE = ["#d1495b", "#3c8dbc", "#edae49", "#66a182", "#8d6cab", "#e07a5f", "#2ec4b6",
                 "#f4a3c0", "#9c6644", "#7b9e3e", "#5e60ce", "#c9a227", "#4d908e", "#bc4749"];

function mapSize() {
  // VERIFY: grid size calls.
  return safe("grid", () => ({ w: GameplayMap.getGridWidth(), h: GameplayMap.getGridHeight() }), null);
}

let revealWarned = false;
function isRevealed(pid, x, y) {
  // VERIFY: which call reports tiles the player has discovered.
  try {
    if (typeof GameplayMap.isPlotRevealed === "function") return !!GameplayMap.isPlotRevealed(pid, x, y);
    if (typeof GameplayMap.getRevealedState === "function") {
      const r = GameplayMap.getRevealedState(pid, x, y);
      const hidden = typeof RevealedStates !== "undefined" ? RevealedStates.HIDDEN : 0;
      return r !== hidden;
    }
    const vis = Players.get(pid)?.Visibility;
    if (typeof vis?.isRevealed === "function") return !!vis.isRevealed(x, y);
  } catch (e) { /* fall through */ }
  if (!revealWarned) { revealWarned = true; log("No discovered-tiles call found; map replay is off"); }
  return null; // unknown: don't record anything rather than reveal the whole map
}

// code: [colour on the replay map, broad kind (1 water, 2 land, 3 hills,
// 4 mountains), name in the legend (none: not listed)]
const TERRAIN = {
  1: ["#1d3c5a", 1], 2: ["#b9a77f", 2], 3: ["#9c8a63", 3], 4: ["#7a7a7a", 4],
  5: ["#1b3a57", 1, "Ocean"], 6: ["#2f6688", 1, "Coast"], 7: ["#3f7fa3", 1, "Lake"], 8: ["#3f7fa3", 1], 9: ["#d6e4ec", 1, "Ice"],
  10: ["#7d9850", 2, "Grassland"], 11: ["#b0a061", 2, "Plains"], 12: ["#d6c088", 2, "Desert"], 13: ["#97a08a", 2, "Tundra"],
  14: ["#e4e8ec", 2, "Snow"], 15: ["#5c8a3c", 2, "Tropical"], 16: ["#4b6b37", 2, "Forest"], 17: ["#47624f", 2, "Taiga"],
  18: ["#2e5b2a", 2, "Rainforest"], 19: ["#5d7a5a", 2, "Wetland"],
  20: ["#6a8343", 3], 21: ["#978951", 3], 22: ["#bea970", 3], 23: ["#828a76", 3], 24: ["#cbd0d6", 3], 25: ["#4d7532", 3],
  26: ["#3f5d2e", 3], 27: ["#3d5545", 3], 28: ["#275023", 3],
  29: ["#7a7672", 4, "Mountains"],
};
const encT = (code) => String.fromCharCode(48 + code);
const decT = (ch) => (ch ? ch.charCodeAt(0) - 48 : 0);
const broadOf = (code) => (code > 0 && code <= 4 ? code : TERRAIN[code]?.[1] ?? 2);
// Flat land by biome (the same on hills is 10 higher).
const BIOME_CODE = [[/TROPIC/, 15], [/DESERT/, 12], [/TUNDRA/, 13], [/SNOW|ARCTIC|POLAR|ICE/, 14], [/PLAIN/, 11], [/GRASS/, 10]];
// Woods and wetland, flat and (except wetland) on hills.
const COVER_CODE = [[/RAINFOREST|JUNGLE/, 18, 28], [/TAIGA/, 17, 27], [/MANGROVE|MARSH|BOG|SWAMP|WETLAND/, 19, 19], [/FOREST|WOOD/, 16, 26]];

function terrainCode(x, y) {
  // VERIFY: the terrain, biome and feature names (TERRAIN_COAST, BIOME_TUNDRA,
  // FEATURE_TAIGA...). Anything not recognised falls back to the broad kinds.
  const t = safe("terrain", () => GameInfo.Terrains.lookup(GameplayMap.getTerrainType(x, y))?.TerrainType ?? "", "");
  const f = safe("feature", () => {
    const ft = GameplayMap.getFeatureType(x, y);
    return ft >= 0 ? (GameInfo.Features.lookup(ft)?.FeatureType ?? "") : "";
  }, "");
  if (/RIVER/.test(t)) return 8;   // a navigable river
  if (safe("water", () => GameplayMap.isWater(x, y), false)) {
    if (/ICE/.test(f)) return 9;
    if (/LAKE/.test(t) || (typeof GameplayMap.isLake === "function" && safe("lake", () => GameplayMap.isLake(x, y), false))) return 7;
    if (/OCEAN|DEEP/.test(t)) return 5;
    if (/COAST|SHALLOW/.test(t)) return 6;
    return 1;
  }
  if (/MOUNTAIN/.test(t)) return 29;
  const hills = /HILL|ROUGH/.test(t);
  const cover = COVER_CODE.find(([re]) => re.test(f));
  if (cover) return hills ? cover[2] : cover[1];
  const b = safe("biome", () => GameInfo.Biomes.lookup(GameplayMap.getBiomeType(x, y))?.BiomeType ?? "", "");
  const biome = BIOME_CODE.find(([re]) => re.test(b));
  if (biome) return hills ? biome[1] + 10 : biome[1];
  return hills ? 3 : 2;
}

// A map recorded before terrain was kept in detail: look again at every tile
// already discovered, and give the whole replay, from its first turn, the
// detailed terrain (terrain hardly ever changes), so earlier turns don't keep
// the old plain colours.
function upgradeTerrain(m) {
  const chars = m.terrain.split("");
  const fine = new Map();
  for (let idx = 0; idx < chars.length; idx++) {
    const old = decT(chars[idx]);
    if (!old || old > 4) continue;
    const code = terrainCode(idx % m.w, Math.floor(idx / m.w));
    if (code > 4 && broadOf(code) === old) { fine.set(idx, code); chars[idx] = encT(code); }
  }
  for (const f of m.frames) for (let j = 0; j < f.c.length; j += 3) {
    const code = fine.get(f.c[j]);
    if (code !== undefined && broadOf(code) === f.c[j + 1]) f.c[j + 1] = code;
  }
  m.terrain = chars.join("");
  m.detail = 1;
  log(`Map replay: terrain now recorded in detail (${fine.size} tiles already discovered updated)`);
}

function tileOwner(x, y) {
  // VERIFY: owner of a tile, -1 when unowned.
  const o = safe("getOwner", () => GameplayMap.getOwner(x, y), -1);
  return typeof o === "number" ? o : -1;
}

function playerColor(pid, fallbackIndex) {
  // VERIFY: the player's banner colour.
  // Called as methods of UI.Player: taken off it, the game refuses ("Illegal invocation").
  const ui = typeof UI !== "undefined" ? UI.Player : null;
  const tryCall = (name) => safe("color", () => (typeof ui?.[name] === "function" ? ui[name](pid) : null), null);
  const c = tryCall("getPrimaryColorValueAsHex") ?? tryCall("getPrimaryColorValueAsString");
  return typeof c === "string" && c ? c : PALETTE[fallbackIndex % PALETTE.length];
}

const refreshed = new Set(); // players whose name/colour were updated this pass

function playerIndex(pid) {
  const m = state.map;
  let i = m.players.findIndex((p) => p.id === pid);
  if (i >= 0) {
    // Civs change at Age transitions: keep the current name and colour.
    if (!refreshed.has(pid)) {
      refreshed.add(pid);
      const civ = mapCivInfo(pid);
      Object.assign(m.players[i], { name: civ.name, adj: civ.adj, color: playerColor(pid, i) });
      noteAgeName(m.players[i], civ);
    }
    return i;
  }
  refreshed.add(pid);
  const civ = mapCivInfo(pid);
  i = m.players.length;
  m.players.push({ id: pid, name: civ.name, adj: civ.adj, color: playerColor(pid, i), me: pid === me() });
  noteAgeName(m.players[i], civ);
  return i;
}
// A player's name for the map's key: an independent people or city-state by
// its own name or its settlement's (the game calls them all "Villages").
function mapCivInfo(pid) {
  const civ = civInfo(pid);
  const p = safe("player", () => Players.get(pid), null);
  if (!p || p.isMajor !== false) return civ;
  const party = partyInfo(pid, null);
  return party?.name && party.name !== "an independent people" ? { ...civ, name: party.name, adj: party.adj ?? party.name } : civ;
}
// Each civ's name in each age (Spain in Antiquity, Mexico in the Modern age),
// so the reader names the land as it was called then.
function noteAgeName(p, civ) {
  const age = safe("age", () => ageNow().name, null);
  if (!age || !civ?.name) return;
  (p.ages ??= {})[age] = { name: civ.name, adj: civ.adj };
}

// A river through a tile: "1", "2" for a navigable one, "0" none.
function riverAt(x, y) {
  return safe("river", () => {
    if (typeof GameplayMap.getRiverType === "function" && typeof RiverTypes !== "undefined") {
      const t = GameplayMap.getRiverType(x, y);
      if (t === undefined || t === null || t === RiverTypes.NO_RIVER || t === -1) return "0";
      return t === RiverTypes.RIVER_NAVIGABLE ? "2" : "1";
    }
    return typeof GameplayMap.isRiver === "function" && GameplayMap.isRiver(x, y) ? "1" : "0";
  }, "0");
}
const urbanClass = new Map();   // constructible type -> its ConstructibleClass
function urbanTiles(m, terrain) {
  const out = new Set();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const city of safe("cities", () => p.Cities.getCities(), [])) {
      const at = city.location;
      if (at && terrain[at.y * m.w + at.x] !== "0") out.add(at.y * m.w + at.x);
      for (const id of safe("constructibles", () => city.Constructibles?.getIds?.() ?? [], [])) {
        const con = safe("constructible", () => Constructibles.getByComponentID(id), null);
        if (!con || con.complete === false || !con.location || !(con.location.x >= 0)) continue;
        if (!urbanClass.has(con.type)) urbanClass.set(con.type, safe("con class", () => GameInfo.Constructibles.lookup(con.type)?.ConstructibleClass ?? "", ""));
        if (!/BUILDING|WONDER/.test(urbanClass.get(con.type))) continue;
        const idx = con.location.y * m.w + con.location.x;
        if (terrain[idx] !== "0") out.add(idx);
      }
    }
  }
  return out;
}
// An independent people's village: the game keeps it as an improvement on a
// tile of its land, not as a city, so it isn't among the player's cities until
// it becomes a city-state. (VERIFY: MapConstructibles.getConstructibles and the
// village's type name; the first pass logs what it finds, see villageLog.)
const villageType = new Map();   // constructible type -> its ConstructibleType
const villageAt = new Map();     // player id -> its village's tile, while it stands
let villageLogged = false;
function constructibleTypesAt(x, y) {
  const out = [];
  for (const id of safe("tile constructibles", () => MapConstructibles.getConstructibles(x, y) ?? [], [])) {
    const con = safe("constructible", () => Constructibles.getByComponentID(id), null);
    if (!con) continue;
    if (!villageType.has(con.type)) villageType.set(con.type, safe("con type", () => String(GameInfo.Constructibles.lookup(con.type)?.ConstructibleType ?? ""), ""));
    out.push(villageType.get(con.type));
  }
  return out;
}
const isVillageType = (t) => /VILLAGE|ENCAMPMENT|INDEPENDENT/i.test(t);
function findVillage(pid, tiles, w) {
  const known = villageAt.get(pid);
  if (known !== undefined && tiles.includes(known)) return known;
  for (const idx of tiles) {
    if (constructibleTypesAt(idx % w, Math.floor(idx / w)).some(isVillageType)) { villageAt.set(pid, idx); return idx; }
  }
  villageAt.delete(pid);
  return null;
}

function recordMap() {
  if (!MAP_SETTINGS.enabled) return;
  if (!state.map) {
    const size = mapSize();
    if (!size?.w || !size?.h) return;
    state.map = { w: size.w, h: size.h, flipY: MAP_SETTINGS.flipY, terrain: "0".repeat(size.w * size.h),
                  owner: new Array(size.w * size.h).fill(-1), players: [], cities: {}, frames: [], detail: 1 };
  }
  const m = state.map;
  if (!m.detail) safe("terrain detail", () => upgradeTerrain(m), null);
  const turn = turnNow(), ageName = ageNow().name;
  const last = m.frames[m.frames.length - 1];

  const myId = me();
  refreshed.clear();
  const terrain = m.terrain.split("");
  const c = [];
  let owned = 0;
  const recheck = !last || Math.abs(tickNow() - (m.checkedAt ?? -1e9)) >= 10;
  // Rivers, which don't change: seen once, as each tile is discovered (and
  // for every tile already discovered, the first time).
  if (!m.river || m.river.length !== m.w * m.h) {
    const r = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) r.push(terrain[y * m.w + x] !== "0" ? riverAt(x, y) : "0");
    m.river = r.join("");
  }
  let river = null;
  const landOf = new Map();   // others' tiles by player, for the independents' villages
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const idx = y * m.w + x;
      const known = terrain[idx] !== "0";
      // A tile stays discovered, so only ask about the ones not yet seen.
      const rev = known ? true : isRevealed(myId, x, y);
      if (rev === null) return;   // no reveal API: record nothing
      if (!rev) continue;
      // Terrain seldom changes: re-read it for known tiles only now and then.
      const t = known && !recheck ? decT(terrain[idx]) : terrainCode(x, y);
      const ownerId = tileOwner(x, y);
      if (ownerId === myId) owned++;
      else if (ownerId >= 0) (landOf.get(ownerId) ?? landOf.set(ownerId, []).get(ownerId)).push(idx);
      const o = ownerId >= 0 ? playerIndex(ownerId) : -1;
      if (terrain[idx] === "0") {
        safe("discovery", () => discovered(x, y, !last), null);
        (river ??= m.river.split(""))[idx] = riverAt(x, y);
      }
      if (terrain[idx] !== encT(t) || m.owner[idx] !== o) {
        c.push(idx, t, o);
        terrain[idx] = encT(t);
        m.owner[idx] = o;
      }
    }
  }
  m.terrain = terrain.join("");
  if (river) m.river = river.join("");
  if (recheck) m.checkedAt = tickNow();

  // Settlements on discovered tiles
  const s = [];
  const seen = new Set();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const city of safe("cities", () => p.Cities.getCities(), [])) {
      const { x, y } = city.location;
      const idx = y * m.w + x;
      if (terrain[idx] === "0") continue; // not discovered
      seen.add(String(idx));
      const o = playerIndex(p.id), name = cityName(city);
      // What it is, for the Reader's icons: 0 a town, 1 a city, 2 a capital,
      // 3 a city-state's. (VERIFY: city.isTown; unknown counts as a city.)
      const kind = p.isMajor === false ? 3 : city.isCapital ? 2 : city.isTown === true ? 0 : 1;
      const prev = m.cities[idx];
      if (!prev || prev[0] !== o || prev[1] !== name || prev[2] !== kind) { s.push([idx, o, name, kind]); m.cities[idx] = [o, name, kind]; }
    }
  }
  // Independent peoples' villages (4), on land we've seen: a people with no
  // city of its own yet, until it becomes a city-state or is dispersed.
  const villages = safe("villages", () => {
    const found = [], missed = new Set();
    let unfound = 0;
    for (const [pid, tiles] of landOf) {
      const p = Players.get(pid);
      if (!p || p.isMajor !== false || safe("cities", () => p.Cities.getCities().length, 0) > 0) continue;
      const idx = findVillage(pid, tiles, m.w);
      if (idx === null) { unfound++; if (!villageLogged) for (const t of tiles) for (const ty of constructibleTypesAt(t % m.w, Math.floor(t / m.w))) missed.add(ty); continue; }
      found.push([idx, pid]);
    }
    if (!villageLogged && (found.length || unfound)) {
      villageLogged = true;
      log(`Villages: ${found.length} independent village${found.length === 1 ? "" : "s"} found${unfound ? `; ${unfound} independent${unfound === 1 ? "" : "s"} without one, their land holding: ${[...missed].join(", ") || "nothing built"}` : ""}`);
    }
    return found;
  }, []);
  for (const [idx, pid] of villages) {
    if (seen.has(String(idx))) continue;
    seen.add(String(idx));
    const o = playerIndex(pid), named = mapCivInfo(pid).name;
    const name = named && named !== "an independent people" && !/^Villages?$/.test(named) ? named : "";
    const prev = m.cities[idx];
    if (!prev || prev[0] !== o || prev[1] !== name || prev[2] !== 4) { s.push([idx, o, name, 4]); m.cities[idx] = [o, name, 4]; }
  }
  for (const idx of Object.keys(m.cities)) {
    if (!seen.has(idx)) { s.push([Number(idx), -1, ""]); delete m.cities[idx]; }
  }
  // Built-up tiles, for the Reader's urban sprawl: each settlement's centre
  // and every discovered tile with a finished building or wonder (as Named
  // Regions finds its quarters); farms and other rural tiles don't count.
  // Changes only: [tile, 1] built up, [tile, 0] no longer.
  const u = [];
  const urban = safe("urban tiles", () => urbanTiles(m, terrain), null);
  if (urban) {
    m.urban ??= {};
    for (const idx of urban) if (!m.urban[idx]) { m.urban[idx] = 1; u.push(idx, 1); }
    for (const idx of Object.keys(m.urban)) if (!urban.has(Number(idx))) { delete m.urban[idx]; u.push(Number(idx), 0); }
  }

  if (c.length || s.length || u.length || !last) {
    m.frames.push({ t: turn, k: tickNow(), d: dateNow(), a: ageName, e: state.entries.length, c, s, ...(u.length ? { u } : {}) });
  }
  recordStats(owned);
}

// --------------------------------------------------------------- Statistics
// One small record a turn: settlements, territory (tiles) and population, for
// the Statistics chart. Thinned out over very long games to stay small.
function recordStats(owned) {
  const player = Players.get(me());
  const cities = safe("cities", () => player.Cities.getCities(), []);
  // VERIFY: a settlement's population.
  const pop = cities.reduce((sum, c) => sum + (safe("population", () => Number(c.population) || 0, 0)), 0);
  const rec = { t: turnNow(), k: tickNow(), d: dateNow(), s: cities.length, l: owned, p: pop };
  // Every other major civ's settlements and population, for the reader's
  // comparison chart: { id: [settlements, population] }.
  const r = {};
  for (const other of majorPlayers()) {
    if (other.id === me()) continue;
    const cs = safe("their cities", () => other.Cities.getCities(), []);
    r[other.id] = [cs.length, cs.reduce((sum, c) => sum + (safe("population", () => Number(c.population) || 0, 0)), 0)];
  }
  if (Object.keys(r).length) rec.r = r;
  state.stats ??= [];
  const last = state.stats[state.stats.length - 1];
  if (last && tickOf(last) === rec.k) state.stats[state.stats.length - 1] = rec; else state.stats.push(rec);
  if (state.stats.length > 6000) {   // a turn each; thinned only far beyond any game
    const half = Math.floor(state.stats.length / 2);
    state.stats = [...state.stats.slice(0, half).filter((_, i) => i % 2 === 0), ...state.stats.slice(half)];
  }
}

function renderStats() {
  const st = state.stats ?? [];
  if (st.length < 2) {
    list.appendChild(el("div", { opacity: "0.7" }, "The chart fills in as turns pass; come back in a turn or two."));
    return;
  }
  let canvas = null;
  try {
    canvas = document.createElement("canvas");
    list.appendChild(canvas);
    const dpr = window.devicePixelRatio || 1;
    const w = list.clientWidth || 440, h = Math.min(420, (window.innerHeight || 1080) * 0.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    Object.assign(canvas.style, { width: `${Math.round(w)}px`, height: `${Math.round(h)}px`, display: "block", borderRadius: "0.3rem" });
    drawStats(canvas, st, dpr);
  } catch (e) {
    if (canvas?.parentElement) canvas.parentElement.removeChild(canvas);
    list.appendChild(el("div", { opacity: "0.8" }, "The game UI can't draw the chart here."));
    log("stats drawing failed", e?.message ?? e);
  }
  const first = st[0], lastS = st[st.length - 1];
  list.appendChild(el("div", { fontSize: "0.85rem", marginTop: "0.4rem", lineHeight: "1.4" },
    `From ${first.d} to ${lastS.d}: settlements ${first.s} → ${lastS.s}, territory ${first.l} → ${lastS.l} tiles` +
    (lastS.p ? `, population ${first.p} → ${lastS.p}.` : ".")));
}

// A chart in the manner of an old statistical atlas: three panels sharing a
// timeline, with wars shaded and the ages marked.
function drawStats(canvas, st, dpr) {
  const g = canvas.getContext("2d");
  const W2 = canvas.width, H2 = canvas.height, u = dpr;
  const ink = "#3a2812", paper = "#efe4c8";
  g.fillStyle = paper; g.fillRect(0, 0, W2, H2);
  const left = 44 * u, right = W2 - 12 * u, top = 26 * u, bottom = H2 - 22 * u;
  const t0 = st[0].t, t1 = st[st.length - 1].t || t0 + 1;
  const X = (t) => left + (right - left) * (t - t0) / Math.max(1, t1 - t0);
  g.fillStyle = ink; g.font = `${13 * u}px serif`; g.textAlign = "center";
  g.fillText(glyphSafe(`Chart of the Growth of ${realmName()}`, "serif"), (left + right) / 2, 16 * u);
  // Wars (yours) shaded across all panels.
  let open = null;
  for (const e of state.entries) {
    if (e.type === "war" && !e.other) open = e.turn;
    if (e.type === "peace" && !e.other && open !== null) { shade(open, e.turn); open = null; }
  }
  if (open !== null) shade(open, t1);
  function shade(a, b) {
    g.fillStyle = "rgba(139,46,30,0.13)";
    g.fillRect(X(Math.max(a, t0)), top, Math.max(1, X(Math.min(b, t1)) - X(Math.max(a, t0))), bottom - top);
  }
  // Ages.
  g.strokeStyle = "rgba(58,40,18,0.5)"; g.setLineDash?.([4 * u, 3 * u]); g.font = `${10 * u}px serif`; g.fillStyle = ink;
  for (const e of state.entries.filter((x) => x.type === "age" && x.turn > t0 && x.turn <= t1)) {
    g.beginPath(); g.moveTo(X(e.turn), top); g.lineTo(X(e.turn), bottom); g.stroke();
    g.textAlign = "left"; g.fillText(e.ageName, X(e.turn) + 3 * u, top + 10 * u);
  }
  g.setLineDash?.([]);
  // Three panels.
  const series = [
    { key: "l", label: "Territory", colour: "rgba(150,105,50,0.55)", fill: true },
    { key: "p", label: "Population", colour: "#8b2e1e" },
    { key: "s", label: "Settlements", colour: "#23466b", step: true },
  ].filter((s) => st.some((r) => r[s.key] > 0));
  const gap = 8 * u, ph = (bottom - top - gap * (series.length - 1)) / series.length;
  series.forEach((s, i) => {
    const y0 = top + i * (ph + gap), y1 = y0 + ph;
    const max = Math.max(1, ...st.map((r) => r[s.key] || 0));
    const Y = (v) => y1 - (ph - 4 * u) * (v / max);
    g.strokeStyle = "rgba(58,40,18,0.6)"; g.lineWidth = 1 * u;
    g.beginPath(); g.moveTo(left, y1); g.lineTo(right, y1); g.stroke();
    g.beginPath();
    st.forEach((r, k) => {
      const x = X(r.t), y = Y(r[s.key] || 0);
      if (!k) g.moveTo(x, y);
      else if (s.step) { g.lineTo(x, Y(st[k - 1][s.key] || 0)); g.lineTo(x, y); }
      else g.lineTo(x, y);
    });
    if (s.fill) { g.lineTo(X(st[st.length - 1].t), y1); g.lineTo(X(st[0].t), y1); g.closePath(); g.fillStyle = s.colour; g.fill(); }
    else { g.strokeStyle = s.colour; g.lineWidth = 2 * u; g.stroke(); }
    g.fillStyle = ink; g.font = `${10 * u}px serif`; g.textAlign = "right";
    g.fillText(String(max), left - 4 * u, y1 - ph + 10 * u);
    g.fillText("0", left - 4 * u, y1);
    g.textAlign = "left"; g.fillText(s.label, left + 4 * u, y0 + 11 * u);
  });
  g.textAlign = "left"; g.fillText(st[0].d, left, H2 - 6 * u);
  g.textAlign = "right"; g.fillText(st[st.length - 1].d, right, H2 - 6 * u);
}

// Merge pairs of the oldest frames (later one wins), halving their number.
function compactFrames() {
  const f = state.map?.frames;
  if (!f || f.length < 20) return false;
  const half = Math.floor((f.length - 10) / 2) * 2; // keep the latest 10+ untouched
  const merged = [];
  for (let i = 0; i < half; i += 2) {
    const a = f[i], b = f[i + 1];
    const tiles = new Map();
    for (const fr of [a, b]) for (let j = 0; j < fr.c.length; j += 3) tiles.set(fr.c[j], [fr.c[j + 1], fr.c[j + 2]]);
    const towns = new Map();
    for (const fr of [a, b]) for (const t of fr.s) towns.set(t[0], t);
    const built = new Map();
    for (const fr of [a, b]) for (let j = 0; j < (fr.u?.length ?? 0); j += 2) built.set(fr.u[j], fr.u[j + 1]);
    const u = [...built].flat();
    const out = { ...b, c: [...tiles].flatMap(([k, v]) => [k, ...v]), s: [...towns.values()] };
    if (u.length) out.u = u; else delete out.u;
    merged.push(out);
  }
  state.map.frames = [...merged, ...f.slice(half)];
  return true;
}

// Rebuild the map as it stood at frame k (the Book of Ages Reader does the same).
function mapAt(k) {
  const m = state.map;
  const terrain = new Uint8Array(m.w * m.h), owner = new Int16Array(m.w * m.h).fill(-1);
  const cities = new Map();
  for (let i = 0; i <= k && i < m.frames.length; i++) {
    const fr = m.frames[i];
    for (let j = 0; j < fr.c.length; j += 3) { terrain[fr.c[j]] = fr.c[j + 1]; owner[fr.c[j]] = fr.c[j + 2]; }
    for (const [idx, o, name] of fr.s) { if (o < 0) cities.delete(idx); else cities.set(idx, [o, name]); }
  }
  return { terrain, owner, cities };
}

const terrainFill = (code) => TERRAIN[code]?.[0] ?? TERRAIN[2][0];

// The part of the map worth showing: every tile discovered by the end of the
// recording, plus a one-tile margin. The world wraps east-west, so the
// horizontal extent starts just after the widest band of undiscovered columns.
let vbCache = null;
function viewBox() {
  const m = state.map;
  const ck = `${m.frames.length}|${m.frames[m.frames.length - 1]?.k}`;
  if (vbCache && vbCache.m === m && vbCache.ck === ck) return vbCache.v;
  const v = computeViewBox();
  vbCache = { m, ck, v };
  return v;
}
function computeViewBox() {
  const m = state.map;
  const { terrain } = mapAt(m.frames.length - 1);
  const cols = new Array(m.w).fill(false);
  let y0 = m.h, y1 = -1;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!terrain[y * m.w + x]) continue;
    cols[x] = true;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (y1 < 0) return { x0: 0, span: m.w, y0: 0, y1: m.h - 1 };
  let gapStart = 0, gapLen = 0;
  for (let x = 0; x < m.w; x++) {
    if (cols[x] || !cols[(x - 1 + m.w) % m.w]) continue; // only measure from the start of a gap
    let len = 0;
    while (len < m.w && !cols[(x + len) % m.w]) len++;
    if (len > gapLen) { gapLen = len; gapStart = x; }
  }
  let x0 = (gapStart + gapLen) % m.w, span = m.w - gapLen;
  if (span < m.w) { x0 = (x0 - 1 + m.w) % m.w; span = Math.min(m.w, span + 2); }
  return { x0, span, y0: Math.max(0, y0 - 1), y1: Math.min(m.h - 1, y1 + 1) };
}

// Width-to-height ratio of the drawn view, so the canvas can be sized to fit.
function viewAspect(v) {
  return ((v.span + 0.5) * Math.sqrt(3)) / ((v.y1 - v.y0 + 1) * 1.5 + 0.5);
}

// Zoom and pan for the replay map. The centre is kept in map terms: a column
// offset into the whole view and a map row.
let mapZoom = 1, mapCx = null, mapCy = null, mapLayout = null;
const ZOOM_MAX = 10;
function zoomedBox(base) {
  const m = state.map;
  const rowsAll = base.y1 - base.y0 + 1;
  if (mapZoom <= 1.001) { mapZoom = 1; mapCx = null; mapCy = null; return base; }
  const span = Math.max(6, Math.min(base.span, Math.round(base.span / mapZoom)));
  const rows = Math.max(4, Math.min(rowsAll, Math.round(rowsAll / mapZoom)));
  if (mapCx === null) mapCx = base.span / 2;
  if (mapCy === null) mapCy = (base.y0 + base.y1) / 2;
  mapCx = Math.max(span / 2, Math.min(base.span - span / 2, mapCx));
  mapCy = Math.max(base.y0 + (rows - 1) / 2, Math.min(base.y1 - (rows - 1) / 2, mapCy));
  const dx0 = Math.max(0, Math.min(base.span - span, Math.round(mapCx - span / 2)));
  const y0 = Math.max(base.y0, Math.min(base.y1 - rows + 1, Math.round(mapCy - (rows - 1) / 2)));
  return { x0: (base.x0 + dx0) % m.w, span, y0, y1: y0 + rows - 1 };
}
// Change the zoom, keeping the map point under (fx, fy) (fractions of the
// canvas) where it is; without a point, zoom about the centre.
function zoomMap(factor, fx, fy) {
  const L = mapLayout, m = state.map;
  const next = Math.max(1, Math.min(ZOOM_MAX, mapZoom * factor));
  if (!L || next === mapZoom) { mapZoom = next; return; }
  if (fx === undefined) { mapZoom = next; return; }
  const { v, base, r, hw, w, h } = L;
  const px = fx * w, py = fy * h;
  const rowIdx = (py / r - 1) / 1.5;
  const yPoint = m.flipY ? v.y1 - rowIdx : v.y0 + rowIdx;
  const colPoint = ((v.x0 - base.x0 + m.w) % m.w) + px / hw - 0.5;
  mapZoom = next;
  const rowsAll = base.y1 - base.y0 + 1;
  const span = Math.max(6, Math.min(base.span, Math.round(base.span / mapZoom)));
  const rows = Math.max(4, Math.min(rowsAll, Math.round(rowsAll / mapZoom)));
  mapCx = colPoint + (0.5 - fx) * span;
  mapCy = m.flipY ? yPoint + (fy - 0.5) * rows : yPoint - (fy - 0.5) * rows;
}
function resetMapZoom() { mapZoom = 1; mapCx = null; mapCy = null; }
// Move the zoomed view by a share of what's on screen (dir: -1/+1 across, up/down).
function stepPan(across, up) {
  const L = mapLayout;
  if (!L || mapZoom <= 1) return;
  const v = L.v, rows = v.y1 - v.y0 + 1;
  mapCx = (mapCx ?? L.base.span / 2) + across * Math.max(1, Math.round(v.span * 0.3));
  const dy = up * Math.max(1, Math.round(rows * 0.3));
  mapCy = (mapCy ?? (L.base.y0 + L.base.y1) / 2) + (state.map.flipY ? dy : -dy);
}

const VOYAGE_COLOUR = { ocean: "#f8f1e0", distant: "#f2d58a", landing: "#f0b77a", round: "#9fd3e8" };
// Crossings to the distant lands: ships' courses, and those who went ashore.
const CROSSING_COLOUR = { sail: "#e9dcbc", landing: "#efb27a" };
// The first ship out in the open ocean is drawn only if its course was a real
// one (an early version marked it the moment a ship left the coast).
const voyageDrawn = (v) => v.path?.length > 1 && (v.kind !== "ocean" || v.path.length >= 10);
function drawMap(canvas, k) {
  const m = state.map;
  const ctx = canvas.getContext("2d");
  const { terrain, owner, cities } = mapAt(k);
  const base = viewBox();
  const v = zoomedBox(base);
  const rows = v.y1 - v.y0 + 1;
  const r = Math.min(canvas.width / ((v.span + 0.5) * Math.sqrt(3)), canvas.height / (rows * 1.5 + 0.5));
  const hw = Math.sqrt(3) * r;
  mapLayout = { v, base, r, hw, w: canvas.width, h: canvas.height };
  // Canvas pixels per screen pixel, so lettering keeps its size on sharp screens.
  const u = Math.max(1, canvas.width / (parseFloat(canvas.style.width) || canvas.width));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const place = (x, y) => {
    const dx = (x - v.x0 + m.w) % m.w;
    if (dx >= v.span || y < v.y0 || y > v.y1) return null;
    const row = m.flipY ? v.y1 - y : y - v.y0;
    return [hw * (dx + 0.5 + (y & 1) * 0.5), r * (1 + row * 1.5)];
  };
  const hex = (cx, cy) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 30);
      ctx[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    ctx.closePath();
  };
  // Each tile in the colour of its terrain; owned land washed lightly in the
  // owner's colour, so the terrain still shows.
  const tint = Math.max(0, Math.min(1, MAP_SETTINGS.territoryTint ?? 0.3));
  const owned = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const idx = y * m.w + x;
    if (!terrain[idx]) continue;
    const at = place(x, y);
    if (!at) continue;
    hex(at[0], at[1]);
    ctx.fillStyle = terrainFill(terrain[idx]);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (owner[idx] >= 0) {
      if (tint > 0) {
        ctx.globalAlpha = tint;
        ctx.fillStyle = m.players[owner[idx]]?.color ?? "#fff";
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      owned.push([at[0], at[1], x, y, owner[idx]]);
    }
  }
  // Borders: each edge of an owned tile whose neighbour has another owner (or
  // none), drawn just inside the tile, so two realms' borders sit side by side.
  if (MAP_SETTINGS.borders !== false && owned.length) {
    const lw = Math.max(1.2 * u, r * 0.2);
    const ownerAt = (x, y) => (y < 0 || y >= m.h ? -1 : owner[y * m.w + ((x % m.w) + m.w) % m.w]);
    // Neighbours on the grid (odd rows sit half a tile to the right) and the
    // step to each on the canvas.
    const around = (x, y) => {
      const odd = y & 1, out = [[x + 1, y, hw, 0], [x - 1, y, -hw, 0]];
      for (const s of [-1, 1]) {
        const sy = (m.flipY ? -s : s) * 1.5 * r;
        out.push([x - 1 + odd, y + s, -hw / 2, sy], [x + odd, y + s, hw / 2, sy]);
      }
      return out;
    };
    const paths = new Map();   // owner -> edges
    for (const [cx, cy, x, y, o] of owned) {
      for (const [nx, ny, dx, dy] of around(x, y)) {
        if (ownerAt(nx, ny) === o) continue;
        const len = Math.hypot(dx, dy), k = 0.5 - lw / 2 / len;
        const mx = cx + dx * k, my = cy + dy * k;
        const px = -dy / len * r / 2, py = dx / len * r / 2;
        (paths.get(o) ?? paths.set(o, []).get(o)).push([mx - px, my - py, mx + px, my + py]);
      }
    }
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    for (const [o, edges] of paths) {
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of edges) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
      ctx.strokeStyle = m.players[o]?.color ?? "#fff";
      ctx.globalAlpha = 0.95;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Voyages made by this point in the replay: crossings to the distant lands
  // as thin dotted courses with an arrowhead where they arrived, and the
  // great voyages over them with a small ship where each made its mark (a
  // jump across the map's edge breaks the line).
  if (MAP_SETTINGS.voyages !== false && (state.voyages?.length || state.crossings?.length)) safe("voyages", () => {
    const upTo = m.frames[k] ? tickOf(m.frames[k]) : Infinity;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const strokesOf = (path) => {
      const pts = path.map((i) => [i % m.w, Math.floor(i / m.w)]);
      const strokes = [];
      let cur = [];
      for (let j = 0; j < pts.length; j++) {
        const at = place(pts[j][0], pts[j][1]);
        const jump = j > 0 && Math.abs(pts[j][0] - pts[j - 1][0]) > m.w / 2;
        if (!at || jump) { if (cur.length > 1) strokes.push(cur); cur = []; }
        if (at) cur.push(at);
      }
      if (cur.length > 1) strokes.push(cur);
      return strokes;
    };
    const drawCourse = (strokes, colour, wide, dash) => {
      for (const [width, col, d] of [[wide, "rgba(20,16,10,0.55)", []], [wide * 0.47, colour, dash]]) {
        ctx.lineWidth = width; ctx.strokeStyle = col; ctx.setLineDash?.(d);
        for (const line of strokes) { ctx.beginPath(); line.forEach(([x, y], j) => ctx[j ? "lineTo" : "moveTo"](x, y)); ctx.stroke(); }
      }
      ctx.setLineDash?.([]);
    };
    const arrows = [];
    for (const c of state.crossings ?? []) {
      if (tickOf(c) > upTo || !(c.path?.length > 1)) continue;
      const strokes = strokesOf(c.path);
      const colour = CROSSING_COLOUR[c.kind] ?? CROSSING_COLOUR.sail;
      drawCourse(strokes, colour, Math.max(2.2 * u, r * 0.22), [r * 0.32, r * 0.38]);
      const line = strokes[strokes.length - 1];
      if (line?.length > 1) arrows.push([line[line.length - 2], line[line.length - 1], colour]);
    }
    // Arrowheads over the courses (drawn after the great voyages, below).
    const drawArrows = () => {
      for (const [[x1, y1], [x2, y2], colour] of arrows) {
        const ang = Math.atan2(y2 - y1, x2 - x1), sz = Math.max(6 * u, r * 0.7);
        ctx.fillStyle = colour; ctx.strokeStyle = "rgba(20,16,10,0.85)"; ctx.lineWidth = Math.max(1, u);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - sz * Math.cos(ang - 0.5), y2 - sz * Math.sin(ang - 0.5));
        ctx.lineTo(x2 - sz * 0.62 * Math.cos(ang), y2 - sz * 0.62 * Math.sin(ang));
        ctx.lineTo(x2 - sz * Math.cos(ang + 0.5), y2 - sz * Math.sin(ang + 0.5));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    };
    for (const v of state.voyages ?? []) {
      if (tickOf(v) > upTo || !voyageDrawn(v)) continue;
      const pts = v.path.map((i) => [i % m.w, Math.floor(i / m.w)]);
      drawCourse(strokesOf(v.path), VOYAGE_COLOUR[v.kind] ?? "#f8f1e0", Math.max(3 * u, r * 0.34), [r * 0.5, r * 0.45]);
      // A small ship where the voyage made its mark.
      const end = place(...pts[pts.length - 1]);
      if (end) {
        const sz = Math.max(4 * u, r * 0.7);
        ctx.fillStyle = VOYAGE_COLOUR[v.kind] ?? "#f8f1e0"; ctx.strokeStyle = "rgba(20,16,10,0.8)"; ctx.lineWidth = Math.max(1, u);
        ctx.beginPath();
        ctx.moveTo(end[0] - sz, end[1]); ctx.lineTo(end[0] + sz, end[1]); ctx.lineTo(end[0] + sz * 0.6, end[1] + sz * 0.45); ctx.lineTo(end[0] - sz * 0.6, end[1] + sz * 0.45);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(end[0], end[1] - sz * 1.1); ctx.lineTo(end[0] + sz * 0.7, end[1] - sz * 0.25); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }
    drawArrows();
    ctx.restore();
  }, null);
  // The great names already given by this point in the replay: oceans,
  // continents, seas, ranges and the like (and places you named yourself).
  // The small detail (roads, battles, wrecks, capes...) stays on the game map;
  // here it would only crowd. A name that would overlap one already drawn is
  // left out, the most important first.
  const shownBy = m.frames[k]?.e ?? state.entries.length;
  const all = safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? [];
  const kinds = mapZoom >= 3 ? [...MAP_SETTINGS.labelKinds, "lake", "bay", "strait", "cape", "hills", "peak", "river"] : MAP_SETTINGS.labelKinds;
  const rank = (kind) => kinds.indexOf(kind);
  const labels = all.filter((l) => rank(l.kind) >= 0).sort((a, b) => rank(a.kind) - rank(b.kind));
  const placed = [];
  for (const l of labels) {
    const i = state.entries.findIndex((e) => (e.type === "named" || e.type === "custom") && e.name === l.name);
    if (i < 0 || i >= shownBy) continue;
    const at = place(l.x, l.y);
    if (!at) continue;
    const big = l.kind === "ocean" || l.kind === "continent";
    const size = u * Math.max(11, Math.min(mapZoom > 1 ? 22 : 17, r / u * (big ? 1.2 : 0.9)));
    // (A railway, or a colony's land under a charter, shows its newer name.)
    const frameK = m.frames[k]?.k;
    const nm = String(l.styled && (l.styledK == null || !Number.isFinite(frameK) || frameK >= l.styledK) ? l.styled : l.name ?? "");
    const text = l.kind === "continent" || l.kind === "range" ? nm.toUpperCase() : nm.charAt(0).toUpperCase() + nm.slice(1);
    ctx.font = `${size}px serif`;
    const w = ctx.measureText(text).width, h = size;
    // Room the label takes, rotation included (as an upright box around it).
    const a = (l.angle || 0) * Math.PI / 180;
    const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
    const box = [at[0] - bw / 2 - 3, at[1] - bh / 2 - 2, at[0] + bw / 2 + 3, at[1] + bh / 2 + 2];
    if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
    placed.push(box);
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate(a);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(20,16,10,0.75)";
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = WATER_KINDS.includes(l.kind) ? "#d7e9f2" : "#f4ead2";
    ctx.globalAlpha = 0.92;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  ctx.font = `${u * Math.max(11, Math.min(mapZoom > 1 ? 20 : 15, r / u * 0.9))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const [idx, [o, name]] of cities) {
    const at = place(idx % m.w, Math.floor(idx / m.w));
    if (!at) continue;
    const [cx, cy] = at;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, r * 0.55), 0, Math.PI * 2);
    ctx.fillStyle = m.players[o]?.color ?? "#fff";
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.strokeStyle = "#f8f1e0";
    ctx.stroke();
    if (r >= 9 && name) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(28,22,16,0.9)";
      ctx.strokeText(name, cx, cy + r * 0.7);
      ctx.fillStyle = "#f8f1e0";
      ctx.fillText(name, cx, cy + r * 0.7);
    }
  }
}

// ------------------------------------------------------------------ Prose
// Give the date only when it changes, so events in the same year read as
// one run of sentences rather than a list.
function opener(e, prevDate) {
  return e.date === prevDate ? "" : `In ${e.date}, `;
}
const cap = (s) => s.replace(/^\w/, (m) => m.toUpperCase());
const mid = (name) => name.replace(/^The /, "the ");

// A civilisation named in a sentence: one whose name is a realm ("the French
// Empire", "the Pirate Republic") or a people or dynasty ("the Ottomans", "the
// Ming") takes "the", so the chronicle reads "war broke out with the French
// Empire". Applied to each entry's civilisation fields as it's written, so
// what's saved (and matched on) stays the game's own name.
const PEOPLE_NAMES = /^(Ottomans|Normans|Gauls|Mongols|Han|Ming|Qing|Khmer|Maya|Inca|Shawnee)$/i;
// Peoples the game names in the singular ("Norman"): "the Normans".
const PEOPLE_PLURAL = { Norman: "Normans", Abbasid: "Abbasids", Mughal: "Mughals", Mississippian: "Mississippians", Chola: "Cholas", Ottoman: "Ottomans", Mongol: "Mongols", Gaul: "Gauls" };
function civRef(n) {
  if (typeof n !== "string" || !n || /^the /i.test(n)) return n;
  if (PEOPLE_PLURAL[n]) return `the ${PEOPLE_PLURAL[n]}`;
  return REALM_WORDS.test(n) || PEOPLE_NAMES.test(n) ? `the ${n}` : n;
}
const CIV_FIELDS = { captured: ["from"], lost: ["to"], alliance: ["other"], allianceEnd: ["other"], battle: ["enemy"],
  war: ["other", "enemy"], peace: ["other", "enemy"], fallen: ["civ", "by"], discovery: ["known"],
  almanac: ["topCiv"], rfounded: ["civ"], rcaptured: ["from", "to"], rrazed: ["civ"], rwar: ["a", "b"], rpeace: ["a", "b"] };
function withCivRefs(e) {
  const fields = CIV_FIELDS[e?.type];
  if (!fields) return e;
  const out = { ...e };
  for (const f of fields) out[f] = Array.isArray(out[f]) ? out[f].map(civRef) : civRef(out[f]);
  return out;
}

function listOf(xs) {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}
function obituary(e) {
  // A people named in the plural ("the Ottomans") are no more; a realm is.
  const many = /^(the )?(Ottomans|Normans|Gauls|Mongols)$/i.test(String(e.civ ?? ""));
  const its = many ? "Their" : "Its";
  const last = e.last ? (e.by ? ` ${its} last settlement, ${e.last}, fell to ${e.by}.` : ` ${its} last settlement, ${e.last}, was destroyed.`) : "";
  const since = e.since ? ` ${many ? "They" : "It"} had been known to the chronicle since ${e.since}.` : "";
  return `${e.civ}${e.leader ? `, under ${e.leader},` : ""} ${many ? "are" : "is"} no more.${last}${since}`;
}

function where(e) {
  if (e.distant && e.coastal) return " on a far shore across the sea";
  if (e.distant) return " in the distant lands";
  if (e.coastal) return " on the coast";
  if (e.river) return " beside the river";
  return "";
}

function sentence(e, prevDate) {
  e = withCivRefs(e);
  const o = opener(e, prevDate);
  if (e.inherited) return "";   // a wonder that came with a taken settlement
  const out = (() => { switch (e.type) {
    case "founded": {
      // Named for a battle fought where it stands (Geographic Settlement Titles).
      const field = e.field ?? (Number.isFinite(e.x) ? safe("field", () => globalThis.tgTitles?.field?.(`${e.x},${e.y}`) ?? null, null) : null);
      if (field && !e.field) e.field = field;
      return `${o}${e.name} was founded${where(e)}${field ? `, on the field of the ${String(field).replace(/^The /, "")}` : ""}.`;
    }
    case "renamed":  return `${o}${e.from} took a new name: ${e.to}.`;
    case "captured":
      if (e.how === "joined") return `${o}${e.name} joined the realm.`;
      if (e.how === "ceded") return `${o}${e.from ? `${e.from} ceded ${e.name} to us` : `${e.name} was ceded to us`}.`;
      return e.fromFree ? `${o}${e.name}, which had stood free, was taken.` : e.again ? `${o}${e.name} was retaken from ${e.from}.` : `${o}${e.name} was taken from ${e.from}.`;
    case "lost":
      if (e.how === "liberated") return e.free || !e.to ? `${o}${e.name} was liberated, and stands free once more.` : `${o}${e.name} was liberated and handed back to ${e.to}.`;
      if (e.how === "ceded") return `${o}${e.name} was ceded to ${e.to ?? "others"}${e.war ? ` as ${mid(e.war)} ended` : ""}.`;
      return e.free ? `${o}${e.name} passed from our hands to stand on its own.` : `${o}${e.name} fell to ${e.to}.`;
    case "razed":    return `${o}${e.name} was lost and is no more.`;
    case "wonder":   return `${o}${e.city} completed ${e.wonder}.`;
    case "named":    return e.foreign ? "" : `${o}${WATER_KINDS.includes(e.kind) ? "our sailors" : "our explorers"} charted ${mid(e.name)}.`;
    case "canal":    return e.foreign ? "" : `${o}${mid(e.name)} was opened at ${e.city}${e.a && e.b ? `, joining ${mid(e.a)} and ${mid(e.b)}` : ""}${e.isthmus ? `, and ships could cross ${mid(e.isthmus)}` : ""}.`;
    case "road":     return e.rail ? `${o}${mid(e.name)} opened between ${e.from} and ${e.to}${e.road ? `, along the line of ${mid(e.road)}` : ""}.`
      : `${o}${mid(e.name)} was ${e.sea ? "opened" : "laid"} between ${e.from} and ${e.to}.`;
    case "wreck":    return e.mine
      ? `${o}${e.ship} was lost ${e.where}${e.war ? ` in ${mid(e.war)}` : ""}.`
      : `${o}the ${e.adj ? `${e.adj} ` : ""}ship ${e.ship} was sunk ${e.where}${e.war ? ` in ${mid(e.war)}` : ""}.`;
    case "custom":   return e.renamed ? `${o}${e.renamed} was renamed ${e.name}.` : `${o}we named a place ${e.name}.`;
    case "alliance": return `${o}${mid(e.name)} bound us in alliance with ${e.other}.`;
    case "allianceEnd": {
      const t = `${e.turns} turn${e.turns === 1 ? "" : "s"}`;
      return e.war ? `${o}${mid(e.name)} with ${e.other} was broken by war, after ${t}.`
                   : `${o}${mid(e.name)} with ${e.other} came to an end after ${t}.`;
    }
    case "charter": {
      if (e.modern) {
        const lands = e.lands ? mid(e.lands) : "the colonies";
        if (e.charter === "dominion") return `${o}${lands} became a self-governing dominion, bound to the crown by loyalty rather than by governors.`;
        if (e.charter === "commonwealth") return `${o}${lands} joined a commonwealth of free nations, equal partners with the homeland in trade and learning.`;
        return `${o}the colonies${e.lands ? ` of ${lands}` : ""} were made provinces of the realm, governed as the homeland is.`;
      }
      const renamed = e.was ? `, and ${e.was} was renamed ${e.colony}` : "";
      if (e.charter === "company") return `${o}the new lands were granted to a chartered company${renamed}: forts and factories would follow along every promising shore.`;
      if (e.charter === "free") return `${o}the new lands were opened to free settlement${renamed}: settlers would name their new homes after the old ones.`;
      return `${o}a royal charter was granted for the new lands${e.colony ? `: ${e.colony} and the colonies after it would answer to the crown` : ""}.`;
    }
    case "trade":    return `${o}merchants opened ${mid(e.name)} between ${e.from} and ${e.to}.`;
    case "honour":   return `${o}${honourText(e)}`;
    case "memorial": return `${o}${memorialText(e)}`;
    case "pole":     return `${o}${poleText(e)}`;
    case "sister":   return `${o}${sisterText(e)}`;
    case "sisterWar": return `${o}${sisterWarText(e)}`;
    case "frontier": return `${o}the border with ${e.rival ?? "our neighbours"} had held for ${e.turns ?? "many"} turns, and people began to call it ${mid(e.name)}.`;
    case "arms":     return e.cmd ? `${o}${e.city}, raised at ${e.of}, took up the arms of ${e.of} with a label: ${String(e.blazon ?? "").replace(/^./, (m) => m.toLowerCase())}.`
      : e.aug ? `${o}the arms of ${e.city} were ${e.for === "its new name" || e.for === "its new standing as the capital" || e.for === "its conquest" ? "granted anew" : "augmented"}${e.for ? ` for ${e.for}` : ""}: ${String(e.blazon ?? "").replace(/^./, (m) => m.toLowerCase())}.`
      : `${o}${e.city} was granted arms${e.after ? `, after those of ${e.after}` : ""}: ${String(e.blazon ?? "").replace(/^./, (m) => m.toLowerCase())}.`;
    case "harbour":  return `${o}${e.city} had grown into a great port, and sailors called its anchorage ${mid(e.name)}.`;
    case "seat":     return e.was ? `${o}the ${String(e.title ?? "seat of the colonies").toLowerCase()} moved from ${e.was} to ${e.city}.`
      : `${o}${e.city} became the ${String(e.title ?? "seat of the colonies").toLowerCase()}${e.lands ? ` of ${mid(e.lands)}` : ""}.`;
    case "treasure": return `${o}${treasureText(e)}`;
    case "discovery": return `${o}our explorers beheld ${e.name}${e.known?.length ? `, already known to ${listOf(e.known)}` : ", the first to set eyes on it"}.`;
    case "fallen":   return `${o}${obituary(e)}`;
    case "milestone": return `${o}${milestoneText(e)}`;
    case "quarter":  return `${o}${mid(e.name)} of ${e.city} grew famous for its ${QUARTER_FAME[e.yield] ?? "riches"}.`;
    case "epithet":  return `${o}the people began to call their ruler ${e.ruler}, ${EPITHET_REASON[e.key] ?? "for the deeds of the reign"}.`;
    case "almanac":  return `${o}${almanacText(e)}`;
    case "crisis": {
      const tell = (CRISIS_TELL[e.kind] ?? CRISIS_TELL.crisis).replace(" in {cap}", e.cap && e.name.includes(e.cap) ? "" : " in {cap}");
      return `${o}${mid(e.name)} ${tell.replace("{cap}", e.cap ?? "the capital")}.`;
    }
    case "crisisEnd": return `${o}with the turning of the age, ${mid(e.name)} passed into memory.`;
    case "victory": return `${o}${victoryText(e)}`;
    case "celebration": return `${o}${celebrationText(e)}`;
    case "legacy": return `${o}${mid(e.realm ?? "the realm")} ${e.final ? "reached the end of" : `passed the ${["first", "second", "third", "fourth"][e.step - 1] ?? `${e.step}th`} milestone on`} the ${String(e.pathName ?? e.path).replace(/^the /i, "")}${e.final ? ", and its legacy in this age was assured" : ""}.`;
    case "pantheon": return `${o}the people of ${mid(e.realm ?? "the realm")} began to honour their first gods${e.names?.length ? `: ${listWords(e.names)}` : ""}.`;
    case "religion": return `${o}${e.name} was founded at ${e.holy ?? "the capital"}, and the faith of ${mid(e.realm ?? "the realm")} was set down${e.beliefs?.length ? `: its people held to ${listWords(e.beliefs)}` : ""}.`;
    case "converted": return `${o}${listWords(e.cities ?? [])} turned from ${e.from ?? "the old faith"} to ${e.to ?? "another faith"}.`;
    case "faithSpread": return `${o}${e.name} took root among ${e.civ}, beginning at ${e.city}.`;
    case "defeat": return `${o}${e.winner} won the ${VICTORY_WORD[e.kind] ? `${VICTORY_WORD[e.kind]} Victory` : "victory"}, and the contest of the ages was decided.`;
    case "commander":
      if (e.kind === "base") return e.home && !e.name.includes(e.home) ? `${o}an airfield was opened at ${e.home} and named ${e.name}.` : `${o}${e.name} was opened.`;
      return `${o}${e.name} was given command of ${COMMAND_WORD[e.kind] ?? COMMAND_WORD.land}${e.home ? ` at ${e.home}` : ""}.`;
    case "commanderFell": return e.kind === "sea"
      ? `${o}${e.name}${/s$/i.test(e.name) ? "'" : "'s"} fleet was beaten${e.near ? ` off ${e.near}` : " at sea"}, and the admiral carried home, to put to sea again when recovered.`
      : `${o}${e.name} was beaten in the field${e.near ? ` near ${e.near}` : ""} and carried from it, to return when recovered.`;
    case "commanderBack": return `${o}${e.name} returned to command.`;
    case "voyage":   return `${o}${cap(VOYAGE_TELL[e.kind] ?? VOYAGE_TELL.ocean).replace("{a}", shipPhrase(e)).replace(" out of {home}", e.home ? ` out of ${e.home}` : "")}`;
    case "disaster": return `${o}${disasterText(e)}`;
    case "ruins":    return e.mine ? "" : `${o}${e.city} was destroyed; ${mid(e.name)} mark where it stood.`;
    case "veteran": {
      const b = (e.battles ?? []).map(mid);
      const list = b.length > 1 ? `${b.slice(0, -1).join(", ")} and ${b[b.length - 1]}` : b[0] ?? "many battles";
      return `${o}our ${e.unit || "soldiers"}, who had come through ${list}, were known from then on as ${mid(e.name)}.`;
    }
    case "veteranFell": return `${o}${mid(e.name)} fell at last${e.battles ? `, after ${e.battles} battles` : ""}.`;
    case "graveyard": return `${o}so many ships had gone down in ${mid(e.region || "those waters")} that sailors began to call the place ${mid(e.name)}.`;
    case "contested": return `${o}so often had the land about ${mid(e.town || "the frontier")} changed hands that people began to call it ${mid(e.name)}.`;
    case "trace":    return e.event === "lost"
      ? `${o}${mid(e.name)} was lost as the land was worked, and with it the last trace of a forgotten people.`
      : `${o}our people came upon ${mid(e.name)}${e.region ? ` in ${mid(e.region)}` : ""}, ${traceTell(e)}.`;
    case "title":    return e.rise === false
      ? `${o}${mid(e.from)} became ${mid(e.to)}.`
      : `${o}${mid(e.from)} was proclaimed ${mid(e.to)}.`;
    case "battle": {
      const where = e.war ? ` in ${mid(e.war)}` : e.enemy ? ` against ${e.enemy}` : "";
      const fell = e.fell ? `; ${e.fell} unit${e.fell === 1 ? "" : "s"} fell` : "";
      const vets = e.veterans?.length ? `; ${e.veterans.map(mid).join(" and ")} fought there` : "";
      return `${o}${/^(Battle|Second|Third|Fourth|Fifth|Sixth|Seventh) /.test(e.name) ? "the " : ""}${e.name} was fought${where}${fell}${vets}.`;
    }
    case "war":      return e.other
      ? `${o}${e.other} and ${e.enemy} went to war: ${mid(e.name)}.`
      : `${o}war broke out with ${e.enemy}: ${mid(e.name)}.`;
    case "peace": {
      const t = `${e.turns} turn${e.turns === 1 ? "" : "s"}`;
      const later = e.known ? ` History would remember it as ${mid(e.known)}.` : "";
      if (e.ageEnd) return `${o}${mid(e.war)} ended with the turning of the age, after ${t}.${later}`;
      return `${o}${mid(e.war)} ended with the ${e.treaty}, after ${t} of fighting.${later}`;
    }
    default:         return "";
  } })();
  return cap(withWonders(e, tidyStops(out)));
}
// "Washington, D.C.." -> "Washington, D.C."
const tidyStops = (t) => (typeof t === "string" ? t.replace(/\.\.(?=\s|$)/g, ".") : t);
// A settlement taken with wonders standing in it: named with the taking (the
// game reports them as built that turn; they weren't, by us).
function withWonders(e, t) {
  if (!t || e.type !== "captured" || !e.wonders?.length) return t;
  return t.replace(/\.$/, `, and with it ${listWords(e.wonders)}.`);
}

// ------------------------------------------------------------ The telling
// The written history is told in the manner of each age, and varied so that
// neighbouring events don't read alike. Every choice comes from a hash of the
// event itself, so the history reads the same each time it is opened; the Log
// keeps its short, plain wording. Entries from an age whose name isn't
// recognised fall back to that plain wording.
const eraOf = (e) => {
  const a = String(e?.age ?? "");
  return /antiqu/i.test(a) ? "ant" : /explor/i.test(a) ? "exp" : /modern/i.test(a) ? "mod" : null;
};
const hashOf = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return Math.abs(h); };
// seq remembers the last wording used for each kind of sentence, so the same
// phrasing isn't used twice running.
function choose(seq, key, seed, opts) {
  let i = hashOf(seed) % opts.length;
  if (seq && opts.length > 1) { if (seq.last.get(key) === i) i = (i + 1) % opts.length; seq.last.set(key, i); }
  return opts[i];
}
const withThe = (s) => (/^the /i.test(s) ? s.replace(/^The /, "the ") : `the ${s}`);

// How a sentence is introduced: the date when it changes, a connective when it doesn't.
function opening(e, prevDate, prevTurn, prevAge, era, seq) {
  if (e.date === prevDate) return choose(seq, `${era}:same`, `${e.date}|${e.turn}|same`, ["", "", "That same year, ", "Meanwhile, ", "At the same time, "]);
  const gap = prevTurn != null && prevAge === e.age ? e.turn - prevTurn : null;
  const opts = era === "exp" ? ["In {d}, ", "In the year {d}, ", "By {d}, ", "Come {d}, "]
    : era === "mod" ? ["In {d}, ", "By {d}, ", "In the year {d}, ", "Come {d}, "]
    : ["In {d}, ", "In the year {d}, ", "By {d}, "];
  if (gap === 1) opts.push("Soon after, in {d}, ");
  if (gap != null && gap >= 6) opts.push(...(era === "ant" ? ["Many years later, in {d}, ", "After long years, in {d}, "]
    : era === "exp" ? ["Some years later, in {d}, ", "Years passed, and in {d}, "]
    : ["Some years later, in {d}, ", "In the years that followed, by {d}, "]));
  return choose(seq, `${era}:open`, `${e.date}|${e.turn}|open`, opts).replace("{d}", e.date);
}

// The body of one entry's sentence, in the age's own voice (null: use the plain wording).
function body(e, era, pick) {
  const A = era === "ant", X = era === "exp";
  const by = (a, x, m) => (A ? a : X ? x : m);
  switch (e.type) {
    case "founded": {
      const n = e.name, w = where(e), folk = e.distant ? "colonists" : "settlers";
      return pick("founded", by(
        [`${n} was founded${w}.`, `our people raised the first walls of ${n}${w}.`, `${n} rose${w}, a new hearth for our people.`, `settlers made their home at ${n}${w}.`],
        [`${n} was founded${w}.`, `${folk} laid out the streets of ${n}${w}.`, `a new town, ${n}, was established${w}.`, `${n} was settled${w}, and the realm grew by one more town.`],
        [`${n} was founded${w}.`, `the settlement of ${n} was laid out${w}.`, `a new town, ${n}, took shape${w}.`, `${n} was established${w}.`]));
    }
    case "renamed": return pick("renamed", [`${e.from} took a new name: ${e.to}.`, `${e.from} was renamed ${e.to}.`, `${e.from} came to be called ${e.to}.`]);
    case "captured": {
      const n = e.name, f = e.from;
      if (e.how === "joined") return pick("captured", [`${n} joined the realm.`, `${n} cast in its lot with us, and joined the realm.`, `${n} came under our crown of its own accord.`]);
      if (e.how === "ceded") return f ? pick("captured", [`${f} ceded ${n} to us.`, `${n} was handed over to us by ${f}.`, `by treaty, ${f} gave up ${n} to us.`]) : `${n} was ceded to us.`;
      if (e.fromFree) return pick("captured", [`${n}, which had stood free, was taken.`, `our forces took ${n}, a free city until then.`, `${n} gave up its freedom to our arms.`]);
      if (e.again) return pick("retaken", [`${n} was ours once more, retaken from ${f}.`, `we took back ${n} from ${f}.`, `${n}, lost to ${f}, was won back.`, `our banners flew again over ${n}, and ${f} was driven out.`]);
      return pick("captured", by(
        [`${n} was taken from ${f}.`, `our warriors seized ${n} from ${f}.`, `${n} fell to our arms, wrested from ${f}.`, `the banners of ${f} came down over ${n}.`],
        [`${n} was taken from ${f}.`, `our troops stormed ${n} and took it from ${f}.`, `${n} surrendered, passing from ${f} into our hands.`, `${f} was driven out of ${n}.`],
        [`${n} was captured from ${f}.`, `our forces took ${n} from ${f}.`, `${n} was brought under our control, having been held by ${f}.`, `${f} lost ${n} to our advance.`]));
    }
    case "lost": {
      const n = e.name, t = e.to;
      if (e.again && t && !e.how) return pick("retakenFrom", [`${t} took back ${n} from us.`, `${n} fell to ${t} once more.`, `${t} won back ${n}, which it had held before.`]);
      if (e.how === "liberated") return e.free || !t
        ? pick("lost", [`${n} was liberated, and stands free once more.`, `we set ${n} free, and it stands on its own again.`, `${n} was given back its freedom.`])
        : pick("lost", [`${n} was liberated and handed back to ${t}.`, `we returned ${n} to ${t}, its own people.`, `${n} was set free and restored to ${t}.`]);
      if (e.how === "ceded") return `${n} was ceded to ${t ?? "others"}${e.war ? ` as ${mid(e.war)} ended` : ""}.`;
      if (e.free) return pick("lost", [`${n} passed from our hands to stand on its own.`, `${n} was ours no more, and stood free.`, `${n} went its own way, free of us.`]);
      return pick("lost", by(
        [`${n} fell to ${t}.`, `${n} was lost to ${t}.`, `the walls of ${n} were broken by ${t}.`, `${t} took ${n}, and our people were driven from its streets.`],
        [`${n} fell to ${t}.`, `${n} was surrendered to ${t}.`, `${t} stormed ${n}, and it was ours no more.`, `${n} was lost to ${t}.`],
        [`${n} was lost to ${t}.`, `${n} fell to ${t}.`, `${t} seized ${n}.`, `${n} passed into the hands of ${t}.`]));
    }
    case "razed": {
      const n = e.name;
      return pick("razed", by(
        [`${n} was razed and is no more.`, `${n} was put to the torch; not a stone was left standing.`, `${n} was lost and is no more.`],
        [`${n} was razed and is no more.`, `${n} was burned and abandoned.`, `${n} was razed to the ground.`],
        [`${n} was destroyed.`, `${n} was razed and is no more.`, `${n} was reduced to ruins.`]));
    }
    case "wonder": {
      const c = e.city, w = e.wonder;
      return pick("wonder", by(
        [`${c} completed ${w}.`, `the builders of ${c} finished ${w}, to the wonder of all who beheld it.`, `${w} rose in ${c}.`, `in ${c}, ${w} was at last complete.`],
        [`${c} completed ${w}.`, `${w} was completed at ${c}, a marvel of the age.`, `the craftsmen of ${c} brought ${w} to completion.`, `${w} was raised in ${c}, and was counted a marvel.`],
        [`${w} was completed at ${c}.`, `${c} unveiled ${w}.`, `work on ${w} was finished in ${c}.`, `${c} could now boast ${w}.`]));
    }
    case "canal": {
      if (e.foreign) return "";
      const c = mid(e.name), j = e.a && e.b ? ` between ${mid(e.a)} and ${mid(e.b)}` : "";
      return pick("canal", [`${c} was opened at ${e.city}, and ships passed${j} for the first time.`, `at ${e.city}, the seas were joined: ${c} was opened.`,
        `${c} was cut${e.isthmus ? ` across ${mid(e.isthmus)}` : ""}, and ships no longer had to sail around.`]);
    }
    case "road": {
      if (e.rail) return pick("rail", [`${mid(e.name)} opened between ${e.from} and ${e.to}.`, `the first trains ran on ${mid(e.name)}, from ${e.from} to ${e.to}.`, `${e.from} and ${e.to} were joined by rail: ${mid(e.name)}.`]);
      const r = mid(e.name), v = e.sea ? "opened" : "laid";
      return pick("road", [`${r} was ${v} between ${e.from} and ${e.to}.`, `${e.from} and ${e.to} were joined by ${r}.`, `${r} linked ${e.from} with ${e.to}.`]);
    }
    case "trade": {
      const r = mid(e.name), f = e.from, t = e.to;
      return pick("trade", by(
        [`merchants opened ${r} between ${f} and ${t}.`, `caravans began to travel ${r}, linking ${f} and ${t}.`, `${r} bound ${f} to ${t} in trade.`],
        [`merchants opened ${r} between ${f} and ${t}.`, `a trade route, ${r}, joined ${f} and ${t}.`, `traders began to ply ${r} between ${f} and ${t}.`],
        [`${r} was opened between ${f} and ${t}.`, `trade began to flow along ${r}, between ${f} and ${t}.`, `${f} and ${t} were joined by trade along ${r}.`]));
    }
    case "discovery": {
      const tail = e.known?.length ? `already known to ${listOf(e.known)}` : "the first to set eyes on it";
      const verb = pick("discovery", by(["our explorers beheld", "our wanderers came upon", "our scouts discovered"],
        ["our explorers came upon", "our expedition reached", "our captains beheld"],
        ["our explorers found", "our expedition reached", "our survey party documented"]));
      return `${verb} ${e.name}, ${tail}.`;
    }
    case "alliance": {
      const r = mid(e.name), o = e.other;
      return pick("alliance", by(
        [`${r} bound us in alliance with ${o}.`, `we swore ${r} with ${o}.`, `${o} and our people joined in ${r}.`],
        [`${r} bound us in alliance with ${o}.`, `the realm entered into ${r} with ${o}.`, `an alliance with ${o} was concluded: ${r}.`],
        [`${r} bound us in alliance with ${o}.`, `we entered ${r} with ${o}.`, `an alliance was formed with ${o}: ${r}.`]));
    }
    case "allianceEnd": {
      const r = mid(e.name), o = e.other, t = `${e.turns} turn${e.turns === 1 ? "" : "s"}`;
      return e.war
        ? pick("allianceEndW", [`${r} with ${o} was broken by war, after ${t}.`, `war put an end to ${r} with ${o}, after ${t}.`])
        : pick("allianceEnd", [`${r} with ${o} came to an end after ${t}.`, `${r} with ${o} lapsed after ${t}.`]);
    }
    case "title": {
      const f = mid(e.from), t = mid(e.to);
      return e.rise === false
        ? pick("titleFall", [`${f} became ${t}.`, `${f} gave way to ${t}.`, `the realm took the form of ${t}.`])
        : pick("titleRise", [`${f} was proclaimed ${t}.`, `${f} rose to become ${t}.`, `${f} was raised up as ${t}.`]);
    }
    case "war": {
      const nm = mid(e.name);
      if (e.other) return pick("war3", [`${e.other} and ${e.enemy} went to war: ${nm}.`, `${nm} broke out between ${e.other} and ${e.enemy}.`, `elsewhere, ${e.other} and ${e.enemy} came to blows in ${nm}.`]);
      return pick("war", by(
        [`war broke out with ${e.enemy}: ${nm}.`, `our people went to war with ${e.enemy}, in what would be called ${nm}.`, `the drums of war sounded between us and ${e.enemy}, and ${nm} began.`, `${nm} began, as hosts gathered against ${e.enemy}.`],
        [`war broke out with ${e.enemy}: ${nm}.`, `a state of war opened with ${e.enemy}, and ${nm} began.`, `the realm and ${e.enemy} went to war in ${nm}.`, `${nm} began, pitting the realm against ${e.enemy}.`],
        [`war was declared between us and ${e.enemy}: ${nm}.`, `hostilities with ${e.enemy} began, opening ${nm}.`, `${nm} broke out as relations with ${e.enemy} collapsed.`, `we found ourselves at war with ${e.enemy}: ${nm}.`]));
    }
    case "battle": {
      const nm = (/^(Battle|Second|Third|Fourth|Fifth|Sixth|Seventh) /.test(e.name) ? "the " : "") + e.name;
      const wh = e.war ? ` in ${mid(e.war)}` : e.enemy ? ` against ${e.enemy}` : "";
      const fell = e.fell ? `; ${e.fell} unit${e.fell === 1 ? "" : "s"} fell` : "";
      return pick("battle", by(
        [`${nm} was fought${wh}${fell}.`, `the armies clashed in ${nm}${wh}${fell}.`, `blood was shed in ${nm}${wh}${fell}.`],
        [`${nm} was fought${wh}${fell}.`, `fleets and armies met in ${nm}${wh}${fell}.`, `${nm} was joined${wh}${fell}.`],
        [`${nm} was fought${wh}${fell}.`, `forces clashed in ${nm}${wh}${fell}.`, `${nm} took place${wh}${fell}.`]));
    }
    case "peace": {
      const t = `${e.turns} turn${e.turns === 1 ? "" : "s"}`, nm = mid(e.war);
      const k = e.known ? mid(e.known) : "";
      const later = e.known ? " " + pick("later", by([`Later ages would call it ${k}.`, `It would be remembered as ${k}.`],
        [`It would be remembered as ${k}.`, `History would know it as ${k}.`],
        [`Historians would come to call it ${k}.`, `It would go down in history as ${k}.`])) : "";
      if (e.ageEnd) return pick("peaceAge", [`${nm} ended with the turning of the age, after ${t}.`, `${nm} came to an end as the age turned, after ${t}.`, `the turning of the age brought ${nm} to a close, after ${t}.`]) + later;
      const tr = withThe(e.treaty ?? "peace");
      return pick("peace", by(
        [`${nm} ended with ${tr}, after ${t} of fighting.`, `after ${t} of fighting, ${tr} put an end to ${nm}.`, `${tr} brought ${nm} to a close, ${t} after the first blow.`, `peace was made: ${tr} ended ${nm} after ${t}.`],
        [`${nm} ended with ${tr}, after ${t} of fighting.`, `${tr} was signed, and ${nm} was over after ${t}.`, `after ${t} of war, ${tr} restored peace.`, `${nm} was brought to a close by ${tr}, after ${t}.`],
        [`${nm} was brought to an end by ${tr}, after ${t} of fighting.`, `after ${t}, ${tr} ended ${nm}.`, `${tr} was signed, ending ${nm} after ${t}.`, `${nm} ended with ${tr}, after ${t}.`])) + later;
    }
    default: return null;
  }
}
function narrate(e, prevDate, seq, prevTurn, prevAge) {
  const era = eraOf(e);
  if (!era) return null;
  const seed = `${e.type}|${e.date}|${e.turn}|${e.name ?? e.city ?? e.wonder ?? e.from ?? e.civ ?? ""}`;
  if (e.inherited) return "";
  const b = tidyStops(withWonders(e, body(withCivRefs(e), era, (key, opts) => choose(seq, `${era}:${key}`, `${seed}|${key}`, opts))));
  return b ? cap(opening(e, prevDate, prevTurn, prevAge, era, seq) + b) : null;
}

// Places named in the same year read as one sentence, grouped by what they are.
const namedCat = (kind) => !WATER_KINDS.includes(kind) ? (["range", "peak", "hills"].includes(kind) ? "peaks" : ["forest", "desert"].includes(kind) ? "wild" : "land")
  : kind === "river" ? "river" : kind === "lake" ? "lake" : "sea";
const NAMED_ORDER = ["sea", "river", "lake", "peaks", "wild", "land"];
const NAMED_CLAUSES = {
  ant: {
    sea: [(L) => `our sailors skirted the shores of ${L}`, (L) => `our mariners ventured out onto ${L}`, (L) => `our seafarers gave names to ${L}`],
    river: [(L) => `our people followed ${L} upstream`, (L) => `our hunters came to the banks of ${L}`, (L) => `our wanderers named the waters of ${L}`],
    lake: [(L) => `our people came upon the waters of ${L}`, (L) => `our hunters reached ${L}`, (L) => `our wanderers camped beside ${L}`],
    peaks: [(L) => `our scouts climbed the heights of ${L}`, (L) => `our wanderers saw ${L} rise before them`, (L) => `our people named the heights of ${L}`],
    wild: [(L) => `our people pushed into the wilds of ${L}`, (L) => `our scouts crossed ${L}`],
    land: [(L) => `our explorers walked the lands of ${L}`, (L) => `our wanderers came to know ${L}`, (L) => `our explorers charted ${L}`],
  },
  exp: {
    sea: [(L) => `our navigators sailed ${L}`, (L) => `our captains laid ${L} down upon their charts`, (L) => `our ships surveyed ${L}`],
    river: [(L) => `our explorers traced ${L} inland`, (L) => `our surveyors followed the course of ${L}`, (L) => `our expeditions ascended ${L}`],
    lake: [(L) => `our expeditions reached ${L}`, (L) => `our explorers came upon ${L}`, (L) => `${L} was sounded and mapped by our explorers`],
    peaks: [(L) => `our surveyors crossed ${L}`, (L) => `our explorers climbed ${L}`, (L) => `our parties pressed on to ${L}`],
    wild: [(L) => `our explorers pressed into ${L}`, (L) => `our parties cut paths through ${L}`],
    land: [(L) => `our explorers charted ${L}`, (L) => `our parties surveyed ${L}`, (L) => `our cartographers set down ${L}`],
  },
  mod: {
    sea: [(L) => `our survey ships charted ${L}`, (L) => `our navigators mapped ${L}`, (L) => `${L} was surveyed by our fleet`],
    river: [(L) => `our surveyors mapped the course of ${L}`, (L) => `our parties followed ${L} to its source`, (L) => `${L} was surveyed from mouth to source`],
    lake: [(L) => `our expeditions mapped ${L}`, (L) => `our surveyors reached ${L}`],
    peaks: [(L) => `our expeditions surveyed ${L}`, (L) => `our surveyors climbed ${L}`],
    wild: [(L) => `our expeditions surveyed ${L}`, (L) => `our parties traversed ${L}`],
    land: [(L) => `our surveyors mapped ${L}`, (L) => `our expeditions charted ${L}`],
  },
};
function namedSentence(g, prevDate, prevTurn, prevAge, seq) {
  const era = eraOf(g[0]);
  const cats = {};
  for (const x of g) (cats[namedCat(x.kind)] ??= []).push(mid(x.name));
  const listText = (names) => {
    const shown = names.length > 5 ? [...names.slice(0, 4), `${names.length - 4} other places`] : names;
    return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
  };
  if (!era) {   // an age we don't know the voice of: the plain wording
    const all = g.map((x) => mid(x.name));
    const water = g.every((x) => WATER_KINDS.includes(x.kind)), land = g.every((x) => !WATER_KINDS.includes(x.kind));
    const who = water ? "our sailors" : land ? "our explorers" : "our explorers and sailors";
    return cap(`${spanOpening(g, seq, era) ?? (g[0].date === prevDate ? "" : `In ${g[0].date}, `)}${who} charted ${listText(all)}.`);
  }
  // Each clause in the sentence gets a different subject ("our hunters ...",
  // "our scouts ..."), and the wording differs from the sentence before.
  const usedSubjects = new Set();
  // At most three kinds of place each get their clause (the most named); the
  // rest are counted at the end.
  const kinds = NAMED_ORDER.filter((c) => cats[c]);
  const told = [...kinds].sort((a, b) => cats[b].length - cats[a].length).slice(0, 3);
  const besides = kinds.filter((c) => !told.includes(c)).reduce((n, c) => n + cats[c].length, 0);
  const clauses = kinds.filter((c) => told.includes(c)).map((c) => {
    const opts = NAMED_CLAUSES[era][c], key = `${era}:named:${c}`, L = listText(cats[c]);
    const first = hashOf(`${g[0].date}|${g[0].turn}|${c}|${cats[c][0]}`) % opts.length;
    let text = "";
    for (let k = 0; k < opts.length; k++) {
      const i = (first + k) % opts.length;
      text = opts[i](L);
      const subject = text.split(" ").slice(0, 2).join(" ");
      if (k < opts.length - 1 && (usedSubjects.has(subject) || seq.last.get(key) === i)) continue;
      usedSubjects.add(subject); seq.last.set(key, i);
      break;
    }
    return text;
  });
  if (besides) clauses.push(`named ${besides === 1 ? "one other place" : `${countWord(besides)} other places`} besides`);
  const text = clauses.length === 1 ? clauses[0] : `${clauses.slice(0, -1).join(", ")}, and ${clauses[clauses.length - 1]}`;
  return cap((spanOpening(g, seq, era) ?? opening(g[0], prevDate, prevTurn, prevAge, era, seq)) + text + ".");
}

// A run of exploring told over several years: "Between 3610 and 3490 BCE, ".
function spanOpening(g, seq, era) {
  const a = g[0].date, b = g[g.length - 1].date;
  if (a === b) return null;
  const [, ya, ea] = String(a).match(/^(.*?)\s*(BCE|CE)?$/) ?? [], [, , eb] = String(b).match(/^(.*?)\s*(BCE|CE)?$/) ?? [];
  const from = ea && ea === eb ? ya : a;
  return choose(seq, `${era}:span`, `${a}|${b}|span`, [`Between ${from} and ${b}, `, `From ${from} to ${b}, `, `In the years from ${from} to ${b}, `]);
}
// The traces of forgotten peoples, told sparingly: in each stretch of
// exploring, one told in full (a kind not told before, if there is one), the
// others counted; after the first few in an age, only counted.
const TRACES_TOLD_PER_AGE = 3;
const COUNT_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const countWord = (n) => COUNT_WORDS[n] ?? String(n);
function traceSentence(g, prevDate, prevTurn, prevAge, seq, told) {
  const era = eraOf(g[0]) ?? "exp";
  const open = spanOpening(g, seq, era) ?? opening(g[0], prevDate, prevTurn, prevAge, era, seq);
  const fresh = g.find((x) => !told.roles.has(x.role));
  const span = g[0].date !== g[g.length - 1].date;
  if (told.n < TRACES_TOLD_PER_AGE || fresh) {
    const t = fresh ?? g[0];
    told.roles.add(t.role); told.n++;
    const rest = g.length - 1;
    const more = rest ? ` ${cap(countWord(rest))} more ${rest === 1 ? "such place was" : "such places were"} found ${span ? "in those years" : "that year"}.` : "";
    return cap(`${open}our people came upon ${mid(t.name)}${t.region ? ` in ${mid(t.region)}` : ""}, ${traceTell(t)}.`) + more;
  }
  return cap(`${open}${choose(seq, `${era}:traces`, `${g[0].date}|traces`, [
    `our people found the traces of forgotten peoples in ${countWord(g.length)} more place${g.length === 1 ? "" : "s"}.`,
    `${g.length === 1 ? "one more relic" : `${countWord(g.length)} more relics`} of forgotten peoples came to light.`,
    `the land gave up ${g.length === 1 ? "another relic" : `${countWord(g.length)} more relics`} of peoples long gone.`])}`);
}

function historyText() {
  const title = `The History of ${realmName()}`;
  const civs = [...new Set(state.entries.filter((e) => e.type === "begin" || (e.type === "age" && e.changedCiv)).map((e) => e.civ))];
  const lines = [title, "=".repeat(title.length)];
  if (civs.length > 1) lines.push(`As ${civs.join(", then ")}`);
  lines.push("");
  let prevDate = null, prevTurn = null, prevAge = null;
  const seq = { last: new Map() };   // so no wording is used twice running
  let para = [];
  const flush = () => { if (para.length) { lines.push(para.join(" "), ""); para = []; } };
  // Exploring reads as a stretch, not a list: places named, and traces of
  // forgotten peoples found, over a run of turns with nothing else to tell
  // (up to EXPLORE_SPAN_TURNS) are told in one sentence each.
  const EXPLORE_SPAN_TURNS = 8;
  let namedGroup = [], traceGroup = [];
  const told = { roles: new Set(), n: 0 };
  const emitOne = (kind) => {
    const g = kind === "named" ? namedGroup : traceGroup;
    if (!g.length) return;
    if (kind === "named") namedGroup = []; else traceGroup = [];
    para.push(kind === "named" ? namedSentence(g, prevDate, prevTurn, prevAge, seq) : traceSentence(g, prevDate, prevTurn, prevAge, seq, told));
    const last = g[g.length - 1];
    prevDate = last.date; prevTurn = last.turn; prevAge = last.age;
    if (para.length >= 5) flush();
  };
  // Whichever began first is told first.
  const emitNamed = () => {
    const order = namedGroup.length && traceGroup.length && state.entries.indexOf(traceGroup[0]) < state.entries.indexOf(namedGroup[0]) ? ["trace", "named"] : ["named", "trace"];
    for (const k of order) emitOne(k);
  };
  const fits = (g, e) => !g.length || (g[0].age === e.age && e.turn - g[0].turn < EXPLORE_SPAN_TURNS);

  for (const e of state.entries) {
    if (e.type === "begin" || e.type === "age") { emitNamed(); told.n = 0; }
    if (e.type === "begin") {
      lines.push(`## ${cap(e.age)}`, "");
      const civL = e.leader ? `${e.civ}, under ${e.leader},` : e.civ;
      const who = e.leader ? `Under ${e.leader}, ${e.civ}` : e.civ;
      const held = e.existing.length ? ` held ${listOf(e.existing)}` : " stood at the beginning of its story";
      para.push(choose(seq, "begin", `${e.date}|begin`, [
        `This chronicle begins in ${e.date}. ${who}${held}.`,
        `The record opens in ${e.date}, when ${civL}${held}.`,
        eraOf(e) === "ant" ? `In ${e.date}, at the dawn of our story, ${civL}${held}.` : `In ${e.date}, as this record begins, ${civL}${held}.`,
      ]));
      prevDate = e.date; prevTurn = e.turn; prevAge = e.age;
      continue;
    }
    if (e.type === "age") {
      flush();
      lines.push(`## ${cap(e.ageName)}`, "");
      const d = e.date, an = withThe(e.ageName), x = e.title ? mid(e.title) : e.civ;
      // With a succession to tell, the ruler is named there instead.
      const led = e.leader && !e.ruler ? `, still led by ${e.leader}` : "", under = e.leader && !e.ruler ? ` under ${e.leader}` : "";
      let text = choose(seq, "age", `${d}|age|${an}`, e.changedCiv ? [
        `In ${d} the world entered ${an}, and the empire was reborn as ${x}${led}.`,
        `The old order gave way in ${d}. With ${an} came a new realm: ${x}${under}.`,
        `${cap(an)} dawned in ${d}, and from the old empire rose ${x}${led}.`,
      ] : [
        `In ${d} the world entered ${an}, and ${e.civ} endured.`,
        `In ${d}, ${an} began, and ${e.civ} carried on into the new age${under}.`,
        `${cap(an)} dawned in ${d}; ${e.civ} endured.`,
      ]);
      const flavour = { exp: ["Ships and the lure of distant shores now set the pace of the world.", "The age of sail had begun.", ""],
        mod: ["Industry and rising nations now set the pace of the world.", "The age of great powers had begun.", ""] }[eraOf({ age: e.ageName })];
      if (flavour) { const f = choose(seq, "ageflavour", `${d}|flavour|${an}`, flavour); if (f) text += ` ${f}`; }
      if (e.ruler && e.prevRuler) {
        text += " " + choose(seq, "succession", `${d}|succession|${e.ruler}`, [
          `The crown passed from ${e.prevRuler} to ${e.ruler}.`,
          `${e.prevRuler} was succeeded by ${e.ruler}.`,
          `${e.ruler} succeeded ${e.prevRuler}.`,
        ]);
      }
      para.push(text);
      prevDate = d; prevTurn = e.turn; prevAge = e.age;
      continue;
    }
    if ((e.type === "named" || e.type === "canal") && e.foreign) continue;   // another civ's name or canal: not ours to claim
    if (e.type === "named") {
      if (!fits(namedGroup, e)) emitNamed();
      namedGroup.push(e);
      continue;
    }
    if (e.type === "trace" && e.event !== "lost") {
      if (!fits(traceGroup, e)) emitNamed();
      traceGroup.push(e);
      continue;
    }
    emitNamed();
    const s = narrate(e, prevDate, seq, prevTurn, prevAge) ?? sentence(e, prevDate);
    prevDate = e.date; prevTurn = e.turn; prevAge = e.age;
    if (s) para.push(s);
    if (para.length >= 5) flush();
  }
  emitNamed();
  flush();

  const mine = Object.values(state.cities).filter((c) => c.owner === me()).map((c) => c.name);
  const n = mine.length, count = `${n} settlement${n === 1 ? "" : "s"}${n ? `: ${mine.join(", ")}` : ""}`;
  const now = dateNow(), realm = state.title ? mid(state.title) : "the empire";
  lines.push(choose(seq, "close", `${now}|close`, { ant: [
    `At the close of this chronicle, in ${now}, ${realm} held ${count}.`,
    `Thus the record ends, in ${now}, with ${realm} holding ${count}.`,
    `So matters stood in ${now}: ${realm} held ${count}.`,
  ], exp: [
    `At the close of this chronicle, in ${now}, ${realm} held ${count}.`,
    `Here, in ${now}, the record ends; ${realm} held ${count}.`,
    `Such was the realm in ${now}: ${realm} held ${count}.`,
  ], mod: [
    `As this chronicle closes, in ${now}, ${realm} holds ${count}.`,
    `At the time of writing, in ${now}, ${realm} holds ${count}.`,
    `At the close of this chronicle, in ${now}, ${realm} held ${count}.`,
  ] }[eraOf(state.entries[state.entries.length - 1])] ?? [`At the close of this chronicle, in ${now}, the empire held ${count}.`]));
  return lines.join("\n");
}

let lastExport = 0;
function exportHistory() {
  if (Date.now() - lastExport < 15000) return "Already exported a moment ago; UI.log has it.";
  lastExport = Date.now();
  poll();
  const text = historyText();
  // Always write it to UI.log between markers, so it can be copied out.
  // One line at a time (the log may cut long messages), and as warnings: the
  // game writes only warnings and errors to UI.log, never console.log.
  console.warn(`${LOG} ===== BEGIN CHRONICLE =====`);
  for (const line of text.split("\n")) {
    for (let i = 0; i < Math.max(1, line.length); i += 400) console.warn(`${LOG} | ${line.slice(i, i + 400)}`);
  }
  console.warn(`${LOG} ===== END CHRONICLE =====`);
  exportData(text);
  // VERIFY: clipboard access from the game UI.
  let copied = false;
  if (typeof UI !== "undefined" && typeof UI.setClipboardText === "function") copied = safe("clipboard", () => { UI.setClipboardText(text); return true; }, false);
  // The game can't write files, so UI.log is as far as it goes: the launcher
  // beside the reader keeps it from there.
  const keep = "(in %LOCALAPPDATA%\\Firaxis Games\\Sid Meier's Civilization VII\\Logs). To read it, double-click Open Book of Ages Reader in this mod's reader folder, or drop UI.log on the Book of Ages Reader there, before you next start Civ VII. The mod's README says where its folder is.";
  return copied
    ? `History copied to clipboard and written to UI.log ${keep}`
    : `History written to UI.log ${keep}`;
}

// The full chronicle and map replay as data for the Book of Ages Reader. Written as
// many short lines (the log may cut long ones), URI-encoded so no line has
// spaces in its payload; the page stitches them back together.
function exportData(text) {
  const m = state.map;
  const data = {
    format: "tg-chronicle", version: 2,
    title: `The History of ${realmName()}`,
    exportedAt: dateNow(), history: text,
    realm: safe("realm", realmName, null),
    ruler: SETTINGS.rulerEpithets ? safe("ruler", rulerName, null) : null,
    // Each entry with its sentence and headline, so the reader can show the log
    // without knowing how to word every kind of entry.
    entries: state.entries.map((e) => ({ ...e, text: safe("sentence", () => sentence(e, e.date), ""), headline: safe("headline", () => headlineFor(e), "") })),
    // The rest of what the panel shows, for the reader's other views.
    stats: state.stats ?? [],
    papers: state.papers ?? [],
    rivals: (state.rivals ?? []).map((r) => ({ ...r, text: safe("rival", () => rivalSentence(r), "") })),
    // Civic Heraldry's arms, if it's installed: your cities' and the realm's.
    arms: safe("arms", () => globalThis.tgHeraldry?.exportArms?.() ?? null, null),
    almanacs: state.almanacs ?? [],
    voyages: state.voyages ?? [],
    crossings: state.crossings ?? [],
    settlements: safe("stories", settlementStories, []),
    naturalWonders: safe("natural wonders", naturalWonders, []),
    victory: state.victory ?? null,
    legacy: state.legacy ?? [],
    monuments: safe("monuments", monuments, []),
    commanders: Object.values(state.commanders ?? {}).map(({ name, kind, down }) => ({ name, kind, down: !!down })),
    // Region and road names from Named Regions, with the chronicle entry that
    // records each one so the replay can show it from the right turn.
    labels: (safe("labels", () => globalThis.tgRegions?.labels?.(), null) ?? []).map((l) => ({
      ...l, entry: state.entries.findIndex((e) => (((["named", "road", "battle", "ruins", "wreck", "custom", "disaster", "quarter", "trade", "contested", "graveyard", "frontier", "harbour"].includes(e.type) || (e.type === "trace" && e.event === "seen") || (e.type === "discovery" && l.kind === "natural")) && e.name === l.name) || (e.type === "wonder" && !e.inherited && e.wonder === l.name))),
    })),
    // Terrain goes in c as the four broad kinds older readers know (1 water,
    // 2 land, 3 hills, 4 mountains); the detailed code of each change is in
    // cf, with its colour in terrainColours, for a page that draws them.
    // Rivers: a character a tile, "1" a river through it, "2" a navigable one.
    map: m ? { w: m.w, h: m.h, flipY: m.flipY, players: m.players, ...(m.river ? { river: m.river } : {}),
      frames: m.frames.map((f) => ({ ...f, c: f.c.map((v, j) => (j % 3 === 1 ? broadOf(v) : v)), cf: f.c.filter((_, j) => j % 3 === 1) })),
      terrainColours: Object.fromEntries(Object.entries(TERRAIN).map(([code, [colour]]) => [code, colour])) } : null,
  };
  // Base64 is about a quarter smaller than URI encoding. The game has no btoa,
  // so it's done here; URI encoding only if that fails.
  const json = JSON.stringify(data);
  let enc = null, id;
  try { enc = base64Utf8(json); id = `B-${Date.now().toString(36)}`; } catch (e) { enc = null; }
  if (!enc) { enc = encodeURIComponent(json); id = `U-${Date.now().toString(36)}`; }
  const size = 300, n = Math.ceil(enc.length / size);   // lines of about 370 characters, which the log keeps whole
  for (let i = 0; i < n; i++) console.warn(`${LOG} CHRONICLE-DATA ${id} ${i + 1}/${n} ${enc.slice(i * size, (i + 1) * size)}`);
  log(`Exported ${n} data lines (${Math.round(enc.length / 1024)} KB)`);
}

// Text as UTF-8, in base64 (the game's web view has no btoa).
function base64Utf8(str) {
  const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = [];
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  const out = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out.push(T[a >> 2] + T[((a & 3) << 4) | ((b ?? 0) >> 4)] + (b === undefined ? "=" : T[((b & 15) << 2) | ((c ?? 0) >> 6)]) + (c === undefined ? "=" : T[c & 63]));
  }
  return out.join("");
}

// ---------------------------------------------------------------- Gazette
// From the Modern Age, each turn opens with a newspaper front page of what
// happened since the last one: the biggest story as the headline, the rest
// below. Past front pages are kept in the panel's Gazette view.
const MASTHEADS = [
  [/FRENCH|FRANCE|NORMAN/, "Le Journal de {c}"], [/SPAIN|MEXICO/, "El Diario de {c}"],
  [/PRUSSIA|GERMAN/, "{c}er Allgemeine Zeitung"], [/RUSSIA/, "{c}skiye Vedomosti"],
  [/JAPAN|MEIJI/, "{c} Shimbun"], [/QING|MING|HAN|CHINA/, "{c} Ribao"],
  [/AMERICA/, "The {c} Herald"], [/BRITAIN|ENGLAND/, "The {c} Times"],
];
// Antiquity had no newspapers. Its public notices opened with whoever spoke:
// Rome posted its Acta Diurna in the Forum, Athens' decrees began "Resolved by
// the Council and People", Persia's kings "Thus says the King", Ashoka's
// edicts "Thus speaks the Beloved of the Gods"; the Han court sent out its
// dibao. The stone in Antiquity carries that line instead of a newspaper's name.
const ANTIQUITY_HEADS = [
  [/ROME/, "Acta Diurna Populi Romani"], [/GREECE/, "Resolved by the Council and People of {c}"],
  [/PERSIA/, "Thus Says the King"], [/MAURYA/, "Thus Speaks the Beloved of the Gods"],
  [/EGYPT/, "A Decree Set Up at {c}"], [/HAN/, "{c} Dibao"], [/ASSYRIA|BABYLON/, "The Annals of the King"],
  [/MAYA/, "The Stone of {c}"], [/KHMER/, "Siddhi! Svasti!"], [/AKSUM/, "By the Power of the Lord of Heaven"],
  [/CARTHAGE/, "To the Lady Tanit and the Lord Baal Hammon"], [/MISSISSIPPIAN|TONGA/, "As the Elders Tell It at {c}"],
];
// And the stone itself is each people's own: Rome's marble with its letters
// painted red; Greece's white marble, letters in even rows; Egypt's papyrus,
// headings in red ink and the lead in a cartouche; Han bamboo slips under a
// red seal; the Maurya's polished pillar stone and its wheel; Persia's carved
// rock beneath the winged disc; the clay tablets of Assyria and Babylon,
// edged with wedges; a Maya stela, its headline in glyph blocks; Aksum's dark
// granite; the pink sandstone of the Khmer; a Punic stele; and for peoples who
// kept no writing, a painted hide; any other people, a plain parchment. Stones
// cut before these looks keep Rome's. The look is chosen when the stone is cut,
// so it stays that people's even after the age turns.
const ANTIQUITY_STYLE = [
  [/ROME/, "roman"], [/GREECE/, "greek"], [/EGYPT/, "egyptian"], [/HAN/, "han"], [/MAURYA/, "maurya"], [/PERSIA/, "persian"],
  [/ASSYRIA|BABYLON/, "clay"], [/MAYA/, "maya"], [/AKSUM/, "aksum"], [/KHMER/, "khmer"], [/CARTHAGE/, "punic"],
  [/MISSISSIPPIAN|TONGA/, "hide"], [/SILLA/, "silla"],
];
const antiquityStyle = (type) => ANTIQUITY_STYLE.find(([re]) => re.test(String(type ?? "")))?.[1] ?? "parchment";
// How each looks on the game screen. text: "roman" cuts as Rome did (V for
// U, points between words, Roman numerals); "spaced" capitals in even rows;
// "caps" capitals; "ink" as written. ornament: "disc" a line with a disc or
// wheel at its centre, "wedges" a row of wedge marks. lead: "cartouche" or
// "blocks". seal: a red seal in the corner.
const STONE_STYLES = {
  roman:    { bg: "rgba(204,196,180,0.98)", ink: "#3a3329", head: "#7d2a1c", body: "#5c2418", border: "0.25rem solid rgba(90,82,68,0.9)", text: "roman" },
  greek:    { bg: "rgba(234,231,222,0.98)", ink: "#4a4a46", head: "#3e3e3a", body: "#4a4a46", border: "0.2rem solid rgba(150,146,136,0.9)", text: "spaced" },
  egyptian: { bg: "rgba(221,198,148,0.98)", ink: "#2a2116", head: "#a3281a", body: "#2a2116", border: "none", sides: "0.45rem solid rgba(168,128,72,0.9)", text: "ink", lead: "cartouche" },
  han:      { bg: "rgba(214,192,132,0.98)", ink: "#1d1a14", head: "#1d1a14", body: "#2c271d", border: "0.15rem solid rgba(120,96,52,0.9)", text: "ink", seal: "#b1261b" },
  maurya:   { bg: "rgba(216,186,142,0.98)", ink: "#4b3a26", head: "#4b3a26", body: "#5a4630", border: "0.25rem solid rgba(132,100,64,0.9)", text: "caps", ornament: "disc" },
  persian:  { bg: "rgba(172,162,146,0.98)", ink: "#2f2a24", head: "#5e4a1c", body: "#2f2a24", border: "0.25rem solid rgba(96,88,76,0.9)", text: "caps", ornament: "disc" },
  clay:     { bg: "rgba(190,150,106,0.98)", ink: "#4a2f1a", head: "#4a2f1a", body: "#553620", border: "0.15rem solid rgba(112,76,46,0.9)", radius: "1.2rem", text: "caps", ornament: "wedges" },
  maya:     { bg: "rgba(216,210,192,0.98)", ink: "#5a1e14", head: "#8e2318", body: "#5a1e14", border: "0.25rem solid rgba(142,35,24,0.55)", text: "caps", lead: "blocks" },
  aksum:    { bg: "rgba(88,84,80,0.98)", ink: "#e6e0d4", head: "#f2ecdf", body: "#d8d1c3", border: "0.25rem solid rgba(40,38,36,0.9)", text: "caps" },
  khmer:    { bg: "rgba(206,152,140,0.98)", ink: "#4a2420", head: "#4a2420", body: "#57302a", border: "0.25rem solid rgba(140,84,74,0.9)", text: "caps" },
  punic:    { bg: "rgba(220,212,190,0.98)", ink: "#463b2c", head: "#463b2c", body: "#52463a", border: "0.25rem solid rgba(120,110,90,0.9)", text: "caps" },
  hide:     { bg: "rgba(196,160,112,0.98)", ink: "#5a2c14", head: "#7a1f10", body: "#5a2c14", border: "0.15rem dashed rgba(90,44,20,0.85)", radius: "2rem 1.2rem 2.2rem 1.4rem", text: "ink" },
  parchment: { bg: "rgba(233,218,182,0.98)", ink: "#3b2a18", head: "#3b2a18", body: "#46331f", border: "0.12rem solid rgba(128,96,56,0.8)", radius: "0.3rem", text: "ink" },
  silla:    { bg: "rgba(190,186,176,0.98)", ink: "#33302b", head: "#33302b", body: "#3d3a34", border: "0.25rem solid rgba(100,96,88,0.9)", text: "caps" },
};
// Stones from before this cut a newspaper's name ("The Roma Gazette"): shown
// as a proclamation instead.
const stoneHead = (m) => String(m ?? "").replace(/^The (.+) Gazette$/, "Proclaimed at $1");
function stoneText(t, how, carve) {
  if (how === "roman") return carve(t);
  if (how === "spaced" || how === "caps") return String(t ?? "").toUpperCase();
  return String(t ?? "");
}
// A line with a disc at its centre (Persia's winged disc, the Maurya's wheel),
// or a row of wedge marks (a clay tablet's edge).
function stoneOrnament(kind, color) {
  const row = el("div", { display: "flex", justifyContent: "center", alignItems: "center", margin: "0.25rem 0 0.15rem" });
  if (kind === "wedges") {
    for (let i = 0; i < 9; i++) row.appendChild(el("div", { width: "0", height: "0", borderLeft: "0.22rem solid transparent", borderRight: "0.22rem solid transparent",
      borderTop: `0.42rem solid ${color}`, margin: "0 0.28rem", opacity: "0.75" }));
    return row;
  }
  row.appendChild(el("div", { width: "5rem", borderTop: `0.12rem solid ${color}`, opacity: "0.8" }));
  row.appendChild(el("div", { width: "0.55rem", height: "0.55rem", border: `0.12rem solid ${color}`, borderRadius: "50%", margin: "0 0.4rem" }));
  row.appendChild(el("div", { width: "5rem", borderTop: `0.12rem solid ${color}`, opacity: "0.8" }));
  return row;
}
function masthead() {
  const cap = safe("capital", () => Players.get(me()).Cities.getCities().find((c) => c.isCapital), null);
  const c = cap ? compose(cap.name) : civInfo(me()).name;
  const type = civInfo(me()).type;
  if (safe("age", ageRank, 2) === 0) return (ANTIQUITY_HEADS.find(([re]) => re.test(type))?.[1] ?? "Proclaimed at {c}").replace("{c}", c);
  const tpl = MASTHEADS.find(([re]) => re.test(type))?.[1] ?? "The {c} Gazette";
  return tpl.replace("{c}", c);
}

// Why a ruler earned their epithet.
const EPITHET_REASON = {
  great: "for a reign of conquest, learning and grandeur", conqueror: "for the cities won by the sword",
  builder: "for the wonders raised in the reign", navigator: "for the voyages made in the reign",
  lawgiver: "for the laws and charters of the reign", wise: "for the learning that flourished in the reign",
  magnificent: "for the splendour of the realm's cities", founder: "for the many settlements founded in the reign",
  peacemaker: "for the peace made in the reign", unfortunate: "for the cities lost in the reign",
};
const CRISIS_TELL = {
  plague: "broke out in {cap} and spread through the realm",
  invasion: "began, as warbands poured across the frontiers",
  revolts: "began: the provinces rose against the crown",
  religion: "began, setting faith against faith",
  revolution: "began, and every throne trembled",
  crisis: "began",
};
const COMMAND_WORD = { land: "an army", sea: "a fleet", air: "a squadron" };
function almanacText(e) {
  const list = `${e.of} greatest`;
  const ours = e.ours ? `${e.ours} of the ${list} were ours` : `none of ours was among the ${list}`;
  const over = e.prevTop ? `, overtaking ${e.prevTop}` : "";
  const moves = [e.rose?.length ? `${listOf(e.rose)} entered the list` : "", e.fell?.length ? `${listOf(e.fell)} fell from it` : ""].filter(Boolean).join(", and ");
  const top = e.first ? `named ${e.top} the greatest city of the known world${over}`
    : `named ${e.top}${e.topCiv ? ` of ${e.topCiv}` : ""} the greatest city of the known world${over}`;
  return `the year's almanac ${top}; ${ours}${moves ? `. ${cap(moves)}` : ""}.`;
}
const DISASTER_TELL = {
  flood: (n, p) => `${n} drowned the fields about ${p ?? "the river"}`,
  eruption: (n, p) => `${n} rained fire and ash on ${p ?? "the land about"}`,
  duststorm: (n, p) => `${n} buried the fields about ${p ?? "the plains"} in dust`,
  blizzard: (n, p) => `${n} left ${p ?? "the land"} snowed in`,
  storm: (n, p) => `${n} lashed the coast about ${p ?? "the sea"}`,
  drought: (n, p) => `${n} parched the land about ${p ?? "the plains"}`,
};
function disasterText(e) {
  const f = DISASTER_TELL[e.kind] ?? ((n, p) => `${n} struck${p ? ` near ${p}` : ""}`);
  // Floods and eruptions enrich the land they strike (Named Regions measures it).
  const after = e.gain > 0 ? (e.kind === "eruption" ? "; the ash left the fields about it the richer" : e.kind === "flood" ? "; the silt it left behind made the fields the richer" : "") : "";
  return `${f(mid(e.name), e.near)}${after}.`;
}

const STORY_WEIGHT = { war: 9, peace: 8, captured: 8, lost: 9, title: 7, battle: 7, wreck: 6, alliance: 7, allianceEnd: 6, razed: 7, ruins: 6, wonder: 6,
  age: 10, founded: 4, renamed: 3, road: 2, canal: 6, named: 1, fallen: 10, discovery: 5, trade: 3, charter: 8, milestone: 7, quarter: 3,
  epithet: 7, almanac: 4, crisis: 9, crisisEnd: 5, victory: 20, defeat: 15, celebration: 7, legacy: 7, religion: 9, pantheon: 6, converted: 6, faithSpread: 5, commander: 3, commanderFell: 6, commanderBack: 2, voyage: 7, disaster: 6, trace: 2, contested: 6, graveyard: 5, veteran: 5, veteranFell: 6, honour: 9, treasure: 6, memorial: 7, pole: 8, sister: 5, sisterWar: 5, frontier: 4, harbour: 3, seat: 6 };
// A disaster as the papers of the day had it. Its name ("the Great Flood of
// 1907", "der Ausbruch am Eyjafjallajökull VII") is given later, by history:
// the map, the chronicle and "On this day" keep it, the papers don't. A
// volcano is named, as people at the time knew it.
const ORDINAL_INDEX = Object.fromEntries(["second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth",
  "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"].map((w, i) => [w, i + 2]));
// The mountain, from an eruption's name, for chronicles that didn't keep it
// apart (Named Regions' forms: "the Eruption of Etna", "der Ausbruch am Etna",
// "l'Éruption de l'Etna", "la Erupción del Etna", "Eruptio Etna").
function volcanoOf(e) {
  if (e.volcano) return e.volcano;
  const name = String(e.name ?? "").replace(/ [IVXLC]+$/, "");
  const m = name.match(/^the (?:\S+ )?Eruption of (.+)$/i) ?? name.match(/^der Ausbruch am (.+)$/) ?? name.match(/^l'Éruption (?:de l'|de la |du |des |de |d')(.+)$/)
    ?? name.match(/^la Erupción (?:del |de la |de los |de las |de )(.+)$/) ?? name.match(/^Eruptio (?!Magna\b)(.+)$/);
  const v = m?.[1]?.trim();
  return v && !/^\d/.test(v) ? v.replace(/^the /, "") : null;
}
function disasterCount(e) {
  if (e.count > 0) return e.count;
  const name = String(e.name ?? "");
  const rn = name.match(/ ([IVXLC]+)$/)?.[1];
  if (rn) { let n = 0, last = 0; for (const c of [...rn].reverse()) { const v = { I: 1, V: 5, X: 10, L: 50, C: 100 }[c]; n += v < last ? -v : v; last = Math.max(last, v); } return n; }
  const ord = name.match(/^the (\w+) /i)?.[1]?.toLowerCase();
  return ORDINAL_INDEX[ord] ?? (/^the \d+(st|nd|rd|th) /i.test(name) ? parseInt(name.slice(4), 10) : 1);
}
// [first, again] with a settlement to name, then [first, again] without one.
const DISASTER_HEADS = {
  flood: ["FLOODS STRIKE", "FLOODS RETURN TO", "FLOODS STRIKE THE REALM", "FLOODS RETURN"],
  eruption: ["VOLCANO ERUPTS ABOVE", "VOLCANO ERUPTS AGAIN ABOVE", "VOLCANO ERUPTS", "VOLCANO ERUPTS AGAIN"],
  duststorm: ["DUST STORM BURIES", "DUST STORMS RETURN TO", "DUST STORMS SWEEP THE PLAINS", "DUST STORMS RETURN"],
  blizzard: ["BLIZZARD CUTS OFF", "BLIZZARDS RETURN TO", "BLIZZARDS SWEEP THE LAND", "BLIZZARDS RETURN"],
  storm: ["GREAT STORM STRIKES", "GREAT STORM STRIKES AGAIN AT", "GREAT STORM STRIKES THE COAST", "GREAT STORM STRIKES AGAIN"],
  drought: ["DROUGHT GRIPS", "DROUGHT RETURNS TO", "DROUGHT GRIPS THE LAND", "DROUGHT RETURNS"],
};
function disasterHeadline(e) {
  const U = (t) => String(t ?? "").toUpperCase();
  const again = disasterCount(e) > 1, at = e.near ? U(e.near) : null;
  const volcano = e.kind === "eruption" ? volcanoOf(e) : null;
  if (volcano) return again ? `${U(volcano)} ERUPTS AGAIN` : `${U(volcano)} ERUPTS${at ? ` ABOVE ${at}` : ""}`;
  const h = DISASTER_HEADS[e.kind] ?? ["DISASTER STRIKES", "DISASTER STRIKES AGAIN AT", "DISASTER STRIKES", "DISASTER STRIKES AGAIN"];
  return at ? `${h[again ? 1 : 0]} ${at}` : h[again ? 3 : 2];
}
function headlineFor(e) {
  e = withCivRefs(e);
  const U = (t) => String(t ?? "").toUpperCase();
  switch (e.type) {
    case "founded":  return `NEW SETTLEMENT AT ${U(e.name)}`;
    case "renamed":  return `${U(e.from)} RENAMED ${U(e.to)}`;
    case "captured": return e.how === "joined" ? `${U(e.name)} JOINS THE REALM` : e.how === "ceded" ? (e.from ? `${U(e.from)} CEDES ${U(e.name)}` : `${U(e.name)} CEDED TO US`)
      : e.fromFree ? `${U(e.name)} TAKEN` : e.again ? `${U(e.name)} RETAKEN FROM ${U(e.from)}` : `${U(e.name)} TAKEN FROM ${U(e.from)}`;
    case "lost":     return e.how === "liberated" ? `${U(e.name)} LIBERATED` : e.how === "ceded" ? `${U(e.name)} CEDED TO ${U(e.to ?? "OTHERS")}`
      : e.free ? `${U(e.name)} GOES FREE` : e.again ? `${U(e.to)} RETAKES ${U(e.name)}` : `${U(e.name)} FALLS TO ${U(e.to)}`;
    case "razed":    return `${U(e.name)} DESTROYED`;
    case "ruins":    return `${U(e.city)} LIES IN RUINS`;
    case "trace":    return e.event === "lost" ? "" : `RELIC OF A FORGOTTEN PEOPLE FOUND`;
    case "contested": return `${U(e.town || "FRONTIER")} CHANGES HANDS AGAIN: ${U(mid(e.name))}`;
    case "veteran": return `THE TROOPS HAVE A NAME FOR THEM: ${U(mid(e.name))}`;
    case "veteranFell": return `${U(mid(e.name))} FALL AT LAST`;
    case "graveyard": return `ANOTHER SHIP LOST IN ${U(mid(e.region || "THE DEEP"))}: SAILORS NAME IT ${U(mid(e.name))}`;
    case "wreck":    return e.mine ? `${U(e.ship)} LOST ${U(e.where)}` : `${U(e.adj)} SHIP ${U(e.ship)} SUNK ${U(e.where)}`;
    case "wonder":   return `${U(e.wonder)} COMPLETED AT ${U(e.city)}`;
    case "war":      return e.other ? `${U(e.other)} AND ${U(e.enemy)} AT WAR` : `WAR WITH ${U(e.enemy)}!`;
    case "peace":    return e.ageEnd ? "THE GUNS FALL SILENT AS THE AGE TURNS" : `PEACE! ${U(e.treaty)} SIGNED`;
    case "battle":   return `${U(e.name)}${e.fell ? `: ${e.fell} UNITS LOST` : ""}`;
    case "named":    return `EXPEDITION CHARTS ${U(mid(e.name))}`;
    case "road":     return `${U(mid(e.name))} OPENS`;
    case "canal":    return e.foreign ? "" : `${U(mid(e.name))} OPENS: THE SEAS ARE JOINED`;
    case "honour":   return e.kind === "royal" ? `${U(e.city)} MADE A ROYAL CITY`
      : [`${U(e.city)} CROWNED FOR ITS VALOUR`, `${U(e.city)} HONOURED FOR ITS LOYALTY`, `${U(e.city)} AWARDED ${U(e.award)}`][e.era ?? 2];
    case "memorial": return `${U(mid(e.name))} ${e.era === 2 ? "UNVEILED" : "RAISED"} AT ${U(e.city)}`;
    case "pole":     return e.by ? `OUR EXPEDITION REACHES THE ${e.pole === "north" ? "NORTHERN" : "SOUTHERN"} ICE` : `WORLD FIRST: OUR PEOPLE REACH THE ${e.pole === "north" ? "NORTHERN" : "SOUTHERN"} ICE`;
    case "sister":   return e.era === 2 ? `${U(e.mine)} AND ${U(e.theirs)} TWINNED` : `${U(e.mine)} AND ${U(e.theirs)} SWEAR FRIENDSHIP`;
    case "sisterWar": return `WAR SETS ${U(e.pairs?.[0]?.[0] ?? "OUR CITY")} AGAINST ITS SISTER ${U(e.pairs?.[0]?.[1] ?? "")}`.trim();
    case "frontier": return `THE BORDER WITH ${U(e.rival ?? "OUR NEIGHBOURS")} NOW CALLED ${U(mid(e.name))}`;
    case "arms":     return e.cmd ? `${U(e.city)} TAKES UP THE ARMS OF ${U(e.of)}` : e.aug ? (/^its (new name|new standing as the capital|conquest)$/.test(e.for ?? "") ? `NEW ARMS FOR ${U(e.city)}` : `NEW HONOURS ON THE ARMS OF ${U(e.city)}`) : `ARMS GRANTED TO ${U(e.city)}`;
    case "harbour":  return `${U(e.city)} GROWS INTO A GREAT PORT`;
    case "seat":     return e.was ? `${U(e.title)} MOVES TO ${U(e.city)}` : `${U(e.city)} MADE ${U(e.title)}`;
    case "treasure": return e.lost ? "TREASURE FLEET LOST AT SEA" : e.n === 1 ? `TREASURE FLEET REACHES ${U(e.port ?? "PORT")}` : `${U(ordinal(e.n))} TREASURE FLEET IN PORT`;
    case "title":    return `${U(mid(e.to))} PROCLAIMED`;
    case "alliance": return `ALLIANCE WITH ${U(e.other)}: ${U(mid(e.name))}`;
    case "allianceEnd": return `${U(mid(e.name))} ${e.war ? "BROKEN" : "DISSOLVED"}`;
    case "age":      return `A NEW AGE DAWNS`;
    case "fallen":   return `THE FALL OF ${U(e.civ)}`;
    case "milestone": return milestoneHeadline(e);
    case "quarter":  return `${U(mid(e.name))} OF ${U(e.city)} WINS RENOWN`;
    case "epithet":  return e.key === "unfortunate" ? `${U(e.ruler)}: THE PEOPLE MURMUR` : `HAIL ${U(e.ruler)}!`;
    case "almanac":  return e.prevTop ? `${U(e.top)} OVERTAKES ${U(e.prevTop)}` : e.first || e.debut ? `${U(e.top)} THE GREATEST CITY IN THE WORLD`
      : `ALMANAC: ${U(e.top)} STILL THE GREATEST CITY`;
    case "crisis":   return `${U(mid(e.name))}!`;
    case "crisisEnd": return `${U(mid(e.name))} AT AN END`;
    case "pantheon": return "THE PEOPLE HONOUR THEIR GODS";
    case "legacy": return `${e.final ? "A LEGACY ASSURED" : "A MILESTONE PASSED"}: ${U(String(e.pathName ?? e.path).replace(/^the /i, ""))}`;
    case "religion": return `A NEW FAITH: ${U(e.name)}`;
    case "converted": return `${U((e.cities ?? [])[0] ?? "A CITY")}${(e.cities ?? []).length > 1 ? " AND OTHERS" : ""} TURN${(e.cities ?? []).length > 1 ? "" : "S"} TO ${U(e.to ?? "ANOTHER FAITH")}`;
    case "faithSpread": return `${U(e.name)} SPREADS TO ${U(e.civ)}`;
    case "celebration": return `FESTIVITIES IN ${U(e.cap ?? "THE CAPITAL")}${e.whyHead ? `: ${e.whyHead}` : `: ${celebrationHead(e)}`}`;
    case "victory": return ({ military: "VICTORY! THE WORLD BOWS TO", science: "VICTORY! TO THE STARS:", culture: "VICTORY! ALL THE WORLD ADMIRES", economic: "VICTORY! THE WORLD'S BANKER:", score: "VICTORY! FIRST AMONG NATIONS:" }[e.kind] ?? "VICTORY!") + ` ${U(mid(e.realm ?? "the empire"))}`;
    case "defeat": return `${U(e.winner ?? "A RIVAL")} WINS ${U(VICTORY_WORD[e.kind] ?? "")} VICTORY`.replace("  ", " ");
    case "commander": return e.kind === "base" ? `${U(e.name)} OPENS` : `${U(e.name)} TAKES COMMAND`;
    case "commanderFell": return e.kind === "sea"
      ? `${U(e.name)}${/S$/i.test(e.name) ? "'" : "'S"} FLEET BEATEN${e.near ? ` OFF ${U(e.near)}` : ""}`
      : `${U(e.name)} BEATEN${e.near ? ` NEAR ${U(e.near)}` : ""}`;
    case "commanderBack": return `${U(e.name)} RETURNS`;
    case "voyage":   return VOYAGE_HEAD[e.kind] ?? "A GREAT VOYAGE";
    case "disaster": return disasterHeadline(e);
    case "discovery": return `EXPLORERS BEHOLD ${U(mid(e.name))}`;
    case "trade":    return `${U(mid(e.name))} OPENS TO MERCHANTS`;
    case "charter":  return e.modern ? (e.charter === "dominion" ? "DOMINION STATUS FOR THE COLONIES" : e.charter === "commonwealth" ? "A COMMONWEALTH OF NATIONS" : "COLONIES MADE PROVINCES OF THE REALM")
      : e.charter === "company" ? "COMPANY GRANTED THE NEW LANDS" : e.charter === "free" ? "NEW LANDS OPENED TO FREE SETTLERS" : "ROYAL CHARTER FOR THE NEW LANDS";
    default:         return "";
  }
}

// Ship losses in the gazette: a line for each side at the foot of the page
// ("THREE OF OUR SHIPS LOST", "FOUR PRUSSIAN SHIPS SUNK"), never the lead
// while there's other news. A ship or two lost in a quiet turn makes no
// paper at all. (A fleet commander beaten at sea is a major story; see
// storyWeight.) Old issues, printed before, are tidied the same way, from
// their headlines. This section is shared with the Book of Ages Reader.
const NUMBER_WORDS = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE"];
const OUR_LOSS = / LOST (?:OFF |IN |AT |NEAR )/;
const THEIR_LOSS = /^\s*(.*?)\s*SHIP .+ SUNK(?: (?:OFF|IN|AT|NEAR) .*)?$/;
const isShipLossLine = (l) => OUR_LOSS.test(l) || THEIR_LOSS.test(l);
// Lines for the ship-loss headlines given: one per side.
function shipLossLines(lines) {
  const ours = lines.filter((l) => OUR_LOSS.test(l) && !THEIR_LOSS.test(l));
  const theirs = new Map();
  for (const l of lines) {
    const m = l.match(THEIR_LOSS);
    if (m && !ours.includes(l)) theirs.set(m[1], [...(theirs.get(m[1]) ?? []), l]);
  }
  const count = (n) => NUMBER_WORDS[n] ?? String(n);
  const out = [];
  if (ours.length === 1) out.push(ours[0]);
  else if (ours.length > 1) out.push(`${count(ours.length)} OF OUR SHIPS LOST`);
  for (const [adj, ls] of theirs) out.push(ls.length === 1 ? ls[0] : `${count(ls.length)} ${adj ? `${adj} ` : ""}SHIPS SUNK`);
  return out;
}
// An issue put right. `subFor(headline, issue)` finds the story behind a
// headline promoted to the lead (or null). Returns the issue, changed or not, or null
// if it held nothing but a ship or two lost.
function tidyIssue(p, subFor) {
  const lines = [p.lead, ...(p.others ?? [])];
  const losses = lines.filter(isShipLossLine);
  if (!losses.length) return p;
  const news = lines.filter((l) => !isShipLossLine(l));
  const summary = shipLossLines(losses);
  let t;
  if (!news.length) {
    if (losses.length < 3) return null;
    t = { ...p, lead: summary[0], sub: null, others: summary.slice(1, 5) };
  } else if (isShipLossLine(p.lead)) t = { ...p, lead: news[0], sub: subFor(news[0], p) ?? null, others: [...news.slice(1), ...summary].slice(0, 4) };
  else t = { ...p, others: [...news.slice(1), ...summary].slice(0, 4) };
  const same = t.lead === p.lead && t.sub === p.sub && t.others.join("\n") === (p.others ?? []).join("\n");
  return same ? p : t;
}
// All issues: returns how many changed (or went).
function tidyPapers(papers, subFor) {
  if (!Array.isArray(papers)) return { papers, changed: 0 };
  let changed = 0;
  const out = [];
  for (const p of papers) {
    const t = tidyIssue(p, subFor);
    if (t !== p) changed++;
    if (t) out.push(t);
  }
  return { papers: out, changed };
}

// How big a story is. A fleet commander beaten at sea is a major one.
function storyWeight(e) {
  if (e.inherited) return 0;
  if (e.type === "commanderFell" && e.kind === "sea") return 8;
  if (e.type === "commander" && e.kind === "base") return 2;
  if ((e.type === "lost" || e.type === "captured") && e.how) return e.how === "liberated" ? 6 : 7;
  return STORY_WEIGHT[e.type] ?? 0;
}
// ------------------------------------------------------------- The paper's colour
// A paper is more than its headlines. Over the lead, the section it runs in;
// under it, a byline from one of the paper's own correspondents (invented, and
// kept for the age, so the same names come back); now and then a reader's
// letter about the news, an oddity from the provinces, a small advertisement,
// and word that a long war goes on. Each letter, oddity and advert is printed
// at most once a game (state.paperUsed). Each in the manner of its age: Antiquity's
// heralds and scrawls on the walls, Exploration's advices and letters signed
// "Cato", the Modern daily's correspondents and "Disgusted". The news is the
// chronicle's own; the rest is colour, made up. Chosen by the issue, so an
// issue reads the same each time it's shown.
const FLAVOUR = { letterOneIn: 3, briefOneIn: 3, advertOneIn: 5, warDragsAfter: 8, warDragsEvery: 6 };
// The section a story runs in: [Exploration, Modern]. Antiquity has none.
const KICKER_OF = {
  war: "front", battle: "front", captured: "front", lost: "front", commanderFell: "front", memorial: "front", treasure: "front", razed: "front",
  peace: "peace", alliance: "abroad", allianceEnd: "abroad", fallen: "abroad",
  milestone: "learning", discovery: "learning", trace: "learning",
  wonder: "arts", quarter: "arts", honour: "court", epithet: "court", age: "court", celebration: "court", legacy: "court", crisis: "court", crisisEnd: "court",
  wreck: "ships", voyage: "ships", graveyard: "ships", harbour: "ships", canal: "ships",
  founded: "home", renamed: "home", road: "home", contested: "home", charter: "home", frontier: "home", seat: "home",
  disaster: "calamity", almanac: "cities", religion: "faith", pantheon: "faith", converted: "faith", faithSpread: "faith", victory: "stop",
};
const KICKERS = {
  front: ["Advices from the Front", "FROM THE FRONT"], peace: ["Of the Peace", "PEACE"], abroad: ["Foreign Intelligence", "FOREIGN AFFAIRS"],
  learning: ["Of Learning and Invention", "SCIENCE AND LEARNING"], arts: ["Of Publick Works", "THE ARTS"], court: ["Court News", "COURT CIRCULAR"],
  ships: ["Shipping News", "SHIPPING INTELLIGENCE"], home: ["From the Provinces", "HOME NEWS"], calamity: ["Of Calamities", "DISASTER"],
  cities: ["Of the Great Cities", "CITIES OF THE WORLD"], faith: ["Ecclesiastical Intelligence", "CHURCH AND FAITH"], stop: ["Extraordinary", "STOP PRESS"],
};
// Which correspondent covers a story.
const DESK_OF = { front: "war", peace: "war", abroad: "abroad", learning: "science", arts: "home", court: "court", ships: "ships", home: "home",
  calamity: "home", cities: "abroad", faith: "court", stop: "court" };
// The paper's staff, by the language of the realm.
const STAFF_NAMES = {
  english: [["Arthur", "Edmund", "Walter", "Henry", "Frederick", "Albert", "Edith", "Margaret", "Harriet", "Charlotte", "Lionel", "Agnes"],
    ["Fenwick", "Pargeter", "Whitlock", "Ashby", "Crane", "Holloway", "Marchbanks", "Thorne", "Hartley", "Pennington", "Sowerby", "Lisle"]],
  german: [["Albrecht", "Friedrich", "Gustav", "Heinrich", "Otto", "Ernst", "Clara", "Lotte", "Margarete", "Johanna", "Konrad", "Hedwig"],
    ["Vogt", "Brenner", "Kessler", "Hartmann", "Seidel", "Rademacher", "Falk", "Winterfeld", "Ostermann", "Lindner", "Reuter", "Hoffmeister"]],
  french: [["Émile", "Jules", "Gaston", "Lucien", "Henri", "Odette", "Marguerite", "Camille", "Armand", "Séverine", "Théo", "Adèle"],
    ["Duval", "Marchand", "Lefebvre", "Rochefort", "Garnier", "Vasseur", "Morel", "Thibault", "Fournier", "Lacombe", "Perrin", "Delorme"]],
  spanish: [["Joaquín", "Ramón", "Ignacio", "Esteban", "Mercedes", "Lucía", "Alfonso", "Rafael", "Inés", "Pilar", "Tomás", "Benito"],
    ["Ortega", "Salcedo", "Barrientos", "Montalvo", "Cifuentes", "Arriaga", "Velarde", "Quiroga", "Lozano", "Echeverría", "Navas", "Prieto"]],
};
// Each people's names, as parts put together in their own manner, so a
// game's reporters and the readers who write in are drawn from one pool and
// rarely repeat. A part is a list; a list of pairs is [his, hers] (Sokolov,
// Sokolova); {m, f} lists are by sex. {father} is a man's given name. The
// form says how the parts go together (family name first where that is the
// custom); left out, it's "{given} {family}".
const NAME_STYLES = {
  english: { given: STAFF_NAMES.english[0], family: STAFF_NAMES.english[1] },
  german: { given: STAFF_NAMES.german[0], family: STAFF_NAMES.german[1] },
  french: { given: STAFF_NAMES.french[0], family: STAFF_NAMES.french[1] },
  spanish: { given: STAFF_NAMES.spanish[0], family: STAFF_NAMES.spanish[1] },
  japanese: { form: "{family} {given}", given: { m: ["Kenjiro", "Hideo", "Shuzo", "Eiichi", "Takeshi", "Seiji"], f: ["Tomoe", "Haruko", "Fumiko", "Kiyo", "Masako", "Shizue"] },
    family: ["Tanaka", "Yamamoto", "Sasaki", "Kobayashi", "Inoue", "Matsuda", "Okada", "Ishikawa"] },
  chinese: { form: "{family} {given}", given: { m: ["Wenjun", "Deming", "Bowen", "Zhiyuan", "Shaoqing", "Jinghui"], f: ["Shuhua", "Yuzhen", "Ruolan", "Meiling", "Huifang", "Xiuying"] },
    family: ["Li", "Wang", "Zhang", "Chen", "Liu", "Zhou", "Huang", "Zhao"] },
  korean: { form: "{family} {given}", given: { m: ["Minho", "Seongsu", "Donghyeon", "Jaewon", "Taeho", "Yeongsu"], f: ["Hyejin", "Jiwon", "Miryeong", "Sunhui", "Eunjeong", "Okja"] },
    family: ["Kim", "Park", "Choi", "Yi", "Jeong", "Han", "Kang", "Yun"] },
  viet: { form: "{family} {middle} {given}", middle: { m: ["Van", "Duc", "Quang", "Huu"], f: ["Thi", "Ngoc", "Thu"] },
    given: { m: ["Thanh", "Minh", "Huy", "Phuc", "Long", "Tuan"], f: ["Lan", "Mai", "Hoa", "Huong", "Linh", "Thao"] }, family: ["Nguyen", "Tran", "Le", "Pham", "Vo", "Dang", "Bui", "Do"] },
  roman: { form: { m: "{praenomen} {nomen}", f: "{nomen} {order}" }, praenomen: ["Gaius", "Lucius", "Aulus", "Quintus", "Titus", "Marcus", "Sextus", "Gnaeus"],
    nomen: [["Valerius", "Valeria"], ["Fabius", "Fabia"], ["Sempronius", "Sempronia"], ["Aurelius", "Aurelia"], ["Cornelius", "Cornelia"], ["Annius", "Annia"], ["Licinius", "Licinia"], ["Pomponius", "Pomponia"]],
    order: ["Maior", "Minor", "Secunda", "Tertia", "Paulla", "Prima"], given: { m: ["Gaius"], f: ["Valeria"] } },
  greek: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Demetrios", "Lysandros", "Kleon", "Nikias", "Philon", "Ariston", "Kallias", "Theron"], f: ["Theodora", "Phaidra", "Kleio", "Melitta", "Arete", "Nikaso"] } },
  egyptian: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Nebamun", "Ipuy", "Paneb", "Huy", "Khonsu", "Pashed", "Ramose", "Userhat"], f: ["Henut", "Merit", "Tuya", "Iset", "Nebet", "Wiay"] } },
  carthage: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Bodashtart", "Abdmelqart", "Bomilcar", "Magon", "Hanno", "Himilco", "Gisco", "Baalyaton"], f: ["Arishat", "Batbaal", "Elishat", "Sapanbaal", "Amotmelqart", "Shibbolet"] } },
  mesopotamian: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Nabu-nadin", "Shamash-eriba", "Adad-ahu-iddina", "Ilu-ibni", "Marduk-zakir", "Ashur-belu"], f: ["Belessunu", "Amat-Mamu", "Ishtar-ummi", "Beltani", "Tabni-Ishtar", "Iltani"] } },
  oldPersian: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Arshama", "Bagadata", "Farnaka", "Datiya", "Ushtana", "Mithradata", "Bagapana", "Vahauka"], f: ["Artunis", "Irdabama", "Abbamush", "Uduparna", "Rtakama", "Mandana"] } },
  qajar: { form: { m: "{pre} {given} {nisba}", f: "{given} Khanum" }, pre: ["Mirza", "Hajji", "Mirza", "Aqa"],
    given: { m: ["Hasan", "Reza", "Ali", "Mahmud", "Abbas", "Taqi", "Javad", "Hossein"], f: ["Fatemeh", "Zahra", "Khadijeh", "Maryam", "Roqayyeh", "Tahereh"] },
    nisba: ["Tabrizi", "Kermani", "Shirazi", "Esfahani", "Qazvini", "Kashani", "Hamadani", "Yazdi"] },
  arabic: { form: { m: ["{given} ibn {father}", "{given} al-{nisba}", "{given} ibn {father} al-{nisba}"], f: ["{given} bint {father}"] },
    given: { m: ["Ahmad", "Yahya", "Ali", "Yusuf", "Ishaq", "Umar", "Hasan", "Ibrahim"], f: ["Fatima", "Zaynab", "Ruqayya", "Maryam", "Khadija", "Aisha"] },
    nisba: ["Baghdadi", "Basri", "Kufi", "Wasiti", "Dimashqi", "Misri", "Anbari", "Raqqi"] },
  ottoman: { form: { m: "{given} {second} {title}", f: "{given} Hanim" }, title: ["Bey", "Efendi"],
    given: { m: ["Mehmed", "Hasan", "Osman", "Selim", "Ismail", "Ahmed", "Mustafa", "Halil"], f: ["Emine", "Fatma", "Zehra", "Huriye", "Saliha", "Munire"] },
    second: ["Tevfik", "Fehmi", "Nuri", "Sabit", "Hakki", "Rifat", "Sami", "Zihni"] },
  maurya: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Chandrasena", "Devadatta", "Somadeva", "Upagupta", "Dharmapala", "Vasudeva", "Isidatta", "Nagasena"], f: ["Kalyani", "Bhadrika", "Sumitra", "Dhammadinna", "Uttara", "Revati"] } },
  tamil: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Kandan", "Senthil", "Maran", "Kari", "Nedumaran", "Sattan", "Kumaran", "Velan"], f: ["Kayal", "Valli", "Kothai", "Nangai", "Ponni", "Semponnai"] } },
  mughal: { form: { m: ["{pre} {given}", "{given} {khan}"], f: "{given} {begum}" }, pre: ["Mirza", "Sheikh", "Mir", "Khwaja", "Mulla", "Hakim"], khan: ["Khan", "Beg"],
    given: { m: ["Abdul Qadir", "Ghulam Hussain", "Hasan Ali", "Muhammad Salih", "Inayatullah", "Zainuddin", "Murad Ali", "Abdul Hamid"], f: ["Nur", "Zeb-un-Nisa", "Mihr-un-Nisa", "Gulbadan", "Zinat", "Hamida"] },
    begum: ["Begum", "Bibi"] },
  nepali: { form: "{given} {middle} {family}", middle: { m: ["Bahadur", "Prasad", "Lal", "Raj", "Man"], f: ["Kumari", "Devi", "Maya"] },
    given: { m: ["Bhim", "Krishna", "Hari", "Ram", "Dhan", "Gopal"], f: ["Sita", "Laxmi", "Gita", "Kamala", "Durga", "Parvati"] },
    family: ["Thapa", "Shrestha", "Rana", "Gurung", "Pradhan", "Joshi", "Adhikari", "Karki"] },
  russian: { given: { m: ["Pyotr", "Dmitri", "Nikolai", "Ivan", "Sergei", "Alexei", "Mikhail", "Fyodor"], f: ["Anna", "Yelena", "Olga", "Natalya", "Sofia", "Vera"] },
    family: [["Sokolov", "Sokolova"], ["Volkov", "Volkova"], ["Orlov", "Orlova"], ["Petrov", "Petrova"], ["Zaitsev", "Zaitseva"], ["Belov", "Belova"], ["Morozov", "Morozova"], ["Lebedev", "Lebedeva"]] },
  bulgarian: { given: { m: ["Boris", "Todor", "Stoyan", "Hristo", "Ivan", "Georgi", "Petar", "Asen"], f: ["Elena", "Maria", "Raina", "Vela", "Tsveta", "Neda"] },
    family: [["Stoyanov", "Stoyanova"], ["Dimitrov", "Dimitrova"], ["Kolev", "Koleva"], ["Georgiev", "Georgieva"], ["Ivanov", "Ivanova"], ["Nikolov", "Nikolova"], ["Petkov", "Petkova"], ["Todorov", "Todorova"]] },
  norse: { given: { m: ["Thorvald", "Bjarni", "Ketill", "Gunnar", "Hallgrim", "Orm", "Snorri", "Kolbein"], f: ["Gudrun", "Hallgerd", "Asta", "Thora", "Ingibjorg", "Sigrid"] },
    family: [["Eiriksson", "Eiriksdottir"], ["Haraldsson", "Haraldsdottir"], ["Olafsson", "Olafsdottir"], ["Grimsson", "Grimsdottir"], ["Sveinsson", "Sveinsdottir"], ["Thorsson", "Thorsdottir"], ["Ketilsson", "Ketilsdottir"], ["Einarsson", "Einarsdottir"]] },
  gaulish: { form: { m: ["{given}", "{given}, son of {father}"], f: ["{given}", "{given}, daughter of {father}"] },
    given: { m: ["Vercassos", "Andecamulos", "Cintugnatos", "Nertomaros", "Cobnertos", "Segomaros", "Dumnorix", "Litavicos"], f: ["Banona", "Cintugena", "Andecarta", "Senovara", "Belisama", "Ollia"] } },
  mongol: { form: "{given} of the {clan}", given: { m: ["Temur", "Jebke", "Qutlugh", "Bolad", "Esen", "Toghan", "Arslan", "Mengli"], f: ["Altani", "Qulan", "Gerel", "Nomolun", "Checheyigen", "Sarangerel"] },
    clan: ["Baarin", "Jalayir", "Kereit", "Onggirat", "Arulad", "Uriankhai", "Merkit", "Naiman"] },
  ethiopian: { form: "{given} {father}", given: { m: ["Tesfa Seyon", "Haile Mikael", "Wolde Giyorgis", "Berhane", "Gebre Yohannes", "Tekle", "Asfaw", "Mekonnen"], f: ["Mariam Senna", "Tsehay", "Lemlem", "Mentewab", "Worknesh", "Aster"] } },
  songhai: { given: { m: ["Alfa Moussa", "Mahamane", "Ousmane", "Boubacar", "Hamadou", "Abdourahamane"], f: ["Aissata", "Fatimata", "Mariama", "Hawa", "Kadidia", "Zeinabou"] },
    family: ["Toure", "Maiga", "Cisse", "Haidara", "Sylla", "Djitteye", "Kone", "Dicko"] },
  ganda: { given: { m: ["Kato", "Mukasa", "Ssali", "Kizito", "Waswa", "Kiggundu"], f: ["Nakato", "Nabirye", "Nansubuga", "Nalwoga", "Nakimuli", "Namata"] },
    family: ["Ssemwogerere", "Kiwanuka", "Kayondo", "Lubega", "Mulondo", "Ssekabira", "Kaggwa", "Mayanja"] },
  khmer: { form: "{family} {given}", given: { m: ["Sokha", "Dara", "Rith", "Vannak", "Sophal", "Bunthan"], f: ["Vanna", "Sophea", "Chenda", "Sreymom", "Kunthea", "Bopha"] },
    family: ["Chan", "Keo", "Meas", "Prak", "Sok", "Ouk", "Pen", "Nhem"] },
  thai: { form: { m: "{pre} {given}", f: "Nang {given}" }, pre: ["Nai", "Khun", "Nai"],
    given: { m: ["Somchai", "Boonsong", "Prasert", "Thongdee", "Chuen", "Sawat"], f: ["Malai", "Ratana", "Chomsri", "Buppha", "Kesorn", "Prani"] } },
  javanese: { form: { m: "{pre} {given}", f: "{fpre} {given}" }, pre: ["Mpu", "Ki", "Raden"], fpre: ["Nyai", "Dyah", "Rara"],
    given: { m: ["Wira", "Sastra", "Sukma", "Prapanca", "Kertajaya", "Sindok"], f: ["Laras", "Sekar", "Ayu", "Sari", "Rukmi", "Kusuma"] } },
  hawaiian: { form: "{given}", given: ["Keola", "Kalani", "Leilani", "Kekoa", "Makana", "Noelani", "Kaimana", "Keawe", "Lokelani", "Kamalei", "Pualani", "Kahiau"] },
  tongan: { given: { m: ["Sione", "Tevita", "Viliami", "Sitani", "Paula", "Semisi"], f: ["Mele", "Losana", "Ana", "Siosiana", "Lupe", "Salome"] },
    family: ["Latu", "Fifita", "Kaufusi", "Vea", "Taufa", "Moala", "Havili", "Lolohea"] },
  inca: { given: { m: ["Sayri", "Illa", "Wari", "Kusi", "Apu", "Rumi"], f: ["Qori", "Kusi", "Ima", "Sisa", "Chaska", "Inkill"] },
    family: { m: ["Waman", "Tupaq", "Puma", "Kuntur", "Yawar", "Rimachi"], f: ["Ocllo", "Qoyllur", "Sumaq", "T'ika", "Wayta", "Killa"] } },
  maya: { form: { m: "Aj {given}", f: "Ix {given}" }, given: ["K'ak'", "Bahlam", "Muwaan", "Chan", "Uh", "K'awiil", "Yaxche", "Took'", "Chak", "Kan", "Ek'", "Hun"] },
};
const STAFF_GROUP = [[/PRUSSIA|GERMAN|HOLY_ROMAN|AUSTRIA/, "german"], [/FRENCH|FRANCE|NORMAN/, "french"], [/SPAIN|MEXICO|ARGENTIN/, "spanish"],
  [/MEIJI|JAPAN/, "japanese"], [/\bHAN\b|_HAN$|MING|QING/, "chinese"], [/SILLA|GORYEO|JOSEON/, "korean"], [/VIET/, "viet"],
  [/ROME|ROMAN/, "roman"], [/GREECE/, "greek"], [/EGYPT/, "egyptian"], [/CARTHAGE/, "carthage"], [/ASSYRIA|BABYLON/, "mesopotamian"],
  [/QAJAR/, "qajar"], [/PERSIA/, "oldPersian"], [/ABBASID/, "arabic"], [/OTTOMAN/, "ottoman"], [/MAURYA/, "maurya"], [/CHOLA/, "tamil"],
  [/MUGHAL/, "mughal"], [/NEPAL/, "nepali"], [/RUSSIA/, "russian"], [/BULGARIA/, "bulgarian"], [/ICELAND/, "norse"], [/GAUL/, "gaulish"],
  [/MONGOL/, "mongol"], [/AKSUM/, "ethiopian"], [/SONGHAI/, "songhai"], [/BUGANDA/, "ganda"], [/KHMER/, "khmer"], [/SIAM/, "thai"],
  [/MAJAPAHIT/, "javanese"], [/HAWAII/, "hawaiian"], [/TONGA/, "tongan"], [/INCA/, "inca"], [/MAYA/, "maya"]];
const staffGroup = () => STAFF_GROUP.find(([re]) => re.test(String(civInfo(me()).type ?? "")))?.[1] ?? "english";
// A name of a people, from a number: the same number, the same name.
function nameOf(group, h) {
  const st = NAME_STYLES[group] ?? NAME_STYLES.english;
  let x = h >>> 0;
  const next = () => { x = (Math.imul(x ^ (x >>> 16), 0x45d9f3b) + 0x9e3779b9) >>> 0; return (x ^ (x >>> 13)) >>> 0; };
  const sex = Array.isArray(st.given) ? (st.form?.m ? (next() % 2 ? "f" : "m") : "m") : next() % 2 ? "f" : "m";
  const pick = (v) => {
    if (v === undefined || v === null) return "";
    if (typeof v === "string") return v;
    if (!Array.isArray(v)) return pick(v[sex] ?? v.m);
    const it = v[next() % v.length];
    return Array.isArray(it) ? it[sex === "f" ? 1 : 0] : it;
  };
  const form = pick(st.form ?? "{given} {family}");
  return form.replace(/\{(\w+)\}/g, (m, k) => (k === "father" ? pick(Array.isArray(st.given) ? st.given : st.given.m) : pick(st[k])))
    .replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
}
function paperStaff() {
  const era = safe("age", ageRank, 2);
  const group = staffGroup();
  // Staff kept before they were chosen by people (no group) count as English.
  const had = state.paperStaff;
  if (had?.era === era && had?.names && (had.group ?? "english") === group) return had.names;
  const seed = hashOf(`${state.title ?? ""}|${era}|${civInfo(me()).type ?? ""}`);
  const names = {}, used = new Set();
  ["war", "abroad", "science", "court", "ships", "home"].forEach((desk, i) => {
    let n = nameOf(group, seed + i * 7919);
    for (let k = 1; used.has(n) && k < 20; k++) n = nameOf(group, seed + i * 7919 + k * 104729);
    names[desk] = n; used.add(n);
  });
  // The same age's staff, now named in their own people's manner: this age's
  // bylines already printed take the new names too.
  if (had?.era === era && had?.names) {
    for (const p of state.papers ?? []) {
      if (!p.byline) continue;
      for (const [desk, old] of Object.entries(had.names)) if (old && names[desk] && p.byline.includes(old)) p.byline = p.byline.split(old).join(names[desk]);
    }
  }
  state.paperStaff = { era, group, names };
  return names;
}
// Where a story comes from, for its byline.
function placeOf(e) {
  const p = e.near ?? e.city ?? (["captured", "lost", "founded", "razed", "contested", "harbour"].includes(e.type) ? e.town ?? e.name : null) ?? e.home ?? e.port ?? e.cap;
  return p ? String(p) : capitalName();
}
function bylineFor(e, era, h) {
  const at = placeOf(e), cap = capitalName() ?? at, port = safe("port", portName, cap), staff = paperStaff();
  const desk = DESK_OF[KICKER_OF[e.type]] ?? "home";
  const pick = (xs) => xs[h % xs.length];
  if (era === 0) {
    const ruler = civInfo(me()).leader || "the ruler";
    return pick({ war: [`Messengers bring word from ${at}`, `So the runners report from ${at}`], ships: [`So say the sailors at ${port}`],
      science: [`As the learned men of ${cap} declare`], court: [`By order of ${ruler}`, `Proclaimed at the palace in ${cap}`],
      abroad: [`Travellers bring word to ${cap}`], home: [`Heralds proclaim it at ${at}`, `Cried in the market at ${at}`] }[desk] ?? [`Heralds proclaim it at ${at}`]);
  }
  if (era === 1) {
    return pick({ war: [`Advices from ${at}, by an officer of the army`, `Letters from the camp near ${at}`], ships: [`By the packet from ${port}`, `From the harbour-master at ${port}`],
      science: [`Communicated by ${staff.science}, Fellow of the Society`], court: [`From the Court at ${cap}`], abroad: [`Foreign advices, by way of ${port}`],
      home: [`By letters from ${at}`, `Advices from ${at}`] }[desk] ?? [`Advices from ${at}`]);
  }
  return pick({ war: [`From our war correspondent, ${staff.war}, at ${at}`, `By telegraph from the front near ${at}`, `${staff.war}, with the army near ${at}`],
    ships: [`By wire from ${port}`, `From our shipping correspondent, ${staff.ships}, ${port}`], science: [`By ${staff.science}, our science correspondent`],
    court: [`By our court correspondent, ${staff.court}`], abroad: [`By cable, from ${staff.abroad}`, `From our foreign correspondent, ${staff.abroad}`],
    home: [`From our own correspondent, ${at}`, `By telegraph from ${at}`, `${staff.home}, in ${at}`] }[desk] ?? [`From our own correspondent, ${at}`]);
}
// What the paper prints besides the news: odds and ends, adverts, readers'
// letters and, in Antiquity, scrawls on walls. Each is printed at most once a
// game; when a kind runs out, the paper does without. An entry is text, or
// { t, at, after, id, eras }: `at` a kind of town it belongs to ("coast",
// "inland", or a town's focus: "farming", "fishing", "mining", "trade",
// "fort", "religious", "factory", "resort"), whose name fills {town}; `after`
// the id of one that must have run first (a story and its sequel); `eras`
// which ages a letter suits (1 Exploration, 2 Modern; both if not given).
// Placeholders: {cap} {town} {port} {person} and, in letters, the story's
// own ({enemy} {city} {name} {treaty} {fell} {near} {wonder} {other} {civ}
// {nth}); in capitals, filled in capitals. Some of it is serious, some is
// world-building, some is a nod to old comedies and films. All made up.
const PAPER_BRIEFS = [
  // Antiquity
  ["AN EAGLE SEEN OVER {CAP}: THE PRIESTS ARE PLEASED", { t: "THE GRAIN SHIPS COME IN AT {PORT}", at: "coast" },
    "GAMES HELD AT {CAP}; THE CROWD IS ASKED WHETHER IT IS ENTERTAINED, AND SAYS IT IS",
    "CHARIOT RACE AT {CAP}: A WHEEL COMES OFF, AND THE GREENS ARE FURIOUS", "A STAR WITH A TAIL IN THE SKY; THE PRIESTS CONSULT",
    { t: "A FINE HARVEST AT {TOWN}", at: "farming" }, { t: "A TWO-HEADED LAMB BORN NEAR {TOWN}", at: "farming" }, "THE RIVER RUNS LOW AT {TOWN}; OFFERINGS MADE",
    "A PHILOSOPHER LIVING IN A BARREL AT {CAP} ASKS THE RULER TO STAND OUT OF HIS SUN",
    "A SCHOLAR RUNS NAKED THROUGH {CAP} SHOUTING THAT HE HAS FOUND IT; IT IS NOT CLEAR WHAT",
    { id: "sibyl1", t: "AN OLD WOMAN OFFERS NINE BOOKS OF PROPHECY AT {CAP}; THE PRICE IS THOUGHT TOO HIGH" },
    { id: "sibyl2", after: "sibyl1", t: "THE OLD WOMAN BURNS THREE OF HER BOOKS AND OFFERS SIX, AT THE SAME PRICE" },
    { after: "sibyl2", t: "THE LAST THREE BOOKS OF PROPHECY BOUGHT AT THE FULL PRICE; THE TREASURY WINCES" },
    { id: "runner1", t: "A RUNNER SETS OUT FROM {TOWN} WITH URGENT NEWS" },
    { after: "runner1", t: "THE RUNNER REACHES {CAP}, GIVES HIS NEWS, AND FALLS DEAD; HIS NAME IS TO BE CUT IN STONE" },
    "A HORSE NAMED TO THE COUNCIL AT {CAP}; MEMBERS SAY HE LISTENS BETTER THAN MOST",
    "THE ECLIPSE FORETOLD AT {CAP} COMES TO PASS; TWO ARMIES TAKE FRIGHT AND GO HOME",
    "SICKNESS IN THE LOWER TOWN OF {TOWN}; THE GATES ARE SHUT", { t: "A SHIP OF GRAIN LOST OFF {PORT}; BREAD WILL BE DEAR", at: "coast" },
    "THE NEW AQUEDUCT REACHES {TOWN}; RESIDENTS STILL ASK WHAT THE CAPITAL HAS EVER DONE FOR THEM",
    "A WISE WOMAN OF {TOWN} SAYS THE GODS WANT MORE HONEY CAKES", "BUILDERS AT {TOWN} DIG UP THE BONES OF A GIANT; THE PRIESTS CALL HIM A HERO",
    "A STATUE IN {CAP} WEEPS; THE SCULPTOR BLAMES THE DAMP", "THE ORACLE GIVES AN ANSWER THAT CAN BE READ EITHER WAY; BOTH SIDES ARE DELIGHTED",
    "A LION TAKEN ALIVE NEAR {TOWN} FOR THE GAMES", "FIRE IN THE GRANARIES OF {TOWN}; THE NIGHT WATCH QUESTIONED",
    "THE PRIESTS OF {CAP} ADD A MONTH TO THE YEAR; NOBODY IS QUITE SURE WHY", "A BOY FROM {TOWN} WINS THE FOOTRACE AND IS CARRIED HOME ON SHOULDERS",
    "A POET READS HIS NEW EPIC AT {CAP}; IT IS EXPECTED TO LAST NINE DAYS", "THE OLD WALL OF {TOWN} FALLS DOWN DURING THE TRUMPETS AT A WEDDING",
    { t: "A FARMER OF {TOWN} PLOUGHS UP A HOARD OF SILVER AND WILL NOT SAY WHERE", at: "farming" },
    { t: "A WHALE WASHED UP AT {PORT}; THE WHOLE TOWN EATS FOR A WEEK", at: "coast" }, { t: "STRANGE SAILS SIGHTED OFF {PORT}; THE WATCH IS DOUBLED", at: "coast" },
    { t: "THE MINES ABOVE {TOWN} GIVE UP A NEW VEIN OF COPPER", at: "mining" }, { t: "A GALLERY FALLS IN THE MINE AT {TOWN}; SIX MEN LOST", at: "mining" },
    "SACRED GEESE RAISE THE ALARM AT {CAP}; THE WATCHMEN HAD BEEN ASLEEP",
    "A MAN IN {TOWN} INSISTS HE IS NOT A PROPHET; A CROWD FOLLOWS HIM ANYWAY",
    { id: "horse1", t: "A GREAT WOODEN HORSE LEFT OUTSIDE THE GATES OF {TOWN}; THE ELDERS ARE INCLINED TO BRING IT IN" },
    { after: "horse1", t: "THE WOODEN HORSE AT {TOWN} OPENED AT LAST: IT IS FULL OF GOATS" },
    { t: "THE FIRST OLIVES OF THE YEAR PRESSED AT {TOWN}", at: "farming" }, { t: "FISHERMEN OF {PORT} SWEAR THEY SAW A DROWNED CITY BENEATH THE WAVES", at: "fishing" },
    "ONE MAN HOLDS THE BRIDGE AT {TOWN} AGAINST AN ARMY, THEN SWIMS HOME", "THREE HUNDRED HOLD THE PASS ABOVE {TOWN}; FEW RETURN",
    "FIRE AT THE LIBRARY OF {CAP}; SCROLLS CARRIED OUT BY HAND ALL NIGHT", "SLAVES RISE IN THE HILLS ABOVE {TOWN}; EVERY CAPTIVE CLAIMS TO BE THEIR LEADER",
    { t: "PILGRIMS CROWD THE SHRINE AT {TOWN}; THE INNKEEPERS GIVE THANKS", at: "religious" }, { t: "THE GARRISON AT {TOWN} DRILLS AT DAWN; THE TOWN WAKES WITH IT", at: "fort" },
  ],
  // Exploration
  [{ t: "A MONSTROUS FISH TAKEN OFF {PORT}", at: "fishing" }, "A COMET SEEN OVER {CAP}; THE ASTROLOGERS DISAGREE", { t: "A CALF WITH TWO HEADS BORN NEAR {TOWN}", at: "farming" },
    "GREAT FAIR AT {TOWN}; A BEAR DANCES", "HIGHWAYMEN ON THE ROAD TO {CAP}", "THE PRICE OF BREAD RISES AT {CAP}", { t: "A WHALE STRANDED NEAR {PORT}", at: "coast" },
    "A GREAT FROST: THE RIVER FROZEN AT {TOWN}, AND A FAIR HELD UPON THE ICE",
    { id: "tulip1", t: "A SINGLE TULIP BULB SOLD AT {CAP} FOR THE PRICE OF A HOUSE" },
    { after: "tulip1", t: "TULIP PRICES COLLAPSE; MANY OF {CAP} FIND THEMSELVES OWNERS OF VERY EXPENSIVE ONIONS" },
    { id: "bubble1", t: "SOUTH SEA COMPANY SHARES TREBLE AT {CAP}; IT CANNOT FAIL, SAYS A DIRECTOR" },
    { after: "bubble1", t: "SOUTH SEA COMPANY SHARES COLLAPSE; THE DIRECTOR LEAVES FOR THE CONTINENT BY NIGHT" },
    { id: "rabbits1", t: "A WOMAN OF {TOWN} SAID TO HAVE GIVEN BIRTH TO RABBITS; THE PHYSICIANS ARE DIVIDED" },
    { after: "rabbits1", t: "THE RABBITS OF {TOWN}: THE WOMAN CONFESSES; THE PHYSICIANS DO NOT" },
    "A PLAGUE OF DANCING AT {TOWN}: DOZENS DANCE FOR DAYS AND CANNOT STOP; MUSICIANS ARE HIRED TO HELP",
    "NOBODY EXPECTED THEM: INQUISITORS ARRIVE AT {TOWN}", "A KNIGHT ON THE ROAD TO {TOWN} DEMANDS A SHRUBBERY OF ALL WHO PASS",
    "COCONUTS FOUND AT {TOWN}, FAR FROM ANY PALM; THE LEARNED ASK WHETHER SWALLOWS CARRIED THEM",
    { t: "A TURNIP OF REMARKABLE AND INDELICATE SHAPE DUG UP NEAR {TOWN}; CROWDS GATHER", at: "farming" },
    { t: "A NAVIGATOR OF {PORT} STANDS AN EGG ON ITS END TO WIN AN ARGUMENT", at: "coast" }, "AN APPLE FALLS ON A SCHOLAR AT {TOWN}; HE IS SAID TO BE THINKING ABOUT IT",
    "TWO OFFICIALS THROWN FROM THE WINDOWS OF THE COUNCIL HOUSE AT {TOWN}; THEY LAND IN A DUNGHEAP AND LIVE",
    "A SEA CAPTAIN SHOWS THE COUNCIL AT {CAP} HIS EAR, KEPT IN A JAR; THERE IS TALK OF WAR",
    "PLOT TO BLOW UP THE COUNCIL AT {CAP} FOILED; BARRELS OF POWDER FOUND IN THE CELLAR",
    "FIRE AT A BAKER'S IN {CAP} SPREADS THROUGH THE OLD TOWN; THE RIVER IS FULL OF BOATS",
    "SICKNESS AT {TOWN}: THE VILLAGE SHUTS ITSELF AWAY TO SPARE ITS NEIGHBOURS", { t: "A PIRATE HANGED AT {PORT}; HIS TREASURE, HE SWORE, WILL NEVER BE FOUND", at: "coast" },
    { t: "THE RUM IS GONE AT {PORT}; A CAPTAIN OF DOUBTFUL CHARACTER DEMANDS TO KNOW WHY", at: "coast" },
    { id: "bounty1", t: "A SHIP SAILS FROM {PORT} TO FETCH BREADFRUIT FROM THE FAR SIDE OF THE WORLD", at: "coast" },
    { after: "bounty1", t: "MUTINY ON THE BREADFRUIT SHIP: THE CAPTAIN SET ADRIFT IN AN OPEN BOAT, AND SAID TO BE RATHER CROSS" },
    "A CHOCOLATE HOUSE OPENS IN {CAP}; THE CLERGY DISAPPROVE, AND ATTEND DAILY", "THE LEARNED SOCIETY AT {CAP} WEIGHS A MOUSE BEFORE AND AFTER DEATH",
    "THE MAPMAKERS OF {CAP} DRAW SEA MONSTERS WHERE THEY CANNOT THINK WHAT ELSE TO DRAW",
    "A STONE GIANT DUG UP NEAR {TOWN} TURNS OUT TO BE A FARMER'S SENSE OF HUMOUR",
    { t: "A LOST EXPEDITION RETURNS TO {PORT} AFTER SEVEN YEARS, WITH NOTHING BUT A PARROT", at: "coast" }, "THE GREAT BELL OF {CAP} CRACKS AT ITS FIRST RINGING",
    "SMALLPOX AT {TOWN}; A COUNTRY DOCTOR SWEARS BY MILKMAIDS", { t: "THE HARVEST FAILS ABOUT {TOWN}; THE POOR TAKE TO THE ROADS", at: "farming" },
    { t: "HERRING SO THICK OFF {PORT} THAT A MAN MIGHT WALK ON THEM, SAY THE FISHERMEN", at: "fishing" },
    { t: "THE MINE AT {TOWN} FALLS IN; THE MEN DIG THROUGH THE NIGHT FOR THEIR BROTHERS", at: "mining" },
    "A CUNNING PLAN PUT TO THE COURT; ON INSPECTION, IT IS NOT CUNNING", { t: "A WRECK ON THE ROCKS AT {PORT}; THE TOWN IS SUDDENLY WELL SUPPLIED WITH BRANDY", at: "coast" },
    "A SWORDSMAN AT {CAP} SEEKS THE SIX-FINGERED MAN WHO KILLED HIS FATHER", "AN ASTRONOMER AT {CAP} RECANTS; THE EARTH, HE IS HEARD TO MUTTER, MOVES ALL THE SAME",
    { t: "MERCHANTS OF {TOWN} QUARREL OVER THE PRICE OF PEPPER; A DUEL IS AVERTED", at: "trade" }, { t: "THE NEW CATHEDRAL AT {TOWN} IS FINISHED AFTER TWO HUNDRED YEARS; THE ROOF ALREADY LEAKS", at: "religious" },
  ],
  // Modern
  ["COMET SEEN OVER {CAP}; ASTRONOMERS UNMOVED", { t: "{TOWN} MAN GROWS RECORD MARROW", at: "farming" }, "FOG HALTS TRAMS IN {CAP}", "LOST DOG FOUND FORTY MILES AWAY IN {TOWN}",
    "{TOWN} WIN THE CUP", "ELEPHANT ESCAPES ZOO, IS FOUND AT THE {CAP} OPERA", "HEATWAVE: ICE SELLS OUT IN {CAP}", { t: "BALLOONIST LANDS IN {TOWN} TURNIP FIELD", at: "farming" },
    { t: "SPAGHETTI HARVEST EARLY THIS YEAR NEAR {TOWN}, GROWERS REPORT", at: "farming" }, { t: "MOLASSES TANK BURSTS AT {PORT}; A STICKY WAVE SWEEPS THE DOCKS", at: "coast" },
    "THE GREAT STINK: {CAP} COUNCIL SITS WITH CURTAINS SOAKED IN LIME", { t: "ARMY SENT TO {TOWN} TO DEAL WITH THE EMUS; THE EMUS WIN", at: "farming" },
    { id: "liner1", t: "UNSINKABLE LINER LAUNCHED AT {PORT}", at: "coast" }, { after: "liner1", t: "THE UNSINKABLE LINER: INQUIRY OPENS INTO THE LOSS OF HUNDREDS AT SEA" },
    "MARTIANS LAND NEAR {TOWN}, SAYS WIRELESS PLAY; LISTENERS FLEE", "FAIRIES PHOTOGRAPHED AT THE BOTTOM OF A GARDEN IN {TOWN}; A FAMOUS AUTHOR IS CONVINCED",
    { id: "nessie1", t: "MONSTER PHOTOGRAPHED IN THE LAKE NEAR {TOWN}" }, { after: "nessie1", t: "LAKE MONSTER WAS A TOY SUBMARINE WITH A HEAD ON, SURGEON ADMITS" },
    { id: "link1", t: "BONES OF THE MISSING LINK FOUND NEAR {TOWN}" }, { after: "link1", t: "MISSING LINK A FAKE: THE JAW BELONGED TO AN ORANG-UTAN" },
    { id: "crash1", t: "SHARES REACH NEW HEIGHTS AT {CAP}; A PERMANENT PLATEAU, SAYS ECONOMIST" }, { after: "crash1", t: "BLACK DAY AT THE {CAP} EXCHANGE: SHARES FALL BY HALF" },
    "WOMEN CHAIN THEMSELVES TO THE RAILINGS IN {CAP} AND DEMAND THE VOTE", { t: "STRIKE AT THE {TOWN} WORKS ENTERS ITS THIRD WEEK", at: "factory" },
    { t: "PIT DISASTER AT {TOWN}: RESCUERS WORK BY LAMPLIGHT", at: "mining" }, "INFLUENZA CLOSES THE SCHOOLS OF {CAP}",
    { id: "shark1", t: "BEACH AT {TOWN} STAYS OPEN DESPITE SHARK, MAYOR INSISTS", at: "resort" }, { after: "shark1", t: "MAYOR OF {TOWN} CONCEDES HE MAY NEED A BIGGER BOAT", at: "resort" },
    "CLOCK TOWER AT {TOWN} STRUCK BY LIGHTNING; A YOUNG MAN IN A REMARKABLE MOTOR CAR SEEN NEARBY", "GIANT APE CLIMBS THE TALLEST BUILDING IN {CAP}; AVIATORS CALLED",
    "ARCHAEOLOGIST IN A BATTERED HAT ESCAPES A ROLLING BOULDER AT THE {TOWN} DIG; COMPLAINS OF SNAKES",
    { id: "dino1", t: "DINOSAURS BRED AGAIN AT {TOWN} PARK; NOTHING CAN POSSIBLY GO WRONG, SAYS PROPRIETOR" }, { after: "dino1", t: "{TOWN} DINOSAUR PARK CLOSES; PROPRIETOR SAYS HE SPARED NO EXPENSE" },
    { t: "TORNADO CARRIES A FARMHOUSE AWAY FROM NEAR {TOWN}; A GIRL AND HER DOG STILL MISSING", at: "farming" },
    "PRISONERS TUNNEL OUT OF THE CAMP AT {TOWN}; ONE SEEN JUMPING A FENCE ON A MOTORCYCLE", "WHISTLING SOLDIERS BUILD A BRIDGE NEAR {TOWN}, THEN, CURIOUSLY, BLOW IT UP",
    "AIRSHIP CROSSES THE SEA TO {CAP} IN A DAY AND A NIGHT", "NEW MINISTRY OPENS IN {CAP}; ITS PURPOSE UNCLEAR, ITS STAFF NUMEROUS",
    "MINISTER PRAISED FOR COURAGEOUS DECISION; FRIENDS FEAR FOR HIS CAREER", { t: "{TOWN} HOTELIER URGES GUESTS NOT TO MENTION THE WAR, THEN MENTIONS IT HIMSELF", at: "resort" },
    { t: "HOME GUARD AT {TOWN} PARADES WITH BROOMSTICKS; CORPORAL URGES CALM, LOUDLY", at: "fort" }, { t: "{TOWN} MARKET TRADER TO BE A MILLIONAIRE THIS TIME NEXT YEAR, HE SAYS", at: "trade" },
    { t: "PRIESTS ON A REMOTE ISLAND OFF {PORT} EXPLAIN TO A VISITOR THE DIFFERENCE BETWEEN SMALL COWS AND FAR-AWAY COWS", at: "coast" },
    "BOY HIDES VISITOR FROM ANOTHER WORLD IN {TOWN} WARDROBE; BICYCLE SEEN CROSSING THE MOON",
    { t: "COUPLE IN {TOWN} GIVE UP OFFICE LIFE TO KEEP PIGS IN THE FRONT GARDEN; NEIGHBOURS APPALLED", at: "farming" },
    { t: "GIANT VEGETABLE SHOW AT {TOWN} RUINED BY A WERE-RABBIT, SAY GROWERS", at: "farming" }, "INVENTOR OF {TOWN} AND HIS DOG BACK FROM THE MOON: NOT MADE OF CHEESE AFTER ALL",
    "POETRY RECITAL AT {CAP} BY VISITORS FROM SPACE: THREE OF THE AUDIENCE TAKEN ILL", "THINKING MACHINE AT {CAP} GIVES THE ANSWER: FORTY-TWO. NOBODY KNOWS THE QUESTION",
    "SCIENTISTS AT {TOWN} PREDICT A THINKING MACHINE WITHIN TWENTY YEARS, AS THEY DID TWENTY YEARS AGO",
    "CHIMNEY SWEEPS DANCE ON THE ROOFTOPS OF {CAP}; A NANNY ARRIVES BY UMBRELLA", "ASTEROID WILL MISS US, SAY ASTRONOMERS; OIL DRILLERS STAND DOWN",
    { t: "FISHERMEN OF {PORT} FREE A WHALE FROM THEIR NETS; IT LEAPS THE HARBOUR WALL", at: "fishing" },
    "ROCKET TEST AT {TOWN}: CREW RADIO THAT THEY HAVE A PROBLEM; ALL HOME SAFE", { t: "FARMER NEAR {TOWN} BUILDS A BALL FIELD IN HIS CORN, SAYS THEY WILL COME", at: "farming" },
    "BOXER FROM {TOWN} RUNS UP THE MUSEUM STEPS IN {CAP} EVERY MORNING", "THE SAME DAY KEEPS HAPPENING IN {TOWN}, WEATHERMAN COMPLAINS",
    "GHOSTS IN THE {CAP} LIBRARY; THREE SCIENTISTS WITH UNUSUAL EQUIPMENT CALLED IN", { t: "MINE AT {TOWN} STRIKES GOLD; THE WHOLE TOWN TAKES TO THE HILLS", at: "mining" },
    "FIRST MOTOR CAR IN {TOWN}; A MAN WALKS AHEAD WITH A RED FLAG", "FIRST PICTURE HOUSE IN {CAP}: AUDIENCE FLEES FROM A FILM OF A TRAIN",
    "CHILDREN OF {CAP} SENT TO THE COUNTRY, LABELS ON THEIR COATS", "MEMORIAL UNVEILED AT {TOWN}; THE NAMES TAKE AN HOUR TO READ", "RATIONING: ONE EGG A WEEK IN {CAP}",
    "OMNISHAMBLES AT THE MINISTRY, SAYS THE OPPOSITION", { t: "SEASIDE PIER AT {TOWN} OPENS; IT IS ALREADY FALLING INTO THE SEA", at: "resort" },
    { t: "THE {TOWN} WORKS UNVEIL A MACHINE THAT DOES THE WORK OF FORTY MEN; FORTY MEN UNIMPRESSED", at: "factory" },
    { t: "BISHOP OF {TOWN} DECLARES CRICKET A HEALTHY RECREATION; BOWLS FOR AN HOUR", at: "religious" },
  ],
];
const PAPER_ADVERTS = [
  ["To let: shops with rooms above, in a good street of {town}. Apply to the owner.", { t: "Fresh fish every morning at the harbour of {port}.", at: "fishing" },
    "Lost at the baths of {cap}: one cloak, brown. Reward from the finder's conscience.", "Wine of {town}, the best of the year, sold by the jar at the sign of the vine.",
    { t: "Wanted: rowers for the fleet at {port}. Strong backs, no questions.", at: "coast" }, "Scribes for hire at the gate of {cap}: letters, contracts, curses.",
    "Curse tablets written to order. Results not guaranteed; the gods are busy.", { t: "For sale near {town}: a fine plough ox, only a little bad-tempered.", at: "farming" },
    "The gladiator school at {cap} seeks fresh recruits. Short careers, great fame.", "Lodgings for travellers at {town}: clean beds, no fleas worth mentioning.",
    "Honey cakes for the festival, baked fresh at the sign of the beehive, {cap}.", "A physician from distant lands at {town}: draws teeth, sets bones, reads omens.",
    { t: "Copper and tin from the mines above {town}, sold by weight.", at: "mining" }, "Lessons in rhetoric at {cap}: win any argument, or some of your money back.",
    { t: "Purple dye of the finest shells, at {port}. Fit for kings, and for those who would be.", at: "coast" }, { t: "The true fish sauce of {port}. The smell is part of the charm.", at: "fishing" },
  ],
  ["Just publish'd: A New Map of the World. Sold at the Sign of the Globe, {cap}.", { t: "To be sold by auction at {port}, the cargo of the good ship Providence.", at: "coast" },
    "Coffee, chocolate and tea, newly arrived, at the Sign of the Golden Ball, {cap}.", "Wanted: a sober young man who writes a fair hand. Enquire of the printer.",
    "Lost, between {town} and {cap}: a pocket-book of no value but to the owner. A handsome reward.",
    "Dr. {person}'s Universal Elixir, for agues, gout, melancholy and the bite of a mad dog. Sold at {cap}.",
    "A lottery for the building of a bridge at {town}. Tickets at all coffee-houses.", { t: "Passage to the New World: the Speedwell sails from {port} with the first fair wind.", at: "coast" },
    "Dancing taught to ladies and gentlemen at {cap}, in the newest manner.", "Portraits taken in oils at {cap}. Likeness guaranteed; flattery extra.",
    { t: "Wanted for the fleet at {port}: able seamen, and such others as may be persuaded.", at: "coast" }, "To be let at {town}: a commodious inn, with stabling for twenty horses.",
    { t: "Strayed from a field near {town}: a black mare with a white star. Whoever returns her shall be paid, and no questions asked.", at: "farming" },
    { t: "Newly landed at {port}: spices, silks and a live elephant, to be viewed for a penny.", at: "trade" },
    "Mr. {person} has opened a school at {town} for reading, writing, ciphering and the use of the globes.",
    "Spectacles ground to order at {cap}. See the world as it is, if you must.", { t: "A clock that keeps time at sea, to be seen at {port}. Find your longitude.", at: "coast" },
    "The famous Learned Pig will spell out names and tell the hour, at the Crown, {town}.",
    "A cheese shop lately opened at {cap}. The proprietor regrets that there is, at present, no cheese.",
    "Shares in the South Sea Company, to be had at {cap}. A sure thing.",
    { t: "Pilgrims' lodgings at {town}, a short walk from the shrine. Relics on request; authenticity extra.", at: "religious" },
  ],
  [{ t: "WANTED: Stout lads for the fleet. Apply at the harbour office, {port}.", at: "coast" }, "{LAST}'S TONIC: cures what ails you. Sold in {cap} and {town}.",
    { t: "LOST: a grey mare, answers to Bella, last seen near {town}. Reward.", at: "farming" }, { t: "PASSAGE TO THE NEW LANDS. Ships leave {port} weekly.", at: "coast" },
    "TO LET: rooms with a view, {town}. Apply within.", "IRONMONGER, {town}. Four candles, fork handles, hoes, O's. Please say which.",
    { t: "{TOWN} TOWERS HOTEL. Sea views. Courteous staff. Kindly do not mention the war.", at: "resort" }, "MRS. BUCKET'S HATS, {cap}. Pronounced Bouquet.",
    { t: "TROTTER'S INDEPENDENT TRADING. New York, Paris, {town}.", at: "trade" }, "CHEESE SHOP, {cap}. Cheddar, Stilton, Wensleydale: please enquire before travelling.",
    "PARROTS bought and sold, {cap}. All birds guaranteed alive at the time of sale.", { t: "VOLUNTEERS wanted for the {town} Home Guard. Bring your own broom.", at: "fort" },
    "MOTOR CARS in any colour you like, so long as it is black. {cap} showroom.", "WIRELESS SETS for every home. Hear the news before it happens. {cap}.",
    "ELECTRIC LIGHT installed by experts. No more gas, no more smell. {cap} Electric Co.", { t: "SEASIDE EXCURSIONS from {cap} to {town}, every Sunday. Bring a bucket.", at: "resort" },
    "GENTLEMAN, 40, steady income, seeks lady fond of long walks and short conversations. Box 42, {cap}.", "LEARN TO FLY at the {town} Aero Club. Landings extra.",
    "TYPEWRITER for sale, {town}. Some letters missing; you will not miss them.", "PRIVATE DETECTIVE, {cap}. Discreet enquiries. It was not always the butler.",
    { t: "FOR SALE: three-wheeled van, yellow, {town}. Low mileage, high spirits.", at: "trade" },
    { t: "GIANT VEGETABLES with Professor {person}'s patent compost. Prizes guaranteed or your marrow back. {town}.", at: "farming" },
    { t: "FRESH FISH daily at {port}. Any fresher and it would bite.", at: "fishing" }, "BEWARE OF IMITATIONS. Only {LAST}'S is the original.",
    "THE {CAP} SCHOOL OF SILLY WALKS. Government funding applied for.", { t: "PICTURE HOUSE, {town}: this week, a film about a very large shark. Bathing not advised.", at: "resort" },
    "TIME MACHINE, slightly used, {town}. Delivery yesterday.", { t: "PIT BOOTS, lamps and helmets, {town}. Every man home safe.", at: "mining" },
    { t: "WORKERS WANTED at the {town} mills. Good wages, long hours, longer chimneys.", at: "factory" },
  ],
];
// Letters about the story of the day, by its type. Antiquity has none.
const PAPER_LETTERS = {
  war: ["May I ask what this war with {enemy} is for? I have read every paper and am none the wiser.",
    "I trust the government has a plan for this war with {enemy}. I should very much like to see it.",
    "My sons are of an age to fight {enemy}. I did not raise them to be a line in your newspaper.",
    { t: "I note that headquarters has advanced six inches towards {enemy}. Congratulations to all concerned.", eras: [2] },
    { t: "They say it will all be over by the next harvest. They said that about the last one.", eras: [2] },
    "Everyone in {town} has a plan to beat {enemy}. Most of them involve the vicar's bicycle.",
    "I shall knit for the soldiers. I cannot knit, so they had better win quickly.",
    "The war with {enemy} is a great inconvenience to those of us who had planned to holiday there."],
  warAgain: ["Is this not the {nth} war with {enemy} in my lifetime? I begin to suspect we enjoy it.",
    "We fought {enemy} in my father's day and in mine. Must we fight them in my sons' as well?",
    "Here we go again. I have kept my old uniform; it no longer keeps me."],
  peace: ["Let us hope the {treaty} outlives the ink it was signed with.", "Peace with {enemy}, and not before time. Now, about the price of bread.",
    "Who won? I ask because both sides are celebrating.",
    "The bells rang for the peace in {town} last night. My husband did not come home to hear them. I ask only that we remember."],
  captured: ["Now that {city} is ours, may I ask who is to mend its walls, and with whose money?",
    "I am told {city} has fine vineyards. I trust the army will leave a bottle or two for the rest of us.",
    "Apart from the harbour, the roads, the wine and public order, what has {city} ever done for us?",
    "The people of {city} are now our countrymen. I hope someone has told them."],
  lost: ["How was {city} allowed to fall? Somebody must answer for it, and I should like to know who.",
    "I had a cousin in {city}. Any word of her would be gratefully received.",
    "We are told the loss of {city} was a strategic withdrawal. I should like to see a tactical one."],
  battle: ["{fell} fallen at {name}. I ask only that their names be read aloud in {cap}.",
    "The despatches from {name} speak of glory. The letters home speak of mud."],
  wonder: ["{wonder} is very fine, I am sure. Meanwhile the road outside my door in {town} has had a hole in it since my grandfather's day.",
    "Could the architects of {wonder} not be spared for an afternoon to look at the roof of the {town} poorhouse?",
    "I have seen {wonder}. It is big. That is all I have to say about it.",
    "My grandfather laid stones for {wonder} and was paid in bread. I hope it was worth the bread."],
  disaster: ["When will relief be sent to {near}? Fine words in your columns will not rebuild a single house.",
    "My neighbours in {near} have lost everything. Is there a fund? If not, I enclose a little to start one.",
    "Will the authorities kindly explain why {near} was built exactly where nature keeps knocking it down?"],
  disasterAgain: ["How many times must {near} be ruined before someone suggests living somewhere else?",
    "{near} has been struck again. Its people have rebuilt before and will again. I salute them."],
  milestone: ["This new learning is all very well, but will it put bread on the table?", "My grandmother managed perfectly well without any of it, and lived to ninety.",
    "The professors of {city} have done it again. Could one of them now explain it to the rest of us?", "I am told that this is progress. I have asked it to wipe its feet."],
  founded: ["Who would choose to live in {name}? My cousin went there last spring and has not written since.",
    "I see a new town has been founded at {name}. I give it a year before they are asking for money.", "I wish the settlers of {name} every success. I also wish them a doctor."],
  celebration: ["The festivities in {city} kept our whole street awake until dawn. Some of us have work in the morning.",
    "I attended the celebrations in {city}. I recall very little of them, which I am told is the point."],
  age: ["They tell me a new age has begun. From my window it looks remarkably like the old one.", "If this is a new age, may I have a new back? Mine is of the old pattern."],
  alliance: ["We are now the friends of {other}? Someone tell my uncle, who has spent forty years hating them.", "An alliance with {other}. I shall try to like their cooking."],
  allianceEnd: ["So much for our friends in {other}. I never trusted their cooking."],
  fallen: ["{civ} is no more. However we quarrelled with them, I find I am sorry.", "Who are we to blame for everything now that {civ} is gone?"],
  wreck: ["Another ship lost. Will the admirals kindly learn where the rocks are? They have not moved."],
  honour: ["The honour given to {city} is well deserved. I was there. I would not wish it on anybody."],
  crisis: [{ t: "In these dark days I find comfort in your crossword. Please make it easier.", eras: [2] }, "The times are hard. Let us at least be kind to one another, and to the postman."],
  any: [
    { eras: [1], t: "The coffee-houses of {cap} are full of men who talk of nothing but news. Is there no other subject?" },
    { eras: [1], t: "I am informed that the young men of {town} now wear wigs taller than their mothers. Where will it end?" },
    { eras: [1], t: "The road from {town} to {cap} is now so bad that the coach took four days, and two of the passengers became engaged out of boredom." },
    { eras: [1], t: "Your correspondent last week was wrong in every particular. I should know: I am his wife." },
    { eras: [1], t: "I have read your paper these twenty years. You will find my complaints enclosed, in alphabetical order." },
    { eras: [1], t: "Is it true that the new tea is bad for the nerves? I have taken nine cups this morning and await your reply." },
    { eras: [1], t: "Our parson preached for three hours on Sunday. I do not complain of the length; I complain that it was last week's sermon." },
    { eras: [1], t: "I have discovered the longitude. I enclose my method on forty pages. Please send money." },
    { eras: [1], t: "Some person has been teaching the parrots of {port} to swear. I suspect the navy." },
    { eras: [1], t: "A modest proposal: let us tax windows, and so pay for the war. Light is a luxury." },
    { eras: [1], t: "The young people of {town} have taken to reading novels. I need say no more." },
    { eras: [1], t: "The ladies of {cap} now wear hoops so wide that two cannot pass in the street. The streets were not built for it." },
    { eras: [1], t: "The new map of the world sold at {cap} shows a sea monster where my brother's farm is." },
    { eras: [1], t: "Lest it be thought that all your readers complain, I write only to say that the weather at {town} has been very fine." },
    { eras: [1], t: "I hear the Learned Pig at {town} can spell. I have met members of the council who cannot." },
    { eras: [1], t: "The highwayman who robbed me on the {cap} road was most civil, and returned my watch when I said it was my father's. I mention it in fairness." },
    { eras: [1], t: "I am told a society meets at {cap} to prove the earth is flat. I understand it has members all around the globe." },
    { eras: [2], t: "The trams in {cap} are a disgrace, and I have said so in these pages for thirty years." },
    { eras: [2], t: "I write only to say that I have taken your paper since boyhood and it has never been worse. Please continue." },
    { eras: [2], t: "Is it true that the new wireless sets can hear what is said in the room? I ask for a friend." },
    { eras: [2], t: "May I thank the gentleman who returned my umbrella on the {cap} tram? It was not mine, but it is a better one." },
    { eras: [2], t: "The young people of {town} spend every evening at the pictures. In my day we spent every evening at the music hall, and look how I turned out." },
    { eras: [2], t: "I see the Ministry has appointed a committee to look into the number of committees. Courageous." },
    { eras: [2], t: "Why is it that the trains to {town} are always late, except on the day I am?" },
    { eras: [2], t: "My husband insists the motor car is a passing fad. He has been run over twice." },
    { eras: [2], t: "I have counted the potholes on the road to {town}. There are four thousand. I enclose a list." },
    { eras: [2], t: "Our Home Guard drilled in the square last night. I counted the rifles: two. I counted the brooms: eleven. We are doomed." },
    { eras: [2], t: "A neighbour in {town} insists on calling her bungalow a residence. Is there no law?" },
    { eras: [2], t: "I have a plan of extraordinary cunning for ending all our troubles. My manservant thinks it involves a turnip. It does not." },
    { eras: [2], t: "Has anybody else noticed that the new office block in {cap} looks exactly like a cheese grater?" },
    { eras: [2], t: "As a lifelong reader I was shocked to find a spelling mistake in yesterday's edition. I enlcose the cutting." },
    { eras: [2], t: "The pigeons of {cap} have grown very bold. One took my sandwich and, I swear, said thank you." },
    { eras: [2], t: "I see that the universe is expanding. Could it not do so somewhere other than {town}?" },
    { eras: [2], t: "Careful now. Down with this sort of thing." },
    { eras: [2], t: "I was promised a land fit for heroes. I have been given a bus timetable for {town}." },
    { eras: [2], t: "Could whoever is building a large ark in a field outside {town} please tell the rest of us what they know?" },
  ],
};
const PAPER_SIGNS = [
  ["Cato", "Verax", "Publicola", "Amicus Patriae", "Philalethes", "Senex", "Civis", "A Plain Man", "A Constant Reader", "A Lady of Quality",
    "An Honest Merchant of {town}", "A Freeholder of {town}", "A Clergyman of {town}", "Your humble servant, {person}"],
  ["Disgusted, {town}", "A Ratepayer, {town}", "An Old Soldier, {town}", "Mother of Four, {town}", "A Constant Reader, {town}", "Name and address supplied, {town}",
    "Colonel (retd.), {town}", "{person}, {town}", "Outraged, {cap}", "A Pedant, {town}", "Mrs. H. Bucket (pronounced Bouquet), {town}"],
];
// Signatures that read true in any people's paper (the ones above are a
// London reader's), with names from the realm's own pool.
const PAPER_SIGNS_ANY = [
  ["A Constant Reader", "An Honest Merchant of {town}", "A Plain Man of {town}", "Your humble servant, {person}", "{person}, of {town}", "{person}, of {town}", "An Old Scholar of {cap}"],
  ["Disgusted, {town}", "An Old Soldier, {town}", "A Constant Reader, {town}", "Name and address supplied, {town}", "{person}, {town}", "{person}, {town}",
    "Outraged, {cap}", "Mother of Four, {town}", "A Shopkeeper, {town}"],
];
const OWN_SIGNS = new Set(["english", "german", "french", "spanish"]);
// Scrawled on walls, in Antiquity.
const PAPER_WALLS = {
  war: ["Down with {enemy}!", "May {enemy} never darken our door.", "A soldier of {town} wrote his name here before he marched against {enemy}. Remember him."],
  captured: ["{city} is ours, and the wine is good.", "The new masters of {city} are no better than the old."],
  lost: ["We will come back for you, {city}.", "Mourn {city}."], peace: ["Peace at last. Now pay us.", "The war with {enemy} is over. The price of bread is not."],
  battle: ["{fell} fell at {name}. Their mothers know their names."], disaster: ["The gods are angry. Pay your offerings.", "Gone are the fields of {near}. Gone are the vines."],
  wonder: ["{wonder}: built with our taxes.", "{person} carried stones for {wonder}. Let it be written."], age: ["The old gods are leaving. Lock the doors."],
  any: ["Whoever stole my cloak at the baths: I know who you are.", "Here I ate well.", "Vote for the baker: he makes good bread.", "The potter's son owes me three coins.",
    "People of {cap}, go home. (Below, in another hand: corrected for grammar, a hundred times.)", "Wall, I wonder you have not fallen down under the weight of so much nonsense.",
    "Atticus was here. Atticus is a fool.", "The landlord waters the wine.", "No loitering. The gods are watching. So is the magistrate.",
    "Do not trust the fortune-teller by the fountain. She owes me money.", "The mosaic in the forum is crooked.", "Whoever writes on this wall, may the gods give you a rash.",
    "The greens are cheats.", "A man of {town} drank here, and has not been seen since.", "Somebody has been feeding the sacred chickens again.",
    "To the one who sang last night: please stop.", "Good onions here.", "The tax collector lives at the third door. Knock loudly.",
    "Every road leads to {cap}, which is the trouble.", "I came, I saw, I went home again.", "The augurs say the birds flew left. The birds say nothing.",
    "Two brothers founded this town. One of them regrets it.", "Free bread tomorrow, said the magistrate. It is always tomorrow.", "On this spot, nothing happened.",
    "The water clock in the forum is slow.", "Asked who broke the fountain, every man in the street said it was him.", "Brian was here. He is not the one you are looking for."],
};
// Long wars with no news this turn, by age.
const PAPER_WAR_ON = [["THE WAR WITH {E} GOES ON", "STILL NO PEACE WITH {E}"],
  ["THE WAR WITH {E} CONTINUES", "NO PEACE YET WITH {E}", "THE CAMPAIGN AGAINST {E} DRAGS INTO ANOTHER SEASON"],
  ["NO END IN SIGHT TO THE WAR WITH {E}", "THE WAR WITH {E}: STALEMATE AT THE FRONT", "HOME BY CHRISTMAS? THE WAR WITH {E} DRAGS ON", "RECRUITING OFFICES BUSY AS THE WAR WITH {E} GOES ON"]];
// The settlements the paper can speak of: name, whether on the coast, and a
// town's focus where the game says (a best guess; without it, the sea's
// stories go to coastal towns and the land's to inland ones).
const TOWN_FOCUS = [[/FARM|GRANARY|FOOD/, "farming"], [/FISH/, "fishing"], [/MINING|MINE|PRODUCTION|QUARRY/, "mining"], [/TRADE|MARKET|MERCHANT/, "trade"],
  [/FORT|GARRISON|MILITAR/, "fort"], [/TEMPLE|RELIGIO|SHRINE/, "religious"], [/FACTORY|INDUSTR/, "factory"], [/RESORT|TOURIS/, "resort"]];
function townFocus(city) {
  // VERIFY: a town's focus is the project it keeps working on.
  return safe("focus", () => {
    const pt = city.Growth?.projectType ?? null;
    if (pt === null || pt === undefined || pt === -1) return null;
    const row = GameInfo.Projects?.lookup?.(pt);
    const key = `${row?.ProjectType ?? ""} ${compose(row?.Name ?? "")}`.toUpperCase();
    return TOWN_FOCUS.find(([re]) => re.test(key))?.[1] ?? null;
  }, null);
}
function paperPlaces() {
  const player = safe("player", () => Players.get(me()), null);
  const list = safe("cities", () => player.Cities.getCities(), []).map((c) => ({ name: cityName(c),
    coastal: !!safe("coast", () => geography(player, c.location).coastal, false), focus: c.isTown === true ? townFocus(c) : null }));
  const cap = capitalName() ?? list[0]?.name ?? "the capital";
  return { cap, port: safe("port", portName, cap) ?? cap, list };
}
const SEA_KINDS = new Set(["coast", "fishing", "resort"]);
function townFor(at, places, h) {
  const pick = (xs) => (xs.length ? xs[h % xs.length].name : null);
  const all = places.list;
  if (!at) return pick(all) ?? places.cap;
  const sea = SEA_KINDS.has(at);
  return pick(all.filter((c) => c.focus === at)) ?? pick(all.filter((c) => (sea ? c.coastal : !c.coastal))) ?? (sea ? null : pick(all));
}
// What the paper has printed this game, so nothing is printed twice.
const paperItem = (x) => (typeof x === "string" ? { t: x } : x);
const paperKey = (kind, it) => `${kind}:${it.id ?? hashOf(it.t)}`;
function freshItem(kind, pool, h, places, era) {
  const used = new Set(state.paperUsed ?? []);
  const ok = (it) => (!it.eras || it.eras.includes(era)) && !used.has(paperKey(kind, it)) && (!it.after || used.has(`${kind}:${it.after}`));
  const items = pool.map(paperItem);
  // A story's sequel comes before anything new, in the same town.
  const order = [...items.filter((it) => it.after && ok(it)), ...items.map((_, i) => items[(h + i) % items.length]).filter((it) => !it.after && ok(it))];
  for (const it of order) {
    const town = (it.after && state.paperTowns?.[it.after]) || townFor(it.at, places, h >> 3);
    if (town) return { it, town, key: paperKey(kind, it) };
  }
  return null;
}
function markPrinted(got) {
  (state.paperUsed ??= []).push(got.key);
  if (got.it.id) (state.paperTowns ??= {})[got.it.id] = got.town;
}
function personName(h) {
  return nameOf(staffGroup(), h);
}
function fillPaper(t, vals) {
  return String(t).replace(/\{(\w+)\}/g, (m, k) => {
    const v = vals[k.toLowerCase()];
    if (v === undefined || v === null) return m;
    return /[A-Z]/.test(k) && k === k.toUpperCase() ? String(v).toUpperCase() : String(v);
  });
}
function paperLetter(e, era, h, places) {
  const priorWars = e.type === "war" ? state.entries.filter((x) => x.type === "war" && x.enemy === e.enemy && x !== e && !x.other).length : 0;
  const again = e.type === "disaster" && disasterCount(e) > 1;
  const topic = e.type === "war" && priorWars > 0 ? "warAgain" : again ? "disasterAgain" : e.type;
  const pools = era === 0 ? [PAPER_WALLS[e.type], PAPER_WALLS.any] : [PAPER_LETTERS[topic], PAPER_LETTERS[e.type], PAPER_LETTERS.any];
  let got = null;
  for (const pool of pools) if (pool && !got) got = freshItem(era === 0 ? "wall" : "letter", pool, h, places, era);
  if (!got) return null;
  const vals = { enemy: e.enemy ?? e.to ?? e.from ?? "the enemy", city: e.city ?? e.cap ?? e.name ?? got.town, name: e.name ?? got.town,
    treaty: e.treaty ? mid(e.treaty) : "treaty", fell: e.fell ? String(e.fell) : "So many", near: e.near ?? got.town, wonder: e.wonder ?? "The new wonder",
    other: e.name ?? e.other ?? "our new friends", civ: e.civ ?? "an old enemy", cap: places.cap, port: places.port, town: got.town, person: personName(h),
    nth: ["second", "third", "fourth", "fifth", "sixth", "seventh"][priorWars - 1] ?? "umpteenth" };
  markPrinted(got);
  if (era === 0) return { wall: true, text: fillPaper(got.it.t, vals), sign: got.town };
  const signs = (OWN_SIGNS.has(staffGroup()) ? PAPER_SIGNS : PAPER_SIGNS_ANY)[era === 1 ? 0 : 1];
  return { text: `Sir, — ${fillPaper(got.it.t, vals)}`, sign: fillPaper(signs[(h >> 4) % signs.length], { ...vals, person: personName(h >> 5) }) };
}
// Long wars with no news this turn: still going.
function warGoesOn(entries, era) {
  const named = new Set(entries.map((e) => e.war ?? e.name));
  for (const [key, w] of Object.entries(state.wars ?? {})) {
    const turns = turnNow() - (w.turn ?? turnNow());
    if (key.includes("-") || named.has(w.name) || turns < FLAVOUR.warDragsAfter || turns % FLAVOUR.warDragsEvery !== 0) continue;
    const enemy = String(civInfo(Number(key)).name ?? "the enemy").toUpperCase(), lines = PAPER_WAR_ON[era] ?? PAPER_WAR_ON[2];
    return lines[Math.floor(turns / FLAVOUR.warDragsEvery) % lines.length].replace("{E}", enemy);
  }
  return null;
}
function paperFlavour(issue, lead, entries) {
  if (!SETTINGS.paperFlavour || !lead) return {};
  const era = safe("age", ageRank, 2), h = hashOf(`${issue.t}|${issue.lead}`), places = paperPlaces();
  const out = {};
  const kick = KICKERS[KICKER_OF[lead.type]];
  if (kick && era > 0) out.kicker = kick[era === 1 ? 0 : 1];
  const by = safe("byline", () => bylineFor(lead, era, h), null);
  if (by) out.byline = by;
  if ((h >> 2) % FLAVOUR.letterOneIn === 0) { const l = safe("letter", () => paperLetter(lead, era, h, places), null); if (l) out.letter = l; }
  const goesOn = safe("war goes on", () => warGoesOn(entries, era), null);
  if (goesOn) out.others = [...(issue.others ?? []), goesOn];
  const last = paperStaff().home.split(" ").pop();
  const vals = (town) => ({ cap: places.cap, port: places.port, town, person: personName(h >> 9), last });
  if ((issue.others ?? []).length <= 2 && (h >> 6) % FLAVOUR.briefOneIn === 0) {
    const got = freshItem("brief", PAPER_BRIEFS[era] ?? [], h >> 8, places, era);
    if (got) { out.brief = fillPaper(got.it.t, vals(got.town)); markPrinted(got); }
  }
  if ((h >> 10) % (era === 0 ? FLAVOUR.advertOneIn + 2 : FLAVOUR.advertOneIn) === 0) {
    const got = freshItem("advert", PAPER_ADVERTS[era] ?? [], h >> 12, places, era);
    if (got) { out.advert = fillPaper(got.it.t, vals(got.town)); markPrinted(got); }
  }
  return out;
}
function printPaper(entries) {
  const stories = entries.filter((e) => headlineFor(e) && !(e.type === "ruins" && e.mine) && !(e.type === "named" && e.foreign));
  const losses = stories.filter((e) => e.type === "wreck").map(headlineFor);
  const news = stories.filter((e) => e.type !== "wreck");
  if (!news.length) {
    // Only ships lost: no paper for a ship or two; a naval battle's worth leads.
    if (losses.length < 3) return null;
    const lines = shipLossLines(losses);
    return { t: turnNow(), date: dateNow(), masthead: masthead(), ...(safe("age", ageRank, 2) === 0 ? { style: antiquityStyle(civInfo(me()).type) } : {}), lead: lines[0], sub: null, others: lines.slice(1, 5) };
  }
  const ranked = [...news].sort((a, b) => storyWeight(b) - storyWeight(a));
  const lead = ranked[0];
  const rest = ranked.slice(1);
  // Lots of charting in one turn reads as one story.
  const charted = rest.filter((e) => e.type === "named");
  const others = rest.filter((e) => e.type !== "named").map(headlineFor);
  if (charted.length > 2) others.push(`EXPLORERS CHART ${charted.length} NEW REGIONS`);
  else others.push(...charted.map(headlineFor));
  const li = state.entries.lastIndexOf(lead);
  const sub = safe("deck", () => deckFor(lead, li), null) ?? stripDate(sentence(lead, lead.date));
  // Ship losses only in what room is left, a line for each side.
  const issue = { t: turnNow(), date: dateNow(), masthead: masthead(), ...(safe("age", ageRank, 2) === 0 ? { style: antiquityStyle(civInfo(me()).type) } : {}), lead: safe("paper headline", () => paperHeadline(lead, li), null) ?? headlineFor(lead), sub, others: [...others, ...shipLossLines(losses)].slice(0, 4),
    ...(lead.type === "honour" && lead.citation ? { citation: { text: lead.citation, sign: lead.ruler ?? "" } } : {}),
    ...(lead.type === "arms" && lead.spec ? { arms: { spec: lead.spec, shape: lead.shape ?? null } } : {}) };
  return { ...issue, ...safe("flavour", () => paperFlavour(issue, lead, entries), {}) };
}

let paperEl = null, paperTimer = null;
// The paper looks its age, as in the Book of Ages Reader: a daily in the Modern
// Age; a gazette "published by authority" in the Age of Exploration; in
// Antiquity, news cut in stone.
function showPaper(issue) {
  if (paperEl?.parentElement) paperEl.parentElement.removeChild(paperEl);
  clearTimeout(paperTimer);
  const era = Number.isFinite(issue.k) ? Math.floor(issue.k / 1000) : safe("age", ageRank, 2);
  // Antiquity cuts its news in stone: capitals, V for U and I for J, a point
  // between words, Roman numerals (as in the Book of Ages Reader).
  const roman = (n) => { let out = ""; for (const [v, r] of [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= v) { out += r; n -= v; } return out; };
  const carve = (t) => String(t ?? "").replace(/,(?=\d{3}\b)/g, "").replace(/\b\d{1,4}\b/g, (d) => (Number(d) > 0 && Number(d) < 5000 ? roman(Number(d)) : d))
    .toUpperCase().replace(/U/g, "V").replace(/J/g, "I").replace(/[,;:!?"()]|\.(?=\s|$)/g, " ").replace(/'/g, "").trim().replace(/\s+/g, " \u00b7 ");
  const ink = era === 1 ? "#2b1e10" : era === 0 ? "#3a3329" : "#1f1a12";
  let cut = carve;   // how Antiquity's text is cut, by the people's style (below)
  paperEl = el("div", { position: "fixed", left: "50%", top: "6.5rem", width: "34rem", transform: "translateX(-50%)",
    backgroundColor: era === 1 ? "rgba(237,226,195,0.98)" : era === 0 ? "rgba(204,196,180,0.98)" : "rgba(239,231,212,0.97)",
    border: era === 1 ? `0.3rem double ${ink}` : era === 0 ? "0.25rem solid rgba(90,82,68,0.9)" : `0.12rem solid ${ink}`,
    padding: era === 2 ? "0.8rem 1.2rem" : "0.9rem 1.4rem", color: ink, zIndex: "100001", pointerEvents: "auto", cursor: "pointer", textAlign: "center" });
  const no = Math.max(1, (state.papers ?? []).length);
  // The paper's colour (section, byline), placed about the lead.
  const kicker = () => { if (issue.kicker) paperEl.appendChild(el("div", { fontSize: era === 1 ? "0.72rem" : "0.66rem", fontStyle: era === 1 ? "italic" : "normal",
    letterSpacing: era === 1 ? "0.04em" : "0.22em", fontWeight: era === 2 ? "bold" : "normal", marginTop: "0.25rem", opacity: "0.8" }, era === 2 ? `■ ${issue.kicker} ■` : issue.kicker)); };
  const byline = () => { if (issue.byline) paperEl.appendChild(el("div", { fontSize: "0.72rem", fontStyle: era === 0 ? "normal" : "italic", opacity: "0.8",
    letterSpacing: era === 0 ? "0.08em" : era === 2 ? "0.04em" : "0", margin: "-0.15rem 0 0.35rem" }, era === 0 ? cut(issue.byline) : era === 2 ? issue.byline.toUpperCase() : issue.byline)); };
  // Civic Heraldry: the realm's arms over the masthead, and the arms a
  // headline announces beneath it.
  const centred = (b) => { if (!b) return; const w = el("div", { display: "flex", flexDirection: "row", justifyContent: "center", margin: "0.15rem 0" }); w.appendChild(b); paperEl.appendChild(w); };
  const realmArms = () => { if (era > 0) centred(safe("realm arms", () => globalThis.tgHeraldry?.realmBadge?.(1.7) ?? null, null)); };
  const leadArms = () => { if (issue.arms) centred(safe("lead arms", () => globalThis.tgHeraldry?.specBadge?.(issue.arms.spec, issue.arms.shape, 3) ?? null, null)); };
  if (era === 1) {
    realmArms();
    paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.6rem" }, issue.masthead));
    paperEl.appendChild(el("div", { borderTop: `0.05rem solid ${ink}`, borderBottom: `0.05rem solid ${ink}`,
      margin: "0.25rem 0 0.4rem", padding: "0.1rem 0", fontSize: "0.7rem", fontStyle: "italic" }, `Numb. ${no}.  \u00b7  Published by Authority.  \u00b7  ${issue.date}.`));
    kicker();
    paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.2rem", letterSpacing: "0.08em", lineHeight: "1.2", margin: "0.2rem 0 0.3rem" }, issue.lead));
    leadArms();
    if (issue.sub) paperEl.appendChild(el("div", { fontSize: "0.88rem", textAlign: "justify", marginBottom: "0.35rem" }, issue.sub));
    byline();
    for (const o of issue.others) paperEl.appendChild(el("div", { fontSize: "0.78rem", letterSpacing: "0.05em", marginTop: "0.2rem" }, `\u2014 ${o}`));
  } else if (era === 0) {
    const st = STONE_STYLES[issue.style] ?? STONE_STYLES.roman;
    cut = (t) => stoneText(t, st.text, carve);
    const spaced = st.text === "spaced" ? "0.22em" : null;
    Object.assign(paperEl.style, { backgroundColor: st.bg, color: st.ink, border: st.border, borderRadius: st.radius ?? "0" });
    if (st.sides) Object.assign(paperEl.style, { borderLeft: st.sides, borderRight: st.sides });
    if (st.seal) {
      // A red seal in the corner, with the first letter of the city.
      paperEl.appendChild(el("div", { position: "absolute", top: "0.5rem", right: "0.6rem", width: "1.7rem", height: "1.7rem", backgroundColor: st.seal,
        color: "#f3e3c3", fontFamily: "TitleFont, serif", fontSize: "1.1rem", lineHeight: "1.7rem", textAlign: "center", borderRadius: "0.15rem" },
        String(stoneHead(issue.masthead)).charAt(0).toUpperCase()));
    }
    paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.2rem", letterSpacing: spaced ?? "0.12em", color: st.head }, cut(stoneHead(issue.masthead))));
    if (st.ornament) paperEl.appendChild(stoneOrnament(st.ornament, st.head));
    paperEl.appendChild(el("div", { fontSize: "0.7rem", letterSpacing: "0.2em", margin: "0.15rem 0 0.35rem" }, cut(issue.date)));
    if (st.lead === "blocks") {
      // A Maya headline: each word in a glyph block.
      const row = el("div", { display: "flex", flexWrap: "wrap", justifyContent: "center", margin: "0.2rem 0 0.3rem" });
      for (const w of String(issue.lead ?? "").split(/\s+/).filter(Boolean)) row.appendChild(el("div", { border: `0.1rem solid ${st.head}`, borderRadius: "0.45rem",
        padding: "0.1rem 0.35rem", margin: "0.12rem", fontFamily: "TitleFont, serif", fontSize: "1.05rem", color: st.head, backgroundColor: "rgba(142,35,24,0.08)" }, cut(w)));
      paperEl.appendChild(row);
    } else {
      paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.25rem", letterSpacing: spaced ?? "0.08em", lineHeight: "1.3", color: st.head,
        margin: st.lead === "cartouche" ? "0.25rem 2rem 0.35rem" : "0.2rem 0 0.3rem",
        ...(st.lead === "cartouche" ? { border: `0.12rem solid ${st.head}`, borderRadius: "2rem", padding: "0.2rem 0.8rem" } : {}) }, cut(issue.lead)));
    }
    leadArms();
    if (issue.sub) paperEl.appendChild(el("div", { fontSize: "0.8rem", letterSpacing: spaced ?? (st.text === "ink" ? "0" : "0.06em"), color: st.body, marginBottom: "0.35rem" }, cut(issue.sub)));
    byline();
    for (const o of issue.others) paperEl.appendChild(el("div", { fontSize: "0.72rem", letterSpacing: spaced ?? "0.1em", color: st.body, marginTop: "0.15rem" }, cut(o)));
  } else {
    realmArms();
    paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.35rem", letterSpacing: "0.12em" }, issue.masthead.toUpperCase()));
    paperEl.appendChild(el("div", { borderTop: `0.12rem solid ${ink}`, borderBottom: `0.05rem solid ${ink}`, margin: "0.3rem 0",
      padding: "0.1rem 0", fontSize: "0.7rem", letterSpacing: "0.15em" }, `${issue.date.toUpperCase()} · MORNING EDITION`));
    kicker();
    paperEl.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.5rem", lineHeight: "1.15", margin: "0.4rem 0 0.3rem" }, issue.lead));
    leadArms();
    if (issue.sub) paperEl.appendChild(el("div", { fontSize: "0.85rem", opacity: "0.85", marginBottom: "0.4rem" }, issue.sub));
    byline();
    for (const o of issue.others) {
      paperEl.appendChild(el("div", { borderTop: `0.05rem solid rgba(31,26,18,0.5)`, paddingTop: "0.2rem", marginTop: "0.2rem",
        fontSize: "0.8rem", letterSpacing: "0.05em" }, o));
    }
  }
  if (issue.citation?.text) {
    // An honour's citation, set off as the paper would print it: boxed, in italic.
    const box = el("div", { border: `0.06rem solid ${era === 0 ? "rgba(58,51,41,0.6)" : ink}`, margin: "0.35rem 0.6rem 0.2rem", padding: "0.4rem 0.7rem",
      fontSize: era === 0 ? "0.72rem" : "0.8rem", fontStyle: era === 0 ? "normal" : "italic", textAlign: "justify", lineHeight: "1.35" },
      era === 0 ? cut(issue.citation.text) : issue.citation.text);
    paperEl.appendChild(box);
    if (issue.citation.sign) paperEl.appendChild(el("div", { fontSize: "0.75rem", textAlign: "right", margin: "0 0.6rem 0.2rem", fontStyle: "italic" },
      era === 0 ? cut(`${issue.citation.sign}`) : `\u2014 ${issue.citation.sign}`));
  }
  const rule = `0.05rem solid ${era === 0 ? "rgba(58,51,41,0.5)" : ink}`;
  if (issue.letter?.text) {
    // A reader's letter (or, in Antiquity, a scrawl on a wall), boxed.
    const box = el("div", { borderTop: rule, marginTop: "0.35rem", paddingTop: "0.25rem", textAlign: "left" });
    box.appendChild(el("div", { fontSize: "0.66rem", letterSpacing: "0.15em", textAlign: "center", marginBottom: "0.15rem", opacity: "0.8" },
      era === 0 ? cut(`Written on a wall at ${issue.letter.sign}`) : era === 1 ? "To the Printer." : "LETTERS TO THE EDITOR"));
    box.appendChild(el("div", { fontSize: era === 0 ? "0.72rem" : "0.78rem", fontStyle: era === 0 ? "normal" : "italic", textAlign: era === 0 ? "center" : "justify" },
      era === 0 ? cut(issue.letter.text) : issue.letter.text));
    if (era > 0 && issue.letter.sign) box.appendChild(el("div", { fontSize: "0.72rem", textAlign: "right", fontVariant: "small-caps" }, issue.letter.sign));
    paperEl.appendChild(box);
  }
  if (issue.brief || issue.advert) {
    const foot = el("div", { borderTop: rule, marginTop: "0.35rem", paddingTop: "0.2rem", display: "flex", gap: "0.8rem", alignItems: "center", justifyContent: "center" });
    if (issue.brief) foot.appendChild(el("div", { flex: "1", fontSize: "0.7rem", letterSpacing: "0.05em" }, era === 0 ? cut(issue.brief) : `${era === 2 ? "IN BRIEF: " : ""}${issue.brief}`));
    if (issue.advert) foot.appendChild(el("div", { flex: "1", fontSize: "0.68rem", border: `0.06rem solid ${era === 0 ? "rgba(58,51,41,0.6)" : ink}`, padding: "0.2rem 0.35rem",
      fontStyle: era === 1 ? "italic" : "normal" }, era === 0 ? cut(issue.advert) : issue.advert));
    paperEl.appendChild(foot);
  }
  if (issue.onThisDay) {
    paperEl.appendChild(el("div", { borderTop: `${era === 1 ? "0.05rem" : "0.12rem"} solid ${era === 0 ? "rgba(58,51,41,0.5)" : ink}`, marginTop: "0.35rem", paddingTop: "0.25rem",
      fontSize: era === 0 ? "0.7rem" : "0.78rem", fontStyle: era === 0 ? "normal" : "italic" }, era === 0 ? cut(`On this day. ${issue.onThisDay}`) : `On this day. ${issue.onThisDay}`));
  }
  paperEl.addEventListener("click", () => { if (paperEl?.parentElement) paperEl.parentElement.removeChild(paperEl); });
  document.body.appendChild(paperEl);
  paperTimer = setTimeout(() => { if (paperEl?.parentElement) paperEl.parentElement.removeChild(paperEl); }, SETTINGS.headlineSeconds * 1000);
}

function headlinesActive() {
  if (!SETTINGS.headlines) return false;
  if (!SETTINGS.headlinesFrom) return true;
  const order = ["AGE_ANTIQUITY", "AGE_EXPLORATION", "AGE_MODERN"];
  const now = order.indexOf(ageNow().type), from = order.indexOf(SETTINGS.headlinesFrom);
  return now >= 0 && from >= 0 ? now >= from : ageNow().type === SETTINGS.headlinesFrom;
}

// On this day. At the start of a turn, when a great event's round
// anniversary falls within the years the turn covers (a century, two, half a
// millennium...), it's recalled: on the morning paper when there is one,
// otherwise on a card that fades. Half-centuries only when a turn covers few
// years; the greatest event of the turn's anniversaries; one every few turns;
// each event recalled only once (else an early great event, the only one for
// a while, comes back at its century, two centuries, 250 years...).
const ANNIVERSARIES = [[50, "Half a century ago"], [100, "A century ago"], [200, "Two centuries ago"], [250, "Two hundred and fifty years ago"],
  [300, "Three centuries ago"], [400, "Four centuries ago"], [500, "Five centuries ago"], [1000, "A thousand years ago"], [2000, "Two thousand years ago"]];
// minTurnsAgo: early turns cover decades, so "a century ago" could otherwise be
// three turns back; an event is recalled only once it's this many turns old.
const ANNIVERSARY = { minWeight: 7, everyTurns: 5, halfCenturyIfTurnYears: 5, minTurnsAgo: 20 };
function anniversary() {
  if (!SETTINGS.anniversaries) return null;
  const now = yearOf(dateNow()), last = state.lastYear;
  state.lastYear = now;
  // The first look, or a jump (a new age, an earlier save): nothing to recall.
  if (now === null || typeof last !== "number" || now <= last || now - last > 100) return null;
  if (state.lastAnniversaryK !== undefined && tickNow() - state.lastAnniversaryK < ANNIVERSARY.everyTurns && tickNow() >= state.lastAnniversaryK) return null;
  const idOf = (e) => `${e.type}|${e.k ?? e.turn ?? ""}|${e.date ?? ""}`;
  const recalled = new Set(state.recalled ?? []);
  let best = null;
  for (const e of state.entries) {
    const w = storyWeight(e);
    if (w < ANNIVERSARY.minWeight || recalled.has(idOf(e))) continue;
    // Not yet old enough in turns (an earlier age always is).
    if (typeof e.k === "number" && Math.floor(e.k / 1000) === Math.floor(tickNow() / 1000) && tickNow() - e.k < ANNIVERSARY.minTurnsAgo) continue;
    const y = yearOf(e.date);
    if (y === null) continue;
    for (const [n, words] of ANNIVERSARIES) {
      if (n === 50 && now - last > ANNIVERSARY.halfCenturyIfTurnYears) continue;
      const at = y + n;
      if (!(at > last && at <= now && (!best || w > best.w || (w === best.w && n > best.n)))) continue;
      // Only what can be told in a line (some entries, like a new age, are
      // told in the history as a passage of their own, and have none).
      const text = recallText(e);
      if (text) best = { e, n, words, w, text };
    }
  }
  if (!best) return null;
  state.lastAnniversaryK = tickNow();
  state.recalled = [...(state.recalled ?? []), idOf(best.e)].slice(-400);
  const text = best.text;
  log(`On this day: ${best.words}: ${text}`);
  return { words: best.words, text };
}
// An entry told in a line, to be recalled on its anniversary ("" if it can't be).
function recallText(e) {
  if (e.type === "age") {
    const realm = e.title ? mid(e.title) : e.civ;
    const name = String(e.ageName ?? e.age ?? ""), ageWords = /age/i.test(name) ? mid(name.startsWith("The ") || name.startsWith("the ") ? name : `the ${name}`) : name === "Antiquity" ? "the Age of Antiquity" : `the ${name} Age`;
    return `In ${e.date}, the old order gave way, and ${ageWords} began${e.changedCiv && realm ? `: with it came a new realm, ${realm}` : ""}${e.ruler ? `, under ${e.ruler}` : ""}.`;
  }
  return String(safe("sentence", () => sentence(e, null), "") ?? "").trim();
}
let annEl = null, annTimer = null;
function showAnniversary(ann) {
  if (!ann?.text) return;
  if (annEl?.parentElement) annEl.parentElement.removeChild(annEl);
  clearTimeout(annTimer);
  // An old scroll unrolled, not news: wooden rollers, parchment, dark ink, and
  // ON THIS DAY written large, so it can't be taken for something happening now.
  const ink = "#3b2a17";
  annEl = el("div", { position: "fixed", left: "50%", top: "6.5rem", width: "31rem", transform: "translateX(-50%)",
    zIndex: "100001", pointerEvents: "auto", cursor: "pointer", textAlign: "center" });
  const roller = () => el("div", { height: "0.75rem", margin: "0 -0.9rem", borderRadius: "0.4rem",
    backgroundColor: "#5a3c20", backgroundImage: "linear-gradient(to bottom, #8a6038 0%, #5a3c20 45%, #2f1e0f 100%)",
    border: "0.06rem solid #24170b" });
  const sheet = el("div", { backgroundColor: "#eadbb7", backgroundImage: "linear-gradient(to right, #d9c398 0%, #efe3c4 12%, #f2e8cd 50%, #efe3c4 88%, #d9c398 100%)",
    color: ink, padding: "0.7rem 1.4rem 0.8rem", overflow: "hidden", maxHeight: "0rem", transition: "max-height 0.9s ease-out",
    borderLeft: "0.06rem solid rgba(90,60,32,0.5)", borderRight: "0.06rem solid rgba(90,60,32,0.5)" });
  sheet.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.55rem", letterSpacing: "0.18em", lineHeight: "1.1" }, "ON THIS DAY"));
  sheet.appendChild(el("div", { fontSize: "0.95rem", fontStyle: "italic", opacity: "0.8", margin: "0.1rem 0 0.35rem" }, ann.words));
  sheet.appendChild(el("div", { borderTop: `0.06rem solid rgba(59,42,23,0.55)`, width: "40%", margin: "0 auto 0.4rem" }));
  sheet.appendChild(el("div", { fontSize: "0.98rem", lineHeight: "1.4" }, ann.text));
  annEl.appendChild(roller()); annEl.appendChild(sheet); annEl.appendChild(roller());
  annEl.addEventListener("click", () => { if (annEl?.parentElement) annEl.parentElement.removeChild(annEl); });
  document.body.appendChild(annEl);
  // Unrolled (where the interface animates it; else it's simply open).
  setTimeout(() => { sheet.style.maxHeight = "16rem"; }, 40);
  annTimer = setTimeout(() => { if (annEl?.parentElement) annEl.parentElement.removeChild(annEl); }, 12000);
}


// Chronicles from before this was fixed: a wonder "completed" in the same look
// as its settlement was taken was there already. Marked, and named with the taking.
function markInheritedWonders(st) {
  if ((st.inheritedV ?? 0) >= 1) return 0;
  st.inheritedV = 1;
  let n = 0;
  const ents = st.entries ?? [];
  ents.forEach((e) => {
    if (e.type !== "wonder" || e.inherited) return;
    const took = ents.find((c) => c.type === "captured" && c.name === e.city && c.k === e.k);
    if (!took) return;
    e.inherited = true;
    (took.wonders ??= []).push(e.wonder);
    n++;
  });
  return n;
}

// ------------------------------------------------------------------ Victory
function victoryText(e) {
  const r = mid(e.realm ?? "the empire"), l = e.leader ?? "its ruler", c = e.cap ?? "the capital";
  return ({
    military: `${r} stood victorious over all the world: no power was left that could face its armies, and ${l} was hailed the greatest conqueror of the age.`,
    science: `the people of ${r} set out for the stars, the first in all the world, and every nation looked up in wonder.`,
    culture: `the whole world came to ${c} to marvel, and the ways of ${r} were followed in every land.`,
    economic: `the wealth of ${r} came to carry the whole world, and its merchants were the masters of every market.`,
    score: `when the reckoning of the ages was made, no people of the world stood higher than ${r}.`,
  })[e.kind] ?? `${r} was victorious.`;
}
// When the game is won (by us or a rival): from the game's record of victories
// where it gives one, from the end-of-game screen when it opens, or recorded by
// hand (Tools, then Record a victory) for a game won before this was added.
const VICTORY_KINDS = ["military", "science", "culture", "economic", "score"];
const VICTORY_WORD = { military: "Military", science: "Science", culture: "Cultural", economic: "Economic", score: "Score" };
function victoryKindOf(v) {
  const s = String(v ?? "").toUpperCase();
  if (/MILITAR|DOMINAT|CONQUEST|IVY/.test(s)) return "military";
  if (/SCIEN|SPACE|STAR|FLIGHT/.test(s)) return "science";
  if (/CULTUR|WORLDS_FAIR|FAIR/.test(s)) return "culture";
  if (/ECONOM|WORLD_BANK|BANK|GOLD/.test(s)) return "economic";
  if (/SCORE|TIME|LEGACY_POINT/.test(s)) return "score";
  return null;
}
let victoryProbed = false, lastVictoryLog = null, endScreenTimer = null;
// The game's record of who has won, in whatever shape it keeps it.
function gameVictories() {
  const vm = safe("victory manager", () => Game.VictoryManager, null);
  if (!vm) return [];
  if (!victoryProbed) {
    victoryProbed = true;
    const names = new Set();
    safe("victory api", () => { for (let o = vm; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) names.add(k); }, null);
    log(`victory API: ${[...names].filter((k) => k !== "constructor").join(", ")}`);
  }
  const out = [];
  for (const fn of ["getVictories", "getVictoryResults", "getLatestVictories", "getAllVictories"]) {
    if (typeof vm[fn] !== "function") continue;
    const list = safe(fn, () => vm[fn](), null);
    const said = safe("json", () => JSON.stringify(list).slice(0, 600), String(list));
    if (list && said !== lastVictoryLog) { lastVictoryLog = said; log(`victory ${fn}: ${said}`); }
    for (const it of Array.isArray(list) ? list : list ? Object.values(list) : []) {
      if (!it || typeof it !== "object") continue;
      const type = it.victory ?? it.victoryType ?? it.type ?? it.Victory ?? it.VictoryType;
      const row = safe("victory row", () => GameInfo.Victories?.lookup?.(type), null);
      const name = String(row?.VictoryType ?? row?.Type ?? type ?? "");
      out.push({ team: it.team ?? it.teamID ?? it.Team, player: it.player ?? it.playerID, place: it.place ?? it.rank ?? 1, kind: victoryKindOf(name) ?? victoryKindOf(row?.Name), raw: name });
    }
  }
  return out;
}
function myTeam() { return safe("team", () => Players.get(me())?.team, null); }
function checkVictory() {
  if (state.victory) return;
  for (const v of gameVictories()) {
    if (v.place !== undefined && v.place !== 1 && v.place !== 0) continue;
    const mine = (v.team !== undefined && v.team === myTeam()) || v.player === me();
    const winner = mine ? null : safe("winner", () => {
      const p = v.player ?? Players.getAlive().find((x) => x.team === v.team)?.id;
      return p !== undefined && p !== null ? civInfo(p).name : null;
    }, null);
    recordVictory(v.kind ?? "score", mine, winner, `game:${v.raw}`);
    return;
  }
}
// The end-of-game screen: what it says, when it opens.
let endScreenSeen = false;
function watchEndScreen() {
  if (endScreenSeen || state.victory) return;
  const scr = safe("end screen", () => document.querySelector("endgame-screen, screen-endgame"), null);
  if (!scr) return;
  endScreenSeen = true;
  const text = safe("end text", () => String(scr.innerText ?? scr.textContent ?? ""), "");
  log(`end-of-game screen: ${text.replace(/\s+/g, " ").slice(0, 500)}`);
  checkVictory();
  if (state.victory) return;
  const lost = /defeat|defeated|has won|have lost/i.test(text) && !/victory is yours|you have won|you are victorious/i.test(text);
  recordVictory(victoryKindOf(text) ?? "score", !lost, null, "screen");
}
function recordVictory(kind, mine, winner, src) {
  if (state.victory) return;
  state.victory = { kind, mine: !!mine, winner: winner ?? null, date: dateNow(), turn: turnNow(), src };
  const realm = state.title ?? civInfo(me()).name, leader = safe("ruler", rulerName, null) ?? civInfo(me()).leader;
  if (mine) add("victory", { kind, realm, leader, cap: safe("capital", capitalName, null) });
  else add("defeat", { kind, winner: winner ?? "a rival" });
  save();
  safe("victory paper", () => { state.paperFrom = Math.min(state.paperFrom ?? state.entries.length, state.entries.length - 1); morningPaper(); }, null);
}
function chooseVictory() {
  if (victoryEl?.parentElement) victoryEl.parentElement.removeChild(victoryEl);
  victoryEl = el("div", { position: "fixed", left: "50%", top: "8rem", transform: "translateX(-50%)", zIndex: "100003", width: "24rem",
    padding: "0.8rem 1rem", backgroundColor: "rgba(28,22,16,0.97)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem",
    color: "#f3e6c8", textAlign: "center", pointerEvents: "auto" });
  victoryEl.appendChild(el("div", { fontSize: "1.05rem", marginBottom: "0.5rem" }, state.victory ? "A victory is already recorded." : "Which victory did you win?"));
  const row = el("div", { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.3rem" });
  if (!state.victory) for (const k of VICTORY_KINDS) row.appendChild(button(VICTORY_WORD[k], () => { victoryEl.remove(); recordVictory(k, true, null, "hand"); statusEl.textContent = `${VICTORY_WORD[k]} Victory recorded.`; }));
  row.appendChild(button(state.victory ? "Close" : "Cancel", () => victoryEl.remove()));
  victoryEl.appendChild(row);
  document.body.appendChild(victoryEl);
}
let victoryEl = null;

// -------------------------------------------------------------- Celebrations
// When the realm's happiness brings a celebration: what the game says it is
// (the bonus chosen, where it tells), and what the people were celebrating,
// from what had just happened (a wonder raised, a war won, a city taken...).
// Read from the game where it gives it, else from its celebration screen.
let celebProbed = false, celebRowLogged = false;
// The celebration the game reports, looked up where it might be kept (by its
// type, its index or its hash).
const CELEB_TABLES = ["GoldenAges", "Celebrations", "GoldenAgeTypes", "GovernmentCelebrations", "Government_GoldenAges", "GoldenAgeBonuses"];
function celebrationRow(type) {
  for (const name of CELEB_TABLES) {
    const table = safe("table", () => GameInfo[name], null);
    if (!table) continue;
    let row = safe("lookup", () => table.lookup?.(type), null);
    if (!row) row = safe("scan", () => {
      for (const r of table) if (r && (r.$hash === type || r.$index === type || r.GoldenAgeType === type || r.CelebrationType === type || r.Type === type)) return r;
      return null;
    }, null);
    if (row) return Object.assign({ __table: name }, row);
  }
  return null;
}
// The names of every government, so one is never taken for a celebration.
let govNames = null;
function isGovernmentName(s) {
  govNames ??= new Map(safe("governments", () => [...(GameInfo.Governments ?? [])].map((r) => [compose(r.Name), r.GovernmentType]), []));
  const t = String(s ?? "").trim();
  return govNames.has(t) || GOV_WORDS.test(t);
}
// Government names by their words, for when the game's table can't be read.
const GOV_WORDS = /^(classical republic|despotism|oligarchy|chiefdom|feudal monarchy|plutocracy|theocracy|authoritarianism|bureaucratic monarchy|elective republic|revolutionary (republic|authoritarianism)|revolutionism|[a-z ]*(monarchy|republic|democracy|dictatorship|tyranny))$/i;
const govOf = (name) => govNames?.get(String(name).trim()) ?? String(name).trim().toUpperCase().replace(/\s+/g, "_");
function governmentType() {
  return safe("government", () => {
    const c = Players.get(me())?.Culture;
    const g = c?.getGovernmentType?.() ?? c?.governmentType;
    return g === undefined || g === null ? "" : (GameInfo.Governments?.lookup?.(g)?.GovernmentType ?? String(g));
  }, "");
}
// What the festivities were called, in keeping with the government, when the
// game doesn't say which celebration was chosen. Each has a sentence form and
// a headline.
const FESTIVITIES = [
  [/CLASSICAL_REPUBLIC|REPUBLIC.*CLASSIC/, [["games in the forum", "GAMES IN THE FORUM"], ["a festival for the citizens", "A CITIZENS' FESTIVAL"]]],
  [/DESPOT/, [["a triumph through the streets", "A TRIUMPH"], ["games in honour of the ruler", "GAMES FOR THE RULER"]]],
  [/OLIGARCH/, [["a feast given by the great houses", "THE GREAT HOUSES FEAST"], ["games paid for by the leading families", "GAMES OF THE GREAT FAMILIES"]]],
  [/CHIEF|TRIB/, [["a great gathering of the clans", "THE CLANS GATHER"], ["feasting at the chief's hall", "A GREAT FEAST"]]],
  [/BUREAUCRA/, [["bank holidays across the realm", "BANK HOLIDAYS"], ["a jubilee of the civil service", "A JUBILEE"]]],
  [/FEUDAL|MONARCH|KINGDOM/, [["a royal tournament", "A ROYAL TOURNAMENT"], ["a royal jubilee", "A ROYAL JUBILEE"], ["days of feasting at court", "FEASTING AT COURT"]]],
  [/PLUTOCRA|MERCHANT/, [["a grand merchants' fair", "A GRAND FAIR"], ["market days and fireworks", "MARKET DAYS"]]],
  [/THEOCRA/, [["holy days of procession and prayer", "HOLY DAYS"], ["a great religious festival", "A HOLY FESTIVAL"]]],
  [/AUTHORITAR|FASCI|COMMUN|SOVIET|TOTALIT|DICTAT/, [["a grand parade", "A GRAND PARADE"], ["a national day of the state", "A NATIONAL DAY"]]],
  [/REVOLUTION/, [["a festival of the revolution", "A REVOLUTIONARY FESTIVAL"], ["days of liberty", "DAYS OF LIBERTY"]]],
  [/REPUBLIC|DEMOCRA|ELECTIVE/, [["a national holiday", "A NATIONAL HOLIDAY"], ["days of public celebration", "PUBLIC HOLIDAYS"]]],
];
function festivitiesFor(gov, seed) {
  const g = String(gov ?? "").toUpperCase();
  for (const [re, opts] of FESTIVITIES) if (re.test(g)) return opts[seed % opts.length];
  return [["days of celebration", "DAYS OF CELEBRATION"], ["a great festival", "A GREAT FESTIVAL"]][seed % 2];
}
// A value from the first of these an object has (method or property).
function firstOf(obj, names) {
  if (!obj) return undefined;
  for (const n of names) {
    const v = safe(n, () => (typeof obj[n] === "function" ? obj[n]() : obj[n]), undefined);
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}
function apiNames(o) {
  const names = new Set();
  safe("api names", () => { for (let x = o; x && x !== Object.prototype; x = Object.getPrototypeOf(x)) for (const k of Object.getOwnPropertyNames(x)) if (k !== "constructor") names.add(k); }, null);
  return [...names].join(", ");
}
function celebrationNow() {
  const p = safe("player", () => Players.get(me()), null);
  const h = p?.Happiness, c = p?.Culture;
  if (!celebProbed) {
    celebProbed = true;
    log(`celebration API: Happiness: ${apiNames(h)} | Culture: ${apiNames(c)}`);
    log(`celebration tables: ${safe("tables", () => Object.keys(GameInfo).filter((k) => /Golden|Celebrat/i.test(k)).join(", "), "")}`);
  }
  const on = firstOf(h, ["isInGoldenAge", "inGoldenAge", "isGoldenAge", "isCelebrating", "isInCelebration"]);
  const left = firstOf(h, ["getGoldenAgeTurnsLeft", "goldenAgeTurnsLeft", "getCelebrationTurnsLeft"]);
  const type = firstOf(h, ["getGoldenAgeType", "goldenAgeType", "getCurrentGoldenAge", "getActiveGoldenAge"]) ?? firstOf(c, ["getGoldenAgeType", "getActiveGoldenAge", "getCurrentGoldenAge"]);
  const row = type !== undefined && type !== null && type !== -1 ? celebrationRow(type) : null;
  const isOn = on === true || (typeof left === "number" && left > 0);
  if (isOn && !celebRowLogged) {
    celebRowLogged = true;
    log(`celebration: current = ${JSON.stringify(type)}; ${row ? `found in ${row.__table}: ${JSON.stringify(Object.fromEntries(Object.entries(row).filter(([k]) => !k.startsWith("__")).slice(0, 12)))}` : "not found in any table tried"}`);
  }
  // A government's name is never the gift (the celebration screen shows it too).
  const name = row ? compose(row.Name) : null;
  return { on: isOn, left: typeof left === "number" ? left : null,
    bonus: name && !isGovernmentName(name) ? name : null, about: row?.Description ? compose(row.Description) : null };
}
// What the people had to celebrate: the greatest thing in the last few turns.
const CELEB_CAUSE = { victory: 12, honour: 9, peace: 9, captured: 8, wonder: 8, title: 7, treasure: 5, milestone: 6, charter: 6, voyage: 6, discovery: 4, founded: 3, quarter: 3 };
function celebrationCause() {
  const now = tickNow();
  let best = null;
  for (let i = state.entries.length - 1; i >= 0; i--) {
    const e = state.entries[i];
    if (now - (e.k ?? 0) > 4) break;
    const w = CELEB_CAUSE[e.type] ?? 0;
    if (e.type === "peace" && !(e.won ?? true)) continue;
    if (w > (best?.w ?? 0)) best = { w, e };
  }
  return best?.e ?? null;
}
function causeWords(e) {
  if (!e) return null;
  switch (e.type) {
    case "wonder": return { why: `the completion of ${mid(e.name)}`, head: `${String(e.name).toUpperCase()} COMPLETE` };
    case "peace": return { why: `the end of ${mid(e.war ?? "the war")}`, head: "PEACE AT LAST" };
    case "captured": return { why: `the taking of ${e.name}`, head: `${String(e.name).toUpperCase()} OURS` };
    case "title": return { why: `the proclamation of ${mid(e.to ?? "the new realm")}`, head: "A NEW REALM" };
    case "milestone": return { why: e.node ? `the coming of ${e.node.toLowerCase()}` : "a great step forward", head: e.node ? String(e.node).toUpperCase() : "PROGRESS" };
    case "charter": return { why: `the charter of ${e.name ?? "a new colony"}`, head: "A NEW CHARTER" };
    case "honour": return { why: `the honour done to ${e.city}`, head: `${String(e.city).toUpperCase()} HONOURED` };
    case "treasure": return e.lost ? null : { why: `the treasure fleet's return${e.port ? ` to ${e.port}` : ""}`, head: "THE FLEET IS IN" };
    case "voyage": return { why: "the return of the voyagers", head: "THE VOYAGERS HOME" };
    case "discovery": return { why: `the sighting of ${e.name}`, head: `${String(e.name).toUpperCase()} SIGHTED` };
    case "founded": return { why: `the founding of ${e.name}`, head: `${String(e.name).toUpperCase()} FOUNDED` };
    case "quarter": return { why: `the renown of ${mid(e.name)}`, head: "A FAMOUS QUARTER" };
    case "victory": return { why: "the victory", head: "VICTORY" };
    default: return null;
  }
}
function checkCelebration() {
  // One known only from its screen: over after the usual ten turns or so.
  if (state.celebrating?.fromScreen && tickNow() - state.celebrating.since >= 10) state.celebrating = null;
  const c = celebrationNow();
  if (c.on && !state.celebrating) {
    const cause = celebrationCause(), words = causeWords(cause);
    state.celebrating = { since: tickNow() };
    add("celebration", { cap: safe("capital", capitalName, null), bonus: c.bonus ?? celebBonusFromScreen ?? null, about: c.about ?? null,
      why: words?.why ?? null, whyHead: words?.head ?? null, turns: c.left ?? null, realm: state.title ?? null, gov: governmentType() || null });
    celebBonusFromScreen = null;
  } else if (!c.on && state.celebrating && c.left !== null) {
    state.celebrating = null;
  }
}
// The celebration screen: when it opens, a celebration has begun; what was
// chosen there, when it closes (read from the screen, for want of the game's word).
let celebScreenOpen = false, celebBonusFromScreen = null, celebLastText = "";
function watchCelebrationScreen() {
  const scr = safe("celebration screen", () => document.querySelector("screen-government-picker"), null);
  const text = scr ? safe("text", () => String(scr.innerText ?? scr.textContent ?? ""), "") : "";
  if (scr && /celebration/i.test(text)) {
    if (!celebScreenOpen) { celebScreenOpen = true; log(`celebration screen: ${text.replace(/\s+/g, " ").slice(0, 400)}`); }
    celebLastText = text;
    // The option picked: one marked selected or active.
    const pick = safe("pick", () => scr.querySelector("[selected], .selected, [aria-selected='true'], .active, [aria-pressed='true']"), null);
    const t = pick ? safe("pick text", () => String(pick.innerText ?? pick.textContent ?? "").trim().split("\n")[0], "") : "";
    if (t && t.length < 60 && !isGovernmentName(t)) celebBonusFromScreen = t;
  } else if (celebScreenOpen) {
    celebScreenOpen = false;
    log(`celebration screen closed${celebBonusFromScreen ? `: ${celebBonusFromScreen}` : ""}`);
    if (!state.celebrating && !celebrationNow().on) {
      // The game didn't say: the screen is our word for it.
      const words = causeWords(celebrationCause());
      state.celebrating = { since: tickNow(), fromScreen: true };
      add("celebration", { cap: safe("capital", capitalName, null), bonus: celebBonusFromScreen, why: words?.why ?? null, whyHead: words?.head ?? null, realm: state.title ?? null, gov: governmentType() || null });
      celebBonusFromScreen = null;
    }
  }
}
function celebrationText(e) {
  const c = e.cap ?? "the capital", r = mid(e.realm ?? "the realm");
  const seed = hashOf(`${e.k ?? ""}|${c}`);
  const lead = e.why ? [
    `to mark ${e.why}, ${c} gave itself over to celebration`,
    `${e.why} set the bells ringing in ${c}, and the people of ${r} celebrated`,
    `with ${e.why} fresh in every mind, ${c} filled with feasting and song`,
  ][seed % 3] : [
    `in a season of plenty and good cheer, ${c} gave itself over to celebration`,
    `the people of ${r} were content, and ${c} filled with feasting and song`,
    `bonfires were lit across ${r}, and a great celebration began in ${c}`,
  ][seed % 3];
  return `${lead}${celebrationGift(e, seed)}.`;
}
// What the celebration brought. The chosen celebration, where the game said
// which (with what it does); otherwise festivities in keeping with the
// government. Earlier entries kept a government's name as the "gift": that
// is read as the government.
function celebrationGift(e, seed = hashOf(`${e.k ?? ""}|${e.cap ?? ""}`)) {
  const bonus = e.bonus && !isGovernmentName(e.bonus) ? String(e.bonus).replace(/\.$/, "") : null;
  if (bonus) {
    const about = e.about ? String(e.about).replace(/\s+/g, " ").replace(/\.$/, "") : "";
    return `, and the court proclaimed ${/^(a|an|the) /i.test(bonus) ? bonus : `the ${bonus}`}${about ? ` (${about.charAt(0).toLowerCase()}${about.slice(1)})` : ""}`;
  }
  const gov = e.gov ?? (e.bonus && isGovernmentName(e.bonus) ? govOf(e.bonus) : null);
  return `, with ${festivitiesFor(gov, seed)[0]}`;
}
function celebrationHead(e) {
  const bonus = e.bonus && !isGovernmentName(e.bonus) ? String(e.bonus) : null;
  if (bonus) return bonus.toUpperCase();
  const gov = e.gov ?? (e.bonus && isGovernmentName(e.bonus) ? govOf(e.bonus) : null);
  return festivitiesFor(gov, hashOf(`${e.k ?? ""}|${e.cap ?? ""}`))[1];
}

// ------------------------------------------------------------------- Religion
// Pantheons, a faith founded (and where), its spread into other lands, our own
// settlements turning to another faith, and the faiths our rivals found. The
// game's religion interface is read defensively (UI.log names what it has).
let religionProbed = false;
const listWords = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
function beliefName(b) {
  const row = safe("belief", () => GameInfo.Beliefs?.lookup?.(b), null);
  const n = row ? compose(row.Name) : typeof b === "string" && !/^\d+$/.test(b) ? compose(b) : null;
  return n && !/^LOC_/.test(n) ? n : null;
}
function religionNameOf(R, rt) {
  const own = firstOf(R, ["getReligionName", "religionName", "getName"]);
  if (typeof own === "string" && own && !/^LOC_/.test(compose(own))) return compose(own);
  const row = safe("religion", () => GameInfo.Religions?.lookup?.(rt), null);
  const n = row ? compose(row.Name) : null;
  return n && !/^LOC_/.test(n) ? n : null;
}
function religionOf(pid) {
  const p = safe("player", () => Players.get(pid), null), R = p?.Religion;
  if (!R) return null;
  const rt = firstOf(R, ["getReligionType", "religionType", "getFoundedReligion", "getReligion"]);
  const has = firstOf(R, ["hasCreatedReligion", "hasFoundedReligion"]);
  if (rt === undefined || rt === null || rt === -1 || rt === "NO_RELIGION" || has === false) return null;
  return { type: rt, name: religionNameOf(R, rt) ?? "a new faith" };
}
function cityFaith(city) {
  const CR = city?.Religion;
  if (!CR) return null;
  const r = firstOf(CR, ["majorityReligion", "getMajorityReligion", "urbanReligion", "getUrbanReligion", "ruralReligion"]);
  return r === undefined || r === null || r === -1 ? null : r;
}
function faithName(rt) {
  for (const [, v] of Object.entries(state.religion?.known ?? {})) if (v.type === rt) return v.name;
  const row = safe("religion", () => GameInfo.Religions?.lookup?.(rt), null);
  const n = row ? compose(row.Name) : null;
  return n && !/^LOC_/.test(n) ? n : "another faith";
}
function checkReligion() {
  const rel = (state.religion ??= { pantheons: [], known: {}, faith: {}, spread: {} });
  const myId = me(), p = safe("player", () => Players.get(myId), null), R = p?.Religion;
  if (!religionProbed) {
    religionProbed = true;
    const c0 = safe("a city", () => p.Cities.getCities()[0], null);
    log(`religion API: player: ${apiNames(R)} | city: ${apiNames(c0?.Religion)}`);
    log(`religion tables: ${safe("tables", () => Object.keys(GameInfo).filter((k) => /Relig|Belief|Pantheon/i.test(k)).join(", "), "")}`);
  }
  // Pantheons.
  const pans = firstOf(R, ["getPantheons", "pantheons", "getPantheonBeliefs"]);
  const list = Array.isArray(pans) ? pans : pans !== undefined && pans !== null && pans !== -1 ? [pans] : [];
  const fresh = list.filter((b) => !rel.pantheons.includes(String(b)));
  if (fresh.length) {
    rel.pantheons.push(...fresh.map(String));
    const names = fresh.map(beliefName).filter(Boolean);
    add("pantheon", { names, cap: safe("capital", capitalName, null), realm: state.title ?? null });
  }
  // Faiths founded: ours, and our rivals'.
  for (const pl of majorPlayers()) {
    const r = religionOf(pl.id);
    if (!r || rel.known[pl.id]) continue;
    rel.known[pl.id] = r;
    if (pl.id === myId) {
      const cities = safe("cities", () => p.Cities.getCities(), []);
      const holyCity = cities.find((c) => firstOf(c.Religion, ["isHolyCity", "holyCity"]) === true);
      const beliefs = firstOf(R, ["getBeliefs", "beliefs", "getReligionBeliefs"]);
      add("religion", { name: r.name, holy: holyCity ? cityName(holyCity) : safe("capital", capitalName, null), beliefs: (Array.isArray(beliefs) ? beliefs : []).map(beliefName).filter(Boolean), realm: state.title ?? null });
    } else if (knownCiv(pl.id)) rival("rreligion", { civ: civInfo(pl.id).name, name: r.name });
  }
  // Each settlement's faith: ours turning to another, and ours spreading
  // into another civ's lands (the first of their settlements, once per civ).
  const mine = rel.known[myId]?.type;
  const turned = [], spreadTo = new Map();
  for (const pl of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => pl.Cities.getCities(), [])) {
      const f = cityFaith(c), key = `${c.location?.x},${c.location?.y}`, was = rel.faith[key];
      if (f === null || f === undefined) continue;
      rel.faith[key] = f;
      if (was === undefined || was === f) continue;
      const name = cityName(c);
      if (pl.id === myId && f !== mine) turned.push({ city: name, from: was === mine ? rel.known[myId]?.name : faithName(was), to: faithName(f) });
      else if (pl.id !== myId && mine !== undefined && f === mine && pl.isMajor !== false && !rel.spread[pl.id]) { rel.spread[pl.id] = true; spreadTo.set(pl.id, name); }
    }
  }
  if (turned.length) add("converted", { cities: turned.map((t) => t.city), to: turned[0].to, from: turned[0].from });
  for (const [pid, city] of spreadTo) add("faithSpread", { name: rel.known[myId]?.name ?? "our faith", civ: partyInfo(pid, null).name, city });
}

// ------------------------------------------------------------- Legacy paths
// Each age's race along its legacy paths (culture, economic, military,
// science), for every major civ, a turn at a time, for the reader's chart;
// and our own milestones on them, in the chronicle. The game's interface is
// read defensively (UI.log names what it has).
const PATH_KEYS = ["culture", "economic", "military", "science"];
const pathKeyOf = (t) => { const s2 = String(t ?? "").toUpperCase(); return /CULTUR/.test(s2) ? "culture" : /ECONOM/.test(s2) ? "economic" : /MILITAR/.test(s2) ? "military" : /SCIEN/.test(s2) ? "science" : null; };
let legacyProbed = false, legacyFn = null;
function agePaths() {
  const age = ageNow().type;
  return safe("legacy paths", () => [...(GameInfo.LegacyPaths ?? [])].filter((r) => !r.AgeType || r.AgeType === age)
    .map((r) => ({ row: r, key: pathKeyOf(r.LegacyPathType ?? r.LegacyPathClassType) })).filter((x) => x.key), []);
}
// A player's points on a path: the first way of asking that answers with a number.
function pathScore(pl, path) {
  const holders = [pl.LegacyPaths, pl.Legacy, pl.AgeProgress, pl.Victories].filter(Boolean);
  const args = [path.row.$hash, path.row.LegacyPathType, path.row.$index, path.row.Hash];
  const tryOne = ([h, fn, a]) => safe("legacy score", () => { const v = h[fn](a); return typeof v === "number" ? v : typeof v?.score === "number" ? v.score : typeof v?.points === "number" ? v.points : null; }, null);
  if (legacyFn) { const h = holders[legacyFn.h]; if (h) { const v = tryOne([h, legacyFn.fn, args[legacyFn.a]]); if (v !== null) return v; } }
  for (let hi = 0; hi < holders.length; hi++) for (const fn of ["getScore", "getPathScore", "getLegacyPathScore", "getProgress", "getPoints", "getLegacyPoints"]) {
    if (typeof holders[hi][fn] !== "function") continue;
    for (let ai = 0; ai < args.length; ai++) {
      if (args[ai] === undefined) continue;
      const v = tryOne([holders[hi], fn, args[ai]]);
      if (v !== null) { if (!legacyFn) log(`legacy score from ${fn} (holder ${hi}, arg ${ai})`); legacyFn = { h: hi, fn, a: ai }; return v; }
    }
  }
  return null;
}
function recordLegacy() {
  const paths = agePaths();
  if (!legacyProbed) {
    legacyProbed = true;
    const p0 = safe("player", () => Players.get(me()), null);
    log(`legacy API: LegacyPaths: ${apiNames(p0?.LegacyPaths)} | Legacy: ${apiNames(p0?.Legacy)} | AgeProgress: ${apiNames(p0?.AgeProgress)}`);
    log(`legacy tables: ${safe("tables", () => Object.keys(GameInfo).filter((k) => /Legacy|Milestone|AgeProgress/i.test(k)).join(", "), "")}; paths this age: ${paths.map((x) => x.row.LegacyPathType).join(", ")}`);
  }
  if (!paths.length) return;
  const v = {};
  for (const pl of majorPlayers()) {
    const row = PATH_KEYS.map((key) => { const pth = paths.find((x) => x.key === key); return pth ? pathScore(pl, pth) : null; });
    if (row.some((x) => x !== null)) v[pl.id] = row.map((x) => x ?? 0);
  }
  if (!Object.keys(v).length) return;
  state.legacy ??= [];
  const rec = { k: tickNow(), d: dateNow(), a: ageNow().name, v };
  const last = state.legacy[state.legacy.length - 1];
  if (last && last.k === rec.k) state.legacy[state.legacy.length - 1] = rec; else state.legacy.push(rec);
  if (state.legacy.length > 4000) state.legacy = state.legacy.filter((_, i) => i % 2 === 0 || i > state.legacy.length - 400);
  // Our milestones, as we pass them.
  const mine = v[me()];
  if (!mine) return;
  const miles = safe("milestones", () => [...(GameInfo.AgeProgressionMilestones ?? [])], []);
  state.legacyMiles ??= {};
  PATH_KEYS.forEach((key, i) => {
    const pth = paths.find((x) => x.key === key);
    if (!pth) return;
    const steps = miles.filter((m2) => m2.LegacyPathType === pth.row.LegacyPathType && Number.isFinite(Number(m2.RequiredPathPoints))).sort((a, b) => a.RequiredPathPoints - b.RequiredPathPoints);
    steps.forEach((m2, n) => {
      const id = String(m2.AgeProgressionMilestoneType ?? `${pth.row.LegacyPathType}|${n}`);
      if (state.legacyMiles[id] || mine[i] < Number(m2.RequiredPathPoints)) return;
      state.legacyMiles[id] = true;
      add("legacy", { path: key, pathName: compose(pth.row.Name) || key, step: n + 1, of: steps.length, final: n === steps.length - 1, realm: state.title ?? null });
    });
  });
}

// ------------------------------------------------------------ The front page
// The lead story as a paper would set it: a headline with some colour (the
// third city of a war, the bloodiest day, the city won after a battle), and
// beneath it a deck: short, in the present tense, never "In 1871 CE, ...".
const ORDINAL = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const ordinal = (n) => ORDINAL[n] ?? `${n}th`;
const sinceWar = (ents, i, warName, enemy) => { for (let j = i; j >= 0; j--) if (ents[j].type === "war" && ents[j].name === warName && (!enemy || ents[j].enemy === enemy)) return j; return -1; };
// What led up to a story, from the chronicle before it.
function storyContext(e, i, ents = state.entries) {
  const before = ents.slice(0, i);
  const openWar = (() => {
    const wars = new Map();
    // (A world war is one name with several enemies: one entry for each.)
    for (const x of before) { if (x.type === "war") wars.set(`${x.name}|${x.enemy}`, x); if (x.type === "peace") wars.delete(`${x.war}|${x.enemy}`); }
    if (e.type === "peace") return wars.get(`${e.war}|${e.enemy}`) ?? [...wars.values()].find((w) => w.name === e.war) ?? null;
    const enemy = e.from ?? e.to ?? e.enemy;
    return [...wars.values()].find((w) => w.enemy === enemy && !w.other) ?? null;
  })();
  const start = openWar ? sinceWar(ents, i, openWar.name, openWar.enemy) : -1;
  const inWar = start >= 0 ? ents.slice(start, i + 1) : [];
  const near = (x) => Number.isFinite(e.x) && Number.isFinite(x.x) ? Math.max(Math.abs(e.x - x.x), Math.abs(e.y - x.y)) <= 3 : x.near === e.name;
  const battleBefore = [...before].reverse().find((x) => x.type === "battle" && (e.k ?? 0) - (x.k ?? 0) <= 2 && (x.enemy === e.from || near(x)));
  const held = (() => { const towns = new Set(); for (const x of ents.slice(0, i + 1)) { if (x.type === "founded" || x.type === "captured") towns.add(x.name); if (x.type === "lost" || x.type === "razed") towns.delete(x.name); } return towns.size; })();
  const foe = openWar?.enemy;
  return { war: openWar, taken: inWar.filter((x) => x.type === "captured" && !x.how && x.from === foe).length, lostInWar: inWar.filter((x) => x.type === "lost" && !x.how && x.to === foe).length,
    battles: inWar.filter((x) => x.type === "battle").length, battleBefore, held };
}
function pickBy(e, opts) { return opts[hashOf(`${e.k ?? ""}|${e.type}|${e.name ?? e.war ?? ""}`) % opts.length]; }
function paperHeadline(e, i, ents = state.entries) {
  const U = (t) => String(t ?? "").toUpperCase(), plain = headlineFor(e);
  const ctx = storyContext(e, i, ents), f = withCivRefs(e);
  if (e.type === "captured" && !e.how && !e.fromFree) {
    if (ctx.battleBefore) return `AFTER ${U(mid(ctx.battleBefore.name))}, ${U(e.name)} IS OURS`;
    if (ctx.taken >= 3) return pickBy(e, [`${U(ordinal(ctx.taken))} CITY FALLS: ${U(e.name)} TAKEN`, `${U(f.from)} IN RETREAT: ${U(e.name)} FALLS`, `${U(e.name)} FALLS, ${U(ordinal(ctx.taken))} OF THE WAR`]);
    if (e.wonders?.length >= 2) return `${U(e.name)} TAKEN, AND ${e.wonders.length} WONDERS WITH IT`;
  }
  if (e.type === "lost" && !e.how && ctx.lostInWar >= 2) return `${U(e.name)} LOST: ${U(ordinal(ctx.lostInWar))} CITY TO FALL`;
  if (e.type === "battle") {
    const place = String(e.name).replace(/^(The )?(Battle|Batalla|Bataille|Schlacht|Battaglia) (of|de|von|di|bei) (the )?/i, "");
    if ((e.fell ?? 0) >= 8) return pickBy(e, [`CARNAGE AT ${U(place)}`, `SLAUGHTER AT ${U(place)}: ${e.fell} UNITS LOST`]);
    if ((e.fell ?? 0) >= 5) return pickBy(e, [`BLOODY DAY AT ${U(place)}`, `${U(mid(e.name))}: HEAVY LOSSES`]);
  }
  if (e.type === "peace" && ctx.war && ctx.taken >= 2) return `PEACE: ${U(mid(e.treaty ?? "THE TREATY"))} SEALS OUR GAINS`;
  return plain;
}
function deckFor(e, i, ents = state.entries) {
  const ctx = storyContext(e, i, ents), f = withCivRefs(e);
  const war = ctx.war ? mid(ctx.war.name) : null;
  switch (e.type) {
    case "captured": {
      if (e.how === "ceded") {
        const pact = ents.slice(Math.max(0, i - 6), i + 6).find((x) => x.type === "peace" && x.enemy === e.from && Math.abs((x.k ?? 0) - (e.k ?? 0)) <= 1);
        const by = pact?.treaty ? `By the terms of ${mid(pact.treaty)}, ` : "";
        const who = f.from ? `${f.from} ${verb(f.from, "hand", "hands")} over ${e.name}` : `${e.name} is handed over`;
        return `${cap(`${by}${who}`)}; ${pickBy(e, ["our colours rise over the city without a shot fired", "our governor rides in to take the keys of the city", `the realm now counts ${ctx.held} settlements`])}.`;
      }
      if (e.how === "joined") return `${pickBy(e, [`The elders of ${e.name} swear loyalty to the crown`, `${e.name} throws in its lot with us`, `${e.name} opens its gates to our envoys`])}; the realm now counts ${ctx.held} settlements.`;
      if (e.how) break;
      if (e.fromFree) return `The free city yields to our arms; the realm now counts ${ctx.held} settlements.`;
      const parts = [];
      if (e.again) parts.push(`The city returns to the realm after years under ${f.from}`);
      else if (ctx.battleBefore) parts.push(`Victory at ${mid(ctx.battleBefore.name)} opens the road; our forces enter the city`);
      else parts.push(pickBy(e, [`Our forces enter the city as the ${adjOf(e.fromAdj, "enemy")} defenders withdraw`, `The defenders of ${e.name} lay down their arms`, `The ${adjOf(e.fromAdj, "enemy")} garrison is driven from the walls`]));
      if (war && ctx.taken >= 2) parts.push(`the ${ordinal(ctx.taken)} taken in ${war}`);
      else if (e.wonders?.length) parts.push(`${e.wonders.length === 1 ? e.wonders[0] : `${e.wonders.length} wonders`} ${e.wonders.length === 1 ? "falls" : "fall"} into our hands`);
      else parts.push(`the realm now counts ${ctx.held} settlements`);
      return `${parts.join("; ")}.`;
    }
    case "lost": {
      if (e.how === "ceded") return `${pickBy(e, [`Our garrison marches out of ${e.name} with colours flying`, `${e.name} is signed away`, `Envoys sign away ${e.name}`])}; the city passes to ${f.to ?? "others"}.`;
      if (e.how === "liberated") return `${pickBy(e, ["Its people tear down our banners", "Bells ring as our garrison departs", "The city throws off our rule"])}; ${e.name} is free once more.`;
      if (e.how) break;
      if (e.free) return `The city casts off our rule and stands alone.`;
      return e.again ? `${cap(f.to)} reclaim what was once theirs${war ? `, in ${war}` : ""}.`
        : `${pickBy(e, ["Defenders withdraw", "The garrison is overrun", "The walls are breached"])} as ${f.to} take the city${ctx.lostInWar >= 2 ? `; the ${ordinal(ctx.lostInWar)} lost in this war` : ""}.`;
    }
    case "battle": {
      const nth = ctx.battles >= 2 ? `The ${ordinal(ctx.battles)} battle of ${war ?? "the war"}` : war ? `The first great clash of ${war}` : "A great clash of arms";
      return (e.fell ?? 0) >= 5 ? `${nth}: ${e.fell} units fall in the bloodiest fighting yet.` : `${nth}${e.fell ? `; ${e.fell} unit${e.fell === 1 ? "" : "s"} fall` : ""}.`;
    }
    case "war": if (e.other) return `${cap(f.other)} and ${f.enemy} take up arms against each other; ${pickBy(e, ["we watch from afar", "our envoys urge calm", "the markets tremble"])}.`;
      return `${pickBy(e, ["Armies muster on the frontier", "The drums sound across the realm", "Envoys are recalled as the armies march"])}; ${f.enemy} ${pluralCiv(f.enemy) ? "are" : "is"} now the enemy.`;
    case "peace": {
      if (e.ageEnd) return "The armies stand down as a new age dawns.";
      // Settlements taken from the enemy in the war, and still ours at its end.
      const span = ctx.war ? ents.slice(sinceWar(ents, i, ctx.war.name, ctx.war.enemy), i) : [];
      const won = [...new Set(span.filter((x) => x.type === "captured" && !x.how && x.from === ctx.war.enemy).map((x) => x.name))]
        .filter((n) => { const lastLost = span.map((x) => x.type === "lost" && x.name === n).lastIndexOf(true), lastWon = span.map((x) => x.type === "captured" && x.name === n).lastIndexOf(true); return lastWon > lastLost; });
      return `${e.treaty ? `${cap(mid(e.treaty))} signed` : "The guns fall silent"}${e.turns ? ` after ${e.turns} turns of fighting` : ""}${won.length ? `; ${listWords(won.slice(0, 4))}${won.length > 4 ? " and more" : ""} ${won.length === 1 ? "remains" : "remain"} ours` : ""}.`;
    }
    case "wonder": return `${pickBy(e, ["Builders at", "The masons of", "The people of"])} ${e.city} complete their great work; ${theWonder(e.wonder)} stands finished.`;
    case "disaster": {
      const at = e.near ?? "the realm";
      const tail = e.gain ? " The soil will be the richer for it." : "";
      if (e.kind === "flood") return `${pickBy(e, [`Waters rise about ${at}, drowning the fields`, `The river bursts its banks above ${at}`, `Families flee the rising water at ${at}`])}.${tail}`;
      if (e.kind === "eruption" && disasterCount(e) > 1) {
        const hill = volcanoOf(e) ?? "the mountain";
        return `${pickBy(e, [`${cap(hill)} has woken again, and ${at} counts the cost`, `Fire and ash fall once more on ${at}`, `${cap(at)} lies under ash again as ${hill} erupts`])}.${tail}`;
      }
      if (e.kind === "eruption") return `${pickBy(e, [`Fire and ash fall on ${at}`, `The mountain wakes above ${at}`, `${at} lies under a pall of ash`])}.${tail}`;
      if (e.kind === "duststorm") return `${pickBy(e, [`A brown wall of dust rolls over ${at}`, `Dust buries the fields about ${at}`, `The sky turns dark at noon above ${at}`])}.${tail}`;
      if (e.kind === "storm") return `${pickBy(e, [`Ships and harvests lost along the coast near ${at}`, `The great wind tears at ${at}`, `Boats wrecked and roofs torn away at ${at}`])}.`;
      break;
    }
    case "contested": return `So often has the land about ${e.near ?? e.town ?? "it"} changed hands that the people have given it a name of its own.`;
    case "trace": return e.event === "lost" ? stripDate(sentence(e, e.date)) : `Our people come upon ${mid(e.name)}${e.region ? ` in ${mid(e.region)}` : ""}, ${traceTell(e)}.`;
    case "graveyard": return `Another ship goes down in ${mid(e.region || "those waters")}${e.ships ? `, the ${ordinal(e.ships)} there` : ""}; sailors now call the place ${mid(e.name)}.`;
    case "wreck": return e.mine ? `Our ship ${e.ship} goes down ${e.where ?? "at sea"}${pickBy(e, ["", " with all hands", "; a few of her crew reach the shore"])}.`
      : `The ${e.adj ? `${e.adj} ` : ""}ship ${e.ship} is sent to the bottom ${e.where ?? "at sea"}.`;
    case "voyage": {
      const ship = cap(shipPhrase(e)), from = e.home ? ` out of ${e.home}` : "";
      if (e.kind === "ocean") return `${ship}${from} strikes out across the open ocean, the first of our ships to leave the coasts behind.`;
      if (e.kind === "distant") return `${ship}${from} sights the distant lands, the first of our people to set eyes on them.`;
      if (e.kind === "landing") return `Our people step ashore in the new lands${e.home ? `, a long way from ${e.home}` : ""}.`;
      if (e.kind === "round") return `${ship}${from} comes home from the far side of the world, having sailed all the way round it.`;
      break;
    }
    case "honour": return e.kind === "royal"
      ? `${e.ruler ?? "The crown"} honours ${e.city} for ${listOf((e.wonders ?? []).map(theWonder))}; the bells ring from every tower.`
      : `${e.ruler ?? "The crown"} honours the people of ${e.city}, who held out against ${f.enemy ?? "the enemy"}${e.turns ? ` through ${e.turns} turns of war` : ""}${e.fell ? ` while ${e.fell} units fell about the walls` : ""}.`;
    case "memorial": return e.era === 2 ? `A silent crowd fills the square at ${e.city} as ${mid(e.name)} is unveiled; the names of the fallen of ${mid(e.war ?? "the war")} are read aloud.`
      : e.era === 1 ? `The bells toll at ${e.city} as ${mid(e.name)} is consecrated to the fallen of ${mid(e.war ?? "the war")}.`
      : `${cap(mid(e.name))} rises at ${e.city}, to the fallen of ${mid(e.war ?? "the war")}.`;
    case "pole": return e.by ? `Our ${e.unit} stands upon the ${e.pole === "north" ? "northern" : "southern"} ice, where ${f.by} came before.`
      : `Our ${e.unit} stands where no people has stood before, upon the ${e.pole === "north" ? "northern" : "southern"} ice; the flag is planted and the news sent home.`;
    case "sister": return e.era === 2 ? `The mayors of ${e.mine} and ${e.theirs} exchange the freedom of their cities; ${pickBy(e, ["the bands play both anthems", "schoolchildren write to their new friends", "a street in each is renamed for the other"])}.`
      : stripDate(sentence(e, e.date));
    case "treasure": return e.lost ? `The treasure fleet out of ${e.from ?? "the colonies"} goes down${e.war ? ` in ${mid(e.war)}` : ""}; a fortune lies on the sea floor.`
      : `The galleons out of ${e.from ?? "the colonies"} come safe into ${e.port ?? "port"}, low in the water with silver and spices; ${pickBy(e, ["the quays are crowded to see them unload", "the treasury's clerks are waiting on the quay", "the bells of the port ring them in"])}.`;
    case "charter": if (e.modern) return stripDate(sentence(e, e.date));
      return e.charter === "company" ? "A chartered company is granted the new lands; its ships are already fitting out."
      : e.charter === "free" ? "The new lands are opened to all who will settle them; the emigrant ships fill." : "By royal charter, the new lands are taken under the crown's protection.";
    case "razed": return `${pickBy(e, [`Nothing remains of ${e.name} but smoke and rubble`, `${e.name} burns`, `Of ${e.name}, only blackened walls are left`])}; its people are scattered to the winds.`;
    case "ruins": return `Where ${e.city} once stood, broken walls are all that remain; travellers already call the place ${e.name}.`;
    case "founded": return `${pickBy(e, ["Settlers raise the first roofs at", "The first stones are laid at", "A new town rises at"])} ${e.name}${e.distant ? " across the sea" : e.coastal ? " by the sea" : e.river ? " on the river bank" : ""}; ${ctx.held <= 1 ? "a people takes its first home" : `the realm now counts ${ctx.held} settlements`}.`;
    case "renamed": return `The city formerly called ${e.from} will henceforth be known as ${e.to}.`;
    case "title": return `${pickBy(e, ["By proclamation", "With trumpets and a reading in the square", "By decree of the throne"])}, ${mid(e.from)} is henceforth ${mid(e.to)}.`;
    case "named": return `${pickBy(e, ["Our explorers set", "Mapmakers add", "Surveyors set down"])} ${mid(e.name)} upon the map${e.kind ? `; ${(/^[aeiou]/i.test(e.kind) ? "an " : "a ") + (PLACE_WORD[e.kind] ?? e.kind)} no chart has shown before` : ""}.`;
    case "discovery": return `Our explorers stand before ${mid(e.name)}${e.known?.length ? `, long known to ${listWords(f.known)}` : ", the first of any people to set eyes on it"}.`;
    case "almanac": return `${pickBy(e, ["Scholars name", "The year's almanac names", "Travellers agree:"])} ${e.top} of ${f.topCiv} the greatest city of the known world${e.prevTop ? `, ahead of ${e.prevTop}` : ""}${e.ours ? `; ${e.ours} of the ${e.of ?? 10} greatest are ours` : ""}.`;
    case "road": if (e.rail) return `${cap(mid(e.name))} opens from ${e.from} to ${e.to}; ${pickBy(e, ["crowds line the track to see the first train", "the first train steams in to a brass band", "freight and passengers already fill the timetable"])}.`;
      return `${cap(mid(e.name))} now runs from ${e.from} to ${e.to}; ${pickBy(e, ["merchants already crowd it", "the post riders are the first along it", "carts and drovers fill it by the first evening"])}.`;
    case "canal": return `${cap(mid(e.name))} opens at ${e.city}${e.a && e.b ? `, joining ${mid(e.a)} and ${mid(e.b)}` : ""}; ${pickBy(e, ["the first ship through is cheered from both banks", "pilots and tow-horses wait at either end", "shipowners reckon the weeks saved on every voyage"])}.`;
    case "trade": return `${cap(mid(e.name))} opens to merchants; ${pickBy(e, ["the warehouses fill", "the counting-houses are busy", "ships wait their turn to unload"])}.`;
    case "alliance": return `${cap(mid(e.name))} binds us to ${f.other}; ${pickBy(e, ["envoys exchange gifts and oaths", "the seals are set and the bells rung", "the two courts drink to friendship"])}.`;
    case "allianceEnd": return e.war ? `${cap(mid(e.name))} lies in pieces as old friends turn to war.`
      : `${cap(mid(e.name))} with ${f.other} lapses${e.turns ? ` after ${e.turns} turn${e.turns === 1 ? "" : "s"}` : ""}; the envoys part civilly.`;
    case "commander": return e.kind === "base" ? stripDate(sentence(e, e.date))
      : `${e.name} takes command of ${e.kind === "sea" ? "a fleet" : "an army"}${e.home ? ` at ${e.home}` : ""}; ${pickBy(e, ["great things are expected", "the troops cheer the new commander", "the realm watches with hope"])}.`;
    case "commanderFell": return `${e.name} is carried from the ${e.kind === "sea" ? "deck" : "field"}${e.near ? ` near ${e.near}` : ""}; the ${e.kind === "sea" ? "fleet" : "army"} falls back to recover.`;
    case "commanderBack": return `Recovered at last, ${e.name} returns to the ${e.kind === "sea" ? "fleet" : "army"}${pickBy(e, ["", " to cheers", " and takes command once more"])}.`;
    case "quarter": return `${cap(mid(e.name))} of ${e.city} draws admirers from across the realm for its ${QUARTER_FAME[e.yield] ?? "renown"}.`;
    case "crisis": return e.kind === "plague" ? `${cap(mid(e.name))} breaks out in ${e.cap ?? "the capital"}; ${pickBy(e, ["the sick fill the streets", "physicians are at a loss", "the markets stand empty"])}.`
      : `${cap(mid(e.name))} grips the realm${e.cap ? `, from ${e.cap} outward` : ""}.`;
    case "crisisEnd": return `${cap(mid(e.name))} passes at last; the realm counts its losses.`;
    case "fallen": return `${cap(f.civ)} ${verb(f.civ, "are", "is")} no more${e.last ? `; ${e.last}, ${pluralCiv(f.civ) ? "their" : "its"} last city, falls${f.by ? ` to ${f.by}` : ""}` : ""}.`;
    case "epithet": {
      const why = String(e.text ?? sentence(e, e.date) ?? "").match(/, (for [^.]*)\.?$/)?.[1];
      return `In the streets and taverns, the people now call their ruler ${e.ruler}${why ? `, ${why}` : ""}.`;
    }
    case "age": return `${cap(mid(e.title || e.civ))} enters ${AGE_PHRASE[e.ageName] ?? `${/^the /i.test(e.ageName) ? "" : "the "}${e.ageName}`}.${e.ruler ? ` ${e.ruler} takes the throne.` : ""}`;
    default: break;
  }
  // Otherwise the chronicle's own line, without its date.
  return stripDate(sentence(e, e.date));
}
const AGE_PHRASE = { Antiquity: "the Age of Antiquity", Exploration: "the Age of Exploration", Modern: "the Modern Age" };
// A wonder by name, with "the" where English would put one ("the Colosseum",
// "the Grand Bazaar"; but "Machu Picchu", "Hagia Sophia", "Notre-Dame").
const WONDER_NOUNS = /\b(Colosseum|Colossus|Bazaar|Pyramids?|Gardens?|Library|Lighthouse|Tower|Temple|Mosque|Palace|Wall|Canal|Bridge|Dome|Hall|Cathedral|Statue|Oracle|Forum|Mausoleum|Terracotta Army|Sphinx|Gate|Theatre|Theater|Observatory|Museum|Stadium|Monastery|Shrine|Fort|Fortress|Stupa|Pagoda|Obelisk|Citadel|Academy|Exchange|Station|Building|Opera House|Arch|Column|Aqueduct|Barrier|Works|Hospital)$/;
const theWonder = (n) => (/^the /i.test(n ?? "") || !WONDER_NOUNS.test(n ?? "") ? n : `the ${n}`);
// A verb for a people named in the plural ("the Qing are") or a realm ("France is").
const verb = (who, plural, single) => (pluralCiv(who) ? plural : single);
const PLACE_WORD = { isthmus: "isthmus", peak: "peak", range: "range of mountains", sea: "sea", ocean: "ocean", bay: "bay", strait: "strait", cape: "cape",
  island: "island", lake: "lake", river: "river", desert: "desert", forest: "forest", hills: "line of hills", continent: "continent", volcano: "volcano" };
// A people's adjective for a deck ("the Nepalese garrison"), else a plain word.
const adjOf = (adj, fallback) => (adj && !/^(independent|Village)$/i.test(adj) ? adj : fallback);
// "the Qing are", "the French Empire is".
const pluralCiv = (n) => /^the /i.test(n ?? "") && (PEOPLE_NAMES.test(String(n).replace(/^the /i, "")) || /s$/.test(n) && !REALM_WORDS.test(n));
// A deck never opens with the date.
function stripDate(t) {
  return cap(String(t ?? "").replace(/^(In|By|By the year|In the year|Late in|Early in)\s+\S+\s+(BCE|CE),\s*/i, "")
    .replace(/^(That same year|The same year|Soon after|At the same time|Meanwhile|Later that year|That year),\s*/i, ""));
}
// Papers printed before: headline and deck set again from their lead story.
function resetPapers(st) {
  // 2: headlines and decks as a paper writes them; 3: decks for every kind of story.
  if ((st.papersV ?? 0) >= 3) return 0;
  st.papersV = 3;
  let n = 0;
  const ents = st.entries ?? [];
  for (const issue of st.papers ?? []) {
    const near = (e) => Math.abs((e.k ?? 0) - (issue.k ?? -1e9)) <= 1;
    const i = ents.findIndex((e, j) => near(e) && (safe("headline", () => headlineFor(e), "") === issue.lead
      || safe("paper headline", () => paperHeadline(e, j, ents), "") === issue.lead));
    if (i >= 0) {
      const e = st.entries[i];
      issue.lead = safe("paper headline", () => paperHeadline(e, i, st.entries), issue.lead);
      issue.sub = safe("deck", () => deckFor(e, i, st.entries), issue.sub);
    } else if (issue.sub) issue.sub = stripDate(issue.sub);
    n++;
  }
  return n;
}

// ------------------------------------------------------------ Age in review
// When an age ends, a scroll sums it up: settlements founded, taken and lost,
// wars, the greatest battle, wonders raised, lands charted and the like. It
// opens at the start of the new age, and from the Tools menu any time (the
// last age that ended, or this one so far before any has).
function ageReview(endIdx = state.entries.length) {
  const es = state.entries;
  let start = -1;
  for (let i = Math.min(endIdx, es.length) - 1; i >= 0; i--) if (es[i].type === "age" || es[i].type === "begin") { start = i; break; }
  if (start < 0) return null;
  const head = es[start], part = es.slice(start, endIdx);
  const n = (type, test = () => true) => part.filter((e) => e.type === type && test(e)).length;
  const names = (list, most = 3) => list.length > most ? `${list.slice(0, most).join(", ")} and ${list.length - most} more` : list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0] ?? "";
  const lines = [];
  const founded = n("founded"), taken = n("captured"), lost = n("lost"), razed = n("razed");
  if (founded || taken || lost || razed) {
    lines.push(`${founded ? `${founded} settlement${founded === 1 ? "" : "s"} founded` : "No settlements founded"}${taken ? `, ${taken} taken` : ""}${lost ? `, ${lost} lost` : ""}${razed ? `, ${razed} put to the torch` : ""}.`);
  }
  const wars = part.filter((e) => e.type === "war" && !e.other).map((e) => mid(e.name));
  if (wars.length) lines.push(`${wars.length === 1 ? "One war" : `${wars.length} wars`}: ${names(wars)}.`);
  else lines.push("An age without a war of our own.");
  const battles = part.filter((e) => e.type === "battle" && e.fell).sort((a, b) => b.fell - a.fell);
  if (battles[0]) lines.push(`The greatest battle: ${mid(battles[0].name)}, ${battles[0].date}, where ${battles[0].fell} unit${battles[0].fell === 1 ? "" : "s"} fell.`);
  const wonders = part.filter((e) => e.type === "wonder" && !e.inherited).map((e) => e.wonder);
  if (wonders.length) lines.push(`Wonders raised: ${names(wonders)}.`);
  const moments = part.filter((e) => e.type === "milestone").length;
  if (moments) lines.push(`${moments} great moment${moments === 1 ? "" : "s"} of learning and craft.`);
  const charted = n("named", (e) => !e.foreign), found = part.filter((e) => e.type === "discovery").map((e) => e.name);
  if (charted || found.length) lines.push(`${charted ? `${charted} place${charted === 1 ? "" : "s"} charted and named` : ""}${charted && found.length ? "; " : ""}${found.length ? `natural wonders found: ${names(found, 2)}` : ""}.`);
  const traces = n("trace", (e) => e.event === "seen"), disasters = n("disaster"), contested = part.filter((e) => e.type === "contested").map((e) => mid(e.name));
  const extra = [traces ? `${traces} relic${traces === 1 ? "" : "s"} of forgotten peoples found` : "", disasters ? `${disasters} disaster${disasters === 1 ? "" : "s"} weathered` : "", contested.length ? `${names(contested, 2)} fought over` : ""].filter(Boolean);
  if (extra.length) lines.push(`${extra.join("; ")}.`.replace(/^./, (c) => c.toUpperCase()));
  const last = part[part.length - 1];
  const ageName = head.type === "age" ? head.ageName : head.age;
  return { title: `${String(ageName ?? "The age").replace(/^the /i, "")} in review`, realm: head.title ?? head.civ ?? state.title ?? "",
    span: head.date && last?.date && head.date !== last.date ? `${head.date} to ${last.date}` : head.date ?? "", lines, ended: endIdx < es.length || false };
}
let reviewEl = null;
function showAgeReview(r) {
  if (!r) return;
  if (reviewEl?.parentElement) reviewEl.parentElement.removeChild(reviewEl);
  const ink = "#3b2a17";
  reviewEl = el("div", { position: "fixed", left: "50%", top: "5.5rem", width: "34rem", transform: "translateX(-50%)",
    zIndex: "100002", pointerEvents: "auto", cursor: "pointer", textAlign: "center" });
  const roller = () => el("div", { height: "0.8rem", margin: "0 -1rem", borderRadius: "0.4rem",
    backgroundColor: "#5a3c20", backgroundImage: "linear-gradient(to bottom, #8a6038 0%, #5a3c20 45%, #2f1e0f 100%)",
    border: "0.06rem solid #24170b" });
  const sheet = el("div", { backgroundColor: "#eadbb7", backgroundImage: "linear-gradient(to right, #d9c398 0%, #efe3c4 12%, #f2e8cd 50%, #efe3c4 88%, #d9c398 100%)",
    color: ink, padding: "0.8rem 1.6rem 0.9rem", overflow: "hidden", maxHeight: "0rem", transition: "max-height 1.1s ease-out",
    borderLeft: "0.06rem solid rgba(90,60,32,0.5)", borderRight: "0.06rem solid rgba(90,60,32,0.5)" });
  sheet.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.5rem", letterSpacing: "0.14em", lineHeight: "1.15" }, r.title.toUpperCase()));
  if (r.realm || r.span) sheet.appendChild(el("div", { fontSize: "0.95rem", fontStyle: "italic", opacity: "0.8", margin: "0.15rem 0 0.4rem" }, [r.realm, r.span].filter(Boolean).join(", ")));
  sheet.appendChild(el("div", { borderTop: "0.06rem solid rgba(59,42,23,0.55)", width: "40%", margin: "0 auto 0.5rem" }));
  for (const line of r.lines) sheet.appendChild(el("div", { fontSize: "0.95rem", lineHeight: "1.4", marginBottom: "0.3rem" }, line));
  if (!r.ended) sheet.appendChild(el("div", { fontSize: "0.8rem", fontStyle: "italic", opacity: "0.7", marginTop: "0.2rem" }, "So far: the age is not yet over."));
  reviewEl.appendChild(roller()); reviewEl.appendChild(sheet); reviewEl.appendChild(roller());
  reviewEl.addEventListener("click", () => { if (reviewEl?.parentElement) reviewEl.parentElement.removeChild(reviewEl); });
  document.body.appendChild(reviewEl);
  setTimeout(() => { sheet.style.maxHeight = "30rem"; }, 40);
}
// The last age that ended, else this one so far.
function lastAgeReview() {
  const ages = state.entries.map((e, i) => (e.type === "age" ? i : -1)).filter((i) => i >= 0);
  return ageReview(ages.length ? ages[ages.length - 1] : state.entries.length);
}

// At the start of each turn: print what's happened since the last paper.
function morningPaper() {
  const from = state.paperFrom ?? state.entries.length;
  state.paperFrom = state.entries.length;
  const ann = safe("anniversary", anniversary, null);
  if (!headlinesActive()) { if (ann) safe("anniversary card", () => showAnniversary(ann), null); return; }
  const issue = printPaper(state.entries.slice(from));
  if (!issue) { if (ann) safe("anniversary card", () => showAnniversary(ann), null); return; }
  if (ann) issue.onThisDay = `${ann.words}: ${ann.text}`;
  issue.k = tickNow();
  (state.papers ??= []).push(issue);
  if (state.papers.length > 3000) state.papers = state.papers.slice(-3000);
  save();
  safe("paper", () => showPaper(issue), null);
}

function renderGazette() {
  const papers = [...(state.papers ?? [])].reverse();
  if (!papers.length) {
    list.appendChild(el("div", { opacity: "0.7" }, SETTINGS.headlines
      ? "The presses start rolling in the Modern Age. Front pages will be kept here."
      : "Newspaper headlines are turned off (headlines in the script's settings)."));
    return;
  }
  for (const p of papers) {
    const era = Number.isFinite(p.k) ? Math.floor(p.k / 1000) : 2;
    const st = era === 0 ? STONE_STYLES[p.style] ?? STONE_STYLES.roman : null;
    const box = el("div", { backgroundColor: era === 1 ? "rgba(237,226,195,0.94)" : era === 0 ? st.bg : "rgba(239,231,212,0.92)",
      color: era === 1 ? "#2b1e10" : era === 0 ? st.ink : "#1f1a12", padding: "0.5rem 0.8rem",
      border: era === 1 ? "0.2rem double #2b1e10" : "none", marginBottom: "0.6rem", borderRadius: era === 2 ? "0.2rem" : "0", textAlign: "center" });
    box.appendChild(el("div", { fontSize: "0.75rem", letterSpacing: "0.12em" }, `${(era === 0 ? stoneHead(p.masthead) : p.masthead).toUpperCase()} · ${p.date}`));
    box.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.05rem", margin: "0.2rem 0" }, p.lead));
    for (const o of p.others) box.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.85" }, o));
    list.appendChild(box);
  }
}

// ------------------------------------------------------------------ Panel
// Plain DOM with inline styles. Avoids inline-block, max-content and grid,
// which the game's UI engine doesn't support.
let panel = null, list = null, tab = null, view = "log", statusEl = null, titleEl = null, almanacBtn = null;
let frameIdx = null, playTimer = null;

const ICON = { founded: "+", renamed: "~", captured: ">", lost: "<", razed: "x", wonder: "*", war: "!", peace: "=", age: "#", begin: "#",
  named: "o", road: "-", battle: "x", ruins: "x", title: "^", wreck: "v", alliance: "&", allianceEnd: "/", custom: "o",
  fallen: "\u2020", discovery: "*", trade: "$", charter: "\u00a7", milestone: "\u00b6", quarter: "\u00a4",
  epithet: "^", almanac: "\u00a6", crisis: "\u2021", crisisEnd: "\u2021", victory: "\u2605", defeat: "\u2020", celebration: "\u2740", legacy: "^", pantheon: "\u2020", religion: "\u2020", converted: "\u2020", faithSpread: "\u2020", commander: "\u00bb", commanderFell: "\u00ab", commanderBack: "\u00bb",
  voyage: "\u00ba", disaster: "\u00b0", trace: "\u00a4", contested: "\u00b1", graveyard: "v", veteran: "\u00bb", veteranFell: "\u2020", honour: "\u2720", treasure: "$", memorial: "\u2020", pole: "*", sister: "&", sisterWar: "!", frontier: "\u00b1", harbour: "v", seat: "^" };
// What each kind of trace of the lost (Named Regions) is, for the chronicle.
// How a trace of a forgotten people is told: several ways for each, picked by
// its name so a place is always told the same way. A few nod to stories of
// our own time.
const TRACE_TELL = {
  keep: ["a fortress hidden in the rock by a people no one remembers", "a keep cut into the cliff face, its stairs worn hollow by feet long gone",
    "a rose-red stronghold carved from the canyon wall, half as old as time", "a fortress whose gate bore a riddle no one could answer, so they went round the side"],
  camp: ["the tents of a people who vanished long ago", "a camp abandoned in haste, the cooking pots still on the fire stones",
    "a ring of tent pegs and a single lost sandal, which some took to be a sign", "a camp of a people who left one morning and never came back"],
  fire: ["a long-dead campfire, its keepers long gone", "a ring of blackened hearth stones where someone, long ago, told stories into the night",
    "a fire pit with the bones of a great feast, and nobody left to do the washing up", "an old hearth, still faintly warm, though no one had passed that way in an age"],
  stones: ["a ring of standing stones no one remembers raising", "a circle of great stones aligned to the midsummer sunrise",
    "a stone circle rather smaller than the stories had promised; eighteen inches high, by one account",
    "a ring of stones that the local people would not walk through after dark, for fear of waking somewhere in another century"],
  barrow: ["an old barrow, its kings unknown", "a grassy burial mound, where cold lights were said to dance at night",
    "a barrow of a forgotten king, his grave goods long since carried off", "a chambered tomb whose door stone no one dared to move"],
  riders: ["the abandoned camp of horsemen long gone", "the trampled ground and broken corrals of a horse people who rode on and never returned",
    "a camp of riders who, by the hoof prints, were in a great hurry to get somewhere", "the hitching posts and cold hearths of a people who lived in the saddle"],
  stele: ["a weathered stele in a script no one can read", "a standing stone carved in three scripts, none of which anyone could read",
    "a stele listing the deeds of a king whose name had been chiselled away", "an inscribed stone whose last line seemed, to the scholars, to be a joke"],
  post: ["a trading post on the shore, its traders long departed", "a trading post with its door hanging open and a sign that seemed to say 'back soon'",
    "a ruined harbour store, its shelves still lined with jars of something no one wished to taste", "the pilings and warehouses of a market where no ship now calls"],
  hillfort: ["the grassed-over ramparts of a hillfort, its defenders long gone", "a hillfort whose rings of ditches still showed where its people held the line",
    "a hillfort whose old guardians, the shepherds said, asked every traveller the airspeed of a swallow", "the tumbled walls of a fort on the hilltop, sheep now its only garrison"],
  company: ["the empty warehouses of a trading company, its flag long gone", "a company's counting house, its ledgers showing a debt that could never be paid",
    "the shuttered offices of a company that once ruled half a coast", "the warehouses of a trading company, its last shipment of tea still waiting on the quay"],
  monastery: ["the roofless cloister of a monastery, its monks long gone", "a ruined abbey whose library held a book no one could read without falling ill",
    "a monastery on a crag, its bell still hanging in the tower", "the walls of a cloister where monks once copied books by candlelight"],
  temple: ["an ancient temple of great stones, its gods long forgotten", "a temple swallowed by the jungle, its idol gone and a bag of sand in its place",
    "a sunken temple whose corridors, the guides warned, were best walked carefully", "a temple of great stones, its altar facing a god whose name no one remembered"],
  cave: ["a cave in the mountainside, its walls painted by a people long gone", "a cave whose walls bore the painted hands of a hundred ancestors",
    "a cave of running beasts, painted in ochre by firelight", "a cave full of bats, where the locals said a strange, brooding man had once lived",
    "a cave that went down further than anyone cared to follow"],
  tree: ["a sacred tree hung with faded offerings, where a people once gathered", "an ancient tree, its trunk carved with names no one could read",
    "a great tree where the old people met to talk, so slowly that a single meeting lasted a season", "a lone, vast tree whose branches were hung with bells that rang in the wind"],
};
// The telling for a trace (the same each time for the same place).
function traceTell(t) {
  const opts = TRACE_TELL[t?.role];
  if (!opts) return "the work of a people no one remembers";
  return opts[hashOf(String(t.name ?? "")) % opts.length];
}

// ------------------------------------------------- Letters a font can't draw
// The game's fonts draw ordinary accented letters (é, ô, Đ, ā) but not every
// letter some languages need: Vietnamese letters with two marks (ể, ậ), the
// Hawaiian ʻokina. Before text goes on screen, each such letter is checked
// against the font it will be drawn in, and one the font can't draw is shown
// as the nearest letter it can ("Biển" as "Biên", ʻ as ‘). Names themselves
// are kept as they are: only what's drawn changes. (This section is the same
// in each of these mods.)
const GLYPH_FALLBACK_SRC = "Ḁ=A|ḁ=a|Ḃ=B|ḃ=b|Ḅ=B|ḅ=b|Ḇ=B|ḇ=b|Ḉ=Ç,C|ḉ=ç,c|Ḋ=D|ḋ=d|Ḍ=D|ḍ=d|Ḏ=D|ḏ=d|Ḑ=D|ḑ=d|Ḓ=D|ḓ=d|Ḕ=Ē,E|ḕ=ē,e|Ḗ=Ē,E|ḗ=ē,e|Ḙ=E|ḙ=e|Ḛ=E|ḛ=e|Ḝ=E|ḝ=e|Ḟ=F|ḟ=f|Ḡ=G|ḡ=g|Ḣ=H|ḣ=h|Ḥ=H|ḥ=h|Ḧ=H|ḧ=h|Ḩ=H|ḩ=h|Ḫ=H|ḫ=h|Ḭ=I|ḭ=i|Ḯ=Ï,I|ḯ=ï,i|Ḱ=K|ḱ=k|Ḳ=K|ḳ=k|Ḵ=K|ḵ=k|Ḷ=L|ḷ=l|Ḹ=L|ḹ=l|Ḻ=L|ḻ=l|Ḽ=L|ḽ=l|Ḿ=M|ḿ=m|Ṁ=M|ṁ=m|Ṃ=M|ṃ=m|Ṅ=N|ṅ=n|Ṇ=N|ṇ=n|Ṉ=N|ṉ=n|Ṋ=N|ṋ=n|Ṍ=O|ṍ=o|Ṏ=Ö,O|ṏ=ö,o|Ṑ=Ō,O|ṑ=ō,o|Ṓ=Ō,O|ṓ=ō,o|Ṕ=P|ṕ=p|Ṗ=P|ṗ=p|Ṙ=R|ṙ=r|Ṛ=R|ṛ=r|Ṝ=R|ṝ=r|Ṟ=R|ṟ=r|Ṡ=S|ṡ=s|Ṣ=S|ṣ=s|Ṥ=S|ṥ=s|Ṧ=Š,S|ṧ=š,s|Ṩ=S|ṩ=s|Ṫ=T|ṫ=t|Ṭ=T|ṭ=t|Ṯ=T|ṯ=t|Ṱ=T|ṱ=t|Ṳ=U|ṳ=u|Ṵ=U|ṵ=u|Ṷ=U|ṷ=u|Ṹ=U|ṹ=u|Ṻ=U|ṻ=u|Ṽ=V|ṽ=v|Ṿ=V|ṿ=v|Ẁ=W|ẁ=w|Ẃ=W|ẃ=w|Ẅ=W|ẅ=w|Ẇ=W|ẇ=w|Ẉ=W|ẉ=w|Ẋ=X|ẋ=x|Ẍ=X|ẍ=x|Ẏ=Y|ẏ=y|Ẑ=Z|ẑ=z|Ẓ=Z|ẓ=z|Ẕ=Z|ẕ=z|ẖ=h|ẗ=t|ẘ=w|ẙ=y|ẛ=ſ|Ạ=A|ạ=a|Ả=A|ả=a|Ấ=Â,A|ấ=â,a|Ầ=Â,A|ầ=â,a|Ẩ=Â,A|ẩ=â,a|Ẫ=Â,A|ẫ=â,a|Ậ=Â,A|ậ=â,a|Ắ=Ă,A|ắ=ă,a|Ằ=Ă,A|ằ=ă,a|Ẳ=Ă,A|ẳ=ă,a|Ẵ=Ă,A|ẵ=ă,a|Ặ=Ă,A|ặ=ă,a|Ẹ=E|ẹ=e|Ẻ=E|ẻ=e|Ẽ=E|ẽ=e|Ế=Ê,E|ế=ê,e|Ề=Ê,E|ề=ê,e|Ể=Ê,E|ể=ê,e|Ễ=Ê,E|ễ=ê,e|Ệ=Ê,E|ệ=ê,e|Ỉ=I|ỉ=i|Ị=I|ị=i|Ọ=O|ọ=o|Ỏ=O|ỏ=o|Ố=Ô,O|ố=ô,o|Ồ=Ô,O|ồ=ô,o|Ổ=Ô,O|ổ=ô,o|Ỗ=Ô,O|ỗ=ô,o|Ộ=Ô,O|ộ=ô,o|Ớ=Ơ,O|ớ=ơ,o|Ờ=Ơ,O|ờ=ơ,o|Ở=Ơ,O|ở=ơ,o|Ỡ=Ơ,O|ỡ=ơ,o|Ợ=Ơ,O|ợ=ơ,o|Ụ=U|ụ=u|Ủ=U|ủ=u|Ứ=Ư,U|ứ=ư,u|Ừ=Ư,U|ừ=ư,u|Ử=Ư,U|ử=ư,u|Ữ=Ư,U|ữ=ư,u|Ự=Ư,U|ự=ư,u|Ỳ=Y|ỳ=y|Ỵ=Y|ỵ=y|Ỷ=Y|ỷ=y|Ỹ=Y|ỹ=y|Ơ=O|ơ=o|Ư=U|ư=u|ʻ=‘,'|ʼ=’,'|→=->";
const GLYPH_FALLBACK = new Map(GLYPH_FALLBACK_SRC.split("|").map((e) => { const i = e.indexOf("="); return [e.slice(0, i), e.slice(i + 1).split(",")]; }));
const GLYPH_TEST = /[ƠơƯưʻʼḀ-ỿ→]/;
const glyphCache = new Map();   // font -> Map(letter -> drawable)
let glyphProbe = null;
function glyphWidth(text, font) {
  if (!glyphProbe) {
    glyphProbe = document.createElement("span");
    Object.assign(glyphProbe.style, { position: "absolute", left: "-10000px", top: "-10000px", whiteSpace: "nowrap",
      fontSize: "40px", opacity: "0", pointerEvents: "none" });
    document.body.appendChild(glyphProbe);
  }
  glyphProbe.style.fontFamily = font;
  glyphProbe.textContent = text;
  return glyphProbe.getBoundingClientRect().width;
}
// Whether a font draws a letter. One it lacks is drawn as the same "missing"
// box (or nothing) as a code no font has, so it measures the same. If nothing
// can be measured, the letter counts as missing (and is asked again later).
function hasGlyph(ch, font) {
  let known = glyphCache.get(font);
  if (!known) glyphCache.set(font, (known = new Map()));
  if (known.has(ch)) return known.get(ch);
  let ok = false, sure = false;
  try {
    if (glyphWidth("MMM", font) > 0) {
      const w = glyphWidth(ch + ch + ch, font);
      const none = [glyphWidth("͸͸͸", font), glyphWidth("", font)];
      ok = w > 0 && none.every((b) => Math.abs(w - b) > 0.5);
      sure = true;
    }
  } catch (e) { /* can't measure yet */ }
  if (sure) known.set(ch, ok);
  return ok;
}
// Text as it can be drawn in `font`.
function glyphSafe(text, font) {
  const s = String(text ?? "");
  if (!GLYPH_TEST.test(s)) return s;
  const f = font || "BodyFont, serif";
  let out = "";
  for (const ch of s) {
    const alts = GLYPH_FALLBACK.get(ch);
    if (!alts || hasGlyph(ch, f)) { out += ch; continue; }
    // Fallbacks among ordinary accented letters (up to U+017F: é, ô, Đ, ā)
    // are taken as drawable; the game's fonts all have those.
    out += alts.find((a) => [...a].every((c) => c.charCodeAt(0) <= 0x17F || hasGlyph(c, f))) ?? alts[alts.length - 1];
  }
  return out;
}

// ------------------------------------------------------ Settings and keys
// The Settings view shows every installed mod's settings (each mod lists its
// own in globalThis.tgSettingsRegistry); a change applies at once and is kept
// for every game. The Keys view, and the card Ctrl+/ shows, list every
// keyboard shortcut the mods use.
const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const KEY_CARD_CODE = "Slash", KEY_CARD_KEYS = "Ctrl+/";
const SETTINGS_ORDER = ["chronicle", "regions", "titles", "colonial", "heraldry"];
let settingsTab = null;   // the mod whose settings are showing
function settingText(item, v) {
  if (item.type === "bool") return v ? "On" : "Off";
  if (item.type === "choice") return (item.choices.find(([c]) => c === v) ?? [v, String(v)])[1];
  return item.format ? item.format(v) : String(v);
}
function roundStep(v, step) {
  const places = Math.max(0, (String(step).split(".")[1] ?? "").length);
  return Number((Math.round(v / step) * step).toFixed(places));
}
function renderSettings() {
  const reg = globalThis.tgSettingsRegistry ?? {};
  const ids = [...SETTINGS_ORDER.filter((id) => reg[id]), ...Object.keys(reg).filter((id) => !SETTINGS_ORDER.includes(id))];
  list.appendChild(el("div", { fontSize: "0.8rem", opacity: "0.7", marginBottom: "0.6rem", lineHeight: "1.35" },
    "Changes apply straight away and are kept for every game. A mod's defaults are the values at the top of its script."));
  if (!ids.length) { list.appendChild(el("div", { opacity: "0.7" }, "No mod has offered any settings.")); return; }
  // One tab for each mod.
  if (!settingsTab || !ids.includes(settingsTab)) settingsTab = ids[0];
  const tabs = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap", marginBottom: "0.4rem", borderBottom: "1px solid rgba(214,190,140,0.4)" });
  for (const id of ids) {
    const on = id === settingsTab;
    const t = el("div", {
      padding: "0.3rem 0.75rem", marginRight: "0.3rem", cursor: "pointer", fontSize: "0.9rem",
      border: "1px solid rgba(214,190,140,0.5)", borderBottomWidth: "0px", borderRadius: "0.3rem 0.3rem 0 0",
      backgroundColor: on ? "rgba(214,190,140,0.25)" : "rgba(0,0,0,0)", color: on ? "#ffe2a0" : "#f3e6c8",
    }, reg[id].title);
    t.addEventListener("click", () => { settingsTab = id; renderPanel(); });
    tabs.appendChild(t);
  }
  list.appendChild(tabs);
  const changeTo = (r, item, v) => {
    const kept = r.change(item.key, v);
    renderPanel();
    if (!kept) statusEl.textContent = "That applies for now, but couldn't be saved (details in UI.log).";
    else statusEl.textContent = item.later ? "Saved. It takes effect the next time a game is loaded." : "";
  };
  for (const id of [settingsTab]) {
    const r = reg[id];
    const head = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginTop: "0.6rem", marginBottom: "0.35rem" });
    head.appendChild(el("div", { flexGrow: "1", fontSize: "1rem", color: "#e8cf96" }, r.title));
    head.appendChild(button("Restore defaults", () => {
      let kept = true;
      for (const item of r.items) if (item.def !== undefined) kept = r.change(item.key, item.def) && kept;
      renderPanel();
      statusEl.textContent = kept ? `${r.title}: defaults restored.` : "Defaults restored for now, but couldn't be saved.";
    }));
    list.appendChild(head);
    for (const item of r.items) {
      let v;
      try { v = item.get(); } catch (e) { continue; }
      const row = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginBottom: "0.3rem" });
      const label = el("div", { flexGrow: "1", flexShrink: "1", fontSize: "0.9rem", lineHeight: "1.3" },
        `${item.label}${item.later ? " (on the next load)" : ""}`);
      if (v !== item.def) label.style.color = "#ffe2a0";   // changed from the default
      row.appendChild(label);
      if (item.type === "number") {
        const step = item.step ?? 1;
        row.appendChild(button("-", () => changeTo(r, item, roundStep(Math.max(item.min, v - step), step))));
        row.appendChild(el("div", { minWidth: "3rem", textAlign: "center", marginLeft: "0.4rem", fontSize: "0.9rem" }, settingText(item, v)));
        row.appendChild(button("+", () => changeTo(r, item, roundStep(Math.min(item.max, v + step), step))));
      } else if (item.type === "choice") {
        row.appendChild(button(settingText(item, v), () => {
          const i = item.choices.findIndex(([c]) => c === v);
          changeTo(r, item, item.choices[(i + 1) % item.choices.length][0]);
        }));
      } else {
        row.appendChild(button(settingText(item, v), () => changeTo(r, item, !v)));
      }
      list.appendChild(row);
      if (item.note) list.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6", margin: "-0.15rem 0 0.35rem" }, item.note));
    }
  }
}
// Every mod's keys, as rows in `into`.
function keyRows() {
  const reg = globalThis.tgHotkeys ?? {};
  const rows = [];
  for (const id of [...SETTINGS_ORDER.filter((k) => reg[k]), ...Object.keys(reg).filter((k) => !SETTINGS_ORDER.includes(k))]) {
    for (const k of safe("hotkeys", () => reg[id]() ?? [], [])) if (k?.keys) rows.push(k);
  }
  return rows;
}
function renderKeys(into) {
  const rows = keyRows();
  if (!rows.length) into.appendChild(el("div", { opacity: "0.7" }, "No keys are set."));
  for (const k of rows) {
    const row = el("div", { display: "flex", flexDirection: "row", marginBottom: "0.3rem", fontSize: "0.9rem" });
    row.appendChild(el("div", { width: "4.5rem", flexShrink: "0", color: "#e8cf96" }, k.keys));
    row.appendChild(el("div", { flexGrow: "1" }, k.what));
    into.appendChild(row);
  }
  into.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6", marginTop: "0.4rem" },
    "Keys do nothing while you're typing in a text box. Each is set at the top of its mod's script."));
}
// The card Ctrl+/ shows: the same list, over the map, until clicked or Esc.
let keyCard = null;
function closeKeyCard() { keyCard?.parentElement?.removeChild(keyCard); keyCard = null; }
function toggleKeyCard() {
  if (keyCard) { closeKeyCard(); return; }
  keyCard = el("div", {
    position: "fixed", right: "6rem", top: "8rem", width: "24rem", zIndex: "100003", padding: "0.8rem 1rem",
    backgroundColor: "rgba(28,22,16,0.96)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem",
    color: "#f3e6c8", pointerEvents: "auto", cursor: "pointer",
  });
  keyCard.appendChild(el("div", { fontSize: "1.05rem", marginBottom: "0.5rem" }, "Keys"));
  renderKeys(keyCard);
  keyCard.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6", marginTop: "0.3rem" }, "Click or press Esc to close."));
  keyCard.addEventListener("click", (e) => { e.stopPropagation(); closeKeyCard(); });
  document.body.appendChild(keyCard);
}

// ------------------------------------------------------ Show on the map
// Where an entry happened: a place it records, a name Named Regions put on the
// map, or a settlement it names. Built once for each drawing of the log.
function placeFinder() {
  const byLabel = new Map(), byCity = new Map();
  for (const l of safe("labels", () => globalThis.tgRegions?.labels?.() ?? [], [])) {
    if (l?.name && Number.isFinite(l.x) && Number.isFinite(l.y) && !byLabel.has(l.name)) byLabel.set(l.name, { x: l.x, y: l.y });
  }
  const m = state.map;
  for (const [idx, v] of Object.entries(m?.cities ?? {})) {
    const n = v?.[1], i = Number(idx);
    if (n && m.w) byCity.set(n, { x: i % m.w, y: Math.floor(i / m.w) });
  }
  for (const c of Object.values(state.cities ?? {})) if (c?.name && Number.isFinite(c.x) && Number.isFinite(c.y)) byCity.set(c.name, { x: c.x, y: c.y });
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      const n = compose(c.name);
      if (n && c.location) byCity.set(n, { x: c.location.x, y: c.location.y });
    }
  }
  return (e) => {
    if (!e || e.type === "begin" || e.type === "age") return null;
    if (Number.isFinite(e.x) && Number.isFinite(e.y)) return { x: e.x, y: e.y };
    for (const k of ["name", "wonder"]) if (typeof e[k] === "string" && byLabel.has(e[k])) return byLabel.get(e[k]);
    for (const k of ["city", "colony", "name", "to", "near", "at", "place", "from"]) {
      if (typeof e[k] === "string" && byCity.has(e[k])) return byCity.get(e[k]);
    }
    return null;
  };
}
// Moves the game's camera to a tile, as its own notifications do.
function goTo(at, what) {
  const ok = safe("camera", () => { Camera.lookAtPlot({ x: at.x, y: at.y }); return true; }, false);
  if (statusEl) statusEl.textContent = ok ? "" : "The game didn't move the camera there (details in UI.log).";
  if (ok) log("Showed on the map:", what ?? "", `(${at.x},${at.y})`);
  return ok;
}

function el(tag, style, text) {
  const e = document.createElement(tag);
  if (style) Object.assign(e.style, style);
  if (text !== undefined) e.textContent = glyphSafe(text, style?.fontFamily);
  return e;
}

function button(label, onClick) {
  const b = el("div", {
    padding: "0.3rem 0.8rem", marginLeft: "0.4rem", cursor: "pointer",
    border: "1px solid rgba(214,190,140,0.6)", borderRadius: "0.3rem",
    color: "#f3e6c8", fontSize: "0.9rem",
  }, label);
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return b;
}

// Export and the map-label tools share one drop-down, which keeps the row of
// views short. Plain positioned divs, like everything else in the panel.
let toolsMenu = null, toolsLabelsRow = null, toolsBattlesRow = null;
function closeTools() { if (toolsMenu) toolsMenu.style.display = "none"; }
function refreshTools() {
  const r = globalThis.tgRegions;
  const on = (v) => (v === undefined ? "" : v ? ": on" : ": off");
  if (toolsLabelsRow) toolsLabelsRow.textContent = `Map labels${on(r?.labelsShown?.())}`;
  if (toolsBattlesRow) toolsBattlesRow.textContent = `Battle labels${on(r?.battlesShown?.())}`;
}
function toolsItem(label, onClick) {
  const row = el("div", { padding: "0.4rem 0.9rem", cursor: "pointer", color: "#f3e6c8", fontSize: "0.9rem" }, label);
  row.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return row;
}
function buildToolsMenu() {
  const wrap = el("div", { position: "relative" });
  wrap.appendChild(button("Tools v", () => {
    const open = toolsMenu.style.display === "none";
    if (open) refreshTools();
    toolsMenu.style.display = open ? "flex" : "none";
  }));
  toolsMenu = el("div", {
    display: "none", flexDirection: "column", position: "absolute", top: "100%", right: "0", marginTop: "0.2rem",
    minWidth: "12rem", zIndex: "100001", padding: "0.3rem 0", backgroundColor: "rgba(28,22,16,0.98)",
    border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.4rem",
  });
  const missing = (what) => { statusEl.textContent = `${what} comes from the Named Regions mod, which isn't running.`; closeTools(); };
  toolsMenu.appendChild(toolsItem("Export history", () => { closeTools(); statusEl.textContent = exportHistory(); }));
  toolsMenu.appendChild(toolsItem("Settings", () => { closeTools(); view = "settings"; renderPanel(); }));
  toolsMenu.appendChild(toolsItem("Keys", () => { closeTools(); view = "keys"; renderPanel(); }));
  toolsMenu.appendChild(toolsItem("Age in review", () => { closeTools(); safe("age review", () => showAgeReview(lastAgeReview()), null); }));
  toolsMenu.appendChild(toolsItem("Record a victory", () => { closeTools(); safe("victory", chooseVictory, null); }));
  toolsMenu.appendChild(el("div", { height: "1px", margin: "0.3rem 0", backgroundColor: "rgba(214,190,140,0.35)" }));
  toolsMenu.appendChild(el("div", { fontSize: "0.7rem", opacity: "0.6", padding: "0 0.9rem 0.1rem" }, "MAP"));
  // Show/hide Named Regions' map labels, when that mod is installed.
  toolsLabelsRow = toolsItem("Map labels", () => {
    if (globalThis.tgRegions?.toggleLabels) { globalThis.tgRegions.toggleLabels(); refreshTools(); statusEl.textContent = "Map labels toggled."; }
    else missing("Map labels");
  });
  toolsMenu.appendChild(toolsLabelsRow);
  // Battlefield labels on their own, for when a long war clutters the map.
  toolsBattlesRow = toolsItem("Battle labels", () => {
    if (globalThis.tgRegions?.toggleBattles) {
      const shown = globalThis.tgRegions.toggleBattles();
      refreshTools(); statusEl.textContent = shown ? "Battlefield labels shown." : "Battlefield labels hidden.";
    } else missing("Battlefield labels");
  });
  toolsMenu.appendChild(toolsBattlesRow);
  // Name a place yourself, with Named Regions.
  toolsMenu.appendChild(toolsItem("Name a place", () => {
    closeTools();
    if (globalThis.tgRegions?.namePlace) { togglePanel(false); globalThis.tgRegions.namePlace(); }
    else missing("Naming places");
  }));
  // Atlas view for screenshots, from Named Regions.
  toolsMenu.appendChild(toolsItem("Atlas view", () => {
    closeTools();
    if (globalThis.tgRegions?.toggleAtlas) { togglePanel(false); globalThis.tgRegions.toggleAtlas(true); }
    else missing("Atlas view");
  }));
  wrap.appendChild(toolsMenu);
  return wrap;
}

function buildPanel() {
  if (panel) return;
  panel = el("div", {
    position: "fixed", right: "6rem", top: "8rem", width: SETTINGS.panelWidth, maxHeight: "40rem",
    display: "none", flexDirection: "column", zIndex: "100000",
    backgroundColor: "rgba(28,22,16,0.94)", border: "1px solid rgba(214,190,140,0.7)",
    borderRadius: "0.5rem", padding: "0.8rem", color: "#f3e6c8", pointerEvents: "auto",
  });
  titleEl = el("div", { fontSize: "1.15rem", marginBottom: "0.5rem" }, "Book of Ages");
  panel.appendChild(titleEl);
  const header = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: "0.5rem", marginLeft: "-0.4rem" });
  header.appendChild(button("Log", () => { closeTools(); view = "log"; renderPanel(); }));
  header.appendChild(button("History", () => { closeTools(); view = "history"; renderPanel(); }));
  header.appendChild(button("Map", () => { closeTools(); view = "map"; frameIdx = null; renderPanel(); }));
  // (In Antiquity, before there were papers, the public notices.)
  header.appendChild(button(safe("age", ageRank, 2) === 0 ? "Notices" : "Gazette", () => { closeTools(); view = "gazette"; renderPanel(); }));
  header.appendChild(button("Statistics", () => { closeTools(); view = "stats"; renderPanel(); }));
  header.appendChild(button("Settlements", () => { closeTools(); view = "towns"; renderPanel(); }));
  header.appendChild(button("Rivals", () => { closeTools(); view = "rivals"; renderPanel(); }));
  almanacBtn = button("Almanac", () => { closeTools(); view = "almanac"; almanacIdx = null; renderPanel(); });
  almanacBtn.style.display = SETTINGS.almanacEvery ? "block" : "none";
  header.appendChild(almanacBtn);
  header.appendChild(buildToolsMenu());
  header.appendChild(el("div", { flexGrow: "1" }));
  header.appendChild(button("Close", () => togglePanel(false)));
  panel.appendChild(header);
  statusEl = el("div", { fontSize: "0.8rem", opacity: "0.7", marginBottom: "0.4rem" }, "");
  panel.appendChild(statusEl);
  list = el("div", { overflowY: "scroll", flexShrink: "1" });
  panel.appendChild(list);
  panel.addEventListener("click", closeTools);   // a click anywhere else in the panel puts the menu away
  document.body.appendChild(panel);

  if (SETTINGS.showTab) makeTab();
}
function makeTab() {
  if (tab) return;
  tab = el("div", {
    position: "fixed", right: "0", top: "16rem", padding: "0.6rem 0.5rem", cursor: "pointer", zIndex: "100000",
    backgroundColor: "rgba(28,22,16,0.85)", border: "1px solid rgba(214,190,140,0.6)",
    borderRadius: "0.4rem 0 0 0.4rem", color: "#f3e6c8", fontSize: "0.85rem", pointerEvents: "auto",
  }, "Book of Ages");
  tab.addEventListener("click", () => togglePanel());
  // The game's own tooltip: the panel's key, and where the rest are listed.
  const tip = () => safe("tab tooltip", () => tab.setAttribute("data-tooltip-content",
    `<div>${escHtml(SETTINGS.hotkey ? `${keyLabel(SETTINGS.hotkey)} opens the chronicle` : "Opens the chronicle")}</div><div>${escHtml(`${KEY_CARD_KEYS} lists every key the mods use`)}</div>`), null);
  tip();
  tab.addEventListener("mouseenter", tip);
  document.body.appendChild(tab);
}
function setTabShown(on) {
  if (on) { makeTab(); if (tab) tab.style.display = panel && panel.style.display !== "none" ? "none" : "block"; }
  else if (tab) tab.style.display = "none";
}

function togglePanel(force) {
  buildPanel();
  const open = force ?? panel.style.display === "none";
  panel.style.display = open ? "flex" : "none";
  if (!open) { stopPlay(); closeTools(); }
  if (tab) tab.style.display = open || !SETTINGS.showTab ? "none" : "block"; // the panel has its own Close
  if (open) {
    poll(); renderPanel();
    // Whether other civs' settlements can be renamed (from the naming mods).
    // Only shown if something couldn't be saved (all four mods share the
    // game's storage).
    const health = globalThis.tgSaveHealth ?? {};
    const failed = Object.keys(health).filter((k) => health[k] === "failed");
    const blocked = Object.keys(health).filter((k) => health[k] === "blocked");
    if (statusEl) statusEl.textContent = historyUnreadable
      ? "This game's saved history couldn't be read, so it's left untouched and nothing is saved over it this session (details in UI.log)."
      : blocked.length
      ? `Not saving ${blocked.join(" and ")}: the game's storage holds something these mods can't read safely, so it's left untouched (details in UI.log).`
      : failed.length
      ? `Couldn't save ${failed.join(" and ")}: storage is full. Older games' history will be cleared to make room.` : "";
  }
}

function renderPanel() {
  if (!panel || panel.style.display === "none") return;
  titleEl.textContent = glyphSafe(`The Book of Ages of ${realmName()}`, "TitleFont, serif");
  while (list.firstChild) list.removeChild(list.firstChild);

  if (view === "map") return renderMapView();
  stopPlay();
  if (view === "gazette") return renderGazette();
  if (view === "stats") return renderStats();
  if (view === "towns") return renderTowns();
  if (view === "rivals") return renderRivals();
  if (view === "almanac") return renderAlmanac();
  if (view === "settings") return renderSettings();
  if (view === "keys") return renderKeys(list);

  if (view === "history") {
    for (const para of historyText().split("\n\n")) {
      list.appendChild(el("div", { marginBottom: "0.7rem", lineHeight: "1.4", whiteSpace: "pre-wrap" }, para));
    }
    return;
  }
  const entries = [...state.entries].reverse();
  if (!entries.length) list.appendChild(el("div", { opacity: "0.7" }, "Nothing recorded yet."));
  const placeOf = safe("places", placeFinder, () => null);
  for (const e of entries) {
    const row = el("div", { display: "flex", flexDirection: "row", marginBottom: "0.35rem" });
    const at = safe("place", () => placeOf(e), null);
    row.appendChild(el("div", { width: "1.2rem", flexShrink: "0", opacity: "0.7" }, ICON[e.type] ?? "·"));
    const text = e.type === "begin" ? `Chronicle begins (${e.civ})`
      : e.type === "age" ? `${e.ageName}${e.changedCiv ? ` (as ${civRef(e.civ)})` : ""}${e.ruler ? `; the reign of ${e.ruler} begins` : ""}`
      : sentence(e, e.date); // same "previous date" = no date opener; the date goes underneath
    if (!text) continue;
    const body = el("div", { flexGrow: "1" });
    body.appendChild(el("div", {}, text));
    body.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6" }, at ? `${e.date} \u00b7 show on the map` : e.date));
    row.appendChild(body);
    if (at) {
      // Click to look at the place on the map.
      row.style.cursor = "pointer";
      row.addEventListener("mouseenter", () => { row.style.backgroundColor = "rgba(214,190,140,0.12)"; });
      row.addEventListener("mouseleave", () => { row.style.backgroundColor = ""; });
      row.addEventListener("click", (ev) => { ev.stopPropagation(); closeTools(); goTo(at, text); });
    }
    list.appendChild(row);
  }
}

// ------------------------------------------------------ Settlement histories
// Each settlement that has been yours, followed through its renamings: when it
// was founded or taken, wonders built there, roads and trade routes, sieges,
// and how it was lost, if it was.
function settlementStories() {
  const newer = new Map();
  for (const e of state.entries) if (e.type === "renamed") newer.set(e.from, e.to);
  const latest = (n) => { const seen = new Set(); while (newer.has(n) && !seen.has(n)) { seen.add(n); n = newer.get(n); } return n; };
  const stories = new Map(), ours = new Set();
  const note = (name, e, text) => {
    if (!name || !text) return;
    const f = latest(name);
    if (!stories.has(f)) stories.set(f, []);
    stories.get(f).push({ date: e.date, text: text.replace(/\.\.$/, ".") });
  };
  for (const e of state.entries) {
    switch (e.type) {
      case "begin":
        for (const n of e.existing ?? []) { ours.add(latest(n)); note(n, e, "Already part of the realm when this chronicle began."); }
        break;
      case "founded": ours.add(latest(e.name)); note(e.name, e, `Founded${where(e)}${e.cap ? ", the seat of the realm" : ""}.`); break;
      case "renamed": note(e.to, e, `Took the name ${e.to} (formerly ${e.from}).`); break;
      case "captured": ours.add(latest(e.name)); note(e.name, e, e.how === "joined" ? "Joined the realm." : e.how === "ceded" ? `Ceded to us${e.from ? ` by ${e.from}` : ""}.`
        : e.fromFree ? "Taken; it had stood free." : e.again ? `Retaken from ${e.from}.` : `Taken from ${e.from}.`);
        if (e.wonders?.length) note(e.name, e, `With it came ${listWords(e.wonders)}.`);
        break;
      case "lost": note(e.name, e, e.how === "liberated" ? (e.to ? `Liberated, and handed back to ${e.to}.` : "Liberated.") : e.how === "ceded" ? `Ceded to ${e.to}.`
        : e.free ? "Passed from our hands to stand on its own." : e.again ? `Retaken by ${e.to}.` : `Fell to ${e.to}.`); break;
      case "razed": note(e.name, e, "Destroyed."); break;
      case "wonder": if (!e.inherited) note(e.city, e, `Completed ${e.wonder}.`); break;
      case "road":
        note(e.from, e, `${cap(mid(e.name))} ${e.sea ? "opened" : "laid"} to ${e.to}.`);
        note(e.to, e, `${cap(mid(e.name))} ${e.sea ? "opened" : "laid"} from ${e.from}.`);
        break;
      case "memorial": note(e.city, e, `${cap(mid(e.name))} was raised here, to the fallen of ${mid(e.war ?? "the war")}.`); break;
      case "sister": note(e.mine, e, `Twinned with ${e.theirs}, in ${e.civ}.`); break;
      case "harbour": note(e.city, e, `Grown into a great port; its anchorage became known as ${mid(e.name)}.`); break;
      case "seat": note(e.city, e, `Made the ${String(e.title ?? "seat of the colonies").toLowerCase()}.`); if (e.was) note(e.was, e, `No longer the ${String(e.title ?? "seat of the colonies").toLowerCase()}; it moved to ${e.city}.`); break;
      case "honour": note(e.city, e, `${e.ruler ?? "The crown"} ${e.era === 1 ? "granted it" : "awarded it"} ${e.award}${e.kind === "royal" ? "" : `, for holding out through ${mid(e.war ?? "the war")}`}${e.accepted && e.title ? `; it took the name ${e.title}` : ""}.`); break;
      case "treasure": if (!e.lost && e.port) note(e.port, e, `The ${ordinal(e.n)} treasure fleet came in${e.from ? ` from ${e.from}` : ""}.`); break;
      case "charter":
        if (e.colony) note(e.colony, e, e.was ? `Granted as a ${e.name}, and renamed ${e.colony} (formerly ${e.was}).` : `The first colony, granted as a ${e.name}.`);
        break;
      case "trade":
        note(e.from, e, `Merchants opened ${mid(e.name)} to ${e.to}.`);
        note(e.to, e, `Merchants opened ${mid(e.name)} from ${e.from}.`);
        break;
      default: break;
    }
  }
  const held = new Set(Object.values(state.cities ?? {}).filter((c) => c.owner === me()).map((c) => c.name));
  return [...stories.entries()].filter(([n]) => ours.has(n))
    .map(([name, lines]) => ({ name, lines, held: held.has(name) }))
    .sort((a, b) => (a.held === b.held ? a.name.localeCompare(b.name) : a.held ? -1 : 1));
}
function renderTowns() {
  const towns = settlementStories();
  if (!towns.length) { list.appendChild(el("div", { opacity: "0.7" }, "No settlements recorded yet.")); return; }
  for (const t of towns) {
    const box = el("div", { marginBottom: "0.8rem" });
    // The name, with its arms beside it (Civic Heraldry).
    const head = el("div", { display: "flex", flexDirection: "row", alignItems: "center" });
    const arms = t.held ? safe("arms", () => globalThis.tgHeraldry?.badgeByName?.(t.name, 1.7) ?? null, null) : null;
    if (arms) { arms.style.marginRight = "0.5rem"; head.appendChild(arms); }
    head.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.05rem", letterSpacing: "0.06em" }, t.name));
    box.appendChild(head);
    if (!t.held) box.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6" }, "No longer part of the realm"));
    for (const l of t.lines) {
      const row = el("div", { display: "flex", flexDirection: "row", marginTop: "0.2rem" });
      row.appendChild(el("div", { width: "6.5rem", flexShrink: "0", fontSize: "0.75rem", opacity: "0.6", paddingTop: "0.1rem" }, l.date));
      row.appendChild(el("div", { flexGrow: "1" }, l.text));
      box.appendChild(row);
    }
    list.appendChild(box);
  }
}

// --------------------------------------------------------- Almanac view
// The almanacs, newest first by default: the greatest cities of the known
// world as they stood, with how each had moved since the one before.
let almanacIdx = null, almanacKind = "pop";
const ALMANAC_KINDS = [["pop", "Population", "The greatest cities of the known world, by population"],
  ["science", "Science", "The known world's cities by science made each turn"], ["culture", "Culture", "The known world's cities by culture made each turn"],
  ["gold", "Gold", "The known world's cities by gold made each turn"], ["production", "Production", "The known world's cities by production made each turn"]];
function renderAlmanac() {
  const all = state.almanacs ?? [];
  if (!all.length) {
    list.appendChild(el("div", { opacity: "0.7" }, "No almanac yet. The first comes a few turns into the age, once three or more cities are known."));
    return;
  }
  if (almanacIdx === null || almanacIdx >= all.length) almanacIdx = all.length - 1;
  const a = all[almanacIdx];
  const nav = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginBottom: "0.5rem" });
  if (almanacIdx > 0) nav.appendChild(button("< Older", () => { almanacIdx--; renderPanel(); }));
  nav.appendChild(el("div", { flexGrow: "1", textAlign: "center", fontFamily: "TitleFont, serif", fontSize: "1.05rem", letterSpacing: "0.06em" },
    `The Almanac of ${a.date}`));
  if (almanacIdx < all.length - 1) nav.appendChild(button("Newer >", () => { almanacIdx++; renderPanel(); }));
  list.appendChild(nav);
  // Population, and whichever ledgers this almanac kept.
  const kinds = ALMANAC_KINDS.filter(([id]) => id === "pop" || a.yields?.[id]?.length);
  if (!kinds.some(([id]) => id === almanacKind)) almanacKind = "pop";
  if (kinds.length > 1) {
    const tabs = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginBottom: "0.4rem" });
    for (const [id, label] of kinds) {
      const b = button(label, () => { almanacKind = id; renderPanel(); });
      b.style.margin = "0 0.15rem 0.2rem";
      if (id === almanacKind) { b.style.color = "#f6dc9c"; b.style.borderColor = "#c9a64e"; b.style.fontWeight = "bold"; }
      tabs.appendChild(b);
    }
    list.appendChild(tabs);
  }
  const kind = ALMANAC_KINDS.find(([id]) => id === almanacKind);
  list.appendChild(el("div", { fontSize: "0.8rem", opacity: "0.65", marginBottom: "0.5rem", textAlign: "center" }, kind[2]));
  const shown = almanacKind === "pop" ? a.rows : a.yields[almanacKind].map((r) => ({ ...r, p: r.v }));
  // A ledger's first almanac has nothing to compare with.
  const firstLedger = almanacKind !== "pop" && !all.slice(0, almanacIdx).some((x) => x.yields?.[almanacKind]);
  shown.forEach((r, i) => {
    const row = el("div", { display: "flex", flexDirection: "row", marginBottom: "0.25rem", fontWeight: r.mine ? "bold" : "normal",
      color: r.mine ? "#f6dc9c" : "#f3e6c8" });
    row.appendChild(el("div", { width: "1.8rem", flexShrink: "0", opacity: "0.75" }, `${i + 1}.`));
    row.appendChild(el("div", { flexGrow: "1" }, `${r.n}${r.c ? `, ${cap(civRef(r.c))}` : ""}`));
    row.appendChild(el("div", { width: "3rem", flexShrink: "0", textAlign: "right" }, String(r.p)));
    const move = r.was === null || r.was === undefined ? (almanacIdx > 0 && !firstLedger ? "new" : "") : r.was > i ? `+${r.was - i}` : r.was < i ? `-${i - r.was}` : "=";
    row.appendChild(el("div", { width: "2.6rem", flexShrink: "0", textAlign: "right", fontSize: "0.8rem", opacity: "0.75" }, move));
    list.appendChild(row);
  });
}

// --------------------------------------------------------- Rivals view
function rivalSentence(r) {
  return cap(rivalText(withCivRefs(r)));
}
function rivalText(r) {
  switch (r.type) {
    case "rfounded": return `${r.civ} founded ${r.name}.`;
    case "rcaptured": return !r.to ? `${r.name} broke away from ${r.from} to stand on its own.`
      : !r.from ? `${r.to} took ${r.name}, which had stood free.` : r.again ? `${r.to} retook ${r.name} from ${r.from}.` : `${r.to} took ${r.name} from ${r.from}.`;
    case "rrazed": return `${r.name}, a settlement of ${r.civ}, was destroyed.`;
    case "rreligion": return `${r.civ} founded a faith of its own: ${r.name}.`;
    case "rwar": return `${r.a} and ${r.b} went to war: ${mid(r.name)}.`;
    case "rpeace": return r.ageEnd ? `${cap(mid(r.war))} between ${r.a} and ${r.b} ended with the age, after ${r.turns} turn${r.turns === 1 ? "" : "s"}.`
      : `${cap(mid(r.war))} between ${r.a} and ${r.b} ended with the ${r.treaty}, after ${r.turns} turn${r.turns === 1 ? "" : "s"}.`;
    case "fallen": return obituary(r);
    case "repithet": return `the people of ${r.civ} began to call their ruler ${r.ruler}, ${EPITHET_REASON[r.key] ?? "for the deeds of the reign"}.`;
    default: return "";
  }
}
function renderRivals() {
  const myId = me();
  const known = majorPlayers().filter((p) => p.id !== myId && knownCiv(p.id) && !state.majors?.[p.id]?.fallen);
  if (known.length) {
    const head = el("div", { marginBottom: "0.8rem" });
    for (const p of known) {
      const info = civInfo(p.id);
      const n = safe("cities", () => p.Cities.getCities().length, 0);
      const foes = majorPlayers().filter((q) => q.id !== p.id && atWar(p.id, q.id)).map((q) => (q.id === myId ? "us" : civInfo(q.id).name));
      head.appendChild(el("div", { marginBottom: "0.2rem" },
        `${info.name}${info.leader ? ` (${rivalRuler(p.id, info)})` : ""}: ${n} settlement${n === 1 ? "" : "s"}${foes.length ? `, at war with ${listOf(foes)}` : ", at peace"}.`));
    }
    list.appendChild(head);
  }
  const rs = [...(state.rivals ?? [])].reverse();
  if (!rs.length) { list.appendChild(el("div", { opacity: "0.7" }, "Nothing heard of other civilisations yet.")); return; }
  for (const r of rs) {
    const text = rivalSentence(r);
    if (!text) continue;
    const row = el("div", { marginBottom: "0.35rem" });
    row.appendChild(el("div", {}, text));
    row.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.6" }, r.date));
    list.appendChild(row);
  }
}

// ------------------------------------------------- Monuments (for the atlas)
// Places worth marking on the atlas: the seat of the realm, the first colony,
// settlements taken and lost, and where fallen civilisations made their last
// stand. Named Regions draws them in atlas view.
function monuments() {
  const out = [];
  const spot = (e) => {
    if (e.x !== undefined) return { x: e.x, y: e.y };
    const c = Object.values(state.cities ?? {}).find((k) => k.name === (e.name ?? e.last));
    return c ? { x: c.x, y: c.y } : null;
  };
  const capCity = Object.values(state.cities ?? {}).find((c) => c.owner === me() && c.cap);
  if (capCity) {
    const f = state.entries.find((e) => e.type === "founded" && e.name === capCity.name);
    out.push({ kind: "capital", x: capCity.x, y: capCity.y, caption: f ? `Founded ${f.date}` : "Seat of the realm" });
  }
  const colony = state.entries.find((e) => e.type === "founded" && e.distant);
  if (colony) { const p = spot(colony); if (p) out.push({ kind: "colony", ...p, caption: `First colony, ${colony.date}` }); }
  const latest = new Map();
  for (const e of state.entries) if (e.type === "captured" || e.type === "lost") latest.set(e.name, e);
  for (const e of latest.values()) {
    const p = spot(e);
    const word = { liberated: "Liberated", ceded: e.type === "captured" ? "Ceded to us" : "Ceded", joined: "Joined" }[e.how] ?? (e.type === "captured" ? "Taken" : "Lost");
    if (p) out.push({ kind: e.type === "captured" ? "taken" : "lost", ...p, caption: `${word} ${e.date}` });
  }
  for (const e of state.entries) if (e.type === "memorial" && e.x !== undefined) out.push({ kind: "memorial", x: e.x, y: e.y, caption: `${cap(mid(e.name))}, ${e.date}` });
  const seat = safe("seat", () => globalThis.tgColonialSeat?.(), null);
  if (seat && Number.isFinite(seat.x)) out.push({ kind: "seat", x: seat.x, y: seat.y, caption: seat.title });
  for (const e of state.entries) if (e.type === "fallen") {
    const p = spot(e);
    if (p) out.push({ kind: "fallen", ...p, caption: `${e.civ} fell, ${e.date}` });
  }
  return out;
}

function stopPlay() { if (playTimer) { clearInterval(playTimer); playTimer = null; } }

// What happened between the previous frame and this one, for the caption.
function captionFor(k) {
  const fr = state.map.frames;
  const from = k > 0 ? fr[k - 1].e : 0;
  return state.entries.slice(from, fr[k].e)
    .map((e) => e.type === "age" ? `${e.ageName} begins` : e.type === "begin" ? "Chronicle begins" : sentence(e, e.date))
    .filter(Boolean);
}

function renderMapView() {
  const frames = state.map?.frames ?? [];
  if (!frames.length) {
    list.appendChild(el("div", { opacity: "0.7" }, "No map recorded yet. It starts on the next turn."));
    return;
  }
  if (frameIdx === null || frameIdx >= frames.length) frameIdx = frames.length - 1;
  const fr = frames[frameIdx];

  const label = el("div", { marginBottom: "0.4rem" }, `${fr.d} · ${fr.a} · ${frameIdx + 1} of ${frames.length}`);
  list.appendChild(label);

  let canvas = null;
  try {
    canvas = document.createElement("canvas");
    list.appendChild(canvas);
    // Draw at the size it's shown, so it stays sharp; cap the height so the
    // controls stay on screen for tall shapes.
    const dpr = window.devicePixelRatio || 1;
    let w = list.clientWidth || 440;
    let h = w / viewAspect(viewBox());
    const maxH = (window.innerHeight || 1080) * 0.45;
    if (h > maxH) { w = w * maxH / h; h = maxH; }
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    Object.assign(canvas.style, { width: `${Math.round(w)}px`, height: `${Math.round(h)}px`,
      display: "block", marginLeft: "auto", marginRight: "auto", marginBottom: "0.4rem",
      backgroundColor: "rgba(0,0,0,0.25)", borderRadius: "0.3rem" });
    drawMap(canvas, frameIdx);
  } catch (e) {
    if (canvas?.parentElement) canvas.parentElement.removeChild(canvas);
    list.appendChild(el("div", { opacity: "0.8", marginBottom: "0.4rem" },
      "The game UI can't draw the map here. Use Export history and open UI.log in the Book of Ages Reader (the reader folder of this mod)."));
    log("in-game map drawing failed", e?.message ?? e);
  }

  const go = (k) => { frameIdx = Math.max(0, Math.min(frames.length - 1, k)); renderPanel(); };
  const controls = el("div", { display: "flex", flexDirection: "row", justifyContent: "center", marginBottom: "0.5rem" });
  controls.appendChild(button("|<", () => { stopPlay(); go(0); }));
  controls.appendChild(button("<", () => { stopPlay(); go(frameIdx - 1); }));
  controls.appendChild(button(playTimer ? "Pause" : "Play", () => {
    if (playTimer) { stopPlay(); renderPanel(); return; }
    if (frameIdx >= frames.length - 1) frameIdx = 0;
    playTimer = setInterval(() => {
      if (frameIdx >= frames.length - 1) { stopPlay(); renderPanel(); return; }
      go(frameIdx + 1);
    }, 500);
    renderPanel();
  }));
  controls.appendChild(button(">", () => { stopPlay(); go(frameIdx + 1); }));
  controls.appendChild(button(">|", () => { stopPlay(); go(frames.length - 1); }));
  list.appendChild(controls);

  // Zoom and move about with buttons (the mouse wheel crashed the game, so no mouse events here).
  const zoomRow = el("div", { display: "flex", flexDirection: "row", justifyContent: "center", alignItems: "center", marginBottom: "0.5rem" });
  const zoomText = el("div", { marginLeft: "0.6rem", fontSize: "0.85rem", opacity: "0.8" }, `${Math.round(mapZoom * 10) / 10}x`);
  zoomRow.appendChild(button("-", () => { zoomMap(1 / 1.6); renderPanel(); }));
  zoomRow.appendChild(button("+", () => { zoomMap(1.6); renderPanel(); }));
  zoomRow.appendChild(button("Fit", () => { resetMapZoom(); renderPanel(); }));
  zoomRow.appendChild(zoomText);
  list.appendChild(zoomRow);
  if (mapZoom > 1) {
    const panRow = el("div", { display: "flex", flexDirection: "row", justifyContent: "center", marginBottom: "0.5rem" });
    panRow.appendChild(button("<", () => { stepPan(-1, 0); renderPanel(); }));
    panRow.appendChild(button("^", () => { stepPan(0, 1); renderPanel(); }));
    panRow.appendChild(button("v", () => { stepPan(0, -1); renderPanel(); }));
    panRow.appendChild(button(">", () => { stepPan(1, 0); renderPanel(); }));
    list.appendChild(panRow);
  }

  if (MAP_SETTINGS.legend !== false) safe("legend", () => list.appendChild(mapLegend(frameIdx)), null);

  for (const line of captionFor(frameIdx)) list.appendChild(el("div", { fontSize: "0.9rem", marginBottom: "0.2rem" }, line));
}

// A key to the terrain colours on the map at frame k (only the kinds on it;
// land on hills counts under its flat kind).
function mapLegend(k) {
  const { terrain } = mapAt(k);
  const present = new Set();
  let hills = false;
  for (const c of new Set(terrain)) {
    if (c === 3 || (c >= 20 && c <= 28)) hills = true;
    present.add(c >= 20 && c <= 28 ? c - 10 : c);
  }
  const row = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap", justifyContent: "center",
    fontSize: "0.75rem", opacity: "0.85", marginBottom: "0.5rem" });
  for (const [code, [colour, , name]] of Object.entries(TERRAIN)) {
    if (!name || !present.has(Number(code))) continue;
    const item = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginLeft: "0.35rem", marginRight: "0.35rem" });
    item.appendChild(el("div", { width: "0.7rem", height: "0.7rem", backgroundColor: colour,
      border: "1px solid rgba(255,255,255,0.35)", marginRight: "0.25rem" }));
    item.appendChild(el("div", {}, name));
    row.appendChild(item);
  }
  if (hills) row.appendChild(el("div", { marginLeft: "0.35rem", marginRight: "0.35rem" }, "(hills a shade darker)"));
  return row;
}

// ---------------------------------------------------------------- Startup
engine.whenReady.then(() => {
  // Shown in the panel's Settings view (Tools, then Settings). The values in
  // SETTINGS at the top of this script are the defaults.
  const flag = (key, label, extra = {}) => ({ key, label, type: "bool", get: () => SETTINGS[key], set: (v) => { SETTINGS[key] = v; }, ...extra });
  safe("settings", () => offerSettings("chronicle", "Book of Ages", [
    flag("showTab", "The Book of Ages tab on the right edge of the screen", { set: (v) => { SETTINGS.showTab = v; safe("tab", () => setTabShown(v), null); } }),
    flag("settingsAtStart", "Show these settings when a new game begins"),
    flag("headlines", "A newspaper front page at the start of each turn"),
    { key: "headlinesFrom", label: "...from", type: "choice", choices: [["AGE_MODERN", "the Modern Age"], ["AGE_EXPLORATION", "the Age of Exploration"], [null, "every age"]],
      get: () => SETTINGS.headlinesFrom, set: (v) => { SETTINGS.headlinesFrom = v; } },
    { key: "headlineSeconds", label: "...staying up for", type: "number", min: 4, max: 60, step: 2, format: (v) => `${v} s`,
      get: () => SETTINGS.headlineSeconds, set: (v) => { SETTINGS.headlineSeconds = v; } },
    flag("empireTitles", "Your realm's title grows (kingdom, empire...)"),
    flag("rulerEpithets", "Rulers earn epithets, and each age is a new reign"),
    flag("milestones", "Great moments (the first coins, the steam engine...)"),
    flag("crises", "The age's crisis is named"),
    flag("voyages", "Great voyages and ocean crossings"),
    flag("treasure", "Treasure fleets coming home"),
    flag("honours", "Settlements honoured for holding out through a siege, or for their wonders"),
    flag("memorials", "A memorial raised after a costly war"),
    flag("poles", "Expeditions to the polar ice"),
    flag("sisters", "Sister cities, after long trade with a foreign city"),
    flag("commanderNames", "Commanders take famous generals' and admirals' names"),
    flag("anniversaries", "\"On this day\" anniversaries"),
    flag("paperFlavour", "Bylines, letters and odds and ends in the paper"),
    flag("ageReview", "Age in review when an age ends"),
    flag("includeOtherWars", "Also record wars between other civs"),
    { key: "almanacEvery", label: "An almanac of the greatest cities, every", type: "choice",
      choices: [[0, "never"], [10, "10 turns"], [25, "25 turns"], [50, "50 turns"]], get: () => SETTINGS.almanacEvery,
      set: (v) => { SETTINGS.almanacEvery = v; if (almanacBtn) almanacBtn.style.display = v ? "block" : "none"; } },
    { key: "debug", label: "Write diagnostic lines to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]), null);
  offerHotkeys("chronicle", () => [
    { keys: keyLabel(SETTINGS.hotkey), what: "Open or close the chronicle" },
    { keys: KEY_CARD_KEYS, what: "Show or hide this list of keys" },
  ]);
  load();
  // Let the colonial/geographic naming mods finish before recording a name.
  let settleTimer = null;
  const settleThenPoll = () => {
    if (settleTimer) return;   // a burst of settlements is one poll
    settleTimer = setTimeout(() => { settleTimer = null; poll(); }, 7000);
  };
  engine.on("TurnBegin", () => { poll(); safe("victory", checkVictory, null); safe("celebration", checkCelebration, null); safe("religion", checkReligion, null); safe("legacy", recordLegacy, null); safe("paper", morningPaper, null); });
  setInterval(() => safe("celebration screen", watchCelebrationScreen, null), 1500);
  // Victory: the game's own word where it gives one, and its end-of-game screen.
  for (const ev of ["TeamVictory", "PlayerVictory", "GameOver", "VictoryAchieved"]) safe("victory event", () => engine.on(ev, (d) => { log(`event ${ev}: ${safe("json", () => JSON.stringify(d), "")}`); safe("victory", checkVictory, null); }), null);
  // (Stops once a victory is recorded, or the screen has been read.)
  endScreenTimer = setInterval(() => {
    if (state.victory || endScreenSeen) { clearInterval(endScreenTimer); return; }
    safe("end screen", watchEndScreen, null);
  }, 2500);
  setTimeout(() => safe("victory", checkVictory, null), 8000);
  engine.on("CityAddedToMap", settleThenPoll);
  engine.on("CityRemovedFromMap", settleThenPoll);
  // Treasure fleets, followed as they move and seen off when they leave the map.
  safe("treasure events", () => {
    engine.on("UnitMoveComplete", (d) => safe("treasure", () => {
      if (!SETTINGS.treasure) return;
      const id = d?.unit ?? d?.unitID ?? d?.id ?? d;
      if (id?.owner !== undefined && id.owner !== me()) return;
      noteTreasure(Units.get(id));
    }, null));
    engine.on("UnitRemovedFromMap", (d) => safe("treasure", () => {
      const key = unitKey(d?.unit ?? d?.unitID ?? d?.id ?? d);
      if (treasureLive.has(key)) setTimeout(() => safe("treasure", () => { if (treasureLive.has(key)) { treasureGone(key); save(); } }, null), 1500);
    }, null));
  }, null);
  // An honour whose name was still on offer when the game was last left.
  setTimeout(() => safe("honour card", () => {
    const e = [...state.entries].reverse().find((x) => x.type === "honour");
    if (e?.title && e.accepted === undefined && tickNow() - (e.k ?? 0) <= 3) showHonour(e);
  }, null), 9000);
  setTimeout(poll, 3000);
  // Crises are seen in the game's story events, while they're on screen.
  setInterval(() => safe("crises", watchCrises, null), 4000);

  // Build the panel once the game's own UI has finished setting up, and keep
  // it attached and on top if the game rebuilds its screens.
  setTimeout(() => {
    safe("panel", buildPanel, null);
    const report = () => safe("tab position", () => {
      const r = (tab ?? panel)?.getBoundingClientRect?.();
      log(`tab ${tab ? "attached" : "disabled"}${r ? ` at x=${Math.round(r.left)} y=${Math.round(r.top)} w=${Math.round(r.width)} h=${Math.round(r.height)}` : ""}`,
          `(screen ${window.innerWidth}x${window.innerHeight})`);
    }, null);
    report();
    setInterval(() => safe("reattach", () => {
      for (const node of [panel, tab]) {
        if (!node) continue;
        if (!document.body.contains(node) || document.body.lastElementChild !== node && node === tab) {
          document.body.appendChild(node);
        }
      }
    }, null), 10000);
  }, 5000);
  {   // always: Ctrl+/ shows the key card even with no panel key
    // Listen at the window too: the game may not deliver key presses to the page.
    // Key presses while typing in a text box (the game's, another mod's) are left alone.
    const typingIn = (e) => [e.target, document.activeElement].some((el) => !!el && (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" || el.isContentEditable === true || el.getAttribute?.("consume-keyboard-input") === "true"));
    const onKey = (e) => {
      if (e.__tgChronicle) return;
      e.__tgChronicle = true;
      if (keyCard && (e.key === "Escape" || e.code === "Escape")) { closeKeyCard(); return; }
      if (typingIn(e)) return;
      if (e.ctrlKey && (e.code === KEY_CARD_CODE || e.key === "/" || e.key === "?")) { safe("key card", toggleKeyCard, null); return; }
      if (SETTINGS.hotkey && e.ctrlKey && (e.code === SETTINGS.hotkey || (e.key || "").toLowerCase() === SETTINGS.hotkey.slice(-1).toLowerCase())) {
        log("hotkey pressed");
        togglePanel();
      }
    };
    safe("hotkey", () => { window.addEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true); }, null);
  }
  // Exposed for debugging from the console, or for other mods.
  globalThis.tgChronicle = { poll, historyText, exportHistory, exportData, togglePanel, mapAt, viewBox,
    title: () => (SETTINGS.empireTitles ? realmName() : null), get state() { return state; },
    // For the other mods: free space by removing the least recently played other game.
    makeRoom,
    // A stored chronicle record, packed or plain, as the history it holds.
    unpackRecord,
    // For Named Regions' historical markers: what the chronicle says about a
    // place, as sentences (the entries naming it, oldest first).
    storyOf(name, most = 3) {
      if (!name) return [];
      return state.entries.filter((e) => e.type !== "begin" && Object.values(e).some((v) => v === name))
        .slice(0, most).map((e) => sentence(e, null)).filter(Boolean);
    },
    // For Named Regions' atlas view, and settlement histories.
    monuments: () => safe("monuments", monuments, []), settlementStories: () => safe("stories", settlementStories, []) };
  log("loaded (version 2026-11-27 12:00)");
});

})();
