/**
 * Civic Heraldry — Civ VII UI script
 *
 * Cities bear arms. When a settlement becomes a city (towns don't bear arms),
 * it is granted a coat of arms: a settlement named after a famous real city
 * takes that city's arms ("New" cities with a difference), and the rest are
 * drawn from what lies around them (the sea, a river, mountains, forest,
 * horses...) in their civ's colours. The arms appear beside the city's name on
 * its banner, and Ctrl+J opens the Armorial, every city's arms together. The
 * shield's shape follows the civ and the age. The drawing is done by arms.js.
 *
 * Display only: it sends nothing to the game, so it's safe in multiplayer.
 * Spots marked VERIFY depend on engine API details; every call is wrapped so
 * a wrong guess logs and skips rather than breaking the game UI.
 */
(() => {

const LOG = "[Heraldry]";
let DEBUG = true;   // also in the Book of Ages panel's Settings

// ---------------------------------------------------------------- Settings
const SETTINGS = {
  banners: true,        // arms beside city names on their banners
  cityPanel: true,      // arms beside the name in the city's production panel (left)
  commanders: true,     // commanders bear the arms of the city that raised them, with a label
  notices: true,        // a short notice with the new arms when one of your cities is granted them
  otherCivs: true,      // other civs' and city-states' cities bear arms too
  crowns: true,         // in the Armorial, Modern Age arms wear a crown (mural, or royal for a capital)
  hotkey: "KeyJ",       // Ctrl + this key opens the Armorial (null to disable)
  badgeSize: 1.5,       // height of the arms on a banner, in rem
};
const SETTLE_MS = 8000;   // a new city's name settles (other mods rename new settlements) before arms are granted
const KEEP_GAMES = 6;     // games whose arms are kept in storage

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

// ------------------------------------------------------------ Civic Heraldry
// Arms for this game, kept per game: spot "x,y" -> { n: name when granted,
// s: spec, w: why, d: date, o: owner's civ, a: famous city it follows }.
let book = { arms: {} };
let loaded = false, loadTries = 0, dirty = false, sweptOnce = false;
const firstSeen = new Map();   // spot -> when first seen as a city without arms
const Ar = () => globalThis.tgArms ?? null;
const me = () => GameContext.localPlayerID;
const spotOf = (c) => `${c.location.x},${c.location.y}`;
const compose = (s) => { try { return Locale.compose(String(s ?? "")); } catch (e) { return String(s ?? ""); } };
const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function civTypeOf(player) {
  return safe("civ", () => GameInfo.Civilizations.lookup(player.civilizationType)?.CivilizationType ?? "", "");
}
function civName(player) {
  return safe("civ name", () => compose(GameInfo.Civilizations.lookup(player.civilizationType)?.Name ?? ""), "") || "Unknown";
}
function playerColour(pid, which) {
  // Called as methods of UI.Player: taken off it, the game refuses.
  const ui = typeof UI !== "undefined" ? UI.Player : null;
  const call = (n) => safe("colour", () => (typeof ui?.[n] === "function" ? ui[n](pid) : null), null);
  return which === 2 ? call("getSecondaryColorValueAsHex") ?? call("getSecondaryColorValueAsString")
    : call("getPrimaryColorValueAsHex") ?? call("getPrimaryColorValueAsString");
}
function dateNow() {
  const d = safe("date", () => (typeof Game.getTurnDate === "function" ? Game.getTurnDate() : null), null);
  return d ? compose(String(d)).replace(/^[^\d,]+,\s*(?=\d)/, "") : `turn ${safe("turn", () => Game.turn, 0)}`;
}
function allCities() {
  const out = [];
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities?.getCities?.() ?? [], [])) if (c?.location) out.push(c);
  }
  return out;
}

// -------------------------------------------------------------- The land
const terrainOf = (x, y) => safe("terrain", () => GameInfo.Terrains.lookup(GameplayMap.getTerrainType(x, y))?.TerrainType ?? "", "");
const biomeOf = (x, y) => safe("biome", () => GameInfo.Biomes.lookup(GameplayMap.getBiomeType(x, y))?.BiomeType ?? "", "");
const featureOf = (x, y) => safe("feature", () => { const f = GameplayMap.getFeatureType(x, y); return f >= 0 ? (GameInfo.Features.lookup(f)?.FeatureType ?? "") : ""; }, "");
function resourceOf(x, y) {
  // VERIFY: no resource is -1.
  return safe("resource", () => {
    const r = GameplayMap.getResourceType(x, y);
    if (r === undefined || r === null || r < 0) return null;
    return String(GameInfo.Resources.lookup(r)?.ResourceType ?? "").replace(/^RESOURCE_/, "").toLowerCase() || null;
  }, null);
}
let nwTypes = null;
function isNaturalWonder(ft) {
  nwTypes ??= new Set(safe("nw", () => {
    const s = [];
    for (const r of GameInfo.Feature_NaturalWonders ?? []) s.push(r.FeatureType);
    for (const r of GameInfo.Features ?? []) if (r.NaturalWonder === true || r.NaturalWonder === 1 || /WONDER/.test(String(r.FeatureClassType ?? ""))) s.push(r.FeatureType);
    return s;
  }, []));
  return nwTypes.has(ft);
}
function hexDistance(x1, y1, x2, y2) {
  const cube = (x, y) => { const q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
  const [a1, b1, c1] = cube(x1, y1), [a2, b2, c2] = cube(x2, y2);
  return Math.max(Math.abs(a1 - a2), Math.abs(b1 - b2), Math.abs(c1 - c2));
}
// What lies within two tiles of a settlement (the river within one).
function cityFacts(c) {
  const { x: cx, y: cy } = c.location;
  const w = safe("width", () => GameplayMap.getGridWidth(), 0), h = safe("height", () => GameplayMap.getGridHeight(), 0);
  const f = { mountains: 0, hills: 0, forest: 0, jungle: 0, desert: 0, marsh: 0, snow: 0, plains: 0, taiga: false, coast: false, river: false, lake: false, wonder: false, resources: [] };
  f.coast = !!safe("coast", () => GameplayMap.isCoastalLand(cx, cy), false);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
    const ux = cx + dx, y = cy + dy, dist = hexDistance(cx, cy, ux, y);
    if (dist > 2 || y < 0 || (h && y >= h)) continue;
    const x = w ? ((ux % w) + w) % w : ux;
    const terr = terrainOf(x, y), feat = featureOf(x, y), biome = biomeOf(x, y);
    if (dist <= 1 && (/RIVER/.test(terr) || safe("river", () => !!GameplayMap.isRiver?.(x, y), false))) f.river = true;
    if (safe("water", () => GameplayMap.isWater(x, y), false)) {
      if (/LAKE/.test(terr) || safe("lake", () => !!GameplayMap.isLake?.(x, y), false)) f.lake = true;
      continue;
    }
    if (/MOUNTAIN/.test(terr)) f.mountains++; else if (/HILL|ROUGH/.test(terr)) f.hills++;
    if (/FOREST|WOOD|TAIGA/.test(feat)) { f.forest++; if (/TAIGA/.test(feat) || /TUNDRA|SNOW/.test(biome)) f.taiga = true; }
    if (/JUNGLE|RAINFOREST/.test(feat)) f.jungle++;
    if (/MARSH|BOG|MANGROVE|SWAMP/.test(feat)) f.marsh++;
    if (/DESERT/.test(biome) || /DUNE/.test(feat)) f.desert++;
    if (/TUNDRA|SNOW/.test(biome)) f.snow++;
    if (/PLAINS|GRASS/.test(biome)) f.plains++;
    if (feat && isNaturalWonder(feat)) f.wonder = true;
    const r = resourceOf(x, y);
    if (r) f.resources.push(r);
  }
  return f;
}

// ---------------------------------------------------------------- Granting
// Only cities bear arms; a town's are kept for it (in abeyance) and shown
// again if it becomes a city once more. VERIFY: city.isTown.
const isTown = (c) => c.isTown === true;
let townFlagMissing = false;

// Colonies (settlements in the Distant Lands): as Colonial Names decides it.
function isDistantLands(player, loc) {
  return safe("distant lands", () => {
    if (typeof player.isDistantLands === "function") return !!player.isDistantLands(loc);
    if (typeof GameplayMap.isDistantLands === "function") return !!GameplayMap.isDistantLands(loc.x, loc.y, player.id);
    const cap = player.Cities?.getCapital?.();
    if (cap && typeof GameplayMap.getHemisphere === "function") return GameplayMap.getHemisphere(loc.x) !== GameplayMap.getHemisphere(cap.location.x);
    return false;
  }, false);
}
const baseName = (name) => globalThis.tgTitles?.original?.(name) ?? name;   // the name under a Geographic Title
function ownRecByName(foldedName) {
  for (const c of safe("my cities", () => Players.get(me())?.Cities?.getCities?.() ?? [], [])) {
    const rec = book.arms[spotOf(c)];
    if (rec && Ar().fold(baseName(compose(c.name))) === foldedName) return { rec, name: compose(c.name) };
  }
  return null;
}
function capitalOf(pid) {
  return safe("capital", () => {
    const cs = Players.get(pid)?.Cities;
    return cs?.getCapital?.() ?? (cs?.getCities?.() ?? []).find((c) => c.isCapital) ?? null;
  }, null);
}

// The arms a city would be granted now. `salt` gives other designs (for the
// Armorial's choice); 0 is the grant itself.
function computeArms(c, salt = 0) {
  const A = Ar();
  const key = spotOf(c), name = compose(c.name), owner = safe("owner", () => Players.get(c.owner), null);
  const civ = owner ? civTypeOf(owner) : "";
  const colours = [A.tinctureOf(playerColour(c.owner, 1)), A.tinctureOf(playerColour(c.owner, 2))];
  let spec = null, why = null, after = null;
  const fam = salt ? null : safe("famous", () => A.famous(baseName(name)), null);
  const nb = salt ? null : A.newBase(baseName(name));
  const home = nb && c.owner === me() ? ownRecByName(nb) : null;
  if (fam) {
    spec = fam.differenced ? A.difference(fam.spec, colours.find((t) => t)) : fam.spec;
    why = fam.note; after = fam.city;
  } else if (home) {
    spec = A.difference(home.rec.s, colours.find((t) => t));
    why = `After the arms of ${home.name}, differenced for a new city`; after = home.name;
  } else {
    // Every other coat in the game, so this one looks unlike them.
    const avoid = new Set(Object.entries(book.arms).filter(([k]) => k !== key).map(([, r]) => A.lookKey(r.s)));
    const facts = { ...cityFacts(c), name, seed: A.hash(`${name}|${key}${salt ? `|${salt}` : ""}`), capital: !!c.isCapital, colours, culture: A.cultureOf(civ), civ, avoid, age: ageRank() };
    ({ spec, why } = A.fromFacts(facts));
  }
  // A colony carries another coat in a canton: the crown's (the capital's),
  // its company's, or its home city's.
  if (owner && !c.isCapital && isDistantLands(owner, c.location)) {
    const charter = c.owner === me() ? safe("charter", () => globalThis.tgColonialCharter?.()?.exploration ?? null, null) : null;
    const cap = capitalOf(c.owner), capRec = cap ? book.arms[spotOf(cap)] : null;
    if (charter === "company") {
      spec = A.withCanton(spec, A.companyArms(colours, A.hash(civ)), `the ${civName(owner)} Company`);
      why += `; a colony of the chartered company`;
    } else if (home && charter !== "crown") {
      // already after its home city
    } else if (capRec) {
      spec = A.withCanton(spec, capRec.s, compose(cap.name));
      why += `; a colony of ${compose(cap.name)}`;
    }
  }
  return { spec, why, after, name, civ };
}
function grant(c, quiet) {
  const A = Ar();
  if (!A) return null;
  const { spec, why, after, name, civ } = computeArms(c);
  const rec = { n: name, s: spec, w: why, d: dateNow(), o: civ, p: c.owner, ...(after ? { a: after } : {}), ...(c.isCapital ? { cap: 1 } : {}) };
  book.arms[spotOf(c)] = rec;
  dirty = true;
  log(`Arms for ${name}: ${A.blazon(spec)} (${why})`);
  if (!quiet && c.owner === me()) { record(name, rec, false); safe("notice", () => showNotice(name, rec), null); }
  return rec;
}
// For Book of Ages, if it's installed.
function record(name, rec, again, forWhat) {
  const A = Ar();
  (globalThis.tgRegionsInbox ??= []).push({ type: "arms", city: name, blazon: A.blazon(shown(rec)), why: rec.w, after: rec.a ?? null,
    spec: shown(rec), shape: A.shapeFor(rec.o, ageRank()), date: dateNow(), ...(again ? { aug: true } : {}), ...(forWhat ? { for: forWhat } : {}) });
}

// ----------------------------------------------------------------- Honours
// Honours from Book of Ages: a city that held out through a war (heroic) gets
// a canton of honour, a royal city a royal crown, and each wonder built there a
// mullet on a bordure. Kept on the record (h, wn) so they stay without Book of
// Ages; the arms as granted are kept too, and shown(rec) adds them.
function shown(rec) {
  if (!rec) return null;
  return Ar().augment(rec.s, { heroic: rec.h?.includes("heroic"), royal: rec.h?.includes("royal"), wonders: rec.wn ?? 0 });
}
let honoursSeen = -1;
function refreshHonours(quiet) {
  const entries = safe("chronicle", () => globalThis.tgChronicle?.state?.entries ?? null, null);
  if (!entries || entries.length === honoursSeen) return;
  honoursSeen = entries.length;
  const mine = safe("my cities", () => Players.get(me())?.Cities?.getCities?.() ?? [], []);
  const byName = new Map(mine.map((c) => [compose(c.name), c]));
  const honours = new Map(), wonders = new Map();
  for (const e of entries) {
    if (e?.type === "honour" && Number.isFinite(e.x) && Number.isFinite(e.y)) {
      const k = `${e.x},${e.y}`;
      if (!honours.has(k)) honours.set(k, new Set());
      honours.get(k).add(e.kind);
    } else if (e?.type === "wonder" && !e.inherited && e.city && byName.has(e.city)) {
      const k = spotOf(byName.get(e.city));
      wonders.set(k, (wonders.get(k) ?? 0) + 1);
    }
  }
  for (const c of mine) {
    const k = spotOf(c), rec = book.arms[k];
    if (!rec) continue;
    const h = [...(honours.get(k) ?? [])].filter((x) => x === "heroic" || x === "royal").sort();
    const wn = wonders.get(k) ?? 0;
    const before = JSON.stringify([rec.h ?? [], rec.wn ?? 0]);
    if (before === JSON.stringify([h, wn])) continue;
    const newHonour = h.find((x) => !(rec.h ?? []).includes(x));
    const newWonder = wn > (rec.wn ?? 0);
    if (h.length) rec.h = h; else delete rec.h;
    if (wn) rec.wn = wn; else delete rec.wn;
    dirty = true;
    log(`Arms of ${compose(c.name)} augmented: ${Ar().blazon(shown(rec))}`);
    if (!quiet) record(compose(c.name), rec, true, newHonour === "heroic" ? "its valour" : newHonour === "royal" ? "becoming a royal city" : newWonder ? "its wonders" : null);
  }
}

// --------------------------------------------- New names, new capitals
// When one of your cities is renamed (beyond a Geographic Title) or becomes
// your capital, you're offered new arms; you can keep the old ones.
const offers = [];
let offerPanel = null;
function checkOffers() {
  const A = Ar();
  for (const c of safe("my cities", () => Players.get(me())?.Cities?.getCities?.() ?? [], [])) {
    const k = spotOf(c), rec = book.arms[k];
    if (!rec || isTown(c)) continue;
    const name = compose(c.name);
    // Taken (or ceded) from another: keep its arms, or new ones from the land
    // about it, in your colours (a famous city's too).
    if (rec.p !== undefined && rec.p !== me()) {
      if (offers.some((o) => o.key === k)) continue;
      const from = safe("from", () => { const n = civName(Players.get(rec.p)); return n && n !== "Unknown" ? n : null; }, null);
      const nexts = [computeArms(c, 1), computeArms(c, 2)].filter((n, i, all) => i === 0 || JSON.stringify(n.spec) !== JSON.stringify(all[0].spec));
      offers.push({ key: k, city: c, sig: `${A.fold(baseName(name))}|${c.isCapital ? 1 : 0}`, nexts, conquest: true,
        why: `${name} is ours now${from ? `, taken from ${from}` : ""}.` });
      continue;
    }
    const renamed = A.fold(baseName(name)) !== A.fold(baseName(rec.n));
    const madeCapital = !!c.isCapital && !rec.cap;
    const sig = `${A.fold(baseName(name))}|${c.isCapital ? 1 : 0}`;
    if ((!renamed && !madeCapital) || rec.asked === sig || offers.some((o) => o.key === k)) continue;
    const next = computeArms(c);
    if (JSON.stringify(next.spec) === JSON.stringify(rec.s)) { rec.asked = sig; rec.n = name; if (c.isCapital) rec.cap = 1; dirty = true; continue; }
    offers.push({ key: k, city: c, sig, next, why: madeCapital && renamed ? `${rec.n} is now ${name}, and your capital.` : madeCapital ? `${name} is now your capital.` : `${rec.n} is now called ${name}.` });
  }
  if (offers.length && !offerPanel) showOffer(offers[0]);
}
function showOffer(o) {
  const A = Ar(), rec = book.arms[o.key];
  if (!rec) { offers.shift(); return; }
  const nexts = o.nexts ?? [o.next];
  const wide = nexts.length > 1;
  offerPanel = el("div", { position: "fixed", left: "50%", top: "9rem", width: wide ? "45rem" : "34rem", marginLeft: wide ? "-22.5rem" : "-17rem", zIndex: "100001",
    backgroundColor: "rgba(28,22,16,0.96)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem", padding: "0.9rem 1.1rem",
    color: "#f3e6c8", pointerEvents: "auto", fontFamily: "BodyFont, serif", display: "flex", flexDirection: "column" });
  offerPanel.appendChild(el("div", { fontSize: "1.25rem", fontFamily: "TitleFont, serif", marginBottom: "0.4rem" }, o.conquest ? "The arms of a conquered city" : "A new grant of arms?"));
  offerPanel.appendChild(el("div", { fontSize: "0.9rem", marginBottom: "0.6rem" }, o.conquest
    ? `${o.why} It may keep the arms it bore, or the heralds will grant it new ones from the land about it, in your colours.`
    : `${o.why} The heralds offer it new arms; it may keep its old ones.`));
  const row = el("div", { display: "flex", flexDirection: "row", justifyContent: "space-around", marginBottom: "0.6rem" });
  const owner = safe("owner", () => Players.get(o.city.owner), null);
  const shape = A.shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank());
  const opt = (label, spec, why, onPick) => {
    const box = el("div", { display: "flex", flexDirection: "column", alignItems: "center", width: wide ? "13rem" : "14rem", cursor: "pointer", padding: "0.4rem",
      border: "1px solid rgba(214,190,140,0.35)", borderRadius: "0.4rem" });
    const pic = el("div", { width: "4.6rem", height: "5.5rem", display: "flex" });
    drawInto(pic, spec, { shape });
    box.appendChild(pic);
    box.appendChild(el("div", { fontSize: "0.95rem", marginTop: "0.3rem", color: "#ffe2a0" }, label));
    box.appendChild(el("div", { fontSize: "0.75rem", fontStyle: "italic", textAlign: "center", opacity: "0.85" }, A.blazon(spec)));
    box.appendChild(el("div", { fontSize: "0.7rem", textAlign: "center", opacity: "0.65" }, why ?? ""));
    box.addEventListener("click", onPick);
    row.appendChild(box);
  };
  const done = () => {
    rec.asked = o.sig; dirty = true;
    // (A capital taken is no longer one: if it becomes yours, that's offered then.)
    if (o.conquest) { rec.p = me(); rec.n = compose(o.city.name); if (!o.city.isCapital) delete rec.cap; }
    safe("close", () => offerPanel?.parentElement?.removeChild(offerPanel), null);
    offerPanel = null; offers.shift(); save();
    index = new Map();   // redraw banners
    if (offers.length) setTimeout(() => showOffer(offers[0]), 600);
  };
  opt(o.conquest ? "Keep the arms it bore" : "Keep the old arms", shown(rec), rec.w, () => done());
  nexts.forEach((nx, i) => {
    const nextRec = { ...rec, s: nx.spec };
    opt(wide ? `New arms (${i + 1})` : "Take the new arms", shown(nextRec), nx.why, () => {
      rec.s = nx.spec; rec.w = nx.why; rec.n = nx.name; rec.d = dateNow();
      if (nx.civ) rec.o = nx.civ;
      if (nx.after) rec.a = nx.after; else delete rec.a;
      if (o.city.isCapital) rec.cap = 1;
      // Honours were the old holder's: a new grant starts afresh.
      if (o.conquest) { delete rec.h; delete rec.wn; }
      log(`New arms for ${rec.n}: ${A.blazon(shown(rec))}`);
      record(rec.n, rec, true, o.conquest ? "its conquest" : o.city.isCapital ? "its new standing as the capital" : "its new name");
      done();
    });
  });
  offerPanel.appendChild(row);
  const later = el("div", { alignSelf: "flex-end", fontSize: "0.8rem", opacity: "0.7", cursor: "pointer" }, "Decide later");
  later.addEventListener("click", () => { safe("close", () => offerPanel?.parentElement?.removeChild(offerPanel), null); offerPanel = null; offers.length = 0; laterUntil = Date.now() + 10 * 60 * 1000; });
  offerPanel.appendChild(later);
  document.body.appendChild(offerPanel);
}
let laterUntil = 0;

// ----------------------------------------------------------- Realm arms
// The capital's arms in each age, kept as the realm's; together, quartered,
// they are the realm's greater arms (Antiquity, Exploration, Modern).
const AGE_NAMES = ["Antiquity", "Exploration", "Modern"];
function noteRealm() {
  const cap = capitalOf(me());
  const rec = cap ? book.arms[spotOf(cap)] : null;
  if (!rec) return;
  const age = String(ageRank());
  const now = { n: compose(cap.name), s: shown(rec), o: rec.o };
  book.realm ??= {};
  if (JSON.stringify(book.realm[age]) !== JSON.stringify(now)) { book.realm[age] = now; dirty = true; }
}
function realmArms() {
  const ages = Object.keys(book.realm ?? {}).sort();
  if (!ages.length) return null;
  const parts = ages.map((a) => book.realm[a]);
  const strip = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.crown; return c; };
  let spec;
  if (parts.length === 1) spec = strip(parts[0].s);
  else if (parts.length === 2) spec = { f: ["quarterly", strip(parts[0].s), strip(parts[1].s)] };
  else spec = { f: ["quarterly4", strip(parts[0].s), strip(parts[1].s), strip(parts[2].s), strip(parts[0].s)] };
  if (ageRank() >= 2) spec.crown = "royal";
  const text = parts.length === 1 ? `The arms of ${parts[0].n}, the capital`
    : `Quarterly: ${ages.map((a, i) => `${parts[i].n} (${AGE_NAMES[+a] ?? a})`).join(", ")}${parts.length === 3 ? `, and ${parts[0].n} again` : ""}`;
  return { spec, text };
}

let index = new Map();   // folded name on a banner -> { key, rec, city }
function poll() {
  if (!loaded || !Ar()) return;
  const now = Date.now();
  const cities = allCities();
  if (!townFlagMissing && cities.length && cities.every((c) => c.isTown === undefined)) { townFlagMissing = true; log("VERIFY: settlements don't say whether they're towns (city.isTown); all are treated as cities"); }
  const firstPass = !sweptOnce;
  const next = new Map();
  for (const c of cities) {
    const mine = c.owner === me();
    if (!mine && !SETTINGS.otherCivs) continue;
    const key = spotOf(c);
    let rec = book.arms[key];
    if (!rec && !isTown(c)) {
      if (firstPass) rec = grant(c, true);   // cities already standing when the game loads
      else if (!firstSeen.has(key)) firstSeen.set(key, now);
      // Geographic Titles is offering it a new name: the arms wait for it.
      else if (safe("naming", () => !!globalThis.tgTitles?.naming?.(key), false)) firstSeen.set(key, now);
      else if (now - firstSeen.get(key) >= SETTLE_MS) { rec = grant(c, false); firstSeen.delete(key); }
    }
    if (!rec || isTown(c)) continue;
    // Who holds it: kept quietly as others' cities change hands; when one comes
    // to you, you're offered new arms (checkOffers).
    if (rec.p === undefined || (rec.p !== c.owner && c.owner !== me())) { rec.p = c.owner; dirty = true; }
    const owner = safe("owner", () => Players.get(c.owner), null);
    const entry = { key, rec, city: c, shape: Ar().shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank()) };
    const name = compose(c.name);
    next.set(Ar().fold(name), entry);
    const shown2 = globalThis.tgDisplayNames?.get?.(name);
    if (shown2) next.set(Ar().fold(shown2), entry);
  }
  sweptOnce = true;
  index = next;
  safe("honours", () => refreshHonours(firstPass), null);
  safe("realm", noteRealm, null);
  safe("commanders", () => pollCommanders(firstPass), null);
  if (!firstPass && Date.now() > laterUntil) safe("offers", checkOffers, null);
  if (dirty) save();
}

// ------------------------------------------------------------------- Banners
const plainText = (el) => {
  let t = "";
  for (const n of Array.from(el.childNodes ?? [])) if (n.nodeType === 3) t += n.textContent;
  return (t || el.textContent || "").trim();
};
let layoutLogged = false;
// How arms are put on the page: as inline SVG, the one way the game's web
// view shows them (background images and <img> with data: URLs don't show).
function drawInto(box, spec, opts) {
  box.innerHTML = Ar().svg(spec, { ...opts, width: "100%", height: "100%" });
}
function tooltipFor(e) {
  const A = Ar(), s = shown(e.rec);
  const m = A.motto(s, { city: e.rec.a, name: e.rec.n, heroic: e.rec.h?.includes("heroic"), royal: e.rec.h?.includes("royal") });
  return `<div>${escHtml(compose(e.city.name))}</div><div>${escHtml(A.blazon(s))}</div><div>${escHtml(e.rec.w ?? "")}</div><div><i>“${escHtml(m)}”</i></div>`;
}
function decorate() {
  if (!loaded || !Ar()) return;
  const els = safe("banners", () => Array.from(document.querySelectorAll(".city-banner__name")), []);
  for (const el of els) {
    const prev = el.previousElementSibling;
    const badge = prev && prev.classList?.contains("tg-arms-badge") ? prev : null;
    const hit = SETTINGS.banners ? index.get(Ar().fold(plainText(el))) : null;
    if (!hit) { if (badge) safe("remove", () => badge.parentElement?.removeChild(badge), null); continue; }
    const spec = shown(hit.rec);
    const sig = `${SETTINGS.badgeSize}|${hit.shape}|${JSON.stringify(spec)}`;
    if (badge && badge.getAttribute("data-tg-sig") === sig) continue;
    const b = badge ?? document.createElement("div");
    const hgt = SETTINGS.badgeSize * (spec.crown ? 1.28 : 1);
    const wid = (SETTINGS.badgeSize * 100) / 120;
    b.classList.add("tg-arms-badge");
    Object.assign(b.style, { width: `${wid}rem`, height: `${hgt}rem`, minWidth: `${wid}rem`, flexShrink: "0",
      marginLeft: "0.55rem", marginRight: "0.3rem", alignSelf: "center", pointerEvents: "auto", display: "flex" });
    drawInto(b, spec, { shape: hit.shape });
    b.setAttribute("data-tg-sig", sig);
    b.setAttribute("data-tooltip-content", tooltipFor(hit));
    if (b !== badge) safe("insert", () => el.parentElement.insertBefore(b, el), null);
    if (!layoutLogged) {
      layoutLogged = true;
      const p = el.parentElement;
      setTimeout(() => log(`First banner badge: ${b.offsetWidth}x${b.offsetHeight}px; banner row <${p?.tagName}> class "${p?.className}", display ${safe("css", () => getComputedStyle(p).display, "?")}`), 1500);
    }
  }
}


// ------------------------------------------------------- The city panel
// When a city is open, its arms go beside its name at the top of the panel on
// the left (the production panel). The panel's layout isn't documented, so
// the name is found by its text inside the panel; the first time, UI.log says
// where (or what was there instead), to tune by.
let panelLogged = false, panelTarget = null;
function selectedCity() {
  return safe("selected city", () => {
    const id = UI.Player.getHeadSelectedCity?.();
    return id ? Cities.get(id) : null;
  }, null);
}
function ownText(e) {
  let s = "";
  for (const n of Array.from(e.childNodes ?? [])) if (n.nodeType === 3) s += n.textContent;
  return s.trim();
}
function findNameIn(roots, names) {
  for (const r of roots) {
    const all = [r, ...Array.from(r.querySelectorAll("*"))];
    for (const e of all.slice(0, 3000)) {
      if (e.classList?.contains("tg-arms-badge") || e.classList?.contains("tg-arms-panel")) continue;
      const t = ownText(e);
      if (t && names.has(Ar().fold(t))) return e;
    }
  }
  return null;
}
function decoratePanel() {
  if (!loaded || !Ar() || !SETTINGS.cityPanel) return;
  const c = selectedCity();
  if (!c) { panelTarget = null; return; }
  const rec = book.arms[spotOf(c)];
  if (!rec || isTown(c)) return;
  const name = compose(c.name);
  const names = new Set([Ar().fold(name)]);
  const shownName = globalThis.tgDisplayNames?.get?.(name);
  if (shownName) names.add(Ar().fold(shownName));
  // The name element: last time's if it's still there, else found again.
  let target = panelTarget && panelTarget.isConnected !== false && names.has(Ar().fold(ownText(panelTarget))) ? panelTarget : null;
  if (!target) {
    const roots = safe("panel roots", () => Array.from(document.querySelectorAll("panel-production-chooser, .panel-production-chooser, .production-chooser, panel-city-details, .city-details")), []);
    target = findNameIn(roots, names);
    if (!target) {
      // Anywhere on the left of the screen, outside the map's banners.
      const w = safe("width", () => window.innerWidth, 1920), h = safe("height", () => window.innerHeight, 1080);
      const cands = safe("all", () => Array.from(document.querySelectorAll("div, span, p, h1, h2, h3, fxs-header")), []);
      target = cands.find((e) => {
        const t = ownText(e);
        if (!t || !names.has(Ar().fold(t))) return false;
        if (e.closest?.(".city-banner, .tg-arms-badge")) return false;
        const r = safe("rect", () => e.getBoundingClientRect(), null);
        return r && r.width > 0 && r.left < w * 0.45 && r.top < h * 0.5;
      }) ?? null;
    }
    panelTarget = target;
    if (!panelLogged) {
      panelLogged = true;
      if (target) log(`City panel name found: <${target.tagName}> class "${target.className}" in <${target.parentElement?.tagName}> class "${target.parentElement?.className}"`);
      else log(`City panel name not found for ${name}; panels on screen: ${safe("tags", () => [...new Set(Array.from(document.querySelectorAll("*")).map((e) => e.tagName.toLowerCase()).filter((n) => n.includes("-") && /panel|city|production/.test(n)))].join(", "), "?")}`);
    }
  }
  if (!target) return;
  const spec = shown(rec);
  const owner = safe("owner", () => Players.get(c.owner), null);
  const shape = Ar().shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank());
  const sig = `${shape}|${JSON.stringify(spec)}`;
  const prev = target.previousElementSibling;
  const have = prev && prev.classList?.contains("tg-arms-panel") ? prev : null;
  if (have && have.getAttribute("data-tg-sig") === sig) return;
  const b = have ?? document.createElement("div");
  b.classList.add("tg-arms-panel");
  const hgt = 3 * (spec.crown ? 1.28 : 1);
  Object.assign(b.style, { width: "2.5rem", minWidth: "2.5rem", height: `${hgt}rem`, flexShrink: "0", marginRight: "0.5rem", alignSelf: "center", pointerEvents: "auto", display: "flex" });
  drawInto(b, spec, { shape });
  b.setAttribute("data-tg-sig", sig);
  b.setAttribute("data-tooltip-content", tooltipFor({ rec, city: c }));
  if (!have) safe("insert panel arms", () => target.parentElement.insertBefore(b, target), null);
}


// -------------------------------------------------------------- Commanders
// A commander bears the arms of the city that raised it, with a label. The
// city is the one it first appears in (trained or bought there), or the
// nearest of yours; commanders standing when the mod first sees the game take
// the nearest city, or the capital. Kept per game: book.cmd[unit id] =
// { c: city spot, of: city name, n: commander's name, d: date }.
const cmdSeen = new Map();   // unit key -> when first seen (its name settles: Book of Ages names it)
function ownUnits() {
  return safe("units", () => Players.get(me())?.Units?.getUnits?.() ?? [], []);
}
function isCommander(u) {
  return safe("commander?", () => u.isCommanderUnit === true || /COMMANDER/i.test(String(GameInfo.Units.lookup(u.type)?.UnitType ?? "")), false);
}
function cityFor(loc) {
  const mine = safe("my cities", () => Players.get(me())?.Cities?.getCities?.() ?? [], []);
  let best = null, bestD = 1e9;
  for (const c of mine) {
    if (!book.arms[spotOf(c)] || isTown(c)) continue;
    const d = hexDistance(c.location.x, c.location.y, loc.x, loc.y);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best ?? capitalOf(me());
}
function cmdArms(rec) {
  const cityRec = book.arms[rec?.c];
  return cityRec ? Ar().withLabel(shown(cityRec)) : null;
}
function pollCommanders(firstPass) {
  if (!SETTINGS.commanders) return;
  book.cmd ??= {};
  const now = Date.now(), seen = new Set();
  for (const u of ownUnits()) {
    if (!isCommander(u)) continue;
    const key = JSON.stringify(u.id), loc = u.location, name = compose(u.name);
    const onMap = !!loc && loc.x >= 0 && loc.y >= 0;
    let rec = book.cmd[key];
    // Back under a new ID (the game does this), still carrying its name.
    if (!rec && name) {
      const old = Object.entries(book.cmd).find(([k, r]) => r.n === name && !seen.has(k));
      if (old) { rec = old[1]; delete book.cmd[old[0]]; book.cmd[key] = rec; dirty = true; }
    }
    seen.add(key);
    if (rec) { if (name && rec.n !== name) { rec.n = name; dirty = true; } continue; }
    if (!onMap) continue;
    if (!firstPass && !cmdSeen.has(key)) { cmdSeen.set(key, { t: now, x: loc.x, y: loc.y }); continue; }
    if (!firstPass && now - cmdSeen.get(key).t < SETTLE_MS) continue;
    const at = cmdSeen.get(key) ?? { x: loc.x, y: loc.y };   // where it first appeared
    const city = cityFor(at);
    if (!city || !book.arms[spotOf(city)]) continue;
    rec = { c: spotOf(city), of: compose(city.name), n: name, d: dateNow() };
    book.cmd[key] = rec;
    cmdSeen.delete(key);
    dirty = true;
    const arms = cmdArms(rec);
    log(`Commander ${name} bears the arms of ${rec.of}: ${Ar().blazon(arms)}`);
    if (!firstPass) (globalThis.tgRegionsInbox ??= []).push({ type: "arms", cmd: true, city: name, of: rec.of, blazon: Ar().blazon(arms), spec: arms, shape: Ar().shapeFor(book.arms[rec.c].o, ageRank()), date: rec.d });
  }
}
function selectedUnit() {
  return safe("selected unit", () => { const id = UI.Player.getHeadSelectedUnit?.(); return id ? Units.get(id) : null; }, null);
}
// Beside the commander's name in its panel, found by its text (as for the
// city panel), and logged once.
let unitPanelLogged = false, unitTarget = null, unitMiss = { key: null, until: 0 };
function decorateUnitPanel() {
  if (!loaded || !Ar() || !SETTINGS.commanders) return;
  const u = selectedUnit();
  if (!u || u.owner !== me()) { unitTarget = null; return; }
  const rec = book.cmd?.[JSON.stringify(u.id)];
  const arms = rec ? cmdArms(rec) : null;
  if (!arms) return;
  const name = compose(u.name), want = Ar().fold(name);
  let target = unitTarget && unitTarget.isConnected !== false && Ar().fold(ownText(unitTarget)) === want ? unitTarget : null;
  if (!target && unitMiss.key === want && Date.now() < unitMiss.until) return;   // looked a moment ago
  if (!target) {
    // The game may set the name through a localisation attribute rather than
    // as text, so both are looked at.
    const raw = String(u.name ?? "");
    const named = (e) => {
      if (Ar().fold(ownText(e)) === want) return true;
      for (const a of ["data-l10n-id", "title", "caption", "text", "data-text", "label"]) {
        const v = e.getAttribute?.(a);
        if (v && (v === raw || Ar().fold(compose(v)) === want)) return true;
      }
      return false;
    };
    const cands = safe("all", () => Array.from(document.querySelectorAll("*")), []);
    target = cands.find((e) => {
      if (!named(e)) return false;
      if (e.closest?.(".city-banner, .unit-flag, unit-flag, .tg-arms-badge, .tg-arms-panel")) return false;
      const r = safe("rect", () => e.getBoundingClientRect(), null);
      return r && r.width > 0;
    }) ?? null;
    unitTarget = target;
    if (!target) unitMiss = { key: want, until: Date.now() + 5000 };
    if (!unitPanelLogged) {
      unitPanelLogged = true;
      if (target) log(`Commander panel name found: <${target.tagName}> class "${target.className}" ${attrsOf(target).filter(([k]) => k !== "class" && k !== "style").map(([k, v]) => `${k}="${v.slice(0, 40)}"`).join(" ")} in <${target.parentElement?.tagName}> class "${target.parentElement?.className}"`);
      else {
        // What does hold the name? Anything mentioning it, to learn from.
        const word = want.split(" ").pop();
        const near = cands.filter((e) => attrsOf(e).some(([, v]) => Ar().fold(v).includes(word)) || Ar().fold(ownText(e)).includes(word)).slice(0, 6)
          .map((e) => `<${e.tagName} class="${String(e.className).slice(0, 50)}" ${attrsOf(e).filter(([k]) => k !== "class" && k !== "style").map(([k, v]) => `${k}="${v.slice(0, 40)}"`).join(" ")}>"${ownText(e).slice(0, 30)}"`);
        log(`Commander panel name not found for ${name}; elements mentioning "${word}": ${near.join(" | ") || "none"}`);
      }
    }
  }
  if (!target) return;
  const owner = safe("owner", () => Players.get(me()), null);
  const shape = Ar().shapeFor(owner ? civTypeOf(owner) : "", ageRank());
  const sig = `${shape}|${JSON.stringify(arms)}`;
  const prev = target.previousElementSibling;
  const have = prev && prev.classList?.contains("tg-arms-panel") ? prev : null;
  if (have && have.getAttribute("data-tg-sig") === sig) return;
  const b = have ?? document.createElement("div");
  b.classList.add("tg-arms-panel");
  Object.assign(b.style, { width: "2.2rem", minWidth: "2.2rem", height: "2.64rem", flexShrink: "0", marginRight: "0.45rem", alignSelf: "center", pointerEvents: "auto", display: "flex" });
  drawInto(b, arms, { shape });
  b.setAttribute("data-tg-sig", sig);
  b.setAttribute("data-tooltip-content", `<div>${escHtml(name)}</div><div>Of ${escHtml(rec.of)}</div><div>${escHtml(Ar().blazon(arms))}</div>`);
  if (!have) safe("insert commander arms", () => target.parentElement.insertBefore(b, target), null);
}
// The commander's flag on the map: an experiment. Unit flags show no name, so
// a flag is matched to its unit only if one of its attributes holds the
// unit's ID. The first time, UI.log describes a few flags, to learn from.
let flagsLogged = false;
function attrsOf(e) {
  const out = [];
  try { for (const a of Array.from(e.attributes ?? [])) out.push([a.name, String(a.value)]); } catch (err) { /* none */ }
  return out;
}
function decorateFlags() {
  if (!loaded || !Ar() || !SETTINGS.commanders || !book.cmd) return;
  const flags = safe("flags", () => Array.from(document.querySelectorAll("unit-flag, .unit-flag, [class*='unit-flag__container']")), []);
  if (!flags.length) return;
  if (!flagsLogged) {
    flagsLogged = true;
    const sample = flags.slice(0, 3).map((f) => `<${f.tagName} class="${f.className}" ${attrsOf(f).map(([k, v]) => `${k}="${v.slice(0, 40)}"`).join(" ")}> children: ${Array.from(f.children ?? []).slice(0, 4).map((c) => `${c.tagName}.${String(c.className).split(" ")[0]}`).join(", ")}`);
    log(`Unit flags (${flags.length}) look like: ${sample.join(" | ")}`);
  }
  // A flag's unit-id attribute reads "owner;id;type".
  const ids = new Map();
  for (const [k, rec] of Object.entries(book.cmd)) {
    const id = safe("id", () => JSON.parse(k), null);
    if (id && id.id !== undefined) ids.set(`${id.owner};${id.id}`, { k, rec, id });
  }
  for (const f of flags) {
    const uid = String(f.getAttribute?.("unit-id") ?? "");
    const parts = uid.split(";");
    const hit = parts.length >= 2 ? ids.get(`${parts[0]};${parts[1]}`) : null;
    const have = Array.from(f.children ?? []).find((c) => c.classList?.contains("tg-arms-flag"));
    if (!hit) continue;
    const arms = cmdArms(hit.rec);
    if (!arms) continue;
    const sig = JSON.stringify(arms);
    if (have && have.getAttribute("data-tg-sig") === sig) continue;
    const b = have ?? document.createElement("div");
    b.classList.add("tg-arms-flag");
    Object.assign(b.style, { position: "absolute", right: "-0.9rem", top: "-0.4rem", width: "1.1rem", height: "1.32rem", display: "flex", pointerEvents: "none" });
    drawInto(b, arms, { shape: Ar().shapeFor(book.arms[hit.rec.c]?.o ?? "", ageRank()) });
    b.setAttribute("data-tg-sig", sig);
    if (!have) safe("flag arms", () => f.appendChild(b), null);
  }
}

// ------------------------------------------------------------------ Armorial
let panel = null;
let choosing = null;   // the city whose other designs are showing
function el(tag, style, text) {
  const e = document.createElement(tag);
  if (style) Object.assign(e.style, style);
  if (text !== undefined) e.textContent = text;
  return e;
}
function toggleArmorial(force) {
  const open = force ?? !(panel && panel.style.display !== "none");
  if (!open) { if (panel) panel.style.display = "none"; choosing = null; return; }
  if (!panel) {
    panel = el("div", { position: "fixed", left: "50%", top: "6rem", width: "52rem", marginLeft: "-26rem", maxHeight: "44rem", display: "flex", flexDirection: "column",
      zIndex: "100000", backgroundColor: "rgba(28,22,16,0.95)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem", padding: "0.9rem 1.1rem",
      color: "#f3e6c8", pointerEvents: "auto", fontFamily: "BodyFont, serif" });
    document.body.appendChild(panel);
  }
  renderArmorial();
  panel.style.display = "flex";
}
function smallButton(label, onClick) {
  const b = el("div", { padding: "0.15rem 0.6rem", cursor: "pointer", border: "1px solid rgba(214,190,140,0.55)", borderRadius: "0.3rem", fontSize: "0.75rem", marginTop: "0.3rem" }, label);
  b.addEventListener("click", onClick);
  return b;
}
function card(entry, inAbeyance, mine) {
  const A = Ar();
  const c = el("div", { width: "11.5rem", margin: "0 0.5rem 0.8rem 0", display: "flex", flexDirection: "column", alignItems: "center" });
  const spec = shown(entry.rec);
  const modern = ageRank() >= 2 && SETTINGS.crowns;
  const crown = spec.crown ?? (modern ? (entry.city?.isCapital ? "royal" : "mural") : null);
  const img = el("div", { width: "4.4rem", height: crown ? "6.8rem" : "5.3rem", marginBottom: "0.3rem", opacity: inAbeyance ? "0.45" : "1", display: "flex" });
  drawInto(img, spec, { shape: entry.shape, crown });
  c.appendChild(img);
  c.appendChild(el("div", { fontSize: "1rem", textAlign: "center", fontFamily: "TitleFont, serif" }, compose(entry.city?.name ?? entry.rec.n)));
  c.appendChild(el("div", { fontSize: "0.78rem", fontStyle: "italic", textAlign: "center", opacity: "0.85", marginTop: "0.15rem" }, A.blazon(spec)));
  c.appendChild(el("div", { fontSize: "0.72rem", textAlign: "center", opacity: "0.65", marginTop: "0.15rem" },
    inAbeyance ? "Held in abeyance while it is a town" : `${entry.rec.w ?? ""}${entry.rec.d ? `. Granted ${entry.rec.d}` : ""}`));
  if (mine && !inAbeyance) c.appendChild(smallButton(choosing === entry.key ? "Hide other designs" : "Other designs", () => { choosing = choosing === entry.key ? null : entry.key; renderArmorial(); }));
  return c;
}
// Three other designs for one of your cities; clicking one adopts it.
function designsFor(entry) {
  const A = Ar();
  const box = el("div", { width: "100%", display: "flex", flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", padding: "0.5rem",
    marginBottom: "0.6rem", border: "1px solid rgba(214,190,140,0.4)", borderRadius: "0.4rem" });
  box.appendChild(el("div", { width: "100%", fontSize: "0.85rem", marginBottom: "0.4rem" }, `Other designs for ${compose(entry.city.name)}: choose one to adopt it (its honours are kept).`));
  const seen = new Set([JSON.stringify(entry.rec.s)]);
  const opts = [];
  const first = computeArms(entry.city, 0);
  if (!seen.has(JSON.stringify(first.spec))) { opts.push(first); seen.add(JSON.stringify(first.spec)); }
  for (let salt = 1; opts.length < 3 && salt < 12; salt++) {
    const o = computeArms(entry.city, salt);
    const k = JSON.stringify(o.spec);
    if (!seen.has(k)) { seen.add(k); opts.push(o); }
  }
  for (const o of opts) {
    const cell = el("div", { display: "flex", flexDirection: "column", alignItems: "center", width: "12rem", marginRight: "0.6rem", cursor: "pointer" });
    const pic = el("div", { width: "4rem", height: "4.8rem", display: "flex" });
    drawInto(pic, shown({ ...entry.rec, s: o.spec }), { shape: entry.shape });
    cell.appendChild(pic);
    cell.appendChild(el("div", { fontSize: "0.72rem", fontStyle: "italic", textAlign: "center", opacity: "0.85" }, A.blazon(o.spec)));
    cell.addEventListener("click", () => {
      const rec = entry.rec;
      rec.s = o.spec; rec.w = o.why; rec.chosen = 1;
      if (o.after) rec.a = o.after; else delete rec.a;
      dirty = true; save(); choosing = null; index = new Map();
      log(`Arms chosen for ${rec.n}: ${A.blazon(shown(rec))}`);
      renderArmorial();
    });
    box.appendChild(cell);
  }
  return box;
}
function renderArmorial() {
  const A = Ar();
  while (panel.firstChild) panel.removeChild(panel.firstChild);
  const head = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginBottom: "0.6rem" });
  const myPlayer = safe("me", () => Players.get(me()), null);
  head.appendChild(el("div", { fontSize: "1.3rem", fontFamily: "TitleFont, serif", flexGrow: "1" }, `Armorial of ${myPlayer ? civName(myPlayer) : "the realm"}`));
  const close = el("div", { padding: "0.25rem 0.8rem", cursor: "pointer", border: "1px solid rgba(214,190,140,0.6)", borderRadius: "0.3rem" }, "Close");
  close.addEventListener("click", () => toggleArmorial(false));
  head.appendChild(close);
  panel.appendChild(head);
  const list = el("div", { overflowY: "scroll", flexShrink: "1", paddingRight: "0.4rem" });
  panel.appendChild(list);
  if (!A) { list.appendChild(el("div", {}, "The arms couldn't be drawn (arms.js didn't load).")); return; }
  // The realm's arms, quartered across the ages.
  const realm = safe("realm", realmArms, null);
  if (realm) {
    const r = el("div", { display: "flex", flexDirection: "row", alignItems: "center", marginBottom: "0.7rem" });
    const pic = el("div", { width: "5rem", height: realm.spec.crown ? "7.6rem" : "6rem", display: "flex", marginRight: "0.8rem", flexShrink: "0" });
    drawInto(pic, realm.spec, { shape: A.shapeFor(myPlayer ? civTypeOf(myPlayer) : "", ageRank()) });
    r.appendChild(pic);
    const words = el("div", { flexShrink: "1" });
    words.appendChild(el("div", { fontSize: "1.05rem", fontFamily: "TitleFont, serif" }, "Arms of the realm"));
    words.appendChild(el("div", { fontSize: "0.8rem", opacity: "0.8", marginTop: "0.2rem" }, `${realm.text}. Each age's capital adds its arms; three ages make the greater arms.`));
    r.appendChild(words);
    list.appendChild(r);
  }
  // Group by owner, yours first.
  const groups = new Map();
  for (const c of allCities()) {
    const rec = book.arms[spotOf(c)];
    if (!rec) continue;
    const owner = safe("owner", () => Players.get(c.owner), null);
    const g = c.owner === me() ? "_me" : owner ? civName(owner) : "Others";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ key: spotOf(c), city: c, rec, shape: A.shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank()) });
  }
  const order = [...groups.keys()].sort((a, b) => (a === "_me" ? -1 : b === "_me" ? 1 : a.localeCompare(b)));
  if (!order.length) list.appendChild(el("div", { opacity: "0.8" }, "No city bears arms yet. Arms are granted to cities (not towns); a new city receives them a few seconds after it appears."));
  for (const g of order) {
    list.appendChild(el("div", { fontSize: "1.05rem", fontFamily: "TitleFont, serif", margin: "0.4rem 0 0.5rem", borderBottom: "1px solid rgba(214,190,140,0.35)" }, g === "_me" ? "Your cities" : g));
    const row = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap" });
    for (const e of groups.get(g)) row.appendChild(card(e, isTown(e.city), g === "_me"));
    list.appendChild(row);
    if (g === "_me" && SETTINGS.commanders && Object.keys(book.cmd ?? {}).length) {
      list.appendChild(el("div", { fontSize: "1.05rem", fontFamily: "TitleFont, serif", margin: "0.4rem 0 0.5rem", borderBottom: "1px solid rgba(214,190,140,0.35)" }, "Your commanders"));
      const crow = el("div", { display: "flex", flexDirection: "row", flexWrap: "wrap" });
      for (const r of Object.values(book.cmd)) {
        const arms = cmdArms(r);
        if (!arms) continue;
        const cc = el("div", { width: "11.5rem", margin: "0 0.5rem 0.8rem 0", display: "flex", flexDirection: "column", alignItems: "center" });
        const pic = el("div", { width: "3.6rem", height: "4.3rem", display: "flex", marginBottom: "0.3rem" });
        drawInto(pic, arms, { shape: A.shapeFor(book.arms[r.c]?.o ?? "", ageRank()) });
        cc.appendChild(pic);
        cc.appendChild(el("div", { fontSize: "0.95rem", textAlign: "center", fontFamily: "TitleFont, serif" }, r.n || "A commander"));
        cc.appendChild(el("div", { fontSize: "0.72rem", textAlign: "center", opacity: "0.7" }, `Of ${r.of}: the city's arms with a label`));
        crow.appendChild(cc);
      }
      list.appendChild(crow);
    }
    if (g === "_me" && choosing) {
      const e = groups.get(g).find((x) => x.key === choosing);
      if (e) list.appendChild(designsFor(e));
    }
  }
}

// For Book of Ages' export (and its reader): your cities' arms and the realm's.
// A drawn shield for other mods to show (Named Regions' history card): the
// city's arms at x,y, or null for a town or a place without arms.
function badge(x, y, heightRem = 3) {
  const A = Ar();
  if (!A || !loaded) return null;
  const key = `${x},${y}`, rec = book.arms[key];
  if (!rec) return null;
  const city = allCities().find((c) => spotOf(c) === key);
  if (city && isTown(city)) return null;
  const owner = city ? safe("owner", () => Players.get(city.owner), null) : null;
  const spec = shown(rec);
  const b = el("div", { width: `${(heightRem * 100) / 120}rem`, minWidth: `${(heightRem * 100) / 120}rem`, height: `${heightRem * (spec.crown ? 1.28 : 1)}rem`,
    flexShrink: "0", marginRight: "0.6rem", display: "flex", pointerEvents: "auto" });
  drawInto(b, spec, { shape: A.shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank()) });
  if (city) b.setAttribute("data-tooltip-content", tooltipFor({ rec, city }));
  // Click for the arms large (and not whatever lies under them).
  b.style.cursor = "pointer";
  b.addEventListener("click", (ev) => { ev.stopPropagation?.(); ev.preventDefault?.(); viewArms(x, y); });
  return b;
}

// A shield drawn from a spec (Book of Ages' papers keep the spec of the arms
// they announce), the realm's arms, or a city's by its name.
function specBadge(spec, shape, heightRem = 2.5) {
  if (!Ar() || !spec) return null;
  const b = el("div", { width: `${(heightRem * 100) / 120}rem`, minWidth: `${(heightRem * 100) / 120}rem`, height: `${heightRem * (spec.crown ? 1.28 : 1)}rem`, flexShrink: "0", display: "flex" });
  drawInto(b, spec, { shape: shape ?? "heater" });
  return b;
}
function realmBadge(heightRem = 2) {
  const r = loaded ? safe("realm", realmArms, null) : null;
  if (!r) return null;
  return specBadge(r.spec, Ar().shapeFor(civTypeOf(Players.get(me())), ageRank()), heightRem);
}
function badgeByName(name, heightRem = 1.6) {
  if (!loaded || !Ar()) return null;
  const want = Ar().fold(name);
  const c = allCities().find((x) => Ar().fold(compose(x.name)) === want);
  return c ? badge(c.location.x, c.location.y, heightRem) : null;
}

// A notice when one of your cities is granted arms during play: the shield,
// what it shows and its blazon, for a few seconds (click to put it away).
let noticeEl = null, noticeTimer = null;
function showNotice(name, rec) {
  if (!SETTINGS.notices || !Ar()) return;
  if (noticeEl?.parentElement) noticeEl.parentElement.removeChild(noticeEl);
  clearTimeout(noticeTimer);
  const A = Ar(), s = shown(rec);
  noticeEl = el("div", { position: "fixed", left: "50%", top: "5.5rem", width: "30rem", marginLeft: "-15rem", zIndex: "100001",
    backgroundColor: "rgba(28,22,16,0.95)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.5rem", padding: "0.7rem 1rem",
    color: "#f3e6c8", pointerEvents: "auto", cursor: "pointer", fontFamily: "BodyFont, serif", display: "flex", flexDirection: "row", alignItems: "center" });
  const pic = specBadge(s, A.shapeFor(rec.o, ageRank()), 3.6);
  if (pic) { pic.style.marginRight = "0.9rem"; noticeEl.appendChild(pic); }
  const words = el("div", { flexShrink: "1" });
  words.appendChild(el("div", { fontSize: "1.1rem", fontFamily: "TitleFont, serif", color: "#ffe2a0" }, `Arms granted to ${name}`));
  words.appendChild(el("div", { fontSize: "0.85rem", marginTop: "0.2rem", lineHeight: "1.35" }, A.describe(s)));
  words.appendChild(el("div", { fontSize: "0.75rem", fontStyle: "italic", opacity: "0.75", marginTop: "0.15rem" }, `${A.blazon(s)}. ${rec.w ?? ""}`));
  noticeEl.appendChild(words);
  noticeEl.addEventListener("click", () => { if (noticeEl?.parentElement) noticeEl.parentElement.removeChild(noticeEl); noticeEl = null; });
  document.body.appendChild(noticeEl);
  noticeTimer = setTimeout(() => { if (noticeEl?.parentElement) noticeEl.parentElement.removeChild(noticeEl); noticeEl = null; }, 12000);
}

// The arms at x,y in words, for other mods (Named Regions' history card).
function describeAt(x, y) {
  const A = Ar();
  if (!A || !loaded) return null;
  const key = `${x},${y}`, rec = book.arms[key];
  if (!rec) return null;
  const city = allCities().find((c) => spotOf(c) === key);
  if (city && isTown(city)) return null;
  const s = shown(rec);
  return { plain: A.describe(s), blazon: A.blazon(s), why: rec.w ?? "", date: rec.d ?? null,
    motto: A.motto(s, { city: rec.a, name: rec.n, heroic: rec.h?.includes("heroic"), royal: rec.h?.includes("royal") }) };
}

// The arms large, to look at properly: a city's shield filling the middle of
// the screen, with what it shows, its blazon, why it was granted and its
// motto. Click anywhere (or press Escape) to put it away.
let bigEl = null;
function closeBig() {
  if (bigEl?.parentElement) bigEl.parentElement.removeChild(bigEl);
  bigEl = null;
}
function viewArms(x, y) {
  const A = Ar();
  if (!A || !loaded) return;
  const key = `${x},${y}`, rec = book.arms[key];
  if (!rec) return;
  const city = allCities().find((c) => spotOf(c) === key);
  const owner = city ? safe("owner", () => Players.get(city.owner), null) : null;
  const words = describeAt(x, y) ?? {};
  showBig(shown(rec), A.shapeFor(owner ? civTypeOf(owner) : rec.o, ageRank()), city ? compose(city.name) : rec.n ?? "", words);
}
function showBig(spec, shape, title, words = {}) {
  const A = Ar();
  if (!A || !spec) return;
  closeBig();
  bigEl = el("div", { position: "fixed", left: "0", top: "0", right: "0", bottom: "0", zIndex: "100003", backgroundColor: "rgba(10,8,6,0.78)",
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "auto", cursor: "pointer", fontFamily: "BodyFont, serif", color: "#f3e6c8" });
  bigEl.setAttribute("data-tg-arms-big", "1");   // (Named Regions' history card stays open beneath it)
  // A press here isn't a click on the map or a banner.
  for (const e of ["mousedown", "pointerdown"]) bigEl.addEventListener(e, (ev) => ev.stopPropagation?.());
  const h = 24, shieldH = spec.crown ? h * 1.28 : h;
  const pic = el("div", { width: `${(h * 100) / 120}rem`, height: `${shieldH}rem`, maxHeight: "58vh", display: "flex", flexShrink: "0" });
  drawInto(pic, spec, { shape });
  bigEl.appendChild(pic);
  const text = el("div", { width: "40rem", maxWidth: "80vw", textAlign: "center", marginTop: "1rem" });
  if (title) text.appendChild(el("div", { fontFamily: "TitleFont, serif", fontSize: "1.6rem", color: "#ffe2a0", letterSpacing: "0.06em" }, title));
  text.appendChild(el("div", { fontSize: "1rem", lineHeight: "1.45", marginTop: "0.35rem" }, words.plain ?? A.describe(spec)));
  text.appendChild(el("div", { fontSize: "0.9rem", fontStyle: "italic", opacity: "0.8", lineHeight: "1.4", marginTop: "0.3rem" }, words.blazon ?? A.blazon(spec)));
  const why = [words.why, words.date ? `granted ${words.date}` : null].filter(Boolean).join(", ");
  if (why) text.appendChild(el("div", { fontSize: "0.85rem", opacity: "0.75", marginTop: "0.3rem" }, `${why}.`));
  if (words.motto) text.appendChild(el("div", { fontSize: "1rem", fontStyle: "italic", color: "#e8d3a2", marginTop: "0.5rem" }, `“${words.motto}”`));
  text.appendChild(el("div", { fontSize: "0.75rem", opacity: "0.5", marginTop: "0.8rem" }, "Click anywhere to close"));
  bigEl.appendChild(text);
  bigEl.addEventListener("click", (ev) => { ev.stopPropagation?.(); closeBig(); });
  document.body.appendChild(bigEl);
}
safe("escape", () => document.addEventListener("keydown", (ev) => { if (bigEl && (ev.key === "Escape" || ev.keyCode === 27)) { closeBig(); ev.stopPropagation?.(); } }, true), null);

function exportArms() {
  const A = Ar();
  if (!A || !loaded) return null;
  const cities = [];
  for (const c of safe("my cities", () => Players.get(me())?.Cities?.getCities?.() ?? [], [])) {
    const rec = book.arms[spotOf(c)];
    if (!rec) continue;
    const s = shown(rec);
    cities.push({ name: compose(c.name), x: c.location.x, y: c.location.y, spec: s, shape: A.shapeFor(rec.o, ageRank()), blazon: A.blazon(s),
      why: rec.w, date: rec.d, town: isTown(c), motto: A.motto(s, { city: rec.a, name: rec.n, heroic: rec.h?.includes("heroic"), royal: rec.h?.includes("royal") }) });
  }
  const realm = realmArms();
  return { cities, realm: realm ? { ...realm, shape: A.shapeFor(civTypeOf(Players.get(me())), ageRank()) } : null };
}

// ------------------------------------------------------------------ Storage
function load() {
  if (!gameFingerprint() && loadTries++ < 15) { setTimeout(load, 1000); return; }   // map not ready yet
  const key = gameId();
  const rec = key ? safe("load", () => findGame("tg-heraldry", key,
    (r) => Object.entries(r?.arms ?? {}).map(([k, v]) => [k, v?.n]),
    (a, b) => ({ ...a, ...b, arms: { ...(a?.arms ?? {}), ...(b?.arms ?? {}) } })), null) : null;
  book = rec && typeof rec === "object" && rec.arms ? rec : { arms: {} };
  loaded = true;
  log(`Loaded arms for ${Object.keys(book.arms).length} settlement(s)`);
  poll();
}
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const key = gameId();
    if (!key || !loaded) return;
    book._tick = tickNow();
    if (putGame("tg-heraldry", key, book, KEEP_GAMES, "Civic Heraldry")) dirty = false;
  }, 2000);
}

// ------------------------------------------------------------------- Start
engine.whenReady.then(() => {
  offerSettings("heraldry", "Civic Heraldry", [
    { key: "banners", label: "Arms beside city names on their banners", type: "bool", get: () => SETTINGS.banners, set: (v) => { SETTINGS.banners = v; } },
    { key: "cityPanel", label: "Arms beside the name in the city's production panel", type: "bool", get: () => SETTINGS.cityPanel, set: (v) => { SETTINGS.cityPanel = v; } },
    { key: "commanders", label: "Commanders bear the arms of the city that raised them", type: "bool", get: () => SETTINGS.commanders, set: (v) => { SETTINGS.commanders = v; } },
    { key: "notices", label: "A notice when one of your cities is granted arms", type: "bool", get: () => SETTINGS.notices, set: (v) => { SETTINGS.notices = v; } },
    { key: "otherCivs", label: "Other civs' and city-states' cities bear arms too", type: "bool", get: () => SETTINGS.otherCivs, set: (v) => { SETTINGS.otherCivs = v; } },
    { key: "crowns", label: "Crowns above arms in the Modern Age (Armorial)", type: "bool", get: () => SETTINGS.crowns, set: (v) => { SETTINGS.crowns = v; } },
    { key: "badgeSize", label: "Size of banner arms", type: "number", min: 1, max: 3, step: 0.25, get: () => SETTINGS.badgeSize, set: (v) => { SETTINGS.badgeSize = v; } },
    { key: "debug", label: "Log to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]);
  offerHotkeys("heraldry", () => (SETTINGS.hotkey ? [{ keys: keyLabel(SETTINGS.hotkey), what: "Show the Armorial: every city's arms" }] : []));
  // arms.js can finish loading a moment after this file on a game's first
  // load, so it's only missing if it still isn't there a few seconds on.
  setTimeout(() => { if (!Ar()) log("arms.js isn't loaded: no arms can be drawn"); }, 5000);
  setTimeout(load, 1500);
  setInterval(() => safe("poll", poll, null), 3000);
  setInterval(() => { safe("banners", decorate, null); safe("city panel", decoratePanel, null); safe("commander panel", decorateUnitPanel, null); safe("flags", decorateFlags, null); }, 1000);
  safe("events", () => {
    engine.on("TurnBegin", () => safe("poll", poll, null));
    engine.on("CityAddedToMap", () => setTimeout(() => safe("poll", poll, null), 500));
  }, null);
  if (SETTINGS.hotkey) {
    const typingIn = (e) => [e.target, document.activeElement].some((x) => !!x && (x.tagName === "INPUT" || x.tagName === "TEXTAREA" || x.isContentEditable === true));
    const onKey = (e) => {
      if (e.__tgHeraldry) return;
      e.__tgHeraldry = true;
      if ((e.key === "Escape" || e.code === "Escape") && panel && panel.style.display !== "none") { toggleArmorial(false); return; }
      if (!e.ctrlKey || typingIn(e)) return;
      if (e.code === SETTINGS.hotkey || (e.key || "").toLowerCase() === SETTINGS.hotkey.slice(-1).toLowerCase()) toggleArmorial();
    };
    safe("hotkey", () => { window.addEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true); }, null);
  }
  globalThis.tgHeraldry = { armsOf: (x, y) => book.arms[`${x},${y}`] ?? null, badge, badgeByName, specBadge, realmBadge, describeAt, viewArms, showBig, toggleArmorial, exportArms, get book() { return book; } };
  log("Civic Heraldry ready");
});

})();
