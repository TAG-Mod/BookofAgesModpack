/**
 * Geographic Settlement Titles — Civ VII UI script
 *
 * When a settlement is founded, look at where it sits and give it a title in
 * its civ's language: "Port ___" on the coast, "Fort ___" near a rival,
 * "___ Ford" on a river, and so on. Yours are renamed in the game. Other
 * civs' are renamed too if the game allows it; if not, the title is shown on
 * their banner (the game's own screens then keep the plain name).
 *
 * Some of your new settlements are instead named for the land around them
 * ("Golden Hills", "Champs-Dorés"), in your civ's language.
 *
 * Runs after Colonial Settlement Names (if enabled), so it titles the
 * colonial name: "Nueva Sevilla" -> "Puerto Nueva Sevilla".
 *
 * Spots marked VERIFY depend on engine API details; every call is wrapped so
 * a wrong guess just skips that check and logs it.
 */

// Wrapped in its own scope so it can never clash with another mod's names.
(() => {

const LOG = "[GeoTitles]";
let DEBUG = true;             // set false once it works (also in the chronicle's Settings)

// ---------------------------------------------------------------- Settings
let TITLE_CHANCE = 0.6;        // chance a qualifying settlement gets a title (1 = always)
const FRONTIER_DISTANCE = 5;   // tiles to another civ's settlement to count as frontier
const MAX_NAME_LENGTH = 32;    // skip titles that would make the name longer than this
let FALLBACK_GROUP = null;     // e.g. "english" to title civs that have no language group
const ENABLED = {              // turn individual title types on/off
  fort: true, port: true, river: true, mountain: true, forest: true,
};
// Checked in this order; the first that applies wins.
const PRIORITY = ["fort", "port", "river", "mountain", "forest"];
let OTHER_CIVS = true;         // also title other civs' new settlements

// ------------------------------------------------------- Language templates
// {city} is replaced with the settlement's current name. An entry can be a
// list, ["{city} Ford", "{city} Crossing"], and one is picked at random.
// A missing entry means that language has no title for that geography.
const GROUPS = {
  english:    { port: ["Port {city}", "{city}mouth"],    fort: ["Fort {city}", "Castle {city}"], river: ["{city} Ford", "{city} Crossing"], mountain: ["Mount {city}"], forest: ["{city} Woods", "{city} Forest"]},
  spanish:    { port: "Puerto {city}",  fort: "Presidio {city}",  river: "{city} del Río",    mountain: "{city} de la Sierra", forest: "{city} del Monte" },
  french:     { port: "Port-{city}",    fort: "Fort-{city}",      river: "Pont-{city}",       mountain: "Mont-{city}",   forest: "{city}-la-Forêt" },
  german:     { port: "{city}hafen",    fort: "{city}burg",       river: "{city}furt",        mountain: "{city}berg",    forest: "{city}wald" },
  latin:      { port: "Portus {city}",  fort: "Castra {city}",    river: "Pons {city}",       mountain: "Mons {city}" },
  greek:      { port: "{city} Limen",   fort: "{city} Phrourion",                             mountain: "Akro-{city}" },
  arabic:     { port: "Marsa {city}",   fort: "Qal'at {city}",    river: "Jisr {city}",       mountain: "Jabal {city}" },
  persian:    { port: "Bandar-e {city}", fort: "Qal'eh-ye {city}", river: "Pol-e {city}",     mountain: "Kuh-e {city}" },
  turkish:    { port: "{city} İskelesi", fort: "{city} Hisarı",   river: "{city} Köprü",      mountain: "{city} Dağı" },
  russian:    { port: "Port {city}",    fort: "{city} Ostrog",    river: "Ust-{city}",        mountain: "Gorny {city}",  forest: "Lesnoy {city}" },
  chinese:    { port: "{city} Gang",    fort: "{city} Bao",       river: "{city} Kou",        mountain: "{city} Shan" },
  japanese:   { port: "{city}-minato",  fort: "{city}-jō",        river: "{city}-bashi",      mountain: "{city}-yama" },
  korean:     { port: "{city}-po",      fort: "{city}-seong",     river: "{city}-jin",        mountain: "{city}-san" },
  vietnamese: { port: "Cửa {city}",     fort: "Đồn {city}",       river: "Bến {city}",        mountain: "Núi {city}" },
  thai:       { port: "Tha {city}",     fort: "Pom {city}",       river: "Pak {city}",        mountain: "Doi {city}" },
  khmer:      { port: "Kampong {city}",                           river: "Kampong {city}",    mountain: "Phnom {city}" },
  malay:      { port: "Bandar {city}",  fort: "Kota {city}",      river: "Kuala {city}",      mountain: "Gunung {city}", forest: "Alas {city}" },
  indic:      { port: "{city} Bandar",  fort: "{city}garh",       river: "{city}ghat",        mountain: "{city}giri" },
  tamil:      { port: "{city}pattinam", fort: "{city}kottai",     river: "{city}thurai",      mountain: "{city}malai" },
  mongol:     {                                                    river: "{city} Gol",        mountain: "{city} Uul" },
  quechua:    {                         fort: "Pukara {city}",    river: "Chaka {city}" },
  norse:      { port: "{city}höfn",     fort: "{city}borg",       river: "{city}ós",          mountain: "{city}fell" },
  akkadian:   { port: "Kar-{city}",     fort: "Dur-{city}" },
  gaulish:    {                         fort: "{city}dunum",      river: "{city}ritum",       mountain: "{city}briga" },
};

// Civ -> language group. null = no titles (no convention I could verify).
// Keys marked VERIFY KEY are guesses at the CivilizationType string.
const CIV_GROUP = {
  CIVILIZATION_AKSUM: null,
  CIVILIZATION_ASSYRIA: "akkadian",          // VERIFY KEY
  CIVILIZATION_BABYLON: "akkadian",          // VERIFY KEY
  CIVILIZATION_CARTHAGE: null,               // VERIFY KEY
  CIVILIZATION_EGYPT: null,
  CIVILIZATION_GAULS: "gaulish",             // VERIFY KEY
  CIVILIZATION_GREECE: "greek",
  CIVILIZATION_HAN: "chinese",
  CIVILIZATION_KHMER: "khmer",
  CIVILIZATION_MAURYA: "indic",
  CIVILIZATION_MAYA: null,
  CIVILIZATION_MISSISSIPPIAN: null,
  CIVILIZATION_PERSIA: "persian",
  CIVILIZATION_ROME: "latin",
  CIVILIZATION_TONGA: null,                  // VERIFY KEY

  CIVILIZATION_ABBASID: "arabic",
  CIVILIZATION_BULGARIA: null,               // VERIFY KEY
  CIVILIZATION_CHOLA: "tamil",
  CIVILIZATION_DAI_VIET: "vietnamese",       // VERIFY KEY
  CIVILIZATION_ENGLAND: "english",           // VERIFY KEY
  CIVILIZATION_GORYEO: "korean",             // VERIFY KEY
  CIVILIZATION_HAWAII: null,
  CIVILIZATION_ICELAND: "norse",             // VERIFY KEY
  CIVILIZATION_INCA: "quechua",
  CIVILIZATION_MAJAPAHIT: "malay",
  CIVILIZATION_MING: "chinese",
  CIVILIZATION_MONGOLIA: "mongol",
  CIVILIZATION_NORMAN: "french",
  CIVILIZATION_PIRATE_REPUBLIC: "english",   // VERIFY KEY
  CIVILIZATION_SHAWNEE: null,
  CIVILIZATION_SILLA: "korean",              // VERIFY KEY
  CIVILIZATION_SONGHAI: null,
  CIVILIZATION_SPAIN: "spanish",

  CIVILIZATION_AMERICA: "english",
  CIVILIZATION_BUGANDA: null,
  CIVILIZATION_FRENCH_EMPIRE: "french",
  CIVILIZATION_GREAT_BRITAIN: "english",     // VERIFY KEY
  CIVILIZATION_JOSEON: "korean",             // VERIFY KEY
  CIVILIZATION_MEIJI: "japanese",
  CIVILIZATION_MEXICO: "spanish",
  CIVILIZATION_MUGHAL: "persian",
  CIVILIZATION_NEPAL: "indic",               // VERIFY KEY
  CIVILIZATION_OTTOMANS: "turkish",          // VERIFY KEY
  CIVILIZATION_PRUSSIA: "german",
  CIVILIZATION_QAJAR: "persian",             // VERIFY KEY
  CIVILIZATION_QING: "chinese",
  CIVILIZATION_RUSSIA: "russian",
  CIVILIZATION_SIAM: "thai",
};

// ---------------------------------------------------------------- Helpers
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

// Regexes matching every template, so we never title a settlement twice
// (e.g. on reload, or a name that already starts with "Port").
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// An entry's forms, whether it's one or a list.
const forms = (t) => (Array.isArray(t) ? t : t ? [t] : []);
const TEMPLATE_RES = Object.values(GROUPS)
  .flatMap((g) => Object.values(g).flatMap(forms))
  .map((t) => new RegExp("^" + escapeRe(t).replace("\\{city\\}", ".+") + "$"));
const alreadyTitled = (name) => TEMPLATE_RES.some((re) => re.test(name));

const titled = new Set();
const colonialNamed = new Set();   // settlements Colonial Names renamed: never named for their land

function civTypeOf(player) {
  return safe("civTypeOf", () => GameInfo.Civilizations.lookup(player.civilizationType)?.CivilizationType ?? null, null);
}

function terrainOf(x, y) {
  // VERIFY: GameplayMap.getTerrainType returns an index into GameInfo.Terrains.
  return safe("terrain", () => GameInfo.Terrains.lookup(GameplayMap.getTerrainType(x, y))?.TerrainType ?? "", "");
}

function featureOf(x, y) {
  return safe("feature", () => {
    const f = GameplayMap.getFeatureType(x, y);
    return f >= 0 ? (GameInfo.Features.lookup(f)?.FeatureType ?? "") : "";
  }, "");
}

// Hex distance on Civ's offset grid (odd rows shifted right). Used only if
// the engine's own distance call isn't available.
function hexDistance(x1, y1, x2, y2) {
  const toCube = (x, y) => { const q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
  const [a1, b1, c1] = toCube(x1, y1), [a2, b2, c2] = toCube(x2, y2);
  return Math.max(Math.abs(a1 - a2), Math.abs(b1 - b2), Math.abs(c1 - c2));
}

function distance(a, b) {
  // VERIFY: GameplayMap.getPlotDistance handles map wrap; the fallback doesn't.
  if (typeof GameplayMap.getPlotDistance === "function") {
    const d = safe("getPlotDistance", () => GameplayMap.getPlotDistance(a.x, a.y, b.x, b.y), null);
    if (typeof d === "number") return d;
  }
  return hexDistance(a.x, a.y, b.x, b.y);
}

function neighbours(loc) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = loc.x + dx, y = loc.y + dy;
      if (hexDistance(loc.x, loc.y, x, y) === 1) out.push({ x, y });
    }
  }
  return out;
}

// --------------------------------------------------------- Geography checks
const CHECKS = {
  fort(city) {
    const me = city.owner;
    return safe("frontier", () => Players.getAlive().some((p) =>
      p.id !== me && (p.Cities?.getCities() ?? []).some((c) => distance(c.location, city.location) <= FRONTIER_DISTANCE)
    ), false);
  },
  port(city) {
    // VERIFY: GameplayMap.isCoastalLand(x, y)
    return safe("coastal", () => !!GameplayMap.isCoastalLand(city.location.x, city.location.y), false);
  },
  river(city) {
    // VERIFY: GameplayMap.isRiver(x, y)
    return safe("river", () => !!GameplayMap.isRiver(city.location.x, city.location.y), false);
  },
  mountain(city) {
    // A real mountain next to it; standing on hills alone doesn't earn "Mount".
    return neighbours(city.location).some((n) => /MOUNTAIN/.test(terrainOf(n.x, n.y)));
  },
  forest(city) {
    const re = /FOREST|TAIGA|WOOD|JUNGLE/;
    const { x, y } = city.location;
    const around = neighbours(city.location).filter((n) => re.test(featureOf(n.x, n.y))).length;
    return re.test(featureOf(x, y)) || around >= 3;
  },
};

// ---------------------------------------------------------------- Renaming
function rename(cityID, name) {
  // Multiplayer: only the local player's own settlements (see isMultiplayer).
  if (isMultiplayer()) {
    let owner;
    try { owner = Cities.get(cityID)?.owner; } catch (e) { owner = undefined; }
    if (owner !== GameContext.localPlayerID) return false;
  }
  // VERIFY: argument key. Copy what the game's own rename dialog sends —
  // search modules/base-standard/ui for NAME_CITY. Same as Colonial Names.
  const args = { Name: name };
  const check = Game.CityCommands.canStart(cityID, CityCommandTypes.NAME_CITY, args, false);
  if (check && check.Success === false) {
    const was = safe("city", () => Locale.compose(Cities.get(cityID)?.name ?? "?"), "?");
    log(`The game won't let ${was} be renamed ${name}`, JSON.stringify(check));
    return false;
  }
  Game.CityCommands.sendRequest(cityID, CityCommandTypes.NAME_CITY, args);
  return true;
}

// ------------------------------------------------- Other civs' settlements
// Whether the game lets this UI rename another civ's settlement is found out
// by trying: the first attempt is checked a few seconds later. Shared with
// Colonial Names through globalThis.tgAiRename ("unknown", "works", "refused").
const aiRename = (globalThis.tgAiRename ??= { state: "unknown" });

// Titles shown on banners only, kept per game: "x,y" -> { orig, shown|null }.
// A null entry means "decided: no title", so a reload never re-rolls it.
let shownTitles = {};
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

function titlesKey() {
  return gameId();
}
let titlesLoaded = false, titlesTries = 0;
// Run fn once this game's titles are loaded (loading gives up waiting for the
// map after 15 seconds, so this always runs).
function afterTitlesLoaded(fn) {
  if (titlesLoaded) return safe("after load", fn, null);
  setTimeout(() => afterTitlesLoaded(fn), 500);
}
function loadTitles() {
  if (!gameFingerprint() && titlesTries++ < 15) { setTimeout(loadTitles, 1000); return; }   // map not ready yet
  titlesLoaded = true;
  const key = titlesKey();
  shownTitles = (key && safe("load", () => findGame("tg-titles", key,
    (rec) => Object.entries(rec ?? {}).filter(([k]) => /^\d+,\d+$/.test(k)).map(([k, v]) => [k, v?.shown || v?.orig]),
    (a, b) => ({ ...a, ...b })), null)) || {};
  // A new game on the same map (a restart) starts afresh.
  const nowTurn = safe("turn", () => Game.turn, 0);
  // (Only in the first age: each new age starts the turn count again.)
  const stored = shownTitles._tick ?? shownTitles._turn ?? 0;
  if (ageRank() === 0 && nowTurn <= 2 && stored < 1000 && stored > nowTurn + 3) { log("New game on the same map: starting afresh"); shownTitles = {}; }
  publishNames();
}
function saveTitles() {
  if (!titlesLoaded) return;
  const key = titlesKey();
  if (!key) return;
  shownTitles._turn = safe("turn", () => Game.turn, shownTitles._turn ?? 0);
  shownTitles._tick = tickNow();
  putGame("tg-titles", key, shownTitles, 10, "Geographic Titles");   // the 10 most recently played games
}
// Every settlement name on the game's own city lists (all civs, as shown), read
// once. Empty if the list can't be read, and then names are judged by their
// form alone, as before.
let stockNamesCache = null;
function stockCityNames() {
  if (stockNamesCache) return stockNamesCache;
  const set = new Set();
  safe("city name list", () => {
    for (const row of GameInfo.CityNames ?? []) {
      const loc = row?.CityName ?? row?.Name;
      if (!loc) continue;
      const n = Locale.compose(loc);
      if (n && n !== loc) set.add(n);
    }
  }, null);
  stockNamesCache = set;
  log(set.size ? `Read ${set.size} names from the game's city lists` : "Couldn't read the game's city lists; titled-looking names are judged by their form");
  return set;
}

// --------------------------------------------------------------- Honours
// Book of Ages honours a settlement of yours that holds out through a
// siege, or raises two wonders; where the language has a form for it, the
// honour can come with a name, offered on the chronicle's card: "Royal
// Leamington", "Ciudad Real", "Choisy-le-Roi", "Colonia Augusta", and for a
// siege held, "Heroica Veracruz" (as Mexico's cities are styled). Languages
// with no such form get the honour without a new name.
const HONOUR_FORMS = {
  royal: { english: "Royal {city}", spanish: "{city} Real", french: "{city}-le-Roi", german: "Königs {city}", latin: "{city} Augusta" },
  heroic: { spanish: "Heroica {city}", latin: "{city} Invicta" },
};
function ownCityNamed(name) {
  const p = safe("player", () => Players.get(GameContext.localPlayerID), null);
  return safe("cities", () => p.Cities.getCities(), []).find((c) => safe("name", () => Locale.compose(c.name), "") === name) ?? null;
}

// For Colonial Names: the name a settlement had before it was given a title
// (null if it wasn't), and whether a name looks like one of a civ's titles
// (for those titled before titles were remembered).
globalThis.tgTitles = {
  // A settlement whose new name is being offered (Civic Heraldry waits for it).
  naming(spot) { return (takenEl && currentOffer?.spot === spot) || takenQueue.some((o) => o.spot === spot); },
  original(name) {
    // An honoured name goes back to the name before it (and that one's own title, if any).
    for (const t of Object.values(shownTitles)) if (t?.honour && t.made === name && t.orig && t.orig !== name) return globalThis.tgTitles.original(t.orig) ?? t.orig;
    // A name taken on becoming a city (or on capture) is the real name, not a title.
    for (const t of Object.values(shownTitles)) if (t && !t.taken && !t.city && ((t.made === name && !t.land) || t.shown === name)) return t.orig ?? null;
    return null;
  },
  // A settlement of yours named for its land ("Golden Hills") or for a battle
  // fought where it stands: colonies aren't named after it.
  landscaped(name) {
    return Object.values(shownTitles).some((t) => t && (t.land || t.field) && t.made === name);
  },
  // The battle a settlement of yours was named for, if it was ("x,y").
  field(spot) {
    return shownTitles[`mine:${spot}`]?.field ?? null;
  },
  // The honoured name a settlement of yours would take, or null.
  honourName(name, kind) {
    const city = ownCityNamed(name);
    if (!city) return null;
    const civ = safe("civ", () => civTypeOf(Players.get(GameContext.localPlayerID)), null);
    const form = HONOUR_FORMS[kind]?.[CIV_GROUP[civ] ?? FALLBACK_GROUP ?? ""];
    if (!form) return null;
    const bare = form.replace("{city}", "").trim();
    if (bare && name.includes(bare)) return null;   // honoured already
    const made = form.replace("{city}", name);
    return made.length <= MAX_NAME_LENGTH + 8 ? made : null;
  },
  // Renames a settlement of yours to its honoured name; true if the game took it.
  bestow(name, made, kind) {
    const city = ownCityNamed(name);
    if (!city || !made || !rename(city.id, made)) return false;
    shownTitles[`honour:${city.location.x},${city.location.y}`] = { orig: name, made, honour: kind ?? true };
    saveTitles();
    log(`Honoured: ${name} -> ${made}`);
    return true;
  },
  looksTitled(name, civType) {
    const group = GROUPS[CIV_GROUP[civType] ?? FALLBACK_GROUP ?? ""];
    if (!group) return false;
    // A name on one of the game's own city lists is a town's real name, not a
    // title: Hamburg and Nagapattinam end like titles but were never given one.
    if (stockCityNames().has(name)) return false;
    return Object.values(group).flatMap(forms).some((t) => new RegExp("^" + escapeRe(t).replace("\\{city\\}", ".+") + "$").test(name));
  },
};
// For the other mods: original name -> name shown on the map.
let bannerMap = new Map();   // lower-case original name -> title shown on the banner
function publishNames() {
  const m = new Map();
  for (const t of Object.values(shownTitles)) if (t?.shown) m.set(t.orig, t.shown);
  globalThis.tgDisplayNames = m;
  bannerMap = new Map([...m].map(([orig, shown]) => [String(orig).toLowerCase(), shown]));
}

const plainText = (el) => {
  let t = "";
  for (const n of Array.from(el.childNodes ?? [])) if (n.nodeType === 3) t += n.textContent;
  return (t || el.textContent || "").trim();
};
function setText(el, text) {
  const node = Array.from(el.childNodes ?? []).find((n) => n.nodeType === 3);
  if (node) node.textContent = text; else el.textContent = text;
}
// Put the titles on the banners, again whenever the game redraws them.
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

// Banners: a title shown in place of the name (other civs' settlements, when
// the game won't rename them), and any name with a letter the banner's font
// can't draw made drawable (the game's own names too, such as "Hải Phòng").
function bannerFont(el) {
  try { return (typeof getComputedStyle === "function" ? getComputedStyle(el).fontFamily : "") || el.style.fontFamily || "BodyFont, serif"; }
  catch (e) { return "BodyFont, serif"; }
}
function decorateBanners() {
  const byName = bannerMap;   // rebuilt only when titles change (publishNames)
  const names = safe("banner names", () => Array.from(document.querySelectorAll(".city-banner__name")), []);
  for (const el of names) {
    const now = plainText(el);
    const shown = byName.get(now.toLowerCase()) ?? now;
    const drawn = GLYPH_TEST.test(shown) ? glyphSafe(shown, bannerFont(el)) : shown;
    if (drawn !== now) setText(el, drawn);
  }
}

function titleOnBanner(city, orig, newName) {
  shownTitles[`${city.location.x},${city.location.y}`] = { orig, shown: newName };
  saveTitles(); publishNames(); decorateBanners();
  log(`Titled on banner (${orig} -> ${newName})`);
}

function titleOtherCiv(city, orig, newName) {
  // In multiplayer, other players' settlements get their title on your banners only.
  if (isMultiplayer() || aiRename.state === "refused" || !rename(city.id, newName)) return titleOnBanner(city, orig, newName);
  if (aiRename.state === "works") { log(`Titled ${orig} -> ${newName}`); return; }
  // First attempt this session: see whether it took.
  setTimeout(() => {
    const now = safe("city", () => Locale.compose(Cities.get(city.id)?.name ?? ""), "");
    if (now === newName) { aiRename.state = "works"; log("Other civs' settlements can be renamed"); }
    else { aiRename.state = "refused"; log("Other civs' settlements can't be renamed; titles go on banners"); titleOnBanner(city, orig, newName); }
  }, 3000);
}

// Settlements that change hands (captured, or given up in a treaty) keep the
// name their founder gave them; you can rename one yourself whenever you
// like. The game announces such a settlement just as it does a new one, so
// the spots of all settlements are noted (when the game loads, each turn, and
// as each appears), and one appearing where a settlement already stood has
// changed hands rather than been founded.
const knownSpots = new Set();
const spotOwner = new Map();   // "x,y" -> player id
const freshness = new Map();   // city key -> true (founded here) / false (changed hands)
const spotOf = (city) => (city?.location ? `${city.location.x},${city.location.y}` : null);
function noteSpots() {
  const seen = new Set();
  const note = (p) => {
    if (!p || seen.has(p.id)) return;
    seen.add(p.id);
    for (const c of p.Cities?.getCities?.() ?? []) { const s = spotOf(c); if (s) { knownSpots.add(s); spotOwner.set(s, c.owner ?? p.id); } }
  };
  try { for (const p of Players.getAlive()) note(p); } catch (e) { /* below */ }
  // City-states and independents too, if they aren't among the living players.
  for (let id = 0; id < 64; id++) { try { note(Players.get(id)); } catch (e) { /* none there */ } }
}
// Called the moment the game announces a settlement, before anything else.
const arrivedFrom = new Map();   // city key -> who held its tile before (for settlements that changed hands)
function noteArrival(cityID, key) {
  try {
    const city = Cities.get(cityID);
    const s = spotOf(city);
    if (!s) return;
    freshness.set(key, !knownSpots.has(s));
    knownSpots.add(s);
    if (spotOwner.has(s)) arrivedFrom.set(key, spotOwner.get(s));
    spotOwner.set(s, city.owner);
  } catch (e) { /* unknown: treated as founded */ }
}
// Whether a settlement changed hands rather than being founded. (The game's
// own record of who founded it is used too, where it has one.)
function changedHands(city, key) {
  if (freshness.get(key) === false) return true;
  const first = city?.originalOwner;
  return typeof first === "number" && first >= 0 && first !== city.owner;
}

// ------------------------------------------------------- Landscape names
// Some of your new settlements are named for the land around them instead of
// taking the next name on the civ's list: a town among hills becomes "Golden
// Hills", one in open farmland "Champs-Dorés", in the civ's own language.
// A settlement named this way isn't given a title as well. Colonial
// settlements keep their colonial names, and your capital keeps its own.
// Battlefields. A settlement of yours founded on (or by) an old battlefield
// that took its name from the land, not from a settlement (Named Regions:
// "Battle of the Green Hills", "Bataille des Alpes"), can be named for the
// battle, as Waterloo, Marengo and Inkerman gave their names to towns: "Green
// Hills", "Les Alpes". English drops "the"; French and Spanish keep their
// article (Le Havre, La Rochelle). The chronicle remembers the battle.
let BATTLE_TOWN_CHANCE = 0.6;      // chance such a settlement is named for the battle (0 = off)
const BATTLE_TOWN_RADIUS = 2;      // how near the battlefield, in tiles
const BATTLE_TOWN_LANDS = new Set(["river", "hills", "forest", "range", "peak", "pass", "desert", "cape", "island"]);   // not seas or lakes
function nameForBattle(city, name, spot) {
  if (!(BATTLE_TOWN_CHANCE > 0)) return false;
  const { x, y } = city.location;
  const fields = safe("battlefields", () => globalThis.tgRegions?.labels?.() ?? [], [])
    .filter((l) => l.kind === "battle" && l.land && l.place && BATTLE_TOWN_LANDS.has(l.lk) && !l.retiredK && hexDistance(x, y, l.x, l.y) <= BATTLE_TOWN_RADIUS)
    .sort((a, b) => hexDistance(x, y, a.x, a.y) - hexDistance(x, y, b.x, b.y));
  if (!fields.length) return false;
  const field = fields[0];
  const newName = String(field.place).replace(/^The\s+/, "").trim();
  const taken = new Set();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) taken.add(safe("name", () => Locale.compose(c.name), ""));
  }
  for (const t of Object.values(shownTitles)) if (t?.made) taken.add(t.made);
  if (!newName || taken.has(newName) || newName.length > MAX_NAME_LENGTH) { log(`${name}: on the field of ${field.name}, but "${newName}" is taken`); return false; }
  if (Math.random() > BATTLE_TOWN_CHANCE) { log(`${name}: on the field of ${field.name}, skipped by BATTLE_TOWN_CHANCE`); return false; }
  if (!rename(city.id, newName)) return false;
  log(`Named for ${field.name}: ${name} -> ${newName}`);
  shownTitles[`mine:${spot}`] = { orig: name, made: newName, field: field.name };
  saveTitles();
  return true;
}

let LANDSCAPE_CHANCE = 0.35;        // chance a settlement with a strong landscape is named for it (0 = off)
const LANDSCAPE_RADIUS = 2;        // tiles around the settlement that are looked at
// The languages: the title language of the civ, or one given here for civs
// that have no titles.
const LANDSCAPE_GROUP = { CIVILIZATION_BULGARIA: "bulgarian", CIVILIZATION_HAWAII: "hawaiian", CIVILIZATION_MAYA: "maya" };
// Each kind of land and its names. A language with no names for a kind
// simply doesn't name settlements for that kind of land.
//   hills    many hills          highland  mountains close by
//   fields   open grass or plain (farmland)   forest  woods all round
//   marsh    marsh or mangrove   shore     mostly water
//   desert   sand and dry land   snow      tundra and snow
const LANDSCAPE = {
  english: {
    hills: ["Golden Hills", "Greenhill", "Fairhill", "Highdown", "Brackenhill"],
    highland: ["Highmoor", "Stonecrag", "Ravenscar", "Greyfell", "Eaglecliff"],
    fields: ["Goldenfields", "Wheatfield", "Broadfield", "Greenfield", "Fairmead", "Longacre"],
    forest: ["Greenwood", "Oakwood", "Ashwood", "Elmhurst", "Blackwood"],
    marsh: ["Fenwick", "Marshfield", "Reedham", "Fenton"],
    shore: ["Seaton", "Saltcoats", "Bayside", "Whitesands", "Sandwick"],
    desert: ["Red Rock", "Dry Creek", "Redsands", "Sandy Wells"],
    snow: ["Whitefell", "Frostmoor", "Snowhill", "Coldharbour"],
  },
  french: {
    hills: ["Côte-d'Or", "Les Coteaux", "Beaupuy", "Hautecôte", "Puy-Vert"],
    highland: ["Hautes-Roches", "Roche-Noire", "Montroc", "Pic-Blanc"],
    fields: ["Champs-Dorés", "Beauchamp", "Grandchamp", "Champfleury", "Belleplaine"],
    forest: ["Boisvert", "La Chênaie", "Bois-Joli", "Le Chesnay", "Hautbois"],
    marsh: ["Les Marais", "La Palud", "Mareuil", "Roselière"],
    shore: ["Sables-d'Or", "Bellegrève", "Les Sables-Blancs", "Rive-Belle"],
    desert: ["Terres-Rouges", "Puits-Secs", "Dunes-d'Or"],
    snow: ["Val-Blanc", "Froidmont", "Combe-Blanche"],
  },
  spanish: {
    hills: ["Lomas Doradas", "Las Colinas", "Lomas Verdes", "Altozano", "Cerro Hermoso"],
    highland: ["Peñas Altas", "Peñarroja", "Sierra Alta", "Peñablanca"],
    fields: ["Campos Dorados", "Campoverde", "Trigales", "Vegahermosa", "Llanos Verdes"],
    forest: ["Robledo", "Pinares", "Bosque Verde", "Alameda", "Encinares"],
    marsh: ["Las Marismas", "Juncal", "Laguna Verde", "Carrizal"],
    shore: ["Playa Blanca", "Arenas de Oro", "Bahía Hermosa", "Marina"],
    desert: ["Arenales", "Tierra Colorada", "Médanos", "Pozo Seco"],
    snow: ["Nevada", "Valle Nevado", "Peñas Blancas", "Sierra Fría"],
  },
  german: {
    hills: ["Goldberg", "Schönbühl", "Hügelheim", "Grünberg", "Rosenhügel"],
    highland: ["Hochfels", "Felsenheim", "Adlerstein", "Rabenfels"],
    fields: ["Grünfeld", "Breitenfeld", "Schönau", "Goldacker", "Weizenfeld"],
    forest: ["Eichwald", "Tannenwald", "Buchholz", "Grünwald", "Lindenhain"],
    marsh: ["Bruchhausen", "Ried", "Moordorf", "Schilfsee"],
    shore: ["Weißenstrand", "Seedorf", "Dünenhof", "Bernsteinküste"],
    desert: ["Rotsand", "Dürrenfeld", "Sandheim"],
    snow: ["Schneeberg", "Weißenstein", "Eisfeld"],
  },
  latin: {
    hills: ["Colles Aurei", "Collis Viridis", "Colles Amoeni"],
    highland: ["Saxa Rubra", "Saxum Album", "Iuga Alta"],
    fields: ["Campi Aurei", "Campus Laetus", "Arva Fertilia", "Campi Lati"],
    forest: ["Silva Nigra", "Silva Viridis", "Quercetum", "Nemus Altum"],
    marsh: ["Paludes", "Palus Viridis", "Harundinetum"],
    shore: ["Litus Aureum", "Arenae Albae", "Ora Maritima", "Sinus Amoenus"],
    desert: ["Harenae Rubrae", "Campi Sicci"],
    snow: ["Vallis Alba", "Nivalia"],
  },
  greek: {
    hills: ["Chrysolophos", "Kalolophos", "Leukolophos"],
    highland: ["Leukopetra", "Petra", "Hypsele"],
    fields: ["Chrysopedion", "Kalopedion", "Pedias"],
    forest: ["Drymos", "Hylai", "Peuke"],
    marsh: ["Helos", "Limnai", "Kalamos"],
    shore: ["Aigialos", "Akte", "Leuke Akte"],
    desert: ["Eremia", "Psammos"],
    snow: ["Chionia", "Leukas"],
  },
  arabic: {
    hills: ["Rawabi", "al-Tilal al-Dhahabiyya", "Tall al-Ward"],
    highland: ["al-Jabal al-Akhdar", "Ra's al-Jabal", "al-Sakhra"],
    fields: ["al-Marj", "al-Ghuta", "Marj al-Zuhur", "al-Sahl al-Akhdar"],
    forest: ["al-Ghaba", "Ghabat al-Arz", "Wadi al-Shajar"],
    marsh: ["al-Bata'ih", "al-Ahwar", "Bahr al-Qasab"],
    shore: ["al-Sahil", "Shati' al-Dhahab", "Ra's al-Bahr"],
    desert: ["al-Rimal", "al-Nafud", "Ramla"],
    snow: ["Jabal al-Thalj", "al-Bayda'"],
  },
  persian: {
    hills: ["Tappeh Zarrin", "Tappeh Sabz", "Sar-e Tappeh"],
    highland: ["Kuhestan", "Kuhsar", "Sang-e Sefid"],
    fields: ["Dasht-e Zarrin", "Marghzar", "Golzar", "Sabzevar"],
    forest: ["Chenaran", "Sarvestan", "Bisheh"],
    marsh: ["Neyzar", "Hamun"],
    shore: ["Darya Kenar", "Sahel-e Zarrin"],
    desert: ["Kavir", "Reygan", "Shenzar"],
    snow: ["Sepid Kuh", "Barfestan"],
  },
  turkish: {
    hills: ["Altıntepe", "Yeşiltepe", "Güzeltepe", "Kızıltepe"],
    highland: ["Karakaya", "Akkaya", "Sarıkaya"],
    fields: ["Altınova", "Yeşilova", "Bereketli", "Akova"],
    forest: ["Çamlıca", "Meşeli", "Ormanlı", "Kayınlı"],
    marsh: ["Sazlık", "Sazlıdere", "Bataklı"],
    shore: ["Altınkum", "Akkum", "Kumköy"],
    desert: ["Kızılkum", "Kumlu"],
    snow: ["Karlıova", "Akdağ"],
  },
  russian: {
    hills: ["Zolotye Kholmy", "Krasnaya Gorka", "Zelyonaya Gorka", "Kholmogory"],
    highland: ["Kamenka", "Skalistoye", "Kamennaya Gora"],
    fields: ["Zlatopolye", "Khlebnoye", "Polyany", "Shirokoye Pole"],
    forest: ["Dubrava", "Lesnoye", "Sosnovka", "Beryozovka", "Yelnya"],
    marsh: ["Bolotnoye", "Mokhovoye", "Kamyshi"],
    shore: ["Primorsk", "Beregovoye", "Peschanoye"],
    desert: ["Peski", "Sukhaya Balka"],
    snow: ["Snezhnoye", "Belogorsk", "Kholodnoye"],
  },
  chinese: {
    hills: ["Jinling", "Qingqiu", "Cuiling"],
    highland: ["Qingshan", "Baishi", "Gaoling"],
    fields: ["Jintian", "Fengtian", "Liangtian", "Pingyuan"],
    forest: ["Songlin", "Qinglin", "Zhulin"],
    marsh: ["Yunmeng", "Luzhou", "Daze"],
    shore: ["Haibin", "Jinsha", "Baisha"],
    desert: ["Huangsha", "Hanhai"],
    snow: ["Xueling", "Bingchuan"],
  },
  japanese: {
    hills: ["Midorigaoka", "Asahigaoka", "Yūhigaoka", "Hibarigaoka"],
    highland: ["Kuroiwa", "Takaiwa", "Iwakura"],
    fields: ["Inada", "Hirano", "Ōno", "Mizuho"],
    forest: ["Ōmori", "Matsubayashi", "Sugimori"],
    marsh: ["Ashihara", "Numata", "Ōnuma"],
    shore: ["Shirahama", "Takahama", "Nagahama"],
    desert: ["Sunahara"],
    snow: ["Yukiguni", "Shirayama"],
  },
  korean: {
    hills: ["Cheonggu", "Geumneung"],
    highland: ["Baegam", "Goryeong"],
    fields: ["Okcheon", "Pungjeon", "Gwangpyeong"],
    forest: ["Songnim", "Jungnim"],
    shore: ["Baeksa", "Haebyeon"],
    snow: ["Seorak"],
  },
  vietnamese: {
    hills: ["Đồi Vàng", "Đồi Xanh", "Gò Cao"],
    highland: ["Đá Trắng", "Đá Đen"],
    fields: ["Đồng Vàng", "Đồng Xanh", "Phú Điền"],
    forest: ["Rừng Xanh", "Rừng Thông", "Lâm Viên"],
    marsh: ["Đầm Sen", "Đồng Lau"],
    shore: ["Cát Trắng", "Bãi Vàng"],
  },
  thai: {
    hills: ["Noen Thong", "Noen Sung", "Khao Khiao"],
    highland: ["Pha Daeng", "Hin Khao"],
    fields: ["Thung Thong", "Na Di", "Thung Yai"],
    forest: ["Dong Yai", "Pa Son", "Pa Mai"],
    marsh: ["Nong Bua", "Nong Yai"],
    shore: ["Hat Sai Khao", "Hat Thong"],
  },
  khmer: {
    hills: ["Tuol Meas", "Phnom Khiev"],
    fields: ["Veal Meas", "Srae Thom"],
    forest: ["Prey Thom", "Prey Veng"],
    marsh: ["Trapeang Thom", "Boeung Chhouk"],
  },
  malay: {
    hills: ["Bukit Emas", "Bukit Hijau", "Bukit Tinggi"],
    highland: ["Batu Putih", "Batu Hitam"],
    fields: ["Padang Emas", "Sawah Luas", "Padang Hijau"],
    forest: ["Rimba Raya", "Hutan Jati"],
    marsh: ["Paya Besar", "Rawa Bening"],
    shore: ["Pasir Putih", "Pasir Panjang"],
  },
  indic: {
    hills: ["Kanakagiri", "Haritagiri", "Chandragiri"],
    highland: ["Shailapura"],
    fields: ["Swarnaprastha", "Shasyapura", "Annapura"],
    forest: ["Vanapura", "Aranyapura"],
    marsh: ["Kamalpur", "Padmapura"],
    shore: ["Sagarapura", "Velapura"],
    desert: ["Marusthali", "Marupura"],
    snow: ["Himapura", "Himagiri"],
  },
  tamil: {
    hills: ["Ponmalai", "Pachaimalai", "Kunnur"],
    highland: ["Karumalai", "Vellaipaarai"],
    fields: ["Ponvayal", "Vayalur"],
    forest: ["Kaattur", "Pachaikkadu"],
    marsh: ["Kulathur"],
    shore: ["Kadalur", "Manalur"],
  },
  mongol: {
    hills: ["Altan Tolgoi", "Nogoon Tolgoi", "Ulaan Tolgoi"],
    highland: ["Khar Khad", "Tsagaan Khad"],
    fields: ["Altan Tal", "Nogoon Tal", "Saikhan Tal"],
    forest: ["Khar Oi", "Nogoon Oi"],
    shore: ["Tsagaan Nuur", "Khukh Nuur"],
    desert: ["Altan Els", "Ulaan Els"],
    snow: ["Tsagaan Uul", "Tsast Uul"],
  },
  quechua: {
    hills: ["Qori Urqu", "Q'omer Urqu"],
    highland: ["Yana Qaqa", "Yuraq Qaqa"],
    fields: ["Qori Pampa", "Hatun Pampa", "Sara Pampa"],
    forest: ["Sach'a", "Hatun Sach'a"],
    marsh: ["Yana Qucha", "Hatun Qucha"],
    shore: ["Mamaqucha"],
    desert: ["Ch'aki Pampa", "Aqo Pampa"],
    snow: ["Rit'i Urqu", "Yuraq Rit'i"],
  },
  norse: {
    hills: ["Gullhóll", "Hólar", "Grænahlíð"],
    highland: ["Svartaberg", "Hvítaberg", "Hamrar"],
    fields: ["Akrar", "Vellir", "Breiðavellir"],
    forest: ["Skógar", "Mörk", "Birkihlíð"],
    marsh: ["Mýrar", "Flói"],
    shore: ["Sandvík", "Strönd", "Hvítanes"],
    desert: ["Sandar"],
    snow: ["Snæfell", "Fannafell"],
  },
  gaulish: {
    hills: ["Uindobriga", "Brigantion"],
    fields: ["Argentomagus", "Uindomagus"],
    forest: ["Caetobriga"],
    marsh: ["Lindon"],
    shore: ["Aremorica"],
  },
  bulgarian: {
    hills: ["Zlatna Mogila", "Bela Mogila"],
    highland: ["Kamenitsa", "Chervena Skala"],
    fields: ["Zlatno Pole", "Shiroko Pole", "Polyana"],
    forest: ["Dabrava", "Elovitsa", "Borovets"],
    marsh: ["Blatnitsa", "Trastenik"],
    shore: ["Zlatni Pyasatsi", "Byala", "Pomorie"],
  },
  hawaiian: {
    hills: ["Puʻu Nani", "Nā Puʻu"],
    highland: ["Mauna Uli"],
    fields: ["Kula", "Kula Nui", "Nā Loʻi"],
    forest: ["Nahele", "Waonahele"],
    marsh: ["Loko Nui"],
    shore: ["Kahakai", "One Kea"],
  },
  maya: {
    hills: ["Yax Witz", "Sak Witz", "K'an Witz"],
    fields: ["Noh Kol", "Yax Kol"],
    forest: ["Yax K'aax", "Noh K'aax"],
    marsh: ["Yaxha", "Sak Ha'"],
  },
};

function biomeOf(x, y) {
  // The same call Named Regions reads its deserts with.
  return safe("biome", () => GameInfo.Biomes.lookup(GameplayMap.getBiomeType(x, y))?.BiomeType ?? "", "");
}
function tilesWithin(loc, r) {
  const out = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r - 1; dx <= r + 1; dx++) {
      const x = loc.x + dx, y = loc.y + dy;
      if (y < 0) continue;
      if (hexDistance(loc.x, loc.y, x, y) <= r) out.push({ x, y });
    }
  }
  return out;
}
// What the land around a settlement mostly is, if anything stands out:
// { kind, strength } (strength 1 means just enough), or null.
function landscapeOf(loc) {
  const tiles = tilesWithin(loc, LANDSCAPE_RADIUS);
  const n = { land: 0, water: 0, hills: 0, highland: 0, fields: 0, forest: 0, marsh: 0, desert: 0, snow: 0 };
  for (const { x, y } of tiles) {
    const t = terrainOf(x, y);
    const isWater = /OCEAN|COAST|LAKE/.test(t) || !!safe("water", () => GameplayMap.isWater(x, y), false);
    if (isWater && !/RIVER/.test(t)) { n.water++; continue; }
    n.land++;
    const f = featureOf(x, y), b = biomeOf(x, y);
    if (/MOUNTAIN/.test(t)) { n.highland++; continue; }
    if (/HILL/.test(t)) n.hills++;
    if (/MARSH|MANGROVE|BOG|WETLAND/.test(f)) n.marsh++;
    else if (/FOREST|TAIGA|WOOD|JUNGLE|RAINFOREST/.test(f)) n.forest++;
    else if (/GRASS|PLAINS/.test(b) && !/HILL/.test(t)) n.fields++;
    if (/DESERT/.test(b)) n.desert++;
    if (/TUNDRA|SNOW/.test(b)) n.snow++;
  }
  const total = tiles.length;
  // How many of each it takes to stand out.
  const need = {
    hills: Math.max(5, 0.4 * n.land), highland: 4, fields: Math.max(8, 0.55 * n.land), forest: Math.max(6, 0.45 * n.land),
    marsh: 3, shore: Math.max(10, 0.55 * total), desert: Math.max(7, 0.5 * n.land), snow: Math.max(7, 0.5 * n.land),
  };
  const count = { ...n, shore: n.water };
  let best = null;
  for (const kind of Object.keys(need)) {
    const strength = count[kind] / need[kind];
    if (strength >= 1 && (!best || strength > best.strength)) best = { kind, strength };
  }
  return best;
}
// A name for that land no settlement has (or has had from this mod).
function landscapeName(group, kind) {
  const names = LANDSCAPE[group]?.[kind];
  if (!names?.length) return null;
  const taken = new Set();
  for (const t of Object.values(shownTitles)) if (t && typeof t === "object") { if (t.made) taken.add(t.made); if (t.shown) taken.add(t.shown); }
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) taken.add(safe("name", () => Locale.compose(c.name), ""));
  }
  const free = names.filter((nm) => !taken.has(nm) && nm.length <= MAX_NAME_LENGTH);
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function nameForLand(city, name, civ, groupName, spot) {
  if (!(LANDSCAPE_CHANCE > 0)) return false;
  const lang = LANDSCAPE_GROUP[civ] ?? groupName;
  if (!lang || !LANDSCAPE[lang]) return false;
  const land = safe("landscape", () => landscapeOf(city.location), null);
  if (!land || !LANDSCAPE[lang][land.kind]) return false;
  if (Math.random() > LANDSCAPE_CHANCE) { log(`${name}: ${land.kind} land, skipped by LANDSCAPE_CHANCE`); return false; }
  const newName = landscapeName(lang, land.kind);
  if (!newName) { log(`${name}: no ${land.kind} names left in ${lang}`); return false; }
  if (!rename(city.id, newName)) return false;
  log(`Named for its land (${land.kind}) ${name} -> ${newName}`);
  shownTitles[`mine:${spot}`] = { orig: name, made: newName, land: land.kind };
  saveTitles();
  return true;
}

// ------------------------------------------------- Settlements you take
// A settlement you capture (or are given) keeps its name, but you're offered
// one in your own civ's manner, which you can take or turn down. Where the
// old name has a form in your language, that's the one offered (London is
// Londinium to Rome, Qusqu is Cuzco to Spain, Byzantion is İstanbul to the
// Ottomans); failing that, the old name respelt the way your language would
// write it (Kashamarka -> Cajamarca, Warszawa -> Varshava, Berlin -> Berurin);
// failing that, a name from your civ's own list that sounds like it; and
// failing all of those, a name from your civ's list at random.
let OFFER_TAKEN = true;            // offer a new name for settlements you take
let CITY_NAME_CHANCE = 1;          // chance a town of yours that becomes a city is offered names from your civ's list (0 = never)
const OFFER_DELAY_MS = 8500;       // after Book of Ages has recorded the capture under the old name

// Extra languages for civs with no title group (forms in EXONYMS only).
const EXTRA_LANG = { CIVILIZATION_EGYPT: "egyptian", CIVILIZATION_CARTHAGE: "punic" };
const langOf = (civ) => (civ ? CIV_GROUP[civ] ?? LANDSCAPE_GROUP[civ] ?? EXTRA_LANG[civ] ?? null : null);

// One place per line: each language's form, then other spellings to match
// ("*"). Only forms that were really used; a language left out falls through
// to the rules below.
const EXONYMS_SRC = `
latin Roma|english Rome|french Rome|german Rom|spanish Roma|greek Rhome|turkish Roma|russian Rim|arabic Ruma|norse Rómaborg
latin Neapolis|greek Neapolis|english Naples|french Naples|german Neapel|spanish Nápoles|*Napoli
latin Mediolanum|english Milan|french Milan|german Mailand|spanish Milán|gaulish Mediolanon|*Milano
latin Venetiae|english Venice|french Venise|german Venedig|spanish Venecia|turkish Venedik|*Venezia
latin Florentia|english Florence|french Florence|german Florenz|spanish Florencia|*Firenze
latin Genua|english Genoa|french Gênes|german Genua|spanish Génova|*Genova
latin Augusta Taurinorum|english Turin|french Turin|german Turin|spanish Turín|*Torino
latin Syracusae|greek Syrakousai|english Syracuse|french Syracuse|german Syrakus|spanish Siracusa|arabic Saraqusa|*Siracusa
latin Panormus|greek Panormos|punic Ziz|arabic Balarm|english Palermo|*Palermo
latin Tarentum|greek Taras|english Taranto|french Tarente|*Taranto
latin Patavium|english Padua|french Padoue|german Padua|spanish Padua|*Padova
latin Brundisium|greek Brentesion|english Brindisi|french Brindes|*Brindisi
latin Cumae|greek Kyme|*Cuma
latin Antium|*Anzio
latin Londinium|english London|french Londres|spanish Londres|german London|greek Londinion|russian London|japanese Rondon|arabic Lundun|turkish Londra|chinese Lundun|persian Landan|korean Reondeon|norse Lundúnir
latin Eboracum|english York|norse Jórvík|*Eburacum|*Eoforwic
latin Deva|english Chester
latin Lindum|english Lincoln
latin Aquae Sulis|english Bath
latin Durovernum|english Canterbury
latin Camulodunum|english Colchester|gaulish Camulodunon
latin Venta Belgarum|english Winchester
english Edinburgh|french Édimbourg|spanish Edimburgo|german Edinburg|latin Edinburgum|*Dùn Èideann
english Dublin|norse Dyflinn|latin Eblana|spanish Dublín|*Baile Átha Cliath
latin Lutetia|english Paris|french Paris|spanish París|german Paris|russian Parizh|japanese Pari|arabic Baris|*Lutèce|*Lutetia Parisiorum
french Lyon|latin Lugdunum|gaulish Lugudunon|english Lyons
french Marseille|latin Massilia|greek Massalia|english Marseilles|spanish Marsella
french Bordeaux|latin Burdigala|spanish Burdeos
french Toulouse|latin Tolosa|spanish Tolosa
french Narbonne|latin Narbo Martius|spanish Narbona|*Narbo
french Nîmes|latin Nemausus|gaulish Nemausos
french Reims|latin Durocortorum|english Rheims
french Rouen|latin Rotomagus|norse Rúðuborg|spanish Ruan
french Nice|latin Nicaea Ligurum|greek Nikaia Ligurias
french Orléans|latin Aurelianum|english Orleans
french Strasbourg|latin Argentoratum|german Straßburg|spanish Estrasburgo
french Arles|latin Arelate
french Antibes|latin Antipolis|greek Antipolis
french Aix-en-Provence|latin Aquae Sextiae
german Köln|latin Colonia Agrippina|english Cologne|french Cologne|spanish Colonia
german Trier|latin Augusta Treverorum|french Trèves|spanish Tréveris
german Mainz|latin Mogontiacum|french Mayence|spanish Maguncia
german Aachen|latin Aquisgranum|french Aix-la-Chapelle|spanish Aquisgrán
german München|english Munich|french Munich|spanish Múnich|latin Monachium
german Nürnberg|english Nuremberg|french Nuremberg|spanish Núremberg|latin Norimberga
german Wien|latin Vindobona|english Vienna|french Vienne|spanish Viena|turkish Viyana|russian Vena
german Augsburg|latin Augusta Vindelicorum|french Augsbourg
german Regensburg|latin Castra Regina|french Ratisbonne|english Ratisbon
german Koblenz|latin Confluentes|french Coblence
german Berlin|spanish Berlín|latin Berolinum|japanese Berurin
german Hamburg|french Hambourg|spanish Hamburgo|latin Hammaburgum|russian Gamburg
german Königsberg|latin Regiomontium|russian Kyonigsberg
german Danzig|latin Gedanum|french Dantzig|*Gdańsk
german Breslau|latin Vratislavia|*Wrocław
german Stettin|latin Sedinum|*Szczecin
german Posen|latin Posnania|*Poznań
german Prag|english Prague|french Prague|spanish Praga|latin Praga|*Praha
german Krakau|english Cracow|french Cracovie|spanish Cracovia|latin Cracovia|*Kraków
german Warschau|english Warsaw|french Varsovie|spanish Varsovia|russian Varshava|latin Varsovia|*Warszawa
german Pressburg|latin Posonium|*Bratislava|*Pozsony
german Lüttich|french Liège|latin Leodium
german Antwerpen|english Antwerp|french Anvers|spanish Amberes
german Brüssel|english Brussels|french Bruxelles|spanish Bruselas
spanish Sevilla|latin Hispalis|arabic Ishbiliya|english Seville|french Séville
spanish Córdoba|latin Corduba|arabic Qurtuba|english Cordova|french Cordoue
spanish Toledo|latin Toletum|arabic Tulaytula|french Tolède
spanish Zaragoza|latin Caesaraugusta|arabic Saraqusta|english Saragossa|french Saragosse
spanish Cádiz|latin Gades|punic Gadir|greek Gadeira|arabic Qadis|english Cadiz
spanish Granada|arabic Gharnata|french Grenade
spanish Málaga|punic Malaka|latin Malaca|arabic Malaqa
spanish Mérida|latin Emerita Augusta|arabic Marida
spanish Tarragona|latin Tarraco
spanish Barcelona|latin Barcino|french Barcelone|arabic Barshaluna
spanish Valencia|latin Valentia|arabic Balansiya
spanish Lisboa|latin Olisipo|arabic al-Ushbuna|english Lisbon|french Lisbonne|german Lissabon
spanish Madrid|arabic Majrit|latin Matritum|japanese Madoriddo
spanish León|latin Legio
spanish Salamanca|latin Salmantica
spanish Pamplona|latin Pompaelo
spanish Astorga|latin Asturica Augusta
spanish Lugo|latin Lucus Augusti
spanish Braga|latin Bracara Augusta
spanish Oporto|latin Portus Cale|english Oporto|*Porto
spanish Badajoz|arabic Batalyaws
spanish Almería|arabic al-Mariyya
spanish Murcia|arabic Mursiya
spanish Ibiza|punic Ibshim|latin Ebusus|greek Ebusos|arabic Yabisa
greek Athenai|latin Athenae|english Athens|french Athènes|spanish Atenas|german Athen|turkish Atina|arabic Athina|russian Afiny|*Athína|*Athens
greek Korinthos|latin Corinthus|english Corinth|french Corinthe|german Korinth|spanish Corinto
greek Thebai|latin Thebae|english Thebes|french Thèbes|spanish Tebas|german Theben
greek Delphoi|latin Delphi|english Delphi|french Delphes|spanish Delfos
greek Mykenai|latin Mycenae|english Mycenae|french Mycènes|spanish Micenas
greek Sparte|latin Sparta|english Sparta|french Sparte|spanish Esparta|*Sparta
greek Rhodos|latin Rhodus|english Rhodes|french Rhodes|spanish Rodas|turkish Rodos|arabic Rudus
greek Ephesos|latin Ephesus|english Ephesus|french Éphèse|spanish Éfeso|turkish Efes
greek Miletos|latin Miletus|english Miletus|french Milet|spanish Mileto|turkish Balat
greek Halikarnassos|latin Halicarnassus|turkish Bodrum|english Halicarnassus
greek Pergamon|latin Pergamum|turkish Bergama|french Pergame|spanish Pérgamo
greek Smyrne|latin Smyrna|turkish İzmir|english Smyrna|french Smyrne|spanish Esmirna
greek Byzantion|latin Byzantium|english Byzantium|french Byzance|spanish Bizancio|german Byzanz|turkish İstanbul|norse Miklagarðr|bulgarian Tsarigrad|russian Tsargrad
greek Konstantinoupolis|latin Constantinopolis|turkish Konstantiniyye|english Constantinople|french Constantinople|spanish Constantinopla|german Konstantinopel|arabic al-Qustantiniyya|bulgarian Tsarigrad|russian Tsargrad|norse Miklagarðr|*Istanbul|*İstanbul
greek Nikaia|latin Nicaea|turkish İznik|english Nicaea|french Nicée
greek Ankyra|latin Ancyra|turkish Ankara|english Angora|french Ancyre
greek Ikonion|latin Iconium|turkish Konya|arabic Quniya
greek Trapezous|latin Trapezus|turkish Trabzon|english Trebizond|french Trébizonde
greek Prousa|latin Prusa|turkish Bursa|french Brousse
greek Hadrianoupolis|latin Hadrianopolis|turkish Edirne|english Adrianople|french Andrinople|bulgarian Odrin
greek Thessalonike|latin Thessalonica|turkish Selanik|bulgarian Solun|english Salonica|french Salonique|spanish Salónica|*Thessaloniki
greek Philippoupolis|latin Philippopolis|bulgarian Plovdiv|turkish Filibe|*Pulpudeva
greek Serdike|latin Serdica|bulgarian Sredets|turkish Sofya|*Sofia
greek Achris|latin Lychnidus|bulgarian Ohrid|turkish Ohri
greek Odessos|latin Odessus|bulgarian Varna
greek Dorostolon|latin Durostorum|bulgarian Drastar|turkish Silistre
greek Antiocheia|latin Antiochia|arabic Antakiya|turkish Antakya|english Antioch|french Antioche|spanish Antioquía|german Antiochien
greek Alexandreia|latin Alexandria|arabic al-Iskandariyya|english Alexandria|french Alexandrie|spanish Alejandría|turkish İskenderiye|egyptian Rakotis
greek Tyros|latin Tyrus|punic Sor|arabic Sur|english Tyre|french Tyr|spanish Tiro
greek Hierosolyma|latin Hierosolyma|arabic al-Quds|english Jerusalem|french Jérusalem|spanish Jerusalén|turkish Kudüs
greek Damaskos|latin Damascus|arabic Dimashq|english Damascus|french Damas|spanish Damasco|german Damaskus|turkish Şam
greek Palmyra|latin Palmyra|arabic Tadmur
greek Kyrene|latin Cyrene|english Cyrene|french Cyrène
greek Kallinikos|latin Callinicum|arabic al-Raqqa|*Raqqa
greek Beroia Syrias|arabic Halab|english Aleppo|french Alep|turkish Halep
arabic Baghdad|french Bagdad|spanish Bagdad|german Bagdad|turkish Bağdat
arabic al-Basra|english Basra|french Bassora|spanish Basora|*Basra
arabic al-Mawsil|english Mosul|turkish Musul|*Mosul
arabic al-Qahira|english Cairo|french Le Caire|spanish El Cairo|german Kairo|turkish Kahire|*Cairo
arabic Makka|english Mecca|french La Mecque|spanish La Meca|turkish Mekke|*Mecca
arabic al-Madina|english Medina|turkish Medine|*Medina
arabic Tanja|latin Tingis|english Tangier|french Tanger|spanish Tánger|*Tingi
arabic Tinbuktu|english Timbuktu|french Tombouctou|spanish Tombuctú|*Tumbutu
persian Esfahan|greek Aspadana|english Isfahan|french Ispahan|*Isfahan
persian Tabriz|french Tauris
persian Hamadan|greek Ekbatana|latin Ecbatana|*Hagmatana|*Hangmatana
persian Shush|greek Sousa|latin Susa|english Susa|*Shushan
persian Takht-e Jamshid|greek Persepolis|latin Persepolis|*Parsa|*Pārsa
persian Pasargad|greek Pasargadai|latin Pasargadae|*Pasargadae
greek Babylon|latin Babylon|akkadian Babili|persian Babirush|arabic Babil|english Babylon|french Babylone|spanish Babilonia|*Babirus
akkadian Ninua|greek Ninos|latin Ninus|english Nineveh|arabic Naynawa
persian Samarqand|greek Marakanda|latin Maracanda|english Samarkand|french Samarcande|spanish Samarcanda|turkish Semerkant|*Samarkand
persian Bukhara|french Boukhara|spanish Bujará|turkish Buhara
persian Balkh|greek Baktra|latin Bactra
persian Akbarabad|indic Agra|*Agra
persian Lahur|english Lahore|*Lahore
indic Takshashila|greek Taxila|latin Taxila|english Taxila
indic Anuradhapura|greek Anourogrammon|latin Anurogrammum
indic Pataliputra|greek Palibothra|latin Palibothra|english Patna
indic Ujjayini|greek Ozene|latin Ozene|english Ujjain
indic Varanasi|english Benares|french Bénarès|persian Banaras|*Kashi|*Banaras
indic Dilli|persian Shahjahanabad|english Delhi|*Delhi
indic Prayag|persian Ilahabad|english Allahabad
indic Mathura|greek Methora|latin Methora|english Muttra
indic Bharukaccha|greek Barygaza|latin Barygaza|english Broach
indic Kathmandu|french Katmandou|spanish Katmandú
tamil Thanjavur|english Tanjore|*Tanjavur
tamil Madurai|greek Modoura|english Madura
tamil Kanchipuram|english Conjeeveram|*Kanchi
tamil Nagapattinam|english Negapatam
tamil Thoothukudi|english Tuticorin
tamil Tiruchirappalli|english Trichinopoly
chinese Beijing|english Peking|french Pékin|spanish Pekín|german Peking|turkish Pekin|russian Pekin|japanese Pekin|korean Bukgyeong|mongol Khanbaliq|*Dadu|*Khanbaliq
chinese Nanjing|english Nanking|french Nankin|german Nanking|japanese Nankin|korean Namgyeong
chinese Guangzhou|english Canton|french Canton|spanish Cantón|german Kanton|arabic Khanfu
chinese Xiamen|english Amoy
chinese Hangzhou|english Hangchow|arabic Khansa|*Kinsay
chinese Quanzhou|arabic Zaytun|english Zayton
chinese Luoyang|english Loyang
chinese Chang'an|japanese Choan|korean Jangan|*Changan
japanese Tōkyō|spanish Tokio|german Tokio|chinese Dongjing|korean Donggyeong|*Tokyo|*Edo
japanese Kyōto|spanish Kioto|chinese Jingdu|korean Gyeongdo|*Kyoto|*Heian-kyō
japanese Ōsaka|chinese Daban|korean Daepan|*Osaka
japanese Nagasaki|chinese Changqi|korean Janggi
japanese Hiroshima|chinese Guangdao|korean Gwangdo
korean Hanseong|english Seoul|chinese Hancheng|japanese Keijō|french Séoul|spanish Seúl|*Seoul|*Hanyang
korean Gaegyeong|chinese Kaijing|*Kaesong|*Gaeseong
korean Gyeongju|chinese Qingzhou|japanese Keishū|*Seorabeol
korean Busan|japanese Fuzan|chinese Fushan
korean Pyeongyang|chinese Pingrang|japanese Heijō|*Pyongyang|*Wanggeom-seong
vietnamese Hà Nội|french Hanoï|chinese Henei|*Thăng Long|*Hanoi
vietnamese Huế|french Hué
vietnamese Sài Gòn|french Saïgon|english Saigon|chinese Xigong
thai Krung Thep|english Bangkok|*Bangkok
thai Ayutthaya|english Ayuthia
thai Chiang Mai|english Chiengmai
khmer Yasodharapura|english Angkor|*Angkor
malay Melaka|english Malacca|chinese Manlajia
malay Singapura|english Singapore|chinese Xinjiapo|*Temasek
mongol Kharkhorin|english Karakorum|chinese Helin|persian Qaraqorum|*Qaraqorum|*Karakorum
quechua Qusqu|spanish Cuzco|english Cuzco|*Cusco|*Qosqo
quechua Kashamarka|spanish Cajamarca
quechua Kitu|spanish Quito
quechua Wanuku|spanish Huánuco
quechua Wanuku Pampa|spanish Huánuco Pampa
quechua Willka Waman|spanish Vilcashuamán
quechua Antawaylla|spanish Andahuaylas
quechua Pachakamaq|spanish Pachacámac
quechua Tumipampa|spanish Tomebamba
quechua Hatun Xauxa|spanish Jauja|*Xauxa|*Shawsha
quechua Machu Pikchu|spanish Machu Picchu|english Machu Picchu
quechua Ullantaytampu|spanish Ollantaytambo|*Ollantaytampu
quechua Pumpu|spanish Bombón
maya Lakamha|spanish Palenque|english Palenque
maya Oxwitik|spanish Copán
maya Q'umarkaj|spanish Utatlán
spanish Ciudad de México|english Mexico City|french Mexico|*Tenochtitlan|*México-Tenochtitlan
english New York|spanish Nueva York
english Philadelphia|spanish Filadelfia|french Philadelphie
english New Orleans|french La Nouvelle-Orléans|spanish Nueva Orleans
english St. Louis|french Saint-Louis|spanish San Luis
russian Moskva|english Moscow|french Moscou|spanish Moscú|german Moskau|turkish Moskova|latin Moscovia|*Moscow
russian Sankt-Peterburg|english Saint Petersburg|french Saint-Pétersbourg|spanish San Petersburgo|german Sankt Petersburg|*Petrograd
russian Kiev|german Kiew|latin Kiovia|norse Kænugarðr|*Kyiv
russian Novgorod|norse Hólmgarðr|latin Novogardia|german Nowgorod|*Velikiy Novgorod
russian Arkhangelsk|english Archangel
norse Kaupmannahöfn|english Copenhagen|german Kopenhagen|french Copenhague|spanish Copenhague|*København
punic Qart Hadasht|latin Carthago|greek Karchedon|english Carthage|french Carthage|spanish Cartago|german Karthago|arabic Qartaj|turkish Kartaca|*Qart-hadasht|*Kart-Hadasht
punic Utiq|latin Utica|greek Ityke|english Utica
punic Lpqy|latin Leptis Magna|greek Leptis Megale|arabic Labda|*Lepcis
latin Hadrumetum|french Sousse
latin Hippo Regius|arabic Annaba|french Bône
punic Karaly|latin Caralis|*Cagliari|*Karalis
egyptian Men-nefer|greek Memphis|latin Memphis|english Memphis|arabic Manf|*Mennefer|*Inbu-hedj
egyptian Waset|greek Diospolis Megale|latin Diospolis Magna|arabic al-Uqsur|english Luxor
egyptian Iunu|greek Heliopolis|latin Heliopolis|arabic Ayn Shams|english Heliopolis|*Annu
egyptian Abdju|greek Abydos|latin Abydus|english Abydos
egyptian Swenett|greek Syene|latin Syene|arabic Aswan|english Aswan|*Swenet
egyptian Khmunu|greek Hermopolis|latin Hermopolis Magna|arabic al-Ashmunayn|*Khemenu|*Khmun
egyptian Djanet|greek Tanis|latin Tanis|arabic San al-Hagar
egyptian Zau|greek Sais|latin Sais|arabic Sa al-Hagar|*Sau
egyptian Per-Bastet|greek Boubastis|latin Bubastis
egyptian Akhetaten|arabic Amarna|english Amarna
egyptian Behdet|greek Apollonopolis Megale|latin Apollinopolis Magna|arabic Idfu|english Edfu
egyptian Nekhen|greek Hierakonpolis|latin Hieraconpolis
egyptian Nekheb|greek Eileithyiaspolis|arabic Elkab
`;

// Names compared without accents, case, spaces or punctuation.
const DEBURR = { "ß": "ss", "æ": "ae", "Æ": "Ae", "ø": "o", "Ø": "O", "đ": "d", "Đ": "D", "ð": "d", "Ð": "D", "þ": "th", "Þ": "Th", "ı": "i", "ł": "l", "Ł": "L", "œ": "oe", "ʻ": "'", "ʼ": "'", "’": "'", "‘": "'" };
function deburr(s) {
  let t = String(s ?? "");
  try { t = t.normalize("NFD").replace(/[̀-ͯ]/g, ""); } catch (e) { /* engine without normalize: only the table below */ }
  return t.replace(/[ßæÆøØđĐðÐþÞıłŁœʻʼ’‘]/g, (c) => DEBURR[c] ?? c);
}
const fold = (s) => deburr(s).toLowerCase().replace(/[^a-z0-9]/g, "");

let exonymIndex = null;   // folded name -> [place, ...]
function exonyms() {
  if (exonymIndex) return exonymIndex;
  exonymIndex = new Map();
  for (const line of EXONYMS_SRC.split("\n")) {
    if (!line.trim()) continue;
    const place = {};
    const names = [];
    for (const part of line.split("|")) {
      const m = /^(\*|[a-z]+)\s*(.+)$/.exec(part.trim());
      if (!m) continue;
      if (m[1] !== "*" && !(m[1] in place)) place[m[1]] = m[2].trim();
      names.push(m[2].trim());
    }
    for (const n of names) {
      const k = fold(n);
      if (!exonymIndex.has(k)) exonymIndex.set(k, []);
      exonymIndex.get(k).push(place);
    }
  }
  return exonymIndex;
}
// The form of a place's name in a language, if it has one.
function exonymFor(name, lang, fromLang) {
  const places = exonyms().get(fold(name));
  if (!places || !lang) return null;
  // A name shared by two places (Sparta): the one in the old owner's language first.
  const ordered = fromLang ? [...places.filter((p) => fold(p[fromLang] ?? "") === fold(name)), ...places] : places;
  for (const p of ordered) if (p[lang] && fold(p[lang]) !== fold(name)) return p[lang];
  return null;
}

// --------------------------------------- Respelling, by the new owner's language
// Each takes one word (in lower case, accents kept where the rule wants
// them), whether it's the last word, and the old owner's language.
const NATIVE_AMERICAN = new Set(["quechua", "maya", "hawaiian"]);
const EUROPEAN = new Set(["english", "spanish", "french", "german", "latin", "greek", "norse", "russian", "gaulish", "bulgarian", "turkish"]);
const VOWEL = /[aeiouy]/;
const sub = (w, pairs) => pairs.reduce((s, [a, b]) => s.replace(a, b), w);
const RESPELL = {
  latin(w, last) {
    w = sub(deburr(w), [[/sch|sh/g, "s"], [/tch/g, "c"], [/kh/g, "ch"], [/zh/g, "z"], [/dj|dzh/g, "d"], [/j/g, "i"],
      [/w/g, "v"], [/ck|k/g, "c"], [/q(?!u[aeio])/g, "c"], [/([aeiou])y/g, "$1i"], [/y([aeiou])/g, "i$1"], [/ou/g, "u"]]);
    if (!last || w.length < 3) return w;
    if (/(a|ia|um|us|ae|is|es|ix|ex|on)$/.test(w)) return w;
    if (/[ou]$/.test(w)) return w.slice(0, -1) + "um";
    if (/e$/.test(w)) return w.slice(0, -1) + "ia";
    if (/i$/.test(w)) return w + "a";
    if (/n$/.test(w)) return w + "ium";
    if (/[bcdfglmprtv]$/.test(w)) return w + "um";
    return w;
  },
  greek(w, last) {
    w = sub(deburr(w), [[/sch|sh/g, "s"], [/tch|ch/g, "ch"], [/kh/g, "ch"], [/qu(?=[aeio])/g, "kou"], [/q/g, "k"],
      [/c(?!h)/g, "k"], [/j/g, "i"], [/w/g, "ou"], [/v/g, "b"], [/f/g, "ph"], [/(^|[^o])u/g, "$1ou"]]);
    if (!last || w.length < 3) return w;
    if (/(a|e|os|on|is|ai|oi|polis|ia)$/.test(w)) return w;
    if (/ou$/.test(w)) return w.slice(0, -2) + "on";
    if (/o$/.test(w)) return w + "n";
    if (/i$/.test(w)) return w + "a";
    if (/n$/.test(w)) return w + "ion";
    if (/[bdgklmprtx]$/.test(w)) return w + "on";
    return w;
  },
  spanish(w, last, from) {
    const native = NATIVE_AMERICAN.has(from) || !from;
    w = w.replace(/ñ/g, "\u0001");
    w = sub(deburr(w), [
      [/w(?=[aeiouy])/g, native ? "hu" : "v"], [/w/g, "u"],
      [/sh/g, native ? "j" : "sh"], [/x/g, native ? "j" : "x"],
      [/th/g, "t"], [/ph/g, "f"], [/ck/g, "c"],
      [/k(?=[ei])/g, "qu"], [/k/g, "c"], [/q(?!u[ei])/g, "c"],
      [/([^aeiou])y(?=[^aeiou]|$)/g, "$1i"],
      [/([bdfgkmpstvz])\1/g, "$1"]]);
    if (native && last && /[^aeiou]u$/.test(w) && w.length > 3) w = w.slice(0, -1) + "o";
    return w.replace(/\u0001/g, "ñ");
  },
  french(w, last, from) {
    const european = EUROPEAN.has(from);
    w = deburr(w);
    if (european) {
      w = sub(w, [[/k/g, "c"], [/ai$/, "es"], [/ae$/, "es"], [/ia$/, "ie"], [/(?:os|us|um|ium)$/, last ? "e" : "$&"]]);
      return w;
    }
    return sub(w, [[/sh/g, "ch"], [/(^|[^s])ch/g, "$1tch"], [/j/g, "dj"], [/w/g, "ou"], [/(^|[^oq])u/g, "$1ou"], [/ia$/, "ie"]]);
  },
  german(w, last, from) {
    w = deburr(w);
    const european = EUROPEAN.has(from);
    w = sub(w, [[/sh/g, "sch"], ...(european ? [] : [[/(^|[^s])ch/g, "$1tsch"], [/j/g, "dsch"]]),
      [/y(?=[aeiou])/g, "j"], [/c(?=[ei])/g, "z"], [/ck/g, "k"], [/c(?!h)/g, "k"], [/q(?!u)/g, "k"], [/v/g, "w"]]);
    if (last && european) w = sub(w, [[/ia$/, "ien"], [/ai$/, "en"], [/nen$/, "n"], [/thos$/, "th"]]);
    return w;
  },
  english(w, last, from) {
    w = deburr(w);
    if (from === "greek" || from === "latin") w = sub(w, [[/k/g, "c"], ...(last ? [[/os$/, "us"], [/ai$/, "ae"]] : [])]);
    return w;
  },
  russian(w) {
    return sub(deburr(w.replace(/sz/g, "sh").replace(/cz/g, "ch").replace(/rz/g, "zh")), [
      [/^h(?=[aeiou])/, "g"], [/sch/g, "sh"], [/w/g, "v"], [/th/g, "t"], [/ph/g, "f"], [/x/g, "ks"], [/q(u)?/g, "k"],
      [/c(?=[eiy])/g, "ts"], [/ck/g, "k"], [/c(?!h)/g, "k"], [/([bdfgkmprstvz])\1/g, "$1"]]);
  },
  turkish(w, last) {
    w = w.replace(/[üöçşğı]/g, (c) => ({ "ü": "\u0001", "ö": "\u0002", "ç": "\u0003", "ş": "\u0004", "ğ": "\u0005", "ı": "\u0006" })[c]);
    w = sub(deburr(w), [[/sch|sh/g, "ş"], [/tch|ch/g, "ç"], [/j/g, "c"], [/w/g, "v"], [/qu/g, "k"], [/q/g, "k"], [/x/g, "ks"],
      [/th/g, "t"], [/ph/g, "f"], [/ck/g, "k"], [/c(?=[eiy])/g, "s"], [/c/g, "k"], [/ou/g, "u"], [/ae/g, "e"], [/y(?=[^aeiou]|$)/g, "i"]]);
    if (last && w.length > 5) w = w.replace(/(os|us|on|um)$/, "");
    w = w.replace(/^s(?=[ptkm])/, "is");
    return w.replace(/[\u0001-\u0006]/g, (c) => "üöçşğı"["\u0001\u0002\u0003\u0004\u0005\u0006".indexOf(c)]);
  },
  japanese(w) {
    w = sub(deburr(w), [[/th/g, "s"], [/ph/g, "f"], [/ck/g, "kk"], [/c(?=[eiy])/g, "s"], [/c(?!h)/g, "k"], [/qu?/g, "k"], [/x/g, "ks"],
      [/kh/g, "h"], [/zh|dj|dzh/g, "j"], [/l/g, "r"], [/v/g, "b"], [/([rmnsh])\1/g, "$1"], [/y(?![aeiou])/g, "i"]]);
    let out = "";
    for (let i = 0; i < w.length;) {
      const ch = w[i];
      if (/[aeiou]/.test(ch)) { out += ch; i++; continue; }
      if (!/[a-z]/.test(ch)) { out += ch; i++; continue; }
      const two = w.slice(i, i + 2);
      const cons = ["sh", "ch", "ts"].includes(two) ? two : ch;
      i += cons.length;
      const next = w[i];
      if (next && /[aeiou]/.test(next)) {
        if (cons === "w" && next !== "a") { out += "u"; continue; }
        if (cons === "s" && next === "i") { out += "sh"; continue; }
        if (cons === "t" && next === "i") { out += "ch"; continue; }
        if (cons === "t" && next === "u") { out += "ts"; continue; }
        if (cons === "h" && next === "u") { out += "f"; continue; }
        if (cons === "z" && next === "i") { out += "j"; continue; }
        out += cons; continue;
      }
      if (cons === "n") { out += "n"; continue; }
      if (next === cons && /[kpt]/.test(cons)) { out += cons; continue; }   // a doubled stop, held
      if (cons === "y") { out += "i"; continue; }
      out += cons + (cons === "t" || cons === "d" ? "o" : cons === "ch" || cons === "j" ? "i" : "u");
    }
    return out;
  },
};
// The old name as the new owner's language would write it, or null if it
// would write it the same.
function respell(name, lang, fromLang) {
  const rule = RESPELL[lang];
  if (!rule || !name) return null;
  const words = String(name).split(/(\s+|-)/);
  const lastIdx = words.map((w, i) => (/[^\s-]/.test(w) ? i : -1)).filter((i) => i >= 0).pop();
  const out = words.map((w, i) => {
    if (!/[^\s-]/.test(w)) return w;
    if (/^(de|del|la|le|el|al|of|the|da|di)$/i.test(w) && i !== lastIdx) return w.toLowerCase();
    const cap = w[0] !== w[0].toLowerCase();
    let r = safe("respell", () => rule(w.toLowerCase(), i === lastIdx, fromLang), w.toLowerCase());
    if (cap && r) r = (r[0] === "i" && lang === "turkish" ? "İ" : r[0].toUpperCase()) + r.slice(1);
    return r;
  }).join("");
  if (!out || fold(out) === fold(name)) return null;
  if (out.length > MAX_NAME_LENGTH) return null;
  return out;
}

// ----------------------------------------------- Your civ's own names
function civCityNames(civ) {
  const out = [];
  safe("civ city names", () => {
    for (const row of GameInfo.CityNames ?? []) {
      // VERIFY: the column naming the civ (CivilizationType in Civ VI and VII).
      if ((row?.CivilizationType ?? row?.Civilization) !== civ) continue;
      const n = Locale.compose(row.CityName ?? row.Name);
      if (n && n !== row.CityName && !out.includes(n)) out.push(n);
    }
  }, null);
  return out;
}
function namesInUse() {
  const taken = new Set();
  for (const t of Object.values(shownTitles)) if (t && typeof t === "object") { if (t.made) taken.add(fold(t.made)); if (t.shown) taken.add(fold(t.shown)); }
  for (let id = 0; id < 64; id++) {
    const p = safe("player", () => Players.get(id), null);
    for (const c of safe("cities", () => p?.Cities?.getCities?.() ?? [], [])) taken.add(fold(safe("name", () => Locale.compose(c.name), "")));
  }
  return taken;
}
function editDistance(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}
// A name on your civ's list close to the old one (Napoli and Neapolis).
function soundsLike(name, list, taken) {
  const a = fold(name);
  if (a.length < 4) return null;
  let best = null, bestScore = 0.6;
  for (const n of list) {
    const b = fold(n);
    if (taken.has(b) || b === a) continue;
    const score = 1 - editDistance(a, b) / Math.max(a.length, b.length);
    if (score >= bestScore) { best = n; bestScore = score; }
  }
  return best;
}

// A name in a title's frame is offered without the title ("Puerto Cádiz" is
// Cádiz): from this mod's own record where it titled the place, otherwise
// only for titles that stand as a separate word ("Puerto ___", "Port-___"),
// never fused ones, since Hamburg was never "Ham" with a "-burg".
function untitled(name) {
  for (const t of Object.values(shownTitles)) if (t && t.orig && (t.made === name || t.shown === name) && !t.taken) return t.orig;
  if (stockCityNames().has(name)) return name;
  for (const g of Object.values(GROUPS)) {
    for (const t of Object.values(g).flatMap(forms)) {
      if (!/[\s-]\{city\}|\{city\}[\s-]/.test(t)) continue;
      const m = new RegExp("^" + escapeRe(t).replace("\\{city\\}", "(.+)") + "$").exec(name);
      if (m && m[1].length >= 3) return m[1];
    }
  }
  return name;
}

// What to offer for a settlement taken from fromLang by a civ: the name, and
// how it was arrived at ("form", "spelling", "list"); null if nothing fits.
function nameForTaken(name, civ, fromLang) {
  const lang = langOf(civ);
  const base = untitled(name);
  const taken = namesInUse();
  const free = (n) => n && !taken.has(fold(n)) && n.length <= MAX_NAME_LENGTH;
  const form = exonymFor(base, lang, fromLang);
  if (free(form)) return { name: form, how: "form" };
  if (fromLang && fromLang === lang) return null;   // already in your language
  const list = civCityNames(civ);
  if (list.some((n) => fold(n) === fold(base))) return null;   // already one of your civ's names
  const spelt = respell(base, lang, fromLang);
  if (free(spelt)) return { name: spelt, how: "spelling" };
  const like = soundsLike(base, list, taken);
  if (like) return { name: like, how: "like" };
  const pick = randomListName(civ, taken);
  return pick ? { name: pick, how: "list" } : null;
}
function randomListName(civ, taken = namesInUse(), skip = []) {
  const free = civCityNames(civ).filter((n) => !taken.has(fold(n)) && !skip.includes(n) && n.length <= MAX_NAME_LENGTH);
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

// ------------------------------------------- A town becomes a city
// When one of your towns is made a city, it's offered names from your civ's
// own list (in the game's order, so the best known first: Kyoto, Osaka...),
// unused anywhere in the game; or it keeps its name. Seen by watching your
// settlements: a town that's a city on the next look.
const wasTown = new Map();   // your settlement's spot -> was it a town when last seen
let townWatchReady = false;
function cityNameOffers(civ, skip = []) {
  const taken = namesInUse();
  return civCityNames(civ).filter((n) => !taken.has(fold(n)) && !skip.includes(n) && n.length <= MAX_NAME_LENGTH).slice(0, 3);
}
function watchTowns() {
  const me = GameContext.localPlayerID;
  const mine = safe("my cities", () => Players.get(me)?.Cities?.getCities?.() ?? [], []);
  for (const c of mine) {
    const spot = spotOf(c), town = c.isTown === true;
    const before = wasTown.get(spot);
    wasTown.set(spot, town);
    if (!townWatchReady || before !== true || town) continue;
    // A town just became a city.
    if (!(CITY_NAME_CHANCE > 0) || Math.random() >= CITY_NAME_CHANCE) continue;
    const name = safe("name", () => Locale.compose(c.name), "");
    const civ = civTypeOf(Players.get(me));
    const offers = cityNameOffers(civ, [name]);
    if (!offers.length) { log(`${name} became a city; no names left on the list to offer`); continue; }
    log(`${name} became a city; offering ${offers.join(", ")}`);
    takenQueue.push({ kind: "city", id: c.id, spot, name, civ, offers, tried: [name] });
    if (!takenEl) setTimeout(() => safe("city card", showTakenCard, null), 1500);
  }
  townWatchReady = true;
}

// ------------------------------------------------ The offer, on a card
// Who held each settlement's tile before, so the old name's language is known.
const takenQueue = [];
let takenEl = null;
function civAdjective(civ) {
  return safe("adjective", () => {
    const row = GameInfo.Civilizations.lookup(civ);
    const a = row?.Adjective ? Locale.compose(row.Adjective) : "";
    return a && a !== row.Adjective ? a : "";
  }, "");
}
function offerTaken(city, name, fromOwner) {
  if (!OFFER_TAKEN) return;
  const me = GameContext.localPlayerID;
  if (city.originalOwner === me) { log(`${name} came back to us; it keeps its name`); return; }
  const civ = civTypeOf(Players.get(me));
  const fromCiv = typeof fromOwner === "number" && fromOwner >= 0 ? civTypeOf(Players.get(fromOwner)) : null;
  const fromLang = langOf(fromCiv);
  const pick = safe("name for taken", () => nameForTaken(name, civ, fromLang), null);
  if (!pick) { log(`${name}: no new name to offer`); return; }
  log(`${name}: offering ${pick.name} (${pick.how})`);
  takenQueue.push({ id: city.id, spot: spotOf(city), name, civ, offer: pick.name, how: pick.how, tried: [pick.name] });
  if (!takenEl) setTimeout(() => safe("taken card", showTakenCard, null), OFFER_DELAY_MS);
}
let currentOffer = null;
function showTakenCard() {
  if (takenEl) return;
  const o = takenQueue.shift();
  currentOffer = o ?? null;
  if (!o) return;
  // Still yours, and still called what it was when you took it.
  const city = safe("city", () => Cities.get(o.id), null);
  if (!city || city.owner !== GameContext.localPlayerID || safe("name", () => Locale.compose(city.name), "") !== o.name) return showTakenCard();
  drawTakenCard(o, null);
}
// The card is drawn whole each time (a new name, or a refusal), with every
// line's text set as it's made: the game's interface doesn't always redraw
// text changed afterwards. Laid out like Colonial Names' charter: a framed
// card with each choice a block of its own, picked by mouse, keyboard
// (arrows or 1-3, Enter; Esc keeps the name) or controller (bumpers, A; B
// keeps the name).
let takenInput = null;
function drawTakenCard(o, note) {
  closeTakenCard(false);
  const ink = "#2a1c0c", paper = "rgba(236,222,188,0.98)";
  const div = (style, text) => {
    const d = document.createElement("div");
    Object.assign(d.style, style);
    if (text !== undefined) d.textContent = glyphSafe(text, style?.fontFamily);
    return d;
  };
  const card = div({ position: "fixed", left: "50%", top: "12%", width: "30rem", transform: "translateX(-50%)", zIndex: "100003",
    backgroundColor: paper, border: `0.1rem solid ${ink}`,
    boxShadow: `0 0 0 0.3rem ${paper}, 0 0 0 0.42rem rgba(42,28,12,0.9), 0 0.6rem 2rem rgba(0,0,0,0.6)`,
    padding: "1.1rem 1.5rem 0.9rem", color: ink, pointerEvents: "auto", textAlign: "center" });
  const adj = civAdjective(o.civ);
  const how = o.how === "form" ? (adj ? `The ${adj} name for it.` : "Our name for it.")
    : o.how === "spelling" ? `Its old name, as ${adj ? `a ${adj}` : "we"} would write it.`
    : o.how === "like" ? `${adj ? `A ${adj}` : "Our"} name close to the old one.`
    : `${adj ? `A ${adj}` : "A"} name of our own.`;
  const isCity = o.kind === "city";
  card.appendChild(div({ fontFamily: "TitleFont, serif", fontSize: "1.45rem", letterSpacing: "0.18em" }, (isCity ? `${o.name} is a city` : `${o.name} is ours`).toUpperCase()));
  card.appendChild(div({ width: "60%", height: "0.08rem", backgroundColor: ink, opacity: "0.6", margin: "0.5rem auto" }));
  card.appendChild(div({ fontSize: "0.95rem", lineHeight: "1.4", marginBottom: "0.5rem" },
    note ?? (isCity ? "A city may take one of our great names, or keep the one it grew up with." : "It may take a name in our own manner, or keep the one it has.")));
  const choices = [];
  const choice = (head, text, fn) => {
    const block = div({ border: "0.06rem solid rgba(42,28,12,0.55)", borderRadius: "0.2rem", padding: "0.5rem 0.8rem", marginTop: "0.45rem",
      cursor: "pointer", textAlign: "left", backgroundColor: "rgba(250,240,214,0.55)" });
    block.appendChild(div({ fontFamily: "TitleFont, serif", fontSize: "1.05rem", letterSpacing: "0.08em" }, head.toUpperCase()));
    block.appendChild(div({ fontSize: "0.85rem", lineHeight: "1.35", marginTop: "0.15rem", opacity: "0.85" }, text));
    const entry = { el: block, choose: () => safe("taken card choice", fn, null) };
    block.addEventListener("mouseenter", () => highlight(choices.indexOf(entry)));
    block.addEventListener("click", (ev) => { ev.stopPropagation?.(); entry.choose(); });
    choices.push(entry);
    card.appendChild(block);
  };
  const done = () => {
    closeTakenCard(true);
    if (takenQueue.length) setTimeout(() => safe("taken card", showTakenCard, null), 600);
  };
  const keep = () => { log(`${o.name} keeps its name`); done(); };
  if (isCity) {
    // Several names from your civ's own list, the best known first.
    for (const n of o.offers) {
      choice(`Rename it ${n}`, `${adj ? `A ${adj}` : "A"} name from our own lists.`, () => {
        if (!safe("rename", () => rename(o.id, n), false)) return drawTakenCard(o, "The game won't allow a new name just now; it can be renamed from the settlement's screen.");
        if (o.spot) shownTitles[`city:${o.spot}`] = { orig: o.name, made: n, city: true };
        saveTitles();
        log(`Named on becoming a city: ${o.name} -> ${n}`);
        done();
      });
    }
    choice("Other names", "The next from our lists.", () => {
      o.tried.push(...o.offers);
      const next = cityNameOffers(o.civ, o.tried);
      if (!next.length) return drawTakenCard(o, "There are no other names left on our lists.");
      o.offers = next;
      o.at = 0;
      drawTakenCard(o, null);
    });
    choice(`Keep ${o.name}`, "The name it grew up with.", keep);
  }
  if (!isCity) choice(`Rename it ${o.offer}`, how, () => {
    if (!safe("rename", () => rename(o.id, o.offer), false)) {
      return drawTakenCard(o, "The game won't allow a new name just now; it can be renamed from the settlement's screen.");
    }
    if (o.spot) shownTitles[`taken:${o.spot}`] = { orig: o.name, made: o.offer, taken: true };
    saveTitles();
    log(`Renamed on taking it: ${o.name} -> ${o.offer}`);
    done();
  });
  if (!isCity) choice("Another name", "Another from our own lists.", () => {
    const next = randomListName(o.civ, namesInUse(), o.tried);
    if (!next) return drawTakenCard(o, "There are no other names left on our lists.");
    o.tried.push(next);
    o.offer = next;
    o.how = "list";
    o.at = 1;
    drawTakenCard(o, null);
  });
  if (!isCity) choice(`Keep ${o.name}`, "As its people have always called it.", keep);
  card.appendChild(div({ fontSize: "0.72rem", opacity: "0.55", marginTop: "0.6rem" },
    `Keyboard: arrow keys or 1-${choices.length} to pick, Enter to choose, Esc to keep the name. Controller: bumpers to pick, A to choose, B to keep the name.`));
  // One choice is always highlighted, for the keyboard and the controller.
  let at = 0;
  function highlight(i) {
    at = (i + choices.length) % choices.length;
    choices.forEach((k, j) => { k.el.style.backgroundColor = j === at ? "rgba(214,186,128,0.6)" : "rgba(250,240,214,0.55)"; });
  }
  highlight(o.at ?? 0);
  const stop = (e) => { e.stopPropagation?.(); e.stopImmediatePropagation?.(); e.preventDefault?.(); };
  const onKey = (e) => {
    if (takenEl !== card || e.__tgTaken) return;
    e.__tgTaken = true;
    const k = e.key || "", code = e.code || "";
    if (k === "Escape" || code === "Escape") { stop(e); keep(); }
    else if (k === "ArrowUp" || k === "ArrowLeft") { stop(e); highlight(at - 1); }
    else if (k === "ArrowDown" || k === "ArrowRight" || k === "Tab") { stop(e); highlight(at + 1); }
    else if (k === "Enter" || k === " " || code === "NumpadEnter") { stop(e); choices[at].choose(); }
    else if (/^[1-9]$/.test(k) && Number(k) <= choices.length) { stop(e); highlight(Number(k) - 1); choices[at].choose(); }
  };
  const onInput = (e) => {
    const d = e.detail;
    if (takenEl !== card || !d?.name) return;
    const fin = typeof InputActionStatuses === "undefined" || d.status === InputActionStatuses.FINISH;
    if (d.name === "cancel" || d.name === "keyboard-escape" || d.name === "sys-menu") { stop(e); if (fin) keep(); }
    else if (d.name === "accept") { stop(e); if (fin) choices[at].choose(); }
    else if (d.name === "nav-next" || d.name === "nav-down" || d.name === "nav-right") { stop(e); if (fin) highlight(at + 1); }
    else if (d.name === "nav-previous" || d.name === "nav-up" || d.name === "nav-left") { stop(e); if (fin) highlight(at - 1); }
  };
  takenInput = [onKey, onInput];
  try {
    window.addEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true);
    window.addEventListener("engine-input", onInput, true);
  } catch (e) { log("Rename card keys couldn't be watched", e?.message ?? e); }
  takenEl = card;
  document.body.appendChild(card);
}
// Takes the card down; finished means it won't be redrawn (so another can follow).
function closeTakenCard(finished) {
  if (takenEl?.parentElement) takenEl.parentElement.removeChild(takenEl);
  if (finished) { takenEl = null; currentOffer = null; }
  if (takenInput) {
    const [onKey, onInput] = takenInput;
    takenInput = null;
    try {
      window.removeEventListener("keydown", onKey, true); document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("engine-input", onInput, true);
    } catch (e) { /* gone with the page */ }
  }
}

function onCityAdded(cityID) {
  const city = Cities.get(cityID);
  if (!city || city.isCapital) return;
  const mine = city.owner === GameContext.localPlayerID;
  if (!mine && !OTHER_CIVS) return;
  const spot = `${city.location.x},${city.location.y}`;
  if (!mine && spot in shownTitles) return;   // already decided in this game

  const key = JSON.stringify(cityID);
  if (titled.has(key)) return;
  titled.add(key);

  const name = Locale.compose(city.name);
  if (changedHands(city, key)) {
    log(`${name} changed hands; it keeps its name`);
    // Yours now: a name in your own manner is offered, to take or turn down.
    if (mine) safe("offer for taken", () => offerTaken(city, name, arrivedFrom.get(key) ?? city.originalOwner), null);
    return;
  }
  if (alreadyTitled(name)) return;

  const civ = civTypeOf(Players.get(city.owner));
  const groupName = civ in CIV_GROUP ? CIV_GROUP[civ] : FALLBACK_GROUP;
  const group = groupName ? GROUPS[groupName] : null;
  // Some of yours are named for their land instead (not colonial ones).
  if (mine && !colonialNamed.has(key) && nameForBattle(city, name, spot)) return;
  if (mine && !colonialNamed.has(key) && nameForLand(city, name, civ, groupName, spot)) return;
  if (!group) { log(`No language group for ${civ}`); return; }

  const decideNo = () => { if (!mine) { shownTitles[spot] = { orig: name, shown: null }; saveTitles(); } };
  const kind = PRIORITY.find((k) => ENABLED[k] && group[k] && CHECKS[k](city));
  if (!kind) { log(`${name}: no matching geography`); return decideNo(); }
  if (Math.random() > TITLE_CHANCE) { log(`${name}: ${kind} qualifies, skipped by TITLE_CHANCE`); return decideNo(); }

  // One of the forms at random, among those that aren't too long.
  const made = forms(group[kind]).map((t) => t.replace("{city}", name));
  const fits = made.filter((n) => n.length <= MAX_NAME_LENGTH);
  if (!fits.length) { log(`${made[0]}: too long, skipped`); return decideNo(); }
  const newName = fits[Math.floor(Math.random() * fits.length)];

  if (!mine) return titleOtherCiv(city, name, newName);
  if (rename(city.id, newName)) {
    log(`Titled (${kind}) ${name} -> ${newName}`);
    // Remembered, so Colonial Names builds on "Roubaix", not "Port-Roubaix".
    shownTitles[`mine:${spot}`] = { orig: name, made: newName };
    saveTitles();
  }
}

// If Colonial Settlement Names is enabled, wait until its rename has actually
// been applied, so we title the colonial name rather than racing it.
const WAIT_STEP_MS = 200, WAIT_MAX_MS = 5000;

function whenColonialDone(cityID, fn, waited = 0) {
  const pending = globalThis.tgColonialPending;
  const key = JSON.stringify(cityID);
  const ready = () => {
    if (!pending || !pending.has(key)) return true;           // not involved, or decided "no rename"
    const target = pending.get(key);
    if (target === null) return false;                         // still deciding
    const city = Cities.get(cityID);
    if (city && Locale.compose(city.name) === target) { pending.delete(key); colonialNamed.add(key); return true; }
    return false;                                              // rename sent, not applied yet
  };
  if (ready()) return fn(cityID);
  if (waited >= WAIT_MAX_MS) { log("Gave up waiting for Colonial Names on", key); pending?.delete(key); return fn(cityID); }
  setTimeout(() => whenColonialDone(cityID, fn, waited + WAIT_STEP_MS), WAIT_STEP_MS);
}

// At the start of a new game, other civs' starting settlements (placed, not
// founded, in an Exploration or Modern start) get their chance at a title
// once, like settlements founded later.
function titleStartingSettlements() {
  if (!titlesLoaded) return afterTitlesLoaded(titleStartingSettlements);
  if (shownTitles._start) return;
  const turn = safe("turn", () => Game.turn, 99);
  shownTitles._start = true;
  saveTitles();
  if (turn > 2) return;   // a game already under way: only new settlements from here on
  for (const p of safe("players", () => Players.getAlive(), [])) {
    if (p.id === GameContext.localPlayerID) continue;
    for (const c of safe("cities", () => p.Cities.getCities(), [])) safe("title", () => onCityAdded(c.id), null);
  }
}

engine.whenReady.then(() => {
  // Shown in the Book of Ages panel (Tools, then Settings). These constants
  // at the top of the script are the defaults.
  const pct = (v) => `${Math.round(v * 100)}%`;
  const chance = (key, label, get, set, step = 0.1) => ({ key, label, type: "number", min: 0, max: 1, step, format: pct, get, set });
  const titleKind = (k, label) => ({ key: `title_${k}`, label, type: "bool", get: () => ENABLED[k], set: (v) => { ENABLED[k] = v; } });
  offerSettings("titles", "Geographic Settlement Titles", [
    chance("titleChance", "Chance a settlement that qualifies gets a title", () => TITLE_CHANCE, (v) => { TITLE_CHANCE = v; }),
    titleKind("fort", "\"Fort\" titles, near a rival"),
    titleKind("port", "\"Port\" titles, on the coast"),
    titleKind("river", "\"Ford\" titles, on a river"),
    titleKind("mountain", "\"Mount\" titles, by mountains"),
    titleKind("forest", "\"Wood\" titles, in forest"),
    chance("landscapeChance", "Chance a settlement is named for its land", () => LANDSCAPE_CHANCE, (v) => { LANDSCAPE_CHANCE = v; }, 0.05),
    chance("battleTownChance", "Chance a settlement by a named battlefield takes its name", () => BATTLE_TOWN_CHANCE, (v) => { BATTLE_TOWN_CHANCE = v; }),
    { key: "offerTaken", label: "Offer a new name for settlements you take", type: "bool", get: () => OFFER_TAKEN, set: (v) => { OFFER_TAKEN = v; } },
    chance("cityNameChance", "Chance a town that becomes a city is offered names from your civ's list", () => CITY_NAME_CHANCE, (v) => { CITY_NAME_CHANCE = v; }),
    { key: "otherCivs", label: "Title other civs' settlements too", type: "bool", get: () => OTHER_CIVS, set: (v) => { OTHER_CIVS = v; } },
    { key: "fallback", label: "Civs with no language group (Egypt, the Maya...)", type: "choice",
      choices: [[null, "No titles"], ["english", "English titles"]], get: () => FALLBACK_GROUP, set: (v) => { FALLBACK_GROUP = v; } },
    { key: "debug", label: "Write diagnostic lines to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]);
  loadTitles();
  setTimeout(() => safe("start titles", titleStartingSettlements, null), 6000);
  setInterval(() => safe("banners", decorateBanners, null), 1000);
  setInterval(() => safe("towns", watchTowns, null), 2000);
  noteSpots();
  setTimeout(noteSpots, 2000);
  engine.on("TurnBegin", () => noteSpots());
  engine.on("CityAddedToMap", (data) => {
    const cityID = data?.cityID ?? data?.id ?? data;
    noteArrival(cityID, JSON.stringify(cityID));
    // A short head start so Colonial Names can claim the city first; and
    // nothing is decided before this game's titles have been loaded (they'd
    // be replaced by the loaded ones and lost).
    setTimeout(() => afterTitlesLoaded(() => whenColonialDone(cityID, onCityAdded)), 400);
  });
  log("loaded");
});

})();
