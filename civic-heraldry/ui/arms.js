/**
 * Civic Heraldry: the arms themselves. Civ VII UI script.
 *
 * Draws coats of arms as SVG and writes their blazons, with no calls into the
 * game, so the same file runs in the game and in a web page (to try designs
 * out). Shared as globalThis.tgArms with civic-heraldry.js:
 *
 *   tgArms.svg(spec, { shape, crown })   SVG text for one coat of arms
 *   tgArms.dataUri(spec, opts)           the same as a data: URL, cached (for
 *                                        the Book of Ages Reader, a web page;
 *                                        the game itself shows only inline SVG)
 *   tgArms.blazon(spec)                  "Gules, a castle argent"
 *   tgArms.famous(name)                  { spec, city, note } for a settlement
 *                                        named after a famous real city
 *   tgArms.fromFacts(facts)              { spec, why } from what lies around it
 *   tgArms.shapeFor(civType, ageRank)    the shield shape for a civ and age
 *   tgArms.tinctureOf(colour)            nearest heraldic colour to "#rrggbb"
 *
 * A spec is plain data (kept in storage), so a settlement keeps its arms:
 *   { f: "g" | ["perPale","g","a"] | ["quarterly", specA, specB],
 *     o: [{ k: "cross", t: "g" }, ...],                 ordinaries
 *     c: [{ k: "castle", t: "a", n: 1, at: "c" }, ...],  charges
 *     chief: { t: "b", c: { k: "fleur", t: "o", n: 3 } },
 *     canton: { t: "a", c: {...} } | { arms: spec },
 *     bord: { t: "b", c: { k: "mullet", t: "a", n: 7 } } }
 * Tinctures: o Or, a argent, g gules, b azure, v vert, s sable, p purpure,
 * t tenné, e ermine.
 */
(() => {

// ---------------------------------------------------------------- Tinctures
const TINCT = {
  o: "#e2b13c", a: "#f1eee4", g: "#b5292c", b: "#2a5aa8", v: "#2f7c3b",
  s: "#232120", p: "#6e3b7e", t: "#c46a26", e: "#f1eee4", w: "#9fb3d6",
};
const TNAME = { w: "vair", o: "Or", a: "argent", g: "gules", b: "azure", v: "vert", s: "sable", p: "purpure", t: "tenné", e: "ermine" };
const METALS = new Set(["o", "a", "e"]);
const isMetal = (t) => METALS.has(t);
const LINE = "#1d1a16";            // outlines and details
const detailOn = (t) => (t === "s" ? "#9a9590" : LINE);

// Nearest heraldic colour to a CSS colour ("#rrggbb", "rgb(...)").
function tinctureOf(css) {
  const rgb = parseColour(css);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.22 || d < 0.08) return l > 0.6 ? "a" : l < 0.35 ? "s" : (l > 0.5 ? "a" : "s");
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (l > 0.82) return "a";
  if (l < 0.13) return "s";
  if (h < 15 || h >= 335) return "g";
  if (h < 38) return l > 0.62 ? "o" : "t";
  if (h < 70) return "o";
  if (h < 165) return "v";
  if (h < 255) return "b";
  if (h < 300) return "p";
  return "g";
}
function parseColour(css) {
  if (typeof css !== "string") return null;
  const s = css.trim();
  let m = s.match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = s.match(/^#?([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) return [m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, Math.round(+v <= 1 && s.includes(".") && +m[1] <= 1 ? +v * 255 : +v))));
  return null;
}

// ------------------------------------------------------------------ Shapes
// Every shape is drawn in a 100 x 120 box. `fess` is the line through the
// middle of the arms, `chief` the depth of the top band.
const SHAPES = {
  heater:   { d: "M4 4H96V54C96 88 72 106 50 116C28 106 4 88 4 54Z", name: "heater shield" },
  french:   { d: "M4 4H96V92Q96 104 84 104H64Q55 105 50 116Q45 105 36 104H16Q4 104 4 92Z", name: "French shield" },
  iberian:  { d: "M4 4H96V68A46 46 0 0 1 4 68Z", name: "Iberian shield" },
  swiss:    { d: "M4 4Q50 14 96 4V58C96 90 72 106 50 116C28 106 4 90 4 58Z", name: "German shield" },
  polish:   { d: "M4 18Q4 4 18 4H82Q96 4 96 18V60C96 92 66 104 50 116C34 104 4 92 4 60Z", name: "Polish shield" },
  kite:     { d: "M8 6Q50 -2 92 6Q94 46 50 118Q6 46 8 6Z", name: "kite shield" },
  scutum:   { d: "M10 4H90Q97 60 90 116H10Q3 60 10 4Z", name: "scutum" },
  oval:     { d: "M50 4C76 4 96 28 96 60C96 92 76 116 50 116C24 116 4 92 4 60C4 28 24 4 50 4Z", name: "cartouche" },
  roundel:  { d: "M50 12A48 48 0 1 1 49.99 12Z", name: "roundel" },
  seal:     { d: "M10 12H90Q96 12 96 18V102Q96 108 90 108H10Q4 108 4 102V18Q4 12 10 12Z", name: "seal" },
  standard: { d: "M4 4H96V96L80 116L65 98L50 116L35 98L20 116L4 96Z", name: "standard" },
};
// Where things sit in each shape (round ones carry their arms lower down).
const LAYOUT = {
  default: { cy: 54, chief: 30, base: 88, scale: 1, spread: 28, chiefY: 16 },
  roundel: { cy: 60, chief: 36, base: 90, scale: 0.88, spread: 17, chiefY: 25 },
  seal:    { cy: 60, chief: 36, base: 92, scale: 0.92, spread: 26, chiefY: 25 },
  oval:    { cy: 60, chief: 32, base: 92, scale: 0.92, spread: 20, chiefY: 20 },
  kite:    { cy: 46, chief: 28, base: 80, scale: 0.8, spread: 20, chiefY: 16 },
  scutum:  { cy: 58, chief: 30, base: 92, scale: 0.95, spread: 26, chiefY: 16 },
};
const layoutOf = (shape) => LAYOUT[shape] ?? LAYOUT.default;

// The shape a civ's arms take in each age (0 Antiquity, 1 Exploration, 2 Modern).
const CULTURE_SHAPES = [
  [/ROME|ROMAN|BYZANT/, ["scutum", "oval", "oval"]],
  [/GREECE|GREEK|CARTHAGE|PHOENICIA|MACEDON/, ["roundel", "oval", "oval"]],
  [/NORMAN/, ["kite", "kite", "heater"]],
  [/SPAIN|SPANISH|MEXICO|PORTUGAL|CASTILE|ARAGON/, ["iberian", "iberian", "iberian"]],
  [/FRANCE|FRENCH/, ["french", "french", "french"]],
  [/(^|_)RUSSIA|NOVGOROD|MUSCOVY/, ["french", "french", "french"]],
  [/BRITAIN|ENGLAND|ENGLISH|SCOTLAND|AMERICA|ICELAND|NORSE|DENMARK|SWEDEN/, ["heater", "heater", "heater"]],
  [/PRUSSIA|GERMAN|HOLY_ROMAN|AUSTRIA|BULGARIA|HUNGARY|BOHEMIA/, ["swiss", "swiss", "swiss"]],
  [/POLAND|LITHUANIA/, ["polish", "polish", "polish"]],
  [/VENICE|ITALY|GENOA|FLORENCE/, ["oval", "oval", "oval"]],
  [/JAPAN|HEIAN|SENGOKU|MEIJI|EDO/, ["roundel", "roundel", "roundel"]],
  [/HAN|MING|QING|CHINA|SILLA|KOREA|JOSEON|GORYEO|DAI_VIET|VIET/, ["seal", "seal", "seal"]],
  [/ABBASID|OTTOMAN|MUGHAL|PERSIA|SONGHAI|MAJAPAHIT|CHOLA|SIAM|MAURYA|KHMER|ASSYRIA|BABYLON/, ["roundel", "roundel", "roundel"]],
];
function cultureOf(civType) {
  const s = String(civType ?? "").toUpperCase();
  if (/JAPAN|HEIAN|SENGOKU|MEIJI|EDO/.test(s)) return "mon";
  if (/HAN|MING|QING|CHINA|SILLA|KOREA|JOSEON|GORYEO|DAI_VIET|VIET/.test(s)) return "seal";
  return "arms";
}
function shapeFor(civType, ageRank = 1) {
  const s = String(civType ?? "").toUpperCase();
  const age = Math.max(0, Math.min(2, Number(ageRank) || 0));
  for (const [re, shapes] of CULTURE_SHAPES) if (re.test(s)) return shapes[age];
  // Everyone else: a standard in Antiquity, then a shield of their own.
  return ["standard", "heater", "heater"][age];
}

// --------------------------------------------------------------- Utilities
const f1 = (v) => (Math.round(v * 10) / 10).toString();
function poly(points) { return "M" + points.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L") + "Z"; }
function rot([x, y], deg, cx = 50, cy = 50) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}
const mirrorX = (pts) => pts.map(([x, y]) => [100 - x, y]);
function circle(cx, cy, r) { return `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`; }
function star(cx, cy, R, r, n = 5, turn = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((turn + (i * 180) / n) * Math.PI) / 180, rad = i % 2 ? r : R;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  return poly(pts);
}
// A crenellated tower from x0 to x1, top at y0, foot at y1.
function crenTower(x0, x1, y0, y1, merlons = 3) {
  const w = x1 - x0, mw = w / (merlons * 2 - 1), mh = Math.min(7, mw * 1.1);
  const pts = [[x0, y1], [x0, y0]];
  for (let i = 0; i < merlons; i++) {
    const a = x0 + i * 2 * mw;
    pts.push([a, y0], [a + mw, y0]);
    if (i < merlons - 1) pts.push([a + mw, y0 + mh], [a + 2 * mw, y0 + mh]);
  }
  pts.push([x1, y0], [x1, y1]);
  return poly(pts);
}
function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let s = (typeof seed === "number" ? seed : hash(String(seed))) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function fold(name) {
  return String(name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/ß/g, "ss").replace(/æ/g, "ae").replace(/ø/g, "o").replace(/đ/g, "d").replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

// ----------------------------------------------------------------- Charges
// Each is drawn in a 100 x 100 box around (50, 50): `p` are filled in the
// charge's tincture and outlined, `d` are details drawn in the line colour.
// `name` and `plural` are for the blazon.
const CH = {};
function charge(key, name, plural, draw) { CH[key] = { name, plural, draw }; }

charge("tower", "a tower", "towers", () => ({
  p: [crenTower(30, 70, 16, 90, 3)],
  d: ["M44 90V73Q50 65 56 73V90Z", "M47 40h6v11h-6Z"],
}));
charge("castle", "a castle", "castles", () => ({
  p: [crenTower(12, 88, 50, 90, 5), crenTower(10, 32, 30, 90, 2), crenTower(68, 90, 30, 90, 2), crenTower(37, 63, 12, 90, 3)],
  d: ["M43 90V74Q50 66 57 74V90Z", "M47.5 30h5v9h-5Z", "M18.5 46h5v8h-5Z", "M76.5 46h5v8h-5Z"],
}));
charge("crown", "a crown", "crowns", () => ({
  p: ["M18 80H82V66L90 34L72 50L62 26L50 46L38 26L28 50L10 34L18 66Z", circle(10, 31, 5), circle(38, 23, 5), circle(62, 23, 5), circle(90, 31, 5), circle(50, 40, 5)],
  d: ["M22 70H78V73H22Z", circle(34, 75.5, 2), circle(50, 75.5, 2.4), circle(66, 75.5, 2)],
}));
charge("mullet", "a mullet", "mullets", () => ({ p: [star(50, 53, 42, 17)] }));
charge("crescent", "a crescent", "crescents", () => ({ p: ["M20.1 41.9A34 34 0 1 0 79.9 41.9A30 30 0 1 1 20.1 41.9Z"] }));
charge("crescentStar", "a crescent and a mullet", "crescents and mullets", () => ({
  p: ["M66 18A34 34 0 1 0 66 82A27 27 0 1 1 66 18Z", star(68, 50, 15, 6)],
}));
charge("sun", "a sun in splendour", "suns", () => {
  // Sixteen rays, straight and wavy by turns, about a plain disc.
  const P = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return `${f1(50 + r * Math.cos(a))} ${f1(50 + r * Math.sin(a))}`; };
  const rays = [];
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5;
    if (i % 2 === 0) rays.push(`M${P(22, a - 8)}L${P(47, a)}L${P(22, a + 8)}Z`);
    else rays.push(`M${P(22, a - 7)}Q${P(30, a + 5)} ${P(34, a - 1)}Q${P(39, a - 7)} ${P(44, a + 1)}L${P(41, a + 5)}Q${P(36, a + 2)} ${P(34, a + 6)}Q${P(29, a + 11)} ${P(22, a + 7)}Z`);
  }
  return { p: [...rays, circle(50, 50, 23)], d: [] };
});
charge("rose", "a rose", "roses", () => {
  // A heraldic rose: five petals, a second row within, barbed and seeded.
  const p = [], barbs = [];
  for (let i = 0; i < 5; i++) {
    const [x, y] = rot([50, 27], i * 72, 50, 51); p.push(circle(x, y, 17));
    barbs.push(poly([rot([45, 30], i * 72 + 36, 50, 51), rot([50, 6], i * 72 + 36, 50, 51), rot([55, 30], i * 72 + 36, 50, 51)]));
  }
  return { under: [{ d: barbs.join(""), t: "v" }], p: [...p, circle(50, 51, 20)], x: [{ d: circle(50, 51, 13), t: "same" }, { d: circle(50, 51, 7.5), t: "o", alt: true }],
    d: [circle(50, 46.5, 1.3), circle(46, 52.5, 1.3), circle(54, 52.5, 1.3)] };
});
charge("fleur", "a fleur-de-lis", "fleurs-de-lis", () => {
  const right = "M55 54C60 40 72 30 84 33C93 36 94 49 86 54C80 58 73 54 74 48C75 44 80 45 80 47C80 43 74 41 70 44C63 49 60 57 59 64Z";
  const left = "M45 54C40 40 28 30 16 33C7 36 6 49 14 54C20 58 27 54 26 48C25 44 20 45 20 47C20 43 26 41 30 44C37 49 40 57 41 64Z";
  return {
    p: ["M50 6C63 20 64 40 55 60H45C36 40 37 20 50 6Z", right, left, "M28 60H72V68H28Z",
      "M45 68H55L58 80C61 84 64 86 64 90C58 90 54 86 50 82C46 86 42 90 36 90C36 86 39 84 42 80Z"],
  };
});
charge("key", "a key", "keys", () => ({
  p: ["M50 4A15 15 0 1 1 49.9 4ZM50 12A7 7 0 1 0 50.1 12Z", "M46 31H54V94H46Z", "M54 74H68V94H54Z"],
  d: ["M58 80h4v8h-4Z"],
  evenodd: true,
}));
charge("sword", "a sword", "swords", () => ({
  p: ["M46.5 70V20L50 6L53.5 20V70Z", "M32 70H68V77H32Z", "M47.5 77H52.5V89H47.5Z", circle(50, 92, 4.5)],
  d: ["M49.5 22H50.5V66H49.5Z"],
}));
charge("anchor", "an anchor", "anchors", () => ({
  p: ["M50 6A7 7 0 1 1 49.9 6ZM50 10A3 3 0 1 0 50.1 10Z", "M46 20H54V86H46Z", "M32 24H68V31H32Z",
    "M14 58L26 54L24 62Q30 80 50 84Q70 80 76 62L74 54L86 58L84 64Q80 92 50 94Q20 92 16 64Z"],
  evenodd: true,
}));
charge("ship", "a ship", "ships", () => ({
  p: ["M8 64H92L80 86H20Z", "M48 10H52V64H48Z", "M26 18Q50 23 74 18Q79 38 74 58Q50 53 26 58Q21 38 26 18Z", "M52 8L68 12L52 16Z",
    "M8 64L4 52H18L22 64Z", "M92 64L96 54H82L78 64Z"],
  d: ["M24 72H76V74H24Z", "M48.5 24H51.5V54H48.5Z"],
}));
charge("tree", "a tree", "trees", () => {
  // An oak eradicated: the crown in rounded clusters, the roots spread.
  const crown = [circle(50, 38, 24)];
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i * Math.PI * 2) / 11;
    crown.push(circle(50 + 29 * Math.cos(a), 38 + 24 * Math.sin(a), 11));
  }
  const tufts = [];
  for (const [x, y] of [[38, 26], [56, 22], [64, 36], [42, 42], [30, 38], [54, 48], [70, 48], [46, 30]]) tufts.push(`M${x - 4} ${y - 1}Q${x} ${y + 4} ${x + 4} ${y - 1}`);
  return { p: ["M46 56L44 78Q36 84 24 92H36L44 86L46 94H54L56 86L64 92H76Q64 84 56 78L54 56Z", ...crown], d: tufts };
});

charge("pine", "a pine tree", "pine trees", () => ({
  p: ["M46 80H54V94H46Z", "M50 6L30 34H70Z", "M50 22L24 54H76Z", "M50 40L16 80H84Z"],
}));
charge("palm", "a palm tree", "palm trees", () => ({
  p: ["M47 94Q43 62 50 34L55 35Q49 62 54 94Z",
    "M52 34Q36 18 12 26Q30 26 44 36Z", "M52 34Q66 16 90 24Q72 24 58 36Z", "M52 32Q50 12 34 6Q46 16 49 33Z",
    "M53 33Q60 12 76 8Q64 18 56 34Z", "M51 36Q30 36 18 52Q34 42 50 39Z", "M53 36Q74 36 86 52Q70 42 54 39Z"],
}));
charge("mount", "a mount of three peaks", "mounts", () => ({
  // A trimount: three rounded hills, the middle one highest.
  p: ["M4 94C4 74 11 60 21 60C29 60 34 68 35 74C35 56 42 46 50 46C58 46 65 56 65 74C66 68 71 60 79 60C89 60 96 74 96 94Z"],
  d: ["M35 74Q36 84 34 94", "M65 74Q64 84 66 94"],
}));

charge("peaks", "a mountain", "mountains", () => ({
  p: ["M4 90L38 24L52 44L62 32L96 90Z"],
  d: ["M38 24L30 40L36 38L40 44L44 36Z", "M62 32L58 40L63 39L67 42Z"],
}));
charge("bell", "a bell", "bells", () => ({
  p: ["M50 16C36 16 32 32 32 50C32 64 26 72 18 80H82C74 72 68 64 68 50C68 32 64 16 50 16Z", "M44 16Q44 6 50 6Q56 6 56 16H52Q52 10 50 10Q48 10 48 16Z", circle(50, 86, 6.5)],
  d: ["M30 74H70V76H30Z"],
}));
charge("garb", "a garb", "garbs", () => {
  const p = [];
  for (let i = -3; i <= 3; i++) {
    const [ex, ey] = rot([50, 18], i * 11, 50, 60);
    p.push(`M${f1(ex - 5)} ${f1(ey)}Q${f1(ex)} ${f1(ey - 16)} ${f1(ex + 5)} ${f1(ey)}Q${f1(ex)} ${f1(ey + 14)} ${f1(ex - 5)} ${f1(ey)}Z`);
    const [sx, sy] = rot([50, 30], i * 11, 50, 60);
    p.push(poly([[sx - 1.5, sy], [sx + 1.5, sy], [50 + i * 5 + 1.5, 94], [50 + i * 5 - 1.5, 94]]));
  }
  return { p: [...p, "M36 58H64V66H36Z"] };
});
charge("grapes", "a bunch of grapes", "bunches of grapes", () => {
  const p = ["M48 6H52V20H48Z", "M52 14Q70 4 84 14Q74 26 56 22Z"];
  const rows = [[34, 42, 50, 58, 66], [38, 46, 54, 62], [42, 50, 58], [46, 54], [50]];
  rows.forEach((xs, r) => xs.forEach((x) => p.push(circle(x, 28 + r * 13, 7))));
  return { p };
});
charge("pomegranate", "a pomegranate", "pomegranates", () => ({
  p: [circle(50, 60, 28), "M42 34L40 22L46 28L50 18L54 28L60 22L58 34Z", "M50 20Q40 8 28 12Q34 22 48 22Z", "M50 20Q60 8 72 12Q66 22 52 22Z"],
  d: ["M50 40Q40 56 50 84Q60 56 50 40Z", circle(46, 58, 2), circle(52, 66, 2), circle(48, 74, 2)],
}));
charge("bezant", "a roundel", "roundels", () => ({ p: [circle(50, 50, 32)] }));
charge("crossCouped", "a cross couped", "crosses couped", () => ({ p: ["M40 12H60V40H88V60H60V88H40V60H12V40H40Z"] }));
charge("crossPattee", "a cross pattée", "crosses pattée", () => {
  const arm = [[50, 50], [36, 8], [50, 13], [64, 8]];
  return { p: [0, 90, 180, 270].map((a) => poly(arm.map((pt) => rot(pt, a)))) };
});
charge("crossMoline", "a cross of Toulouse", "crosses of Toulouse", () => {
  const arm = [[44, 50], [44, 30], [28, 12], [40, 10], [50, 22], [60, 10], [72, 12], [56, 30], [56, 50]];
  return { p: [0, 90, 180, 270].map((a) => poly(arm.map((pt) => rot(pt, a)))), d: [circle(50, 50, 4)].concat([0, 90, 180, 270].map((a) => { const [x, y] = rot([50, 9], a); return circle(x, y, 3); })) };
});
charge("saltireCouped", "a saltire couped", "saltires couped", () => {
  const bar = [[42, 10], [58, 10], [58, 90], [42, 90]];
  return { p: [poly(bar.map((pt) => rot(pt, 45))), poly(bar.map((pt) => rot(pt, -45)))] };
});
charge("lambda", "the letter lambda", "lambdas", () => ({ p: ["M50 10L86 90H71L50 42L29 90H14Z"] }));
charge("sigma", "the letter sigma", "sigmas", () => ({ p: ["M20 12H80V27H44L63 50L44 73H80V88H20V76L42 50L20 24Z"] }));
charge("club", "a club", "clubs", () => ({
  p: ["M45 92L41 34Q38 12 52 10Q67 12 62 34L56 92Z", circle(40, 30, 4.5), circle(61, 26, 4.5), circle(43, 50, 4), circle(58, 46, 4), circle(52, 18, 4)],
}));
charge("trident", "a trident", "tridents", () => ({
  p: ["M47 36H53V94H47Z", "M24 10L32 22V34Q50 46 68 34V22L76 10L74 26V38Q50 52 26 38V26Z", "M50 4L57 22H53V40H47V22H43Z"],
}));
charge("lotus", "a lotus flower", "lotus flowers", () => {
  const right = [[50, 76], [64, 40], [74, 24], [78, 46], [70, 70]];
  const outer = [[52, 80], [84, 52], [96, 48], [90, 66], [66, 82]];
  return { p: ["M50 10C60 26 62 52 50 78C38 52 40 26 50 10Z", poly(right), poly(mirrorX(right)), poly(outer), poly(mirrorX(outer)), "M30 80H70Q66 90 50 90Q34 90 30 80Z"] };
});
charge("wave", "a wave", "waves", () => ({
  p: ["M6 86Q8 50 40 40Q66 34 78 52Q84 64 72 70Q62 74 60 64Q60 56 68 58Q66 48 52 48Q30 50 28 86Z"],
}));

// --- Beasts and birds. Drawn as heraldic silhouettes, facing dexter (the
// viewer's left), as in a coat of arms.
charge("lion", "a lion rampant", "lions rampant", () => ({
  p: ["M37 14Q46 6 56 12Q64 16 62 28Q68 34 67 46Q66 56 72 64L78 70L84 92H74L68 78L62 80L66 92H56L52 82Q44 76 44 64L36 66L24 74L18 68L30 58L33 52L20 52L14 44L28 44L36 42Q28 40 26 34L30 31Q26 26 30 22L36 24Z",
    circle(46, 20, 12), circle(54, 30, 10), circle(50, 40, 8),
    "M70 66Q86 58 84 40Q83 30 90 24Q96 30 92 38Q88 46 92 54Q90 68 74 74Z"],
  d: [circle(33, 25, 1.8), "M44 12Q52 18 50 26M52 22Q60 28 58 36M50 32Q56 38 54 44", "M24 32L30 34L25 36Z"],
}));
charge("eagle", "an eagle displayed", "eagles displayed", () => {
  const wing = [[56, 36], [66, 22], [76, 12], [88, 10], [86, 18], [96, 20], [90, 28], [98, 32], [90, 38], [96, 46], [86, 48], [90, 56], [78, 56], [60, 54]];
  const leg = [[57, 64], [64, 72], [72, 74], [66, 78], [70, 84], [62, 80], [56, 72]];
  const tail = [[56, 74], [64, 92], [56, 88], [50, 96], [44, 88], [36, 92], [44, 74]];
  return {
    p: [poly(wing), poly(mirrorX(wing)), "M42 32Q50 26 58 32Q62 50 56 74H44Q38 50 42 32Z", poly(leg), poly(mirrorX(leg)), poly(tail),
      circle(47, 22, 9), "M39 19L28 22L39 26Z"],
    d: [circle(45, 20, 1.8), "M66 30L84 22M68 38L88 32M68 46L86 44M34 30L16 22M32 38L12 32M32 46L14 44"],
    stroked: true,
  };
});
charge("eagle2", "a double-headed eagle", "double-headed eagles", () => {
  const e = CH.eagle.draw();
  return { p: [...e.p.slice(0, 6), circle(41, 22, 8), circle(59, 22, 8), "M34 19L24 22L34 25Z", "M66 19L76 22L66 25Z"], d: [circle(39, 20, 1.6), circle(61, 20, 1.6), e.d[1]], stroked: true };
});
charge("bear", "a bear", "bears", () => ({
  p: ["M12 56Q8 50 12 46L22 40Q24 32 30 34L34 38Q50 30 70 34Q86 38 90 52Q92 62 86 68L88 86H78L74 70Q64 74 54 72L52 86H42L42 70Q34 68 30 64L30 86H20L20 64Q14 62 12 56Z"],
  d: [circle(20, 46, 1.8), "M8 50L13 50L12 53Z"],
}));
charge("bearRampant", "a bear rampant", "bears rampant", () => ({
  p: ["M28 20Q32 10 42 10L44 4L49 10Q58 12 60 22Q72 30 72 50Q72 62 76 70L80 92H69L64 79L57 80L60 92H49L46 76Q38 68 40 56L32 60L19 56L21 50L35 47L28 42L16 38L18 32L34 33Q31 29 33 26L26 27Q22 23 28 20Z"],
  d: [circle(37, 18, 1.8), "M22 22L27 22L25 25Z"],
}));
charge("horse", "a horse", "horses", () => ({
  p: ["M30 26L28 14L35 23Q41 25 45 33Q51 42 62 42Q80 40 86 48Q93 52 94 70Q90 61 86 58L84 70L86 90H79L76 71Q66 73 54 71L50 90H43L44 70Q38 66 36 58L33 72L29 90H22L27 66Q26 56 28 48Q23 50 18 52Q10 55 7 49Q6 44 11 40Z"],
  d: [circle(22, 34, 1.6), "M33 25Q42 30 46 40L44 42Q40 33 31 28Z"],
}));
charge("bull", "a bull", "bulls", () => ({
  p: ["M14 44Q12 36 18 34L20 26L26 32Q34 30 40 36Q60 32 78 36Q90 40 90 54Q90 60 94 66Q88 64 86 60L84 70L86 88H78L76 72Q64 74 52 72L50 88H42L42 70Q34 68 32 62L30 88H22L22 60Q16 56 14 50Q8 50 8 46Q8 42 14 44Z",
    "M18 34Q10 24 14 14Q16 24 22 30Z", "M26 32Q32 22 30 12Q36 22 32 34Z"],
  d: [circle(20, 42, 1.6)],
}));
charge("sheep", "a lamb", "lambs", () => ({
  p: [circle(40, 50, 14), circle(56, 46, 14), circle(70, 52, 13), circle(54, 60, 14), circle(36, 60, 11),
    "M26 44Q18 40 14 46Q12 54 20 56L28 54Z", "M34 66H40V88H34Z", "M44 68H50V88H44Z", "M58 68H64V88H58Z", "M68 64H74V88H68Z"],
  d: [circle(18, 47, 1.5)],
}));
charge("bird", "a bird", "birds", () => ({
  p: ["M14 56L4 50L16 47Q22 38 38 38Q50 36 58 30Q62 22 70 22Q78 22 80 28L92 31L80 34Q78 42 72 46Q70 58 58 64L56 66L60 84L64 86H54L52 66L46 67L46 84L50 86H40L42 66Q28 64 20 58Z"],
  d: [circle(73, 28, 1.8), "M28 50Q44 40 62 47L60 50Q44 46 30 54Z"],
  mirror: true,
}));
charge("stork", "a stork", "storks", () => ({
  p: ["M36 50Q38 36 52 36Q60 38 62 30Q62 18 68 14Q76 12 78 18L94 22L78 24Q72 28 70 36Q72 52 62 60Q52 66 40 62Z",
    "M50 62H54L56 94H52Z", "M48 62L36 76L38 78L50 66Z"],
  d: [circle(72, 17, 1.4), "M40 50Q50 46 60 52L56 56Q48 52 42 56Z"],
  mirror: true,
}));
charge("owl", "an owl", "owls", () => ({
  p: ["M50 30C66 30 72 44 72 60C72 78 62 88 50 88C38 88 28 78 28 60C28 44 34 30 50 30Z",
    "M34 30L30 10L42 20Q50 16 58 20L70 10L66 30Q60 40 50 40Q40 40 34 30Z",
    "M40 88L36 94H44Z", "M60 88L56 94H64Z"],
  d: ["M42 18A7 7 0 1 0 42.1 18Z", "M58 18A7 7 0 1 0 58.1 18Z", "M47 28L50 34L53 28Z", "M38 54Q44 62 40 76M62 54Q56 62 60 76"],
  ringEyes: true,
}));
charge("fish", "a fish", "fishes", () => ({
  p: ["M16 50Q34 28 62 36Q76 40 88 50Q76 60 62 64Q34 72 16 50Z", "M18 50L4 34L9 50L4 66Z", "M44 34Q50 22 62 26L58 36Z", "M46 64L52 74L60 64Z"],
  d: [circle(77, 47, 2.2), "M66 40Q62 50 66 60L64 60Q60 50 64 40Z"],
  mirror: true,
}));
charge("elephant", "an elephant", "elephants", () => ({
  p: ["M20 40Q22 26 38 26Q50 24 56 30Q74 28 84 40Q92 50 88 66L88 88H78L76 72Q66 76 56 72L54 88H44L44 70Q40 66 38 60Q34 68 30 76Q26 86 18 88Q14 84 18 80Q24 74 24 62Q16 56 20 40Z"],
  d: [circle(30, 38, 1.8), "M36 34Q46 34 46 46Q46 56 38 58Q42 50 40 44Q38 38 34 38Z", "M24 54L14 58L22 60Z"],
}));

// --------------------------------------------------- Where charges are put
// Positions for n charges in each placement, in the 100 x 120 box: [x, y, size].
// ------------------------------------------------------- More charges
// Drawn as the heralds drew them: bold, flat shapes, read at a glance. Some
// carry parts in other tinctures (`x`: a rose's seeds and barbs); a charge
// marked proper keeps its own colours whatever it's set on.
const ellipse = (cx, cy, rx, ry) => `M${f1(cx - rx)} ${f1(cy)}a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(2 * rx)} 0a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-2 * rx)} 0Z`;
const mirrorPath = (pts) => poly([...pts, ...mirrorX(pts).reverse()]);
charge("annulet", "an annulet", "annulets", () => ({ p: [circle(50, 50, 34) + circle(50, 50, 22)], evenodd: true }));
charge("billet", "a billet", "billets", () => ({ p: ["M33 20H67V80H33Z"] }));
charge("lozenge", "a lozenge", "lozenges", () => ({ p: ["M50 8L82 50L50 92L18 50Z"] }));
charge("mascle", "a mascle", "mascles", () => ({ p: ["M50 8L82 50L50 92L18 50ZM50 30L65 50L50 70L35 50Z"], evenodd: true }));
charge("crossCrosslet", "a cross crosslet", "cross crosslets", () => ({
  p: ["M45 8H55V92H45Z", "M8 45H92V55H8Z", "M37 20H63V28H37Z", "M37 72H63V80H37Z", "M20 37H28V63H20Z", "M72 37H80V63H72Z"],
}));
charge("crossBottony", "a cross bottony", "crosses bottony", () => {
  const p = ["M45 18H55V82H45Z", "M18 45H82V55H18Z"];
  for (const [x, y, dx, dy] of [[50, 14, 1, 0], [50, 86, 1, 0], [14, 50, 0, 1], [86, 50, 0, 1]]) {
    p.push(circle(x, y, 7), circle(x - dx * 10 + (dx ? 0 : (x < 50 ? 6 : -6)), y - dy * 10 + (dy ? 0 : (y < 50 ? 6 : -6)), 6.5),
      circle(x + dx * 10 + (dx ? 0 : (x < 50 ? 6 : -6)), y + dy * 10 + (dy ? 0 : (y < 50 ? 6 : -6)), 6.5));
  }
  return { p };
});
charge("cinquefoil", "a cinquefoil", "cinquefoils", () => {
  const p = [];
  for (let i = 0; i < 5; i++) { const [x, y] = rot([50, 27], i * 72, 50, 52); p.push(circle(x, y, 16)); }
  return { p: [...p, circle(50, 52, 14)], d: [circle(50, 52, 5)] };
});
charge("quatrefoil", "a quatrefoil", "quatrefoils", () => {
  const p = [];
  for (let i = 0; i < 4; i++) { const [x, y] = rot([50, 28], i * 90 + 45, 50, 50); p.push(circle(x, y, 17)); }
  return { p: [...p, circle(50, 50, 13)], d: [circle(50, 50, 4.5)] };
});
charge("trefoil", "a trefoil slipped", "trefoils slipped", () => ({
  p: [circle(50, 28, 15), circle(31, 50, 15), circle(69, 50, 15), circle(50, 47, 12), "M47 52Q52 74 62 92L57 94Q46 76 43 54Z"],
}));
charge("heart", "a heart", "hearts", () => ({ p: ["M50 88C30 70 10 56 10 36C10 20 22 12 32 12C42 12 48 18 50 26C52 18 58 12 68 12C78 12 90 20 90 36C90 56 70 70 50 88Z"] }));
charge("martlet", "a martlet", "martlets", () => ({
  // The heralds' swallow: no feet, only tufts, and a long forked tail.
  p: ["M14 33L26 27Q34 20 43 25Q51 31 57 42Q70 53 94 60L82 64L96 75Q76 75 63 69Q54 67 48 68L49 76L44 71L41 77L38 68Q29 63 26 52Q24 42 25 37Z"],
  d: [circle(31, 30, 2), "M35 40Q48 44 62 58", "M38 48Q48 54 56 62"],
}));
charge("escallop", "an escallop", "escallops", () => ({
  p: ["M36 10H64L60 22H40Z", "M42 20C22 24 8 40 10 60Q13 68 19 66Q20 76 28 75Q31 84 40 81Q44 90 50 86Q56 90 60 81Q69 84 72 75Q80 76 81 66Q87 68 90 60C92 40 78 24 58 20Z"],
  d: ["M50 24V84", "M47 24L34 79", "M53 24L66 79", "M44 24L22 70", "M56 24L78 70", "M42 25L13 60", "M58 25L87 60"],
}));
charge("bugle", "a bugle horn stringed", "bugle horns stringed", () => ({
  p: ["M12 44Q44 92 82 54L92 60L90 30L80 40Q46 70 18 38Z", "M6 38L14 34L20 44L12 48Z"],
  d: ["M24 50Q26 14 50 14Q74 14 76 46", "M50 14L46 6", "M50 14L54 6", "M36 64L40 56", "M60 64L58 56"],
}));
charge("pheon", "a pheon", "pheons", () => ({ p: ["M43 6H57V36H84L70 46Q62 52 62 62L50 94L38 62Q38 52 30 46L16 36H43Z"] }));
charge("wheel", "a wheel", "wheels", () => {
  const p = [circle(50, 50, 42) + circle(50, 50, 33)];
  for (let i = 0; i < 8; i++) p.push(poly([rot([47, 16], i * 45), rot([53, 16], i * 45), rot([53, 50], i * 45), rot([47, 50], i * 45)]));
  return { p: [...p, circle(50, 50, 10)], d: [circle(50, 50, 3.5)], evenodd: true };
});
charge("portcullis", "a portcullis", "portcullises", () => {
  const p = [];
  for (const x of [24, 40, 56, 72]) p.push(`M${x} 18H${x + 6}V82L${x + 3} 92L${x}82Z`);
  for (const y of [26, 44, 62]) p.push(`M18 ${y}H82V${y + 6}H18Z`);
  return { p, d: ["M21 20Q14 10 6 14Q2 18 6 24", "M79 20Q86 10 94 14Q98 18 94 24"] };
});
charge("bee", "a bee volant", "bees volant", () => ({
  p: ["M48 44C32 24 10 24 12 38C14 50 34 52 48 48Z", "M52 44C68 24 90 24 88 38C86 50 66 52 52 48Z",
    "M47 52C34 54 20 66 26 74C32 80 42 68 47 58Z", "M53 52C66 54 80 66 74 74C68 80 58 68 53 58Z",
    "M50 34C58 34 62 46 62 58C62 72 56 84 50 88C44 84 38 72 38 58C38 46 42 34 50 34Z", circle(50, 27, 8)],
  d: ["M40 52H60V56H40Z", "M40 64H60V68H40Z", "M42 76H58V79H42Z", "M46 20L40 10", "M54 20L60 10"],
}));
charge("stagHead", "a stag's head caboshed", "stags' heads caboshed", () => {
  const head = mirrorPath([[50, 92], [43, 90], [40, 80], [38, 66], [33, 58], [26, 54], [32, 50], [37, 50], [39, 44], [44, 42], [50, 42]].slice(0, -1));
  const antlerL = "M39 44Q30 34 30 22Q30 14 26 6L32 7Q36 15 36 23L42 13L46 17L38 30Q38 38 43 42Z";
  const earL = "M18 30L26 26Q32 34 36 38L33 43Q24 38 18 30Z";
  const flip = (d) => d.replace(/([MLQ])?(-?[\d.]+) (-?[\d.]+)/g, (m, c, x, y) => `${c ?? ""}${f1(100 - Number(x))} ${y}`);
  return { p: [antlerL, flip(antlerL), earL, flip(earL), head], d: [circle(42, 60, 2.2), circle(58, 60, 2.2), "M46 85Q50 89 54 85"] };
});
charge("boarHead", "a boar's head couped", "boars' heads couped", () => ({
  p: ["M8 54L14 48Q30 42 46 33L52 29L56 22L60 29L64 21L68 29L72 23L75 31L84 30L86 74Q62 78 46 74Q30 71 20 67L10 64Z", "M52 34L58 10L70 32Z"],
  d: [circle(40, 45, 2.4), "M12 60Q26 62 38 57", "M86 30V74"], x: [{ d: "M27 59Q22 50 29 45L31 49Q27 53 31 58Z", t: "a" }],
}));
charge("chessRook", "a chess rook", "chess rooks", () => ({
  p: ["M26 90H74V80H66L60 46H68V36Q74 30 80 18Q70 16 64 26L60 30H54V22H46V30H40L36 26Q30 16 20 18Q26 30 32 36V46H40L34 80H26Z"],
  d: ["M38 46H62", "M34 80H66"],
}));
charge("leaf", "a linden leaf", "linden leaves", () => ({
  p: ["M50 80C24 74 10 52 18 32C24 18 38 14 46 22Q50 26 50 30Q50 26 54 22C62 14 76 18 82 32C90 52 76 74 50 80Z", "M48 78H52V94H48Z"],
  d: ["M50 30V78", "M50 44L34 32", "M50 44L66 32", "M50 58L28 48", "M50 58L72 48", "M50 70L36 64", "M50 70L64 64"],
}));
charge("acorn", "an acorn slipped", "acorns slipped", () => ({
  p: ["M34 48C34 70 42 88 50 92C58 88 66 70 66 48Z", "M28 50C26 32 38 24 50 24C62 24 74 32 72 50Z", "M48 10H52V25H48Z",
    "M52 14Q68 4 82 12Q72 24 56 20Z"],
  d: ["M34 38L46 44", "M50 30L50 46", "M66 38L54 44", "M40 30L44 46", "M60 30L56 46"],
}));
charge("horseshoe", "a horseshoe", "horseshoes", () => ({
  p: ["M24 88L20 50C18 26 32 10 50 10C68 10 82 26 80 50L76 88H62L65 52C66 32 60 26 50 26C40 26 34 32 35 52L38 88Z"],
  d: ["M24 40h5v5h-5Z", "M23 56h5v5h-5Z", "M25 72h5v5h-5Z", "M71 40h5v5h-5Z", "M72 56h5v5h-5Z", "M70 72h5v5h-5Z"],
}));
charge("book", "a book open", "books open", () => ({
  p: ["M8 26Q28 20 48 30V84Q28 74 8 80Z", "M92 26Q72 20 52 30V84Q72 74 92 80Z", "M46 28H54V86H46Z"],
  d: ["M16 38Q28 35 40 40", "M16 48Q28 45 40 50", "M16 58Q28 55 40 60", "M60 40Q72 35 84 38", "M60 50Q72 45 84 48", "M60 60Q72 55 84 58"],
}));
charge("bridge", "a bridge of three arches", "bridges", () => ({
  p: ["M4 36H96V44H90V80H78Q78 62 68 62Q58 62 58 80H42Q42 62 32 62Q22 62 22 80H10V44H4Z", crenTower(4, 96, 22, 36, 9)],
  d: ["M10 52H90", "M34 44V52", "M66 44V52", "M50 52V62"],
}));
charge("fountain", "a fountain", "fountains", () => ({
  p: [circle(50, 50, 40)], proper: "a",
  x: [{ d: wavyBand(34, 8, 4, 96, 4, 16) + wavyBand(52, 8, 4, 96, 4, 16) + wavyBand(70, 8, 4, 96, 4, 16), t: "b", clip: circle(50, 50, 40) }],
}));
charge("hammer", "a hammer", "hammers", () => ({ p: ["M22 14H78V34H62V30H54V90H46V30H38V34H22Z"], d: ["M50 34V86"] }));
charge("escarbuncle", "an escarbuncle", "escarbuncles", () => {
  const p = [circle(50, 50, 10)];
  for (let i = 0; i < 8; i++) {
    p.push(poly([rot([48, 44], i * 45), rot([52, 44], i * 45), rot([52, 14], i * 45), rot([48, 14], i * 45)]));
    const [x, y] = rot([50, 10], i * 45); p.push(circle(x, y, 5));
  }
  return { p, d: [circle(50, 50, 4)] };
});

// Motifs of the East: mon of Japan, the gates and towers of Chinese and
// Vietnamese city seals, the great gateways of India.
const turn = (d, deg, cx = 50, cy = 50) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => { const [a, b] = rot([+x, +y], deg, cx, cy); return `${f1(a)} ${f1(b)}`; });
charge("tomoe", "a mitsudomoe", "mitsudomoe", () => {
  // Three commas swirling: a round head, a tail sweeping round the ring.
  const comma = (a) => [circle(...rot([50, 33], a), 11), turn("M39 33Q38 12 58 11Q80 12 86 36Q76 22 62 25Q58 26 60 31Z", a)];
  return { p: [0, 120, 240].flatMap(comma) };
});
charge("sakura", "a cherry blossom", "cherry blossoms", () => {
  const petal = "M50 52C36 42 32 24 42 12L50 20L58 12C68 24 64 42 50 52Z";
  return { p: [0, 72, 144, 216, 288].map((a) => turn(petal, a, 50, 52)), d: [circle(50, 52, 5), ...[0, 72, 144, 216, 288].map((a) => { const [x, y] = rot([50, 38], a + 36, 50, 52); return circle(x, y, 1.8); })] };
});
charge("kikko", "a kikko (tortoise-shell hexagon)", "kikko", () => {
  const hex = (r) => poly([0, 60, 120, 180, 240, 300].map((a) => rot([50, 50 - r], a + 30, 50, 50)));
  return { p: [hex(42) + hex(31)], evenodd: true };
});
charge("torii", "a torii gate", "torii gates", () => ({
  p: ["M4 14Q50 24 96 14L92 26Q50 32 8 26Z", "M14 36H86V44H14Z", "M23 24H32V92H23Z", "M68 24H77V92H68Z", "M46 28H54V36H46Z"],
}));
charge("pagoda", "a pagoda", "pagodas", () => ({
  p: ["M48 4H52V22H48Z", "M14 38L30 26H70L86 38L92 34L88 44H12L8 34Z", "M30 44H70V52H30Z", "M8 62L26 50H74L92 62L98 58L94 68H6L2 58Z",
    "M24 68H76V80H24Z", "M10 80H90V90H10Z"],
  d: ["M44 68V80", "M56 68V80", circle(50, 14, 3)],
}));
charge("gate", "a city gate", "city gates", () => ({
  p: ["M30 8H70V14H30Z", "M36 14H64V22H36Z", "M6 32L20 22H80L94 32L98 28L94 40H6L2 28Z", "M16 40H30V92H16Z", "M70 40H84V92H70Z", "M30 52H70V60H30Z"],
  d: ["M44 14V22", "M56 14V22"],
}));
charge("domedGate", "a domed gateway", "domed gateways", () => ({
  p: ["M24 46H76V92H24ZM40 92V68Q50 54 60 68V92Z", "M34 46C32 34 42 26 50 16C58 26 68 34 66 46Z", "M49 6H51V18H49Z",
    "M12 40H20V92H12Z", "M80 40H88V92H80Z", "M10 40C10 32 16 30 16 24C16 30 22 32 22 40Z", "M78 40C78 32 84 30 84 24C84 30 90 32 90 40Z"],
  evenodd: true, d: ["M28 52H72", "M12 60H20", "M80 60H88"],
}));

// Further afield: the Andes, Persia and Mesopotamia, the Pacific.
charge("chakana", "a chakana", "chakanas", () => ({
  p: ["M38 6H62V18H74V26H82V38H94V62H82V74H74V82H62V94H38V82H26V74H18V62H6V38H18V26H26V18H38ZM50 34A16 16 0 1 0 50.1 34Z"], evenodd: true,
}));
charge("boteh", "a boteh", "botehs", () => ({
  p: ["M64 8Q58 22 66 34C80 50 80 74 64 86C48 96 26 90 22 72C18 54 34 42 46 36C58 30 62 20 64 8Z"],
  d: ["M58 34C70 48 70 70 56 80C44 86 32 80 30 70", circle(46, 66, 6)],
}));
charge("wingedDisc", "a winged sun", "winged suns", () => {
  const wing = "M38 40Q24 22 2 22Q6 30 4 32Q10 38 8 40Q16 46 14 48Q22 54 20 56Q30 60 38 56Z";
  const tail = "M41 58H59L66 84H34Z";
  return { p: [wing, wing.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => `${f1(100 - x)} ${y}`), tail, circle(50, 44, 15)],
    d: ["M8 32Q24 34 36 42", "M12 42Q24 44 36 48", "M92 32Q76 34 64 42", "M88 42Q76 44 64 48", "M44 62L41 80", "M50 62V82", "M56 62L59 80", circle(50, 44, 6)] };
});
charge("rosette", "a rosette", "rosettes", () => {
  const p = [];
  for (let i = 0; i < 12; i++) p.push(turn("M46 30Q44 14 50 8Q56 14 54 30Z", i * 30));
  return { p: [...p, circle(50, 50, 20)], x: [{ d: circle(50, 50, 13) + circle(50, 50, 7), t: "same" }] };
});
charge("turtle", "a turtle", "turtles", () => ({
  p: [ellipse(50, 52, 24, 30), circle(50, 16, 8), "M30 34Q14 22 10 30Q16 40 30 42Z", "M70 34Q86 22 90 30Q84 40 70 42Z",
    "M32 70Q18 80 22 88Q30 84 36 76Z", "M68 70Q82 80 78 88Q70 84 64 76Z", "M47 80L50 92L53 80Z"],
  d: ["M50 30L58 38L58 50L50 56L42 50L42 38L50 30", "M50 56V70", "M42 50L32 56", "M58 50L68 56", "M42 38L32 34", "M58 38L68 34", "M58 62L50 70L42 62"],
}));
charge("fishhook", "a fish-hook", "fish-hooks", () => ({
  p: ["M54 6A8 8 0 1 1 53.9 22H58V58Q58 88 36 88Q16 86 18 60L10 66L18 46L30 62L24 60Q24 76 36 76Q48 76 48 58V22H50A8 8 0 0 1 54 6Z"],
  d: [circle(54, 14, 3)],
}));
charge("hibiscus", "a hibiscus flower", "hibiscus flowers", () => {
  const petal = "M50 50C34 44 28 22 40 12Q50 8 54 16Q62 10 66 20C72 34 62 46 50 50Z";
  return { p: [0, 72, 144, 216, 288].map((a) => turn(petal, a)), d: [...[0, 72, 144, 216, 288].map((a) => turn("M50 50L50 26", a + 36)), circle(50, 50, 6), "M50 50L70 20", circle(70, 20, 3), circle(66, 25, 2), circle(73, 25, 2)] };
});

function placements(at, n, L) {
  const cy = L.cy;
  switch (at) {
    case "chief": { // on the chief band
      const y = L.chiefY, sp = L.spread;
      return n === 1 ? [[50, y, 0.25]] : n === 2 ? [[50 - sp * 0.65, y, 0.23], [50 + sp * 0.65, y, 0.23]] : [[50 - sp, y, 0.22], [50, y, 0.22], [50 + sp, y, 0.22]];
    }
    case "dchief": return [[24, 24, 0.24]];
    case "schief": return [[76, 24, 0.24]];
    case "chiefPoint": return [[50, 22, 0.3]];
    case "base": return n === 1 ? [[50, L.base + 4, 0.3]] : [[34, L.base + 2, 0.24], [66, L.base + 2, 0.24]];
    case "dex": return [[29, cy, 0.46]];
    case "sin": return [[71, cy, 0.46]];
    case "fess": return n === 2 ? [[29, cy, 0.4], [71, cy, 0.4]] : [[20, cy, 0.27], [50, cy, 0.27], [80, cy, 0.27]];
    case "pale":
      return n === 2 ? [[50, cy - 4, 0.3], [50, cy + 30, 0.3]] : [[50, cy - 30, 0.24], [50, cy, 0.24], [50, cy + 30, 0.24]];
    case "high": return [[50, cy - 8, 0.6]];
    // About an ordinary: two above a chevron and one below; one each side of a bend; in the quarters of a cross.
    case "aboutChevron": return [[26, cy - 22, 0.27], [74, cy - 22, 0.27], [50, cy + 38, 0.27]];
    case "aboutBend": return [[72, cy - 24, 0.32], [28, cy + 30, 0.32]];
    case "aboutBendSinister": return [[28, cy - 24, 0.32], [72, cy + 30, 0.32]];
    case "quarters": return [[24, cy - 25, 0.24], [76, cy - 25, 0.24], [24, cy + 27, 0.24], [76, cy + 27, 0.24]];
    case "onFess": return [[20, cy, 0.17], [50, cy, 0.17], [80, cy, 0.17]];
    // In orle, always balanced: three in chief, the rest down both flanks in pairs, one in base if odd.
    case "orle": {
      const s = 0.14;
      // Round shields and seals: evenly round a circle, from the top.
      if (L === LAYOUT.roundel || L === LAYOUT.oval || L === LAYOUT.seal) {
        const [rx, ry] = L === LAYOUT.oval ? [32, 42] : [34, 34], m = Math.max(6, n);
        return Array.from({ length: m }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / m; return [50 + rx * Math.cos(a), 60 + ry * Math.sin(a), s]; });
      }
      if (n <= 6) return [[24, 17, s], [76, 17, s], [15, 50, s], [85, 50, s], [32, 88, s], [68, 88, s]];
      if (n === 7) return [[24, 17, s], [76, 17, s], [15, 44, s], [85, 44, s], [21, 72, s], [79, 72, s], [50, 96, s]];
      if (n === 8) return [[50, 13, s], [24, 17, s], [76, 17, s], [15, 44, s], [85, 44, s], [21, 72, s], [79, 72, s], [50, 96, s]];
      return [[50, 13, s], [24, 17, s], [76, 17, s], [15, 42, s], [85, 42, s], [19, 68, s], [81, 68, s], [33, 90, s], [67, 90, s]];
    }
    case "small": return [[50, cy + 2, 0.4]];
    case "saltireAbout": return [[50, cy - 32, 0.22], [22, cy + 2, 0.22], [78, cy + 2, 0.22], [50, cy + 36, 0.22]];
    case "aboutPall": return [[50, 14, 0.2], [20, cy + 26, 0.22], [80, cy + 26, 0.22]];
    case "chiefRow": return [[24, 18, 0.2], [50, 18, 0.2], [76, 18, 0.2]];
    case "onQuarter": return [[22, cy * 0.42, 0.24]];
    case "aboutFess": return [[29, cy - 30, 0.3], [71, cy - 30, 0.3], [50, cy + 32, 0.3]];
    case "c":
    default:
      if (n === 2) return [[29, cy, 0.42], [71, cy, 0.42]];
      if (n === 3) return [[29, cy - 15, 0.38], [71, cy - 15, 0.38], [50, cy + 24, 0.38]];
      if (n === 4) return [[29, cy - 17, 0.32], [71, cy - 17, 0.32], [29, cy + 19, 0.32], [71, cy + 19, 0.32]];
      if (n === 5) return [[50, cy - 26, 0.25], [23, cy, 0.25], [50, cy, 0.25], [77, cy, 0.25], [50, cy + 26, 0.25]];
      return [[50, cy + 2, 0.74]];
  }
}

// ------------------------------------------------------------------ Drawing
let uid = 0;
function drawCharge(c, x, y, size, extraRot = 0) {
  const def = CH[c.k];
  if (!def) return "";
  const g = def.draw();
  const bodyT = g.proper ?? c.t;
  const fill = TINCT[bodyT] ?? TINCT.a, det = detailOn(bodyT);
  // A part in another tincture; in the charge's own, it's drawn in the detail colour.
  const partFill = (t) => (t === "same" ? fill : t === bodyT ? det : TINCT[t] ?? det);
  const sw = f1(2.2);
  const r = (c.rot ?? 0) + extraRot;
  const tf = `translate(${f1(x)} ${f1(y)}) scale(${f1(size * 100) / 100}) ${r ? `rotate(${r} 0 0) ` : ""}translate(-50 -50)${g.mirror ? " translate(100 0) scale(-1 1)" : ""}`;
  let out = `<g transform="${tf}">`;
  const rule = g.evenodd ? ` fill-rule="evenodd"` : "";
  for (const e of g.under ?? []) out += `<path d="${e.d}" fill="${partFill(e.t)}" stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round"/>`;
  // Outline first (a fatter stroke under the fill), so overlapping parts of a
  // charge read as one shape.
  for (const d of g.p) out += `<path d="${d}" fill="${det}" stroke="${det}" stroke-width="${f1(sw * 2)}" stroke-linejoin="round"${rule}/>`;
  for (const d of g.p) out += `<path d="${d}" fill="${fill}"${rule}/>`;
  if (c.t === "e") out += ermineOver(g.p.join(""), size);
  for (const e of g.x ?? []) {
    let clip = "";
    if (e.clip) { const id = `xc${++uid}`; out += `<clipPath id="${id}"><path d="${e.clip}"/></clipPath>`; clip = ` clip-path="url(#${id})"`; }
    // alt: in the charge's own tincture, it takes another (a gold rose is seeded red).
    const pf = e.alt && e.t === bodyT ? TINCT[isMetal(bodyT) ? "g" : "o"] : partFill(e.t);
    out += `<path d="${e.d}" fill="${pf}" stroke="${LINE}" stroke-width="1.3" stroke-linejoin="round"${clip}/>`;
  }
  for (const d of g.d ?? []) {
    const isLine = !/Z/i.test(d);
    out += isLine ? `<path d="${d}" fill="none" stroke="${det}" stroke-width="2.4" stroke-linecap="round"/>` : `<path d="${d}" fill="${det}"/>`;
  }
  if (g.ringEyes) out += `<path d="${circle(42, 25, 3.5)}${circle(58, 25, 3.5)}" fill="${fill}"/>`;
  out += `</g>`;
  return out;
}
function ermineOver() { return ""; }   // ermine charges are drawn plain argent

// Ermine spots over a rectangle, clipped to it.
function ermineSpots(x0, y0, x1, y1) {
  let s = "";
  let row = 0;
  for (let y = y0 + 7; y < y1; y += 13, row++) {
    for (let x = x0 + (row % 2 ? 12 : 4); x < x1; x += 16) {
      s += `M${f1(x)} ${f1(y - 4)}L${f1(x + 1.6)} ${f1(y + 2)}L${f1(x + 3)} ${f1(y + 5)}L${f1(x)} ${f1(y + 3.6)}L${f1(x - 3)} ${f1(y + 5)}L${f1(x - 1.6)} ${f1(y + 2)}Z`;
      s += circle(x, y - 5.5, 1.2) + circle(x - 2.2, y - 3.6, 1.1) + circle(x + 2.2, y - 3.6, 1.1);
    }
  }
  return `<path d="${s}" fill="${TINCT.s}"/>`;
}
function fillRect(t, x, y, w, h) {
  let s = `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${TINCT[t] ?? TINCT.a}"/>`;
  if (t === "e") s += ermineSpots(x, y, x + w, y + h);
  if (t === "w") s = `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${TINCT.a}"/>` + vairBells(x, y, x + w, y + h);
  return s;
}
function fillPath(t, d) {
  return `<path d="${d}" fill="${TINCT[t] ?? TINCT.a}"/>`;
}

// Vair: rows of blue bells on silver, each row set half a bell along.
function vairBells(x0, y0, x1, y1) {
  let d = "", row = 0;
  for (let y = y0; y < y1; y += 14, row++) {
    for (let x = x0 - (row % 2 ? 8 : 0); x < x1; x += 16) d += `M${f1(x)} ${f1(y + 14)}V${f1(y + 8)}L${f1(x + 4)} ${f1(y + 5)}V${f1(y)}H${f1(x + 12)}V${f1(y + 5)}L${f1(x + 16)} ${f1(y + 8)}V${f1(y + 14)}Z`;
  }
  return `<path d="${d}" fill="${TINCT.b}"/>`;
}

// ------------------------------------------------------- Lines of partition
// A line across the shield (or down it) in one of the heralds' shapes. `at`
// is where it runs; `bow` the side the ordinary lies (1: below or right),
// which the scallops of an engrailed line face. Returns the path (starting
// with L) and where along the line it began and ended.
const LINES = ["indented", "dancetty", "embattled", "wavy", "engrailed", "invected", "nebuly"];
function edge(kind, at, bow = 1, vertical = false) {
  const P = (s, t) => (vertical ? `${f1(at + t)} ${f1(s)}` : `${f1(s)} ${f1(at + t)}`);
  const per = { indented: 10, dancetty: 34, embattled: 16, wavy: 22, engrailed: 13, invected: 13, nebuly: 18 }[kind] ?? 0;
  const amp = { indented: 4, dancetty: 9, embattled: 4, wavy: 4.5, engrailed: 4, invected: 4, nebuly: 4.5 }[kind] ?? 0;
  const mid = vertical ? 60 : 50, lo = -24, hi = vertical ? 144 : 124;
  if (!per) return { d: `L${P(lo, 0)}L${P(hi, 0)}`, a: lo, b: hi };
  const a = mid - Math.ceil((mid - lo) / per) * per;
  let s = a, d = "";
  if (kind === "indented" || kind === "dancetty") {
    d = `L${P(s, -amp)}`;
    for (; s < hi; s += per) d += `L${P(s + per / 2, amp)}L${P(s + per, -amp)}`;
  } else if (kind === "embattled") {
    d = `L${P(s, amp)}`;
    for (; s < hi; s += per) d += `L${P(s + per / 4, amp)}L${P(s + per / 4, -amp)}L${P(s + (3 * per) / 4, -amp)}L${P(s + (3 * per) / 4, amp)}L${P(s + per, amp)}`;
  } else if (kind === "wavy") {
    d = `L${P(s, 0)}`;
    for (; s < hi; s += per) d += `Q${P(s + per / 4, -amp)} ${P(s + per / 2, 0)}Q${P(s + (3 * per) / 4, amp)} ${P(s + per, 0)}`;
  } else if (kind === "engrailed" || kind === "invected") {
    const k = (kind === "engrailed" ? 1 : -1) * bow * amp * 2;
    d = `L${P(s, 0)}`;
    for (; s < hi; s += per) d += `Q${P(s + per / 2, k)} ${P(s + per, 0)}`;
  } else if (kind === "nebuly") {
    d = `L${P(s, 0)}`;
    for (; s < hi; s += per) d += `C${P(s, -amp * 1.7)} ${P(s + per / 2, -amp * 1.7)} ${P(s + per / 2, 0)}C${P(s + per / 2, amp * 1.7)} ${P(s + per, amp * 1.7)} ${P(s + per, 0)}`;
  }
  return { d, a, b: s };
}
// The part of the shield on one side of a line: "below"/"above" a line across,
// "right"/"left" of one down.
function sideOf(kind, at, side) {
  const vertical = side === "left" || side === "right";
  const e = edge(kind, at, side === "below" || side === "right" ? 1 : -1, vertical);
  const far = side === "below" ? 160 : side === "above" ? -40 : side === "right" ? 160 : -40;
  return vertical ? `M${far} ${f1(e.a)}${e.d}L${far} ${f1(e.b)}Z` : `M${f1(e.a)} ${far}${e.d}L${f1(e.b)} ${far}Z`;
}
function strokeEdge(kind, at, bow, vertical, w = 1.4) {
  const e = edge(kind, at, bow, vertical);
  return `<path d="M${e.d.slice(1)}" fill="none" stroke="${LINE}" stroke-width="${w}" stroke-linejoin="round"/>`;
}
// A band between two lines (a fess, a pale), drawn in its tincture.
function bandBetween(kind, a1, a2, vertical, t) {
  const id = `bb${++uid}`;
  const one = sideOf(kind, a1, vertical ? "right" : "below"), two = sideOf(kind, a2, vertical ? "left" : "above");
  return `<clipPath id="${id}"><path d="${two}"/></clipPath><g clip-path="url(#${id})">${fillPath(t, one)}${t === "e" ? `<g>${ermineSpots(-10, -10, 110, 130)}</g>` : ""}</g>` +
    strokeEdge(kind, a1, 1, vertical) + strokeEdge(kind, a2, -1, vertical);
}

// The field: one tincture, or divided.
function drawField(f, L, shapeKey) {
  if (typeof f === "string") return fillRect(f, -10, -10, 120, 140);
  if (!Array.isArray(f)) return fillRect("a", -10, -10, 120, 140);
  const [div, a, b] = f;
  if (div === "quarterly4") {
    // Four coats: the realm's arms across the ages.
    const [, q1, q2, q3, q4] = f;
    const one = (part, x, y) => {
      const id = `q${++uid}`;
      return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="50" height="${y ? 70 : 60}"/></clipPath>` +
        `<g clip-path="url(#${id})"><g transform="translate(${x} ${y}) scale(0.5)">${typeof part === "string" ? fillRect(part, -10, -10, 120, 140) : drawArmsBody(part, shapeKey, true)}</g></g>`;
    };
    return one(q1, 0, 0) + one(q2, 50, 0) + one(q3, 0, 60) + one(q4 ?? q1, 50, 60) + `<path d="M50 -10V130M-10 60H110" stroke="${LINE}" stroke-width="1"/>`;
  }
  if (div === "quarterly") {
    // Two tinctures or two coats alternating: first and fourth, second and third.
    const mid = 60;
    const q = (part, x, y) => {
      if (typeof part === "string") return fillRect(part, x - (x ? 0 : 10), y - (y ? 0 : 10), 60, 70);
      const id = `q${++uid}`;
      return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="50" height="${y ? 70 : mid}"/></clipPath>` +
        `<g clip-path="url(#${id})"><g transform="translate(${x} ${y}) scale(0.5)">${drawArmsBody(part, shapeKey, true)}</g></g>`;
    };
    return q(a, 0, 0) + q(b, 50, 0) + q(b, 0, mid) + q(a, 50, mid) +
      `<path d="M50 -10V130M-10 ${mid}H110" stroke="${LINE}" stroke-width="1"/>`;
  }
  let s = fillRect(a, -10, -10, 120, 140);
  const cy = L.cy;
  switch (div) {
    case "perPale": s += f[3] ? fillPath(b, sideOf(f[3], 50, "right")) + strokeEdge(f[3], 50, 1, true, 1) : fillRect(b, 50, -10, 60, 140); break;
    case "perFess": s += f[3] ? fillPath(b, sideOf(f[3], cy, "below")) + strokeEdge(f[3], cy, 1, false, 1) : fillRect(b, -10, cy, 120, 140); break;
    case "bendy": case "bendySinister": {
      let g = "";
      for (let i = -7; i <= 7; i += 2) g += fillRect(b, -80, 60 + i * 11 - 5.5, 260, 11);
      s += `<g transform="rotate(${div === "bendy" ? 45 : -45} 50 60)">${g}</g>`;
      break;
    }
    case "chevronny":
      for (let k = -4; k <= 4; k += 2) { const o = k * 13; s += fillPath(b, `M-10 ${cy + 46 + o}L50 ${cy - 16 + o}L110 ${cy + 46 + o}V${cy + 59 + o}L50 ${cy - 3 + o}L-10 ${cy + 59 + o}Z`); }
      break;
    case "gyronny":
      for (let i = 1; i < 8; i += 2) {
        const p1 = rot([50, cy - 160], i * 45, 50, cy), p2 = rot([50, cy - 160], (i + 1) * 45, 50, cy);
        s += fillPath(b, poly([[50, cy], p1, p2]));
      }
      break;
    case "lozengy":
      for (let y = -14; y < 140; y += 28) for (let x = -16; x < 120; x += 16) s += fillPath(b, `M${x} ${y - 14}L${x + 8} ${y}L${x} ${y + 14}L${x - 8} ${y}Z`);
      break;
    case "perBend": s += fillPath(b, "M-10 -2L110 118V130H-10Z"); break;
    case "perBendSinister": s += fillPath(b, "M110 -2L-10 118V130H110Z"); break;
    case "perChevron": s += fillPath(b, `M-10 ${cy + 52}L50 ${cy - 8}L110 ${cy + 52}V130H-10Z`); break;
    case "perSaltire": s += fillPath(b, `M-10 -10L50 ${cy}L-10 130Z`) + fillPath(b, `M110 -10L50 ${cy}L110 130Z`); break;
    case "barry": for (let y = 0; y < 120; y += 24) s += fillRect(b, -10, y + 12, 120, 12); break;
    case "paly": for (let x = 0; x < 100; x += 22) s += fillRect(b, x + 11, -10, 11, 140); break;
    case "checky": for (let y = 0; y < 120; y += 20) for (let x = 0; x < 100; x += 20) if (((x + y) / 20) % 2) s += fillRect(b, x, y, 20, 20); break;
    default: break;
  }
  return s;
}

function wavyBand(y, h, x0 = -10, x1 = 110, amp = 4, period = 20) {
  // A band with wavy edges, from x0 to x1, centred on y.
  let top = `M${x0} ${f1(y - h / 2)}`, bottom = "";
  for (let x = x0; x < x1; x += period) {
    top += `Q${f1(x + period / 4)} ${f1(y - h / 2 - amp)} ${f1(x + period / 2)} ${f1(y - h / 2)}T${f1(x + period)} ${f1(y - h / 2)}`;
  }
  bottom = `L${x1} ${f1(y + h / 2)}`;
  for (let x = x1; x > x0; x -= period) {
    bottom += `Q${f1(x - period / 4)} ${f1(y + h / 2 - amp)} ${f1(x - period / 2)} ${f1(y + h / 2)}T${f1(x - period)} ${f1(y + h / 2)}`;
  }
  return top + bottom + "Z";
}

function drawOrdinary(o, L, shapeKey) {
  const col = TINCT[o.t] ?? TINCT.a, line = `stroke="${LINE}" stroke-width="1.4"`;
  const cy = L.cy;
  const P = (d) => `<path d="${d}" fill="${col}" ${line}/>` + (o.t === "e" ? `<g>${ermineSpots(0, 0, 100, 120)}</g>` : "");
  switch (o.k) {
    case "cross": return P(`M39 -10H61V${cy - 11}H110V${cy + 11}H61V130H39V${cy + 11}H-10V${cy - 11}H39Z`);
    case "saltire": return P(`M-10 -2L4 -14L50 ${cy - 14}L96 -14L110 -2L64 ${cy}L110 ${cy + 64}L96 ${cy + 76}L50 ${cy + 14}L4 ${cy + 76}L-10 ${cy + 64}L36 ${cy}Z`);
    case "fess": return o.line ? bandBetween(o.line, cy - 13, cy + 13, false, o.t) : P(`M-10 ${cy - 13}H110V${cy + 13}H-10Z`);
    case "pale": return o.line ? bandBetween(o.line, 37, 63, true, o.t) : P("M37 -10H63V130H37Z");
    case "bars": return P(`M-10 ${cy - 19}H110V${cy - 8}H-10Z`) + P(`M-10 ${cy + 8}H110V${cy + 19}H-10Z`);
    case "chevronels": return [-20, 0, 20].map((k) => P(`M-10 ${cy + 46 + k}L50 ${cy - 16 + k}L110 ${cy + 46 + k}V${cy + 55 + k}L50 ${cy - 7 + k}L-10 ${cy + 55 + k}Z`)).join("");
    case "quarter": return P(`M-10 -10H50V${cy}H-10Z`);
    case "gyron": return P(`M-10 -10L50 ${cy}H-10Z`);
    case "pall": return P(`M-10 -2L4 -14L50 ${cy - 10}L96 -14L110 -2L57 ${cy + 4}V130H43V${cy + 4}Z`);
    case "flaunches": return P(`M-10 -10Q60 ${cy} -10 130Z`) + P(`M110 -10Q40 ${cy} 110 130Z`);
    case "fret": {
      const band = (deg) => `<g transform="rotate(${deg} 50 ${cy})">${P(`M-40 ${cy - 4.5}H140V${cy + 4.5}H-40Z`)}</g>`;
      return band(45) + band(-45) + `<path d="M50 ${cy - 31}L81 ${cy}L50 ${cy + 31}L19 ${cy}ZM50 ${cy - 19}L69 ${cy}L50 ${cy + 19}L31 ${cy}Z" fill-rule="evenodd" fill="${col}" ${line}/>`;
    }
    case "inescutcheon": return `<g transform="translate(50 ${cy + 2}) scale(0.44) translate(-50 -60)"><path d="${SHAPES.heater.d}" fill="${col}" stroke="${LINE}" stroke-width="4"/></g>`;
    case "bend": return P("M-10 6L4 -8L110 98L96 112Z");
    case "bendSinister": return P("M110 6L96 -8L-10 98L4 112Z");
    case "bendlets": return [0, 1, 2].map((i) => P(`M-10 ${-12 + i * 22}L-2 ${-20 + i * 22}L110 ${92 + i * 22}L102 ${100 + i * 22}Z`)).join("");
    case "chevron": return P(`M-10 ${cy + 46}L50 ${cy - 16}L110 ${cy + 46}V${cy + 66}L50 ${cy + 4}L-10 ${cy + 66}Z`);
    case "pile": return P(`M22 -10H78L50 ${cy + 40}Z`);
    case "base": return o.line ? fillPath(o.t, sideOf(o.line, L.base + 4, "below")) + strokeEdge(o.line, L.base + 4, 1, false) : P(`M-10 ${L.base + 4}H110V130H-10Z`);
    case "fessWavy": return P(wavyBand(cy, 18));
    case "barsWavy": {
      const n = o.n ?? 2, step = 12, start = (o.at === "c" ? cy : L.base) - ((n - 1) * step) / 2;
      let s = "";
      for (let i = 0; i < n; i++) s += P(wavyBand(start + i * step, 6.5));
      return s;
    }
    case "bendWavy": return `<g transform="rotate(50 50 ${cy})">${P(wavyBand(cy, 18, -40, 140))}</g>`;
    case "pallets": { let s = ""; for (let i = 0; i < 4; i++) s += P(`M${12 + i * 21} -10H${22 + i * 21}V130H${12 + i * 21}Z`); return s; }
    case "bordure": return "";   // drawn last
    default: return "";
  }
}

// Everything inside the shield, before clipping.
function drawArmsBody(spec, shapeKey, inner = false) {
  const L = layoutOf(shapeKey);
  let s = drawField(spec.f ?? "a", L, shapeKey);
  // Semé: the field strewn with small charges.
  // Rows set alternately on and between the same columns, centred on the pale.
  if (spec.semy) for (let y = 8, r = 0; y < 124; y += 15, r++) for (let x = r % 2 ? 0 : 10; x <= 100; x += 20) s += drawCharge(spec.semy, x, y, 0.11);
  for (const o of spec.o ?? []) s += drawOrdinary(o, L, shapeKey);
  for (const c of spec.c ?? []) {
    const spots = placements(c.at ?? "c", c.n ?? 1, L);
    for (const [x, y, size] of spots) s += drawCharge(c, x, y, size * (c.s ?? 1) * (L.scale ?? 1));
  }
  if (spec.chief) {
    s += spec.chief.line ? fillPath(spec.chief.t, sideOf(spec.chief.line, L.chief, "above")) + strokeEdge(spec.chief.line, L.chief, -1, false)
      : fillRect(spec.chief.t, -10, -10, 120, L.chief + 10) + `<path d="M-10 ${L.chief}H110" stroke="${LINE}" stroke-width="1.4"/>`;
    const cc = spec.chief.c;
    if (cc) for (const [x, y, size] of placements("chief", cc.n ?? 1, L)) s += drawCharge(cc, x, y, size * (L.scale ?? 1));
  }
  if (spec.canton) {
    const w = 40, h = Math.round(L.chief * 1.25);
    if (spec.canton.arms) {
      const id = `cn${++uid}`;
      s += `<clipPath id="${id}"><rect x="0" y="0" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">` +
        `<g transform="scale(0.4) translate(0 0)">${drawArmsBody(spec.canton.arms, "heater", true)}</g></g>`;
    } else {
      s += fillRect(spec.canton.t, -10, -10, w + 10, h + 10);
      if (spec.canton.c) s += drawCharge(spec.canton.c, w / 2, h / 2, 0.22);
    }
    s += `<path d="M${w} -10V${h}H-10" fill="none" stroke="${LINE}" stroke-width="1.4"/>`;
  }
  if (spec.label) {
    // A label of three points, across the top: a younger son's mark, here a
    // commander's, who bears his city's arms.
    const y = Math.max(8, L.chiefY - 8), col = TINCT[spec.label.t] ?? TINCT.g;
    let d = `M14 ${y}H86V${y + 5}H14Z`;
    for (const x of [28, 50, 72]) d += `M${x - 5} ${y + 5}H${x + 5}L${x + 7} ${y + 17}H${x - 7}Z`;
    s += `<path d="${d}" fill="${col}" stroke="${LINE}" stroke-width="1.3" stroke-linejoin="round"/>`;
  }
  return s;
}

function svg(spec, opts = {}) {
  const shapeKey = SHAPES[opts.shape] ? opts.shape : "heater";
  const shape = SHAPES[shapeKey];
  const id = `cl${++uid}`;
  const crown = opts.crown ?? spec.crown ?? null;    // "mural" or "royal", above the shield
  const top = crown ? -34 : 0;
  let body = drawArmsBody(spec, shapeKey);
  // The bordure: the shield's own outline, drawn fat and clipped inside it.
  if (spec.bord) {
    const bt = spec.bord.t;
    body += `<path d="${shape.d}" fill="none" stroke="${LINE}" stroke-width="24"/><path d="${shape.d}" fill="none" stroke="${TINCT[bt] ?? TINCT.a}" stroke-width="21"/>`;
    if (spec.bord.c) body += bordureCharges(spec.bord.c, shapeKey);
  }
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} 100 ${120 - top}" width="${opts.width ?? 100}" height="${opts.height ?? 120 - top}">`;
  out += `<defs><clipPath id="${id}"><path d="${shape.d}"/></clipPath></defs>`;
  out += `<g clip-path="url(#${id})">${body}</g>`;
  out += `<path d="${shape.d}" fill="none" stroke="${LINE}" stroke-width="3"/>`;
  if (crown) out += crownAbove(crown);
  out += `</svg>`;
  return out;
}
function bordureCharges(c, shapeKey) {
  const n = Math.max(1, Math.min(12, c.n ?? 8));
  let pts;
  if (shapeKey === "roundel" || shapeKey === "oval") {
    // Round the middle of the bordure, starting at the top.
    const [cx, cy, rx, ry] = shapeKey === "roundel" ? [50, 60, 42, 42] : [50, 60, 40, 50];
    pts = [];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  } else {
    // Down both sides and round the base of a shield, in pairs from the top.
    const ring = [[50, 7], [7, 14], [93, 14], [7, 38], [93, 38], [8, 62], [92, 62], [16, 84], [84, 84], [33, 102], [67, 102], [50, 109]];
    const order = n % 2 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 11];
    pts = order.slice(0, n).map((i) => ring[i]);
    if (shapeKey === "seal") pts = pts.map(([x, y]) => [x, Math.max(18, y)]);
  }
  let s = "";
  for (const [x, y] of pts) s += drawCharge(c, x, y, 0.15);
  return s;
}
function crownAbove(kind) {
  const g = TINCT.o;
  if (kind === "royal") {
    return `<g transform="translate(25 -32) scale(0.5)"><path d="M18 80H82V66L90 34L72 50L62 26L50 46L38 26L28 50L10 34L18 66Z" fill="${g}" stroke="${LINE}" stroke-width="3"/></g>`;
  }
  // A mural crown: a city wall of towers, as continental cities bear.
  let d = "";
  for (let i = 0; i < 5; i++) d += crenTower(14 + i * 15, 25 + i * 15, -30, -6, 2);
  return `<path d="M10 -14H90V-2H10Z" fill="${g}" stroke="${LINE}" stroke-width="1.6"/><path d="${d}" fill="${g}" stroke="${LINE}" stroke-width="1.6"/>`;
}

const uriCache = new Map();
function dataUri(spec, opts = {}) {
  const key = JSON.stringify([spec, opts.shape, opts.crown]);
  let u = uriCache.get(key);
  if (!u) {
    u = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(spec, opts));
    if (uriCache.size > 400) uriCache.clear();
    uriCache.set(key, u);
  }
  return u;
}

// ------------------------------------------------------------------ Blazon
const ORD_NAME = {
  cross: "a cross", saltire: "a saltire", fess: "a fess", pale: "a pale", bend: "a bend", bendSinister: "a bend sinister",
  bendlets: "three bendlets", chevron: "a chevron", pile: "a pile", base: "a base", fessWavy: "a fess wavy",
  barsWavy: "bars wavy", bendWavy: "a bend wavy", pallets: "four pallets", baseWavy: "a base wavy",
  bars: "two bars", chevronels: "three chevronels", quarter: "a quarter", gyron: "a gyron", pall: "a pall", flaunches: "two flaunches", fret: "a fret", inescutcheon: "an inescutcheon",
};
const DIV_NAME = { bendy: "Bendy", bendySinister: "Bendy sinister", chevronny: "Chevronny", gyronny: "Gyronny", lozengy: "Lozengy", perPale: "Per pale", perFess: "Per fess", perBend: "Per bend", perBendSinister: "Per bend sinister", perChevron: "Per chevron", perSaltire: "Per saltire", barry: "Barry", paly: "Paly", checky: "Checky" };
const NUM = ["", "a", "two", "three", "four", "five", "six", "seven", "eight"];
const AT_NAME = { aboutChevron: "between ", aboutBend: "between ", aboutBendSinister: "between ", quarters: "between ", saltireAbout: "between ", aboutPall: "between ",
  onFess: "on the fess ", orle: "in orle ", small: "", chiefRow: "in chief ", onQuarter: "on the quarter ", aboutFess: "", dchief: "in dexter chief ", schief: "in sinister chief ", chiefPoint: "in chief ", base: "in base ", dex: "to dexter ", sin: "to sinister ", pale: "in pale ", fess: "in fess " };
function chargeText(c) {
  const def = CH[c.k];
  if (!def) return "";
  const n = c.n ?? 1;
  const what = n === 1 ? def.name : `${NUM[n] ?? n} ${def.plural}`;
  if (def.draw().proper) return `${AT_NAME[c.at] ?? ""}${what}`.trim();
  return `${AT_NAME[c.at] ?? ""}${what} ${TNAME[c.t] ?? ""}`.trim();
}
function blazon(spec) {
  const parts = [];
  const f = spec.f ?? "a";
  if (typeof f === "string") parts.push(cap(TNAME[f]));
  else if (f[0] === "quarterly4") parts.push("Quarterly of four coats");
  else if (f[0] === "quarterly") parts.push(`Quarterly, ${typeof f[1] === "string" ? TNAME[f[1]] : `first and fourth ${blazon(f[1]).replace(/^./, (m) => m.toLowerCase())}`}; ${typeof f[2] === "string" ? TNAME[f[2]] : `second and third ${blazon(f[2]).replace(/^./, (m) => m.toLowerCase())}`}`);
  else parts.push(`${DIV_NAME[f[0]] ?? "Party"}${f[3] ? ` ${f[3]}` : ""} ${TNAME[f[1]]} and ${TNAME[f[2]]}`);
  if (spec.semy) parts[0] += ` semé of ${CH[spec.semy.k]?.plural ?? spec.semy.k} ${TNAME[spec.semy.t]}`;
  const rest = [];
  for (const o of spec.o ?? []) {
    let w = ORD_NAME[o.k] ?? o.k;
    if (o.k === "barsWavy") w = `${NUM[o.n ?? 2]} bars wavy`;
    rest.push(`${w}${o.line ? ` ${o.line}` : ""} ${TNAME[o.t]}`);
  }
  for (const c of spec.c ?? []) rest.push(chargeText(c));
  let text = parts[0] + (rest.length ? ", " + rest.join(", ") : "");
  if (spec.chief) text += `; on a chief${spec.chief.line ? ` ${spec.chief.line}` : ""} ${TNAME[spec.chief.t]}${spec.chief.c ? ` ${chargeText({ ...spec.chief.c, at: null })}` : ""}`.replace(/^; on a chief (\w+)$/, "; a chief $1");
  if (spec.chief && !spec.chief.c) text = text.replace(/; on a chief ((?:\S+ )?\S+)$/, "; a chief $1");
  if (spec.canton) text += spec.canton.arms ? `; a canton of ${spec.canton.of ? `the arms of ${spec.canton.of}` : "the old arms"}` : `; a canton ${TNAME[spec.canton.t]}${spec.canton.c ? ` charged with ${chargeText(spec.canton.c)}` : ""}`;
  if (spec.bord) text += `; a bordure ${TNAME[spec.bord.t]}${spec.bord.c ? ` charged with ${chargeText(spec.bord.c)}` : ""}`;
  if (spec.label) text += `; a label of three points ${TNAME[spec.label.t]}`;
  if (spec.crown === "royal") text += "; ensigned with a royal crown";
  return text;
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ------------------------------------------------- Arms of famous cities
// Simplified from the real arms (or, before arms, the city's old emblem), as
// they'd be drawn from this mod's charges. Keys and alternative names are
// matched on plain, accent-free lower case.
const C = (k, t, n, at, more) => ({ k, t, ...(n && n !== 1 ? { n } : {}), ...(at ? { at } : {}), ...(more ?? {}) });
const FAMOUS = [
  ["London", ["londinium", "lundenwic", "lunden"], { f: "a", o: [{ k: "cross", t: "g" }], c: [C("sword", "g", 1, "dchief")] }],
  ["York", ["eboracum", "jorvik", "eoforwic"], { f: "a", o: [{ k: "cross", t: "g" }], c: [C("lion", "o", 1, "dchief"), C("lion", "o", 1, "schief")] }],
  ["Paris", ["lutetia", "lutece"], { f: "g", c: [C("ship", "a")], chief: { t: "b", c: C("fleur", "o", 3) } }],
  ["Rome", ["roma", "roma augusta"], { f: "g", o: [{ k: "bend", t: "o" }], c: [C("crossCouped", "o", 1, "dchief")] }],
  ["Madrid", ["mayrit", "magerit"], { f: "a", c: [C("tree", "v", 1, "sin"), C("bearRampant", "s", 1, "dex")], bord: { t: "b", c: C("mullet", "a", 7) } }],
  ["Barcelona", ["barcino"], { f: ["quarterly", { f: "a", o: [{ k: "cross", t: "g" }] }, { f: "o", o: [{ k: "pallets", t: "g" }] }] }],
  ["Valencia", ["valentia"], { f: "o", o: [{ k: "pallets", t: "g" }], c: [C("crown", "o", 1, "chiefPoint", { s: 1.1 })] }],
  ["Zaragoza", ["caesaraugusta", "saraqusta", "saragossa"], { f: "g", c: [C("lion", "o")] }],
  ["Granada", ["garnata", "gharnata"], { f: "a", c: [C("pomegranate", "g")] }],
  ["Toledo", ["toletum", "tulaytula"], { f: "o", c: [C("eagle2", "s")] }],
  ["Sevilla", ["seville", "hispalis", "ishbiliya"], { f: "b", c: [C("crown", "o", 1, "chiefPoint"), C("lion", "o", 2, "fess")] }],
  ["Lisbon", ["lisboa", "olisipo", "al ushbuna"], { f: "a", o: [{ k: "barsWavy", t: "b", n: 3 }], c: [C("ship", "s", 1, "high"), C("bird", "s", 1, "chiefPoint", { s: 0.7 })] }],
  ["Porto", ["portus cale", "oporto"], { f: "b", o: [{ k: "barsWavy", t: "a", n: 3 }], c: [C("castle", "o", 1, "high")] }],
  ["Berlin", ["berlin colln", "colln"], { f: "a", c: [C("bearRampant", "s")] }],
  ["Bern", ["berne"], { f: "g", o: [{ k: "bend", t: "o" }], c: [C("bear", "s", 1, "c", { rot: -38, s: 0.85 })] }],
  ["Hamburg", ["hammaburg"], { f: "g", c: [C("castle", "a")] }],
  ["Bremen", [], { f: "g", c: [C("key", "a", 1, "c", { rot: 45 })] }],
  ["Cologne", ["koln", "colonia agrippina", "colonia", "keulen"], { f: "a", chief: { t: "g", c: C("crown", "o", 3) } }],
  ["Frankfurt", ["frankfurt am main", "frankfort"], { f: "g", c: [C("eagle", "a")] }],
  ["Vienna", ["wien", "vindobona", "bec"], { f: "g", o: [{ k: "cross", t: "a" }] }],
  ["Prague", ["praha", "prag"], { f: "g", c: [C("castle", "a")] }],
  ["Krakow", ["cracow", "krakau"], { f: "b", c: [C("castle", "g")] }],
  ["Gdansk", ["danzig", "gedania"], { f: "g", c: [C("crown", "o", 1, "chiefPoint"), C("crossCouped", "a", 2, "pale")] }],
  ["Amsterdam", ["nieuw amsterdam"], { f: "g", o: [{ k: "pale", t: "s" }], c: [C("saltireCouped", "a", 3, "pale")] }],
  ["Rotterdam", [], { f: "v", o: [{ k: "pale", t: "a" }] }],
  ["The Hague", ["den haag", "s gravenhage", "hague"], { f: "o", c: [C("stork", "s")] }],
  ["Delft", [], { f: "o", o: [{ k: "pale", t: "s" }] }],
  ["Utrecht", ["traiectum"], { f: ["perBend", "a", "g"] }],
  ["Leiden", ["leyden", "lugdunum batavorum"], { f: "g", c: [C("key", "a", 1, "c", { rot: 35 }), C("key", "a", 1, "c", { rot: -35 })] }],
  ["Antwerp", ["antwerpen", "anvers"], { f: "g", c: [C("castle", "a")] }],
  ["Ghent", ["gent", "gand"], { f: "s", c: [C("lion", "a")] }],
  ["Edinburgh", ["dun eideann", "edina"], { f: "a", c: [C("castle", "s", 1, "high")], o: [{ k: "base", t: "v" }] }],
  ["Glasgow", ["glaschu"], { f: "a", c: [C("tree", "v", 1, "high", { s: 0.9 }), C("bird", "g", 1, "chiefPoint", { s: 0.55 }), C("bell", "s", 1, "dex", { s: 0.42 }), C("fish", "s", 1, "base", { s: 0.9 })] }],
  ["Bristol", ["brycgstow"], { f: "g", c: [C("castle", "a", 1, "high")], o: [{ k: "barsWavy", t: "a", n: 2 }] }],
  ["Oxford", ["oxenaford"], { f: "g", c: [C("bull", "o", 1, "high")], o: [{ k: "barsWavy", t: "a", n: 3 }] }],
  ["Liverpool", ["liuerpul"], { f: "a", c: [C("bird", "s")] }],
  ["Manchester", ["mamucium", "mancunium"], { f: "g", o: [{ k: "bendlets", t: "o" }], chief: { t: "a", c: C("ship", "b") } }],
  ["Dublin", ["baile atha cliath", "dyflin", "duibhlinn"], { f: "b", c: [C("castle", "a", 3)] }],
  ["Cork", ["corcaigh"], { f: "o", c: [C("ship", "g", 1, "high")], o: [{ k: "barsWavy", t: "b", n: 2 }] }],
  ["Cardiff", ["caerdydd"], { f: "g", c: [C("crossCouped", "a")] }],
  ["Copenhagen", ["kobenhavn", "havn"], { f: "a", c: [C("castle", "g", 1, "high")], o: [{ k: "barsWavy", t: "b", n: 3 }] }],
  ["Stockholm", [], { f: "b", c: [C("crown", "o")] }],
  ["Bergen", ["bjorgvin"], { f: "g", c: [C("castle", "a")] }],
  ["Oslo", ["christiania", "kristiania"], { f: "b", c: [C("lion", "o")] }],
  ["Reykjavik", ["reykjavik"], { f: "b", o: [{ k: "barsWavy", t: "a", n: 3 }], c: [C("sword", "a", 2, "fess")] }],
  ["Helsinki", ["helsingfors"], { f: "b", c: [C("crown", "o", 1, "chiefPoint"), C("ship", "o", 1, "c", { s: 0.7 })], o: [{ k: "barsWavy", t: "a", n: 2 }] }],
  ["Tallinn", ["reval", "lindanise"], { f: "o", c: [C("lion", "b", 3)] }],
  ["Moscow", ["moskva", "moskow"], { f: "g", c: [C("horse", "a")] }],
  ["Saint Petersburg", ["sankt peterburg", "st petersburg", "petrograd", "leningrad"], { f: "g", c: [C("anchor", "a", 1, "c", { rot: 35 }), C("anchor", "a", 1, "c", { rot: -35 })] }],
  ["Kyiv", ["kiev", "kyiv"], { f: "b", c: [C("crossCouped", "o")] }],
  ["Venice", ["venezia", "venetia", "venexia"], { f: "b", c: [C("lion", "o")] }],
  ["Florence", ["firenze", "florentia"], { f: "a", c: [C("fleur", "g")] }],
  ["Milan", ["milano", "mediolanum"], { f: "a", o: [{ k: "cross", t: "g" }] }],
  ["Genoa", ["genova", "genua"], { f: "a", o: [{ k: "cross", t: "g" }] }],
  ["Turin", ["torino", "augusta taurinorum"], { f: "b", c: [C("bull", "o")] }],
  ["Naples", ["napoli", "neapolis"], { f: ["perBend", "o", "g"] }],
  ["Siena", ["sena julia"], { f: ["perFess", "a", "s"] }],
  ["Pisa", ["pisae"], { f: "g", c: [C("crossMoline", "a")] }],
  ["Verona", [], { f: "b", o: [{ k: "cross", t: "o" }] }],
  ["Palermo", ["panormus", "balarm"], { f: "g", c: [C("eagle", "o")] }],
  ["Marseille", ["massalia", "massilia", "marseilles"], { f: "a", o: [{ k: "cross", t: "b" }] }],
  ["Lyon", ["lugdunum", "lyons"], { f: "g", c: [C("lion", "a")], chief: { t: "b", c: C("fleur", "o", 3) } }],
  ["Bordeaux", ["burdigala"], { f: "g", c: [C("castle", "a", 1, "high")], o: [{ k: "barsWavy", t: "b", n: 2 }], chief: { t: "b", c: C("fleur", "o", 3) } }],
  ["Toulouse", ["tolosa"], { f: "g", c: [C("crossMoline", "o")] }],
  ["Nantes", ["namnetum", "naoned"], { f: "g", c: [C("ship", "o")], chief: { t: "e" } }],
  ["Rouen", ["rotomagus", "rothomagus"], { f: "g", c: [C("sheep", "a")], chief: { t: "b", c: C("fleur", "o", 3) } }],
  ["Caen", ["cadomus"], { f: "g", c: [C("castle", "o")] }],
  ["Strasbourg", ["argentoratum", "strassburg"], { f: "a", o: [{ k: "bend", t: "g" }] }],
  ["Orleans", ["aurelianum", "cenabum"], { f: "g", c: [C("fleur", "a", 3)] }],
  ["Reims", ["durocortorum", "rheims"], { f: "a", o: [{ k: "fess", t: "s" }] }],
  ["Washington", ["washington dc", "washington d c"], { f: "a", o: [{ k: "fess", t: "g" }], c: [C("mullet", "g", 3, "chief")] }],
  ["Mexico City", ["mexico", "tenochtitlan", "ciudad de mexico"], { f: "b", c: [C("castle", "o", 1, "high")], o: [{ k: "barsWavy", t: "a", n: 2 }] }],
  ["Istanbul", ["constantinople", "constantinopolis", "byzantion", "byzantium", "konstantiniyye", "kostantiniyye"], { f: "g", c: [C("crescentStar", "a")] }],
  ["Athens", ["athenai", "athinai", "athina"], { f: "a", c: [C("owl", "s")] }],
  ["Sparta", ["lakedaimon", "lacedaemon", "sparti"], { f: "g", c: [C("lambda", "o")] }],
  ["Thebes", ["thebai", "thiva"], { f: "a", c: [C("club", "s")] }],
  ["Corinth", ["korinthos"], { f: "b", c: [C("horse", "a")] }],
  ["Mantineia", ["mantinea"], { f: "a", c: [C("trident", "s")] }],
  ["Sikyon", ["sicyon"], { f: "o", c: [C("sigma", "s")] }],
  ["Carthage", ["carthago", "qart hadasht", "kart hadasht"], { f: "p", c: [C("crescent", "o", 1, "chiefPoint"), C("palm", "o", 1, "c", { s: 0.8 })] }],
  ["Jerusalem", ["al quds", "yerushalayim", "hierosolyma"], { f: "a", c: [C("crossPattee", "o")] }],
  ["Tokyo", ["edo", "tokio"], { f: "a", c: [C("sun", "v")] }],
  ["Osaka", ["naniwa"], { f: "a", c: [C("saltireCouped", "s")] }],
  ["Kyoto", ["heian kyo", "heiankyo", "miyako"], { f: "p", c: [C("rose", "a")] }],
];
const FAMOUS_INDEX = new Map();
for (const [city, alts, spec] of FAMOUS) {
  for (const n of [city, ...alts]) FAMOUS_INDEX.set(fold(n), { city, spec });
}
// Names a settlement takes from an older city: "New York", "Nueva Sevilla".
const NEW_PREFIX = /^(new|nueva|nuevo|nova|novo|nouvelle|nouveau|nieuw|nieuwe|neu|neue|ny|nya|novi|novy|nowy|novaya|novo)\s+/;
// Titles that leave the name underneath: "Port Glasgow", "Fort Toulouse".
const TITLE_WORDS = /^(port|puerto|porto|fort|fuerte|forte|mount|monte|saint|san|santa|st|sankt|royal|real|ciudad|villa|vila|bad|ville de)\s+|\s+(ford|on sea|regis|real|haven|harbour|castle)$/;
function famous(name) {
  let key = fold(name);
  if (!key) return null;
  const hit = (k) => FAMOUS_INDEX.get(k) ?? null;
  let h = hit(key);
  if (h) return { spec: clone(h.spec), city: h.city, note: `After the arms of ${h.city}` };
  // "New York", "Nouvelle Orléans": the old city's arms with a bordure.
  const m = key.match(NEW_PREFIX);
  if (m) {
    const rest = key.slice(m[0].length);
    h = hit(rest) ?? hit(rest.replace(TITLE_WORDS, ""));
    if (h) return { spec: clone(h.spec), city: h.city, note: `After the arms of ${h.city}, differenced for a new city`, differenced: true };
  }
  const bare = key.replace(TITLE_WORDS, "").replace(TITLE_WORDS, "");
  if (bare !== key) {
    h = hit(bare) ?? (bare.match(NEW_PREFIX) ? hit(bare.slice(bare.match(NEW_PREFIX)[0].length)) : null);
    if (h) return { spec: clone(h.spec), city: h.city, note: `After the arms of ${h.city}`, differenced: bare.match(NEW_PREFIX) ? true : false };
  }
  return null;
}
const clone = (o) => JSON.parse(JSON.stringify(o));

// ------------------------------------------------ Arms from the landscape
// facts: { name, seed, capital, coast, river, lake, mountains, hills, forest,
//   taiga, jungle, desert, marsh, snow, plains, wonder, resources: [..],
//   colours: [tincture, tincture], culture: "arms" | "mon" | "seal" }
// Counts are tiles within a couple of tiles of the settlement.
const RESOURCE_CHARGE = {
  horses: "horse", horse: "horse", fish: "fish", crabs: "fish", whales: "fish", pearls: "fish", wine: "grapes", grapes: "grapes",
  cattle: "bull", cows: "bull", sheep: "sheep", wool: "sheep", wheat: "garb", rice: "garb", gold: "bezant", silver: "bezant",
  ivory: "elephant", elephants: "elephant", salt: "mullet", iron: "hammer", stone: "tower", marble: "tower", furs: "bear", hides: "stagHead", deer: "stagHead",
  truffles: "boarHead", honey: "bee", coal: "wheel", oil: "wheel", rubber: "wheel", flax: "trefoil", clay: "chessRook", kaolin: "chessRook",
  dates: "palm", incense: "lotus", dyes: "rose", silk: "rose", spices: "rose", tea: "rose", cotton: "lotus",
};
function designOnce(facts) {
  const R = rng(facts.seed ?? hash(String(facts.name ?? "")));
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const w = []; // [charge, weight, reason]
  const add = (k, n, why) => w.push([k, n, why]);
  if (facts.wonder) add("mullet", 4, "the wonder of nature beside it");
  // Each people's own motifs.
  const civType = String(facts.civ ?? "").toUpperCase();
  if (facts.culture === "mon") { add("tomoe", 2, "its house"); add("sakura", 2, "its blossom"); add("kikko", 1, "its house"); add("torii", 1, "its shrine"); }
  if (facts.culture === "seal") { add("pagoda", 2, "its temples"); add("gate", 2, "its gate"); add("lotus", 1, "its temples"); }
  if (/MUGHAL|MAURYA|CHOLA|NEPAL|DELHI/.test(civType)) { add("domedGate", 2, "its great gateway"); add("lotus", 1, "its temples"); }
  if (/SIAM|KHMER|MAJAPAHIT|BURMA/.test(civType)) add("pagoda", 2, "its temples");
  if (/INCA|TIWANAKU|CHIMU/.test(civType)) { add("chakana", 3, "the southern cross of its people"); add("sun", 2, "Inti, the sun"); }
  if (/PERSIA|QAJAR|MUGHAL/.test(civType)) { add("boteh", 2, "its weavers"); add("rosette", 1, "its gardens"); }
  if (/PERSIA|QAJAR|EGYPT|ASSYRIA|BABYLON/.test(civType)) add("wingedDisc", 2, "its kings");
  if (/ASSYRIA|BABYLON/.test(civType)) add("rosette", 2, "its gates");
  if (/ABBASID|OTTOMAN|SONGHAI/.test(civType)) { add("crescentStar", 2, "its faith"); add("eagle", 1, "its rulers"); }
  if (/HAWAII|TONGA|MAORI|SAMOA/.test(civType)) { add("turtle", 2, "the ocean"); add("fishhook", 2, "its fishers"); add("hibiscus", 2, "its islands"); }
  if (facts.coast) { add("ship", 3, "the sea"); add("anchor", 2, "the sea"); add("fish", 1, "the sea"); add("escallop", 2, "the shore"); }
  if ((facts.mountains ?? 0) >= 2) { add("mount", 3, "the mountains"); add("peaks", 2, "the mountains"); }
  if ((facts.hills ?? 0) >= 3) { add("castle", 2, "the hills"); add("mount", 1, "the hills"); add("chessRook", 1, "its hill fort"); }
  if ((facts.forest ?? 0) >= 2) { add(facts.taiga ? "pine" : "tree", 3, facts.taiga ? "the northern forest" : "the forest"); add(facts.taiga ? "bear" : "martlet", 1, "the woods"); add(facts.taiga ? "pine" : "acorn", 1, "the forest"); add("stagHead", 1, "the hunt"); if (!facts.taiga) add("leaf", 1, "the forest"); }
  if ((facts.jungle ?? 0) >= 2) { add("palm", 3, "the jungle"); add("bird", 1, "the jungle"); }
  if ((facts.desert ?? 0) >= 2) { add("sun", 3, "the desert"); add("palm", 1, "the oases"); }
  if ((facts.marsh ?? 0) >= 1) add("stork", 3, "the marshes");
  if ((facts.snow ?? 0) >= 2) { add("mullet", 2, "the northern sky"); add("bear", 2, "the frozen north"); }
  if ((facts.plains ?? 0) >= 4) { add("garb", 2, "the fields"); add("horse", 1, "the open plains"); add("horseshoe", 1, "the open plains"); }
  for (const r of facts.resources ?? []) { const k = RESOURCE_CHARGE[String(r).toLowerCase()]; if (k) add(k, 3, `the ${String(r).toLowerCase()}`); }
  if (facts.river) { add("fish", 1, "the river"); add("fountain", 1, "the river"); add("bridge", 1, "its bridge"); }
  if (facts.lake) add("fountain", 1, "the lake");
  if (!w.length) {
    add("tower", 2, "its walls"); add("lion", 1, "its people"); add("eagle", 1, "its people"); add("key", 1, "its gate"); add("crossPattee", 1, "its faith"); add("rose", 1, "its gardens");
    add("portcullis", 1, "its gate"); add("martlet", 1, "its people"); add("cinquefoil", 1, "its gardens"); add("crossCrosslet", 1, "its faith"); add("heart", 1, "its people");
    add("pheon", 1, "its archers"); add("bugle", 1, "its hunters"); add("escarbuncle", 1, "its strength"); add("mascle", 1, "its founders");
  }
  // In later ages, the city's trades and learning.
  if ((facts.age ?? 0) >= 1) { add("book", 1, "its learning"); add("wheel", (facts.age ?? 0) >= 2 ? 1 : 0, "its mills"); }
  if ((facts.age ?? 0) >= 2) { add("bee", 2, "its industry"); add("hammer", 1, "its forges"); }
  const total = w.reduce((s, [, n]) => s + n, 0);
  let roll = R() * total, main = w[0];
  for (const e of w) { roll -= e[1]; if (roll <= 0) { main = e; break; } }
  const [mainK, , mainWhy] = main;

  // Colours: the civ's own, kept to the rule of tincture (metal on colour).
  const civ = (facts.colours ?? []).filter(Boolean);
  const colourOf = civ.find((t) => !isMetal(t)) ?? pick(["g", "b", "v", "s", "p"]);
  const metalOf = civ.find((t) => isMetal(t) && t !== "e") ?? pick(["o", "a"]);
  const other = colourOf === "b" ? pick(["g", "v", "s"]) : colourOf === "g" ? pick(["b", "s", "v"]) : pick(["g", "b"]);
  const metal2 = metalOf === "o" ? "a" : "o";
  const flip = R() < 0.35;   // a metal field with coloured charges
  const field = flip ? metalOf : colourOf, onField = flip ? colourOf : metalOf;
  const reasons = [mainWhy];
  const secondChoice = w.filter((e) => e[0] !== mainK);
  const second = secondChoice.length ? secondChoice[Math.floor(R() * secondChoice.length)] : null;

  if (facts.culture === "mon") {
    // Japanese mon: one colour on another, the motif single or threefold,
    // within a ring or without.
    const light = R() < 0.6;
    const ground = light ? "a" : colourOf;
    const ink = light ? (facts.capital ? "g" : pick(["s", "s", "g", "b"])) : pick(["a", "o"]);
    const spec = { f: ground, c: [{ k: mainK, t: ink, ...(R() < 0.3 ? { n: 3 } : {}) }] };
    if (R() < 0.7) spec.bord = { t: ink };
    return { spec, why: whyText(reasons, facts) };
  }
  if (facts.culture === "seal") {
    // Chinese seals: a red (or the civ's colour) ground with gold or silver
    // marks, within a border.
    const ground = R() < 0.6 ? "g" : colourOf;
    const mark = pick(["o", "o", "a"]);
    const v = Math.floor(R() * 4);
    const spec = { f: ground, c: [], bord: { t: mark } };
    if (v === 0) spec.c.push({ k: mainK, t: mark });
    else if (v === 1) spec.c.push({ k: mainK, t: mark, n: 3 });
    else if (v === 2 && second) { spec.c.push({ k: mainK, t: mark, at: "high" }); spec.chief = { t: mark, c: { k: second[0], t: ground, n: 3 } }; delete spec.bord; reasons.push(second[2]); }
    else if (second) { spec.c.push({ k: mainK, t: mark, at: "dex", s: 0.85 }, { k: second[0], t: mark, at: "sin", s: 0.85 }); reasons.push(second[2]); }
    else spec.c.push({ k: mainK, t: mark, n: 2, at: "pale" });
    return { spec, why: whyText(reasons, facts) };
  }

  const spec = { f: field, c: [] };
  // Some charges keep their natural colour on a metal field: trees green,
  // bears black, mountains green.
  const NATURAL = { tree: "v", pine: "v", palm: "v", mount: "v", peaks: "v", bear: "s", stork: "s", owl: "s", garb: "o", sun: "o", fish: "b", leaf: "v", acorn: "v", trefoil: "v", martlet: "s", bee: "o" };
  const tintFor = (k, onT, fieldT) => {
    const n = NATURAL[k];
    if (n && isMetal(fieldT) && !isMetal(n)) return n;
    if (n && !isMetal(fieldT) && isMetal(n)) return n;
    return onT;
  };
  const water = facts.river || facts.coast || facts.lake;
  // A line for a chief, a fess or a division, from the land: battlements for
  // a hill town, waves for water, teeth for mountains, scallops for woods.
  const lineFor = () => {
    const o = ["indented", "engrailed", "invected", "embattled", "wavy", "dancetty"];
    if ((facts.hills ?? 0) >= 2 || facts.capital) o.push("embattled", "embattled", "embattled");
    if (water) o.push("wavy", "wavy", "wavy");
    if ((facts.mountains ?? 0) >= 1) o.push("indented", "dancetty", "dancetty");
    if ((facts.forest ?? 0) >= 2) o.push("engrailed", "engrailed");
    if ((facts.marsh ?? 0) >= 1 || (facts.snow ?? 0) >= 2) o.push("nebuly", "nebuly");
    return pick(o);
  };
  // The fields that are patterns: metal and colour by turns.
  const PATTERNS = ["bendy", "bendySinister", "barry", "paly", "chevronny", "gyronny", "lozengy", "checky", "vair"];
  const SEMY = ["crossCrosslet", "fleur", "billet", "mullet", "bezant", "escallop", "cinquefoil", "annulet", "crescent"];
  // (A capital's chief bears its crown, so not the layouts that put the main charge there.)
  let tpl = Math.floor(R() * 16);
  if (facts.capital && tpl === 10) tpl = 8;
  if (water && mainK !== "fish" && R() < 0.55) {
    // Water in base: wavy bars under the main charge.
    spec.o = [{ k: "barsWavy", t: onField, n: facts.river && !facts.coast ? 2 : 3 }];
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), at: "high" });
    reasons.push(facts.river ? "the river" : facts.coast ? "the sea" : "the lake");
  } else if (tpl === 0 && second) {
    spec.f = ["perFess", field, onField];
    spec.c.push({ k: mainK, t: onField, at: "chiefPoint", s: 1.4 }, { k: second[0], t: field, at: "base", s: 1.25 });
    reasons.push(second[2]);
  } else if (tpl === 1) {
    spec.o = [{ k: pick(["bend", "chevron", "fess"]), t: onField }];
    spec.c.push({ k: mainK, t: onField === metalOf ? metal2 : onField, n: spec.o[0].k === "fess" ? 2 : 2, at: spec.o[0].k === "fess" ? "pale" : "c" });
    if (spec.o[0].k === "bend") spec.c[0] = { k: mainK, t: onField, at: "schief" };
    if (spec.o[0].k === "chevron") spec.c[0] = { k: mainK, t: onField, n: 3, at: "c", s: 0.75 };
    if (spec.o[0].k === "fess") spec.c[0] = { k: mainK, t: onField, n: 3, at: "aboutFess" };
  } else if (tpl === 2) {
    spec.f = [pick(["perPale", "perBend", "quarterlyT"]) , field, other];
    if (spec.f[0] === "quarterlyT") spec.f = ["quarterly", field, other];
    spec.c.push({ k: mainK, t: onField });
  } else if (tpl === 3) {
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), n: 3 });
  } else if (tpl === 6) {
    // A chevron (or three chevronels) between three.
    spec.o = [{ k: R() < 0.3 ? "chevronels" : "chevron", t: onField }];
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), n: 3, at: "aboutChevron" });
  } else if (tpl === 7) {
    // A fess with a line between three: battlements, waves, teeth.
    spec.o = [{ k: "fess", t: onField, line: lineFor() }];
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), n: 3, at: "aboutFess" });
  } else if (tpl === 8) {
    // A chief with a line, the main charge below it; the second on the chief.
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), at: "high" });
    spec.chief = { t: onField, line: lineFor(), ...(second ? { c: { k: second[0], t: field, n: 3 } } : {}) };
    if (second) reasons.push(second[2]);
  } else if (tpl === 9) {
    // Divided with a line, a charge in each part in the other's tincture.
    const across = R() < 0.6, line = lineFor();
    spec.f = [across ? "perFess" : "perPale", field, onField, line];
    const other2 = second ? second[0] : mainK;
    spec.c.push({ k: mainK, t: onField, at: across ? "chiefPoint" : "dex", s: across ? 1.3 : 0.85 }, { k: other2, t: field, at: across ? "base" : "sin", s: across ? 1.2 : 0.85 });
    if (second) reasons.push(second[2]);
  } else if (tpl === 10) {
    // A field of a pattern, with a plain chief bearing the charge.
    const pat = pick(PATTERNS);
    spec.f = pat === "vair" ? "w" : [pat, metalOf, colourOf];
    spec.chief = { t: other === colourOf ? "g" : other, c: { k: mainK, t: metalOf, n: R() < 0.5 ? 1 : 3 } };
  } else if (tpl === 11) {
    // A cross, or a saltire, between four.
    const cross = R() < 0.6;
    spec.o = [{ k: cross ? "cross" : "saltire", t: onField }];
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), n: 4, at: cross ? "quarters" : "saltireAbout" });
  } else if (tpl === 12) {
    // Semé: the field strewn with small charges, the main one over all.
    spec.f = colourOf;
    spec.semy = { k: pick(SEMY.filter((k) => k !== mainK)), t: metalOf };
    spec.c.push({ k: mainK, t: metalOf });
  } else if (tpl === 13) {
    // The main charge within an orle of eight small ones.
    const ring = second ? second[0] : pick(["martlet", "mullet", "escallop", "crossCrosslet", "bezant", "cinquefoil"]);
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), at: "small" }, { k: ring, t: onField, n: 8, at: "orle" });
    if (second) reasons.push(second[2]);
  } else if (tpl === 14) {
    // A bend between two.
    spec.o = [{ k: R() < 0.25 ? "bendSinister" : "bend", t: onField }];
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), n: 2, at: "aboutBend" });
    if (spec.o[0].k === "bendSinister") spec.c[0].at = "aboutBendSinister";
  } else if (tpl === 15) {
    // The plainer ordinaries of the old rolls of arms.
    const ord = pick(["quarter", "gyron", "pall", "flaunches", facts.capital ? "pall" : "fret", "inescutcheon", "bars", "pale"]);
    spec.o = [{ k: ord, t: onField, ...(ord === "pale" ? { line: lineFor() } : {}) }];
    const ct = tintFor(mainK, onField, field);
    if (ord === "quarter") spec.c.push({ k: mainK, t: field, at: "onQuarter" });
    else if (ord === "gyron") spec.c.push({ k: mainK, t: ct, at: "sin", s: 0.8 });
    else if (ord === "pall") spec.c.push({ k: mainK, t: ct, n: 3, at: "aboutPall" });
    else if (ord === "flaunches") spec.c.push({ k: mainK, t: ct, at: "small", s: 1.3 });
    else if (ord === "fret") spec.chief = { t: onField, c: { k: mainK, t: field, n: 3 } };
    else if (ord === "inescutcheon") spec.c.push({ k: mainK, t: ct, n: 8, at: "orle" });
    else if (ord === "bars") spec.c.push({ k: mainK, t: ct, n: 3, at: "chiefRow" });
    else spec.c.push({ k: mainK, t: ct, n: 2, at: "fess", s: 0.8 });
  } else if (tpl === 4 && second) {
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field), at: "high" });
    spec.chief = { t: onField, c: { k: second[0], t: field, n: 3 } };
    reasons.push(second[2]);
  } else {
    spec.c.push({ k: mainK, t: tintFor(mainK, onField, field) });
    // A bordure lies on the field, so it keeps the rule of tincture against it.
    if (R() < 0.4) spec.bord = { t: isMetal(field) ? other : (onField === metal2 ? metalOf : metal2) };
  }
  // A capital wears a crown, on a chief if there's room for one.
  if (facts.capital) {
    const fieldNow = typeof spec.f === "string" ? spec.f : field;
    if (!spec.chief) spec.chief = { t: isMetal(fieldNow) ? colourOf : metalOf };
    spec.chief.c = { k: "crown", t: isMetal(spec.chief.t) ? colourOf : metalOf };
  }
  return { spec, why: whyText(reasons, facts) };
}

// How a coat looks at a glance: its field and its main charge.
function lookKey(spec) {
  const c = (spec?.c ?? [])[0];
  const f = typeof spec?.f === "string" ? spec.f : JSON.stringify(spec?.f ?? "");
  return `${f}|${c ? `${c.k}x${c.n ?? 1}` : (spec?.o ?? [])[0]?.k ?? "plain"}`;
}
// facts.avoid: the look of every coat already in the game. Other variations
// are tried until one looks unlike them all, so no two cities in a game share
// a field and main charge (unless nothing else fits).
function fromFacts(facts) {
  const avoid = facts.avoid;
  if (!avoid || !avoid.size) return designOnce(facts);
  const base = facts.seed ?? hash(String(facts.name ?? ""));
  let first = null;
  for (let i = 0; i < 12; i++) {
    const r = designOnce({ ...facts, seed: (base + i * 7919) >>> 0 });
    first ??= r;
    if (!avoid.has(lookKey(r.spec))) return r;
  }
  return first;
}
function whyText(reasons, facts) {
  const r = [...new Set(reasons.filter(Boolean))];
  let s = r.length ? `For ${r.length > 1 ? `${r.slice(0, -1).join(", ")} and ${r[r.length - 1]}` : r[0]}` : "Granted";
  if (facts.capital) s += "; crowned as the capital";
  return s;
}
// A new city named after an old one wears the old arms within a bordure, in
// a tincture that stands out from the field (the new owner's, if it does).
function difference(spec, tinct) {
  const s = clone(spec);
  const fieldT = typeof s.f === "string" ? s.f : Array.isArray(s.f) && typeof s.f[1] === "string" ? s.f[1] : "a";
  let t = tinct;
  if (!t || isMetal(t) === isMetal(fieldT) || t === fieldT) t = isMetal(fieldT) ? (tinct && !isMetal(tinct) ? tinct : "g") : (tinct && isMetal(tinct) ? tinct : "o");
  if (!s.bord) s.bord = { t };
  else s.canton = { t };
  return s;
}

// --------------------------------------------------------- Augmentations
// Honours a city earns are added to its arms, as real augmentations were:
//   heroic (held out through a war)  a canton of honour: argent, a cross gules
//   royal (a royal city)             a royal crown above the shield
//   wonders (n built there)          a bordure charged with n mullets
// The arms as granted stay stored; this gives the arms as they're shown.
function augment(spec, aug) {
  if (!aug || (!aug.heroic && !aug.royal && !aug.wonders)) return spec;
  const s = clone(spec);
  const fieldT = typeof s.f === "string" ? s.f : Array.isArray(s.f) && typeof s.f[1] === "string" ? s.f[1] : "a";
  if (aug.heroic) {
    const m = isMetal(fieldT);
    if (!s.canton) s.canton = { t: m ? "g" : "a", c: { k: "crossCouped", t: m ? "a" : "g" }, honour: true };
    else if (!s.bord) s.bord = { t: "g" };
  }
  if (aug.wonders > 0) {
    const n = Math.min(8, aug.wonders);
    if (!s.bord) s.bord = { t: fieldT === "o" ? "b" : "o" };
    s.bord.c = { k: "mullet", t: s.bord.t === "o" || s.bord.t === "a" ? "g" : "o", n };
  }
  if (aug.royal) s.crown = "royal";
  return s;
}

// ------------------------------------------------------------------ Mottos
// A motto for the tooltip, picked from what the arms show (or an honour), the
// same every time for the same city.
const MOTTOS = {
  valour: ["Fortis in arduis", "Per ardua", "Invicta", "Semper fidelis", "Nec aspera terrent"],
  royal: ["Urbs regia", "Regia civitas", "Fide et regno", "Corona dignitatis"],
  sea: ["Per mare", "Terra marique", "Navigare necesse est", "Per undas", "Mare nostrum"],
  river: ["Flumine florens", "Ad fontes", "Fluit et floret", "Aqua vita"],
  mountain: ["Excelsior", "Ad alta", "Montani semper liberi", "Altius"],
  forest: ["Silvis florens", "Radices tenent", "Sub umbra floreo", "Ex silvis opes"],
  strength: ["Turris fortissima", "Stat fortis", "Fortis et fidelis", "Murus et portus"],
  crown: ["Fide et regno", "Regnat", "Pro rege et grege"],
  stars: ["Ad astra", "Lux in tenebris", "Sic itur ad astra", "Stella duce"],
  plenty: ["Labore et honore", "Industria", "Ex terra opes", "Copia et concordia"],
  courage: ["Audacter", "Virtute", "Nec timide", "Fortitudine"],
  faith: ["Fide", "In hoc signo", "Pax et fides", "Spes mea"],
  trust: ["Aperio", "Fidelitas", "Clavis et custos"],
  wisdom: ["Sapientia", "Lux et veritas", "Scientia potentia"],
  any: ["Concordia", "Floreat", "Unitas", "Vigilantia", "Ex parvis magna"],
};
const THEME_OF = {
  ship: "sea", anchor: "sea", fish: "sea", wave: "sea", trident: "sea", mount: "mountain", peaks: "mountain",
  tree: "forest", pine: "forest", palm: "forest", tower: "strength", castle: "strength", club: "strength", crown: "crown",
  sun: "stars", mullet: "stars", crescent: "stars", crescentStar: "stars", garb: "plenty", grapes: "plenty", sheep: "plenty",
  bull: "plenty", horse: "plenty", bezant: "plenty", pomegranate: "plenty", lion: "courage", eagle: "courage", eagle2: "courage",
  bear: "courage", bearRampant: "courage", sword: "courage", crossCouped: "faith", crossPattee: "faith", crossMoline: "faith",
  key: "trust", owl: "wisdom", bell: "faith", lotus: "faith", rose: "any", fleur: "crown",
};
// Real mottos of the famous cities (where they have one).
const FAMOUS_MOTTO = {
  London: "Domine dirige nos", Paris: "Fluctuat nec mergitur", Edinburgh: "Nisi Dominus frustra", Glasgow: "Let Glasgow flourish",
  Bristol: "Virtute et industria", Liverpool: "Deus nobis haec otia fecit", Manchester: "Concilio et labore", Oxford: "Fortis est veritas",
  Dublin: "Obedientia civium urbis felicitas", Amsterdam: "Heldhaftig, vastberaden, barmhartig", Washington: "Justitia omnibus",
  York: "Let the city flourish", Rome: "Senatus populusque Romanus", Cork: "Statio bene fide carinis", Copenhagen: "Hafnia",
};
function motto(spec, info = {}) {
  if (info.city && FAMOUS_MOTTO[info.city]) return FAMOUS_MOTTO[info.city];
  const R = rng(hash(`motto|${info.name ?? ""}`));
  let theme = info.heroic ? "valour" : info.royal ? "royal" : null;
  if (!theme) {
    const found = [];
    for (const c of [...(spec?.c ?? []), ...(spec?.chief?.c ? [spec.chief.c] : [])]) if (THEME_OF[c.k]) found.push(THEME_OF[c.k]);
    for (const o of spec?.o ?? []) if (/Wavy/.test(o.k)) found.push(info.coast ? "sea" : "river");
    theme = found.length ? found[Math.floor(R() * found.length)] : "any";
  }
  const list = MOTTOS[theme] ?? MOTTOS.any;
  return list[Math.floor(R() * list.length)];
}

// "Nova Arretium" -> "arretium" (folded), or null.
function newBase(name) {
  const key = fold(name), m = key.match(NEW_PREFIX);
  return m ? key.slice(m[0].length).replace(TITLE_WORDS, "") : null;
}
// A colony's arms carry another coat (its home city's, the crown's or its
// company's) in a canton; arms with a canton already take it as a bordure.
function withCanton(spec, other, of) {
  const s = clone(spec);
  const inner = clone(other);
  delete inner.crown; delete inner.canton;
  if (!s.canton) s.canton = { arms: inner, of };
  return s;
}
// A chartered company's arms, the same for all its colonies: a ship on the
// civ's colour, a chief of its metal.
function companyArms(colours, seed) {
  const R = rng(seed ?? 7);
  const colour = (colours ?? []).find((t) => t && !isMetal(t)) ?? "b";
  const metal = (colours ?? []).find((t) => t && isMetal(t) && t !== "e") ?? "o";
  return { f: colour, c: [{ k: "ship", t: metal }], chief: { t: metal, c: { k: R() < 0.5 ? "mullet" : "bezant", t: colour, n: 3 } } };
}

// A commander bears the arms of the city that raised it, with a label (its
// colour stands out from what it lies on).
function withLabel(spec) {
  const s = clone(spec);
  delete s.crown;
  const fieldT = typeof s.f === "string" ? s.f : Array.isArray(s.f) && typeof s.f[1] === "string" ? s.f[1] : "a";
  const under = s.chief?.t ?? fieldT;
  s.label = { t: isMetal(under) ? (under === "o" && fieldT !== "g" ? "g" : "b") : "a" };
  if (s.label.t === under) s.label.t = isMetal(under) ? "s" : "o";
  return s;
}

// ------------------------------------------------------- In plain English
// The same arms described for someone who doesn't read blazon.
const PLAIN_T = { w: "vair (a blue and white fur)", o: "gold", a: "silver", g: "red", b: "blue", v: "green", s: "black", p: "purple", t: "orange", e: "ermine (white with black spots)" };
const PLAIN_C = {
  tower: ["a tower", "towers"], castle: ["a castle", "castles"], crown: ["a crown", "crowns"], mullet: ["a star", "stars"],
  crescent: ["a crescent moon", "crescent moons"], crescentStar: ["a crescent moon and star", "crescent moons and stars"], sun: ["a sun", "suns"],
  rose: ["a rose", "roses"], fleur: ["a fleur-de-lis (a stylised lily)", "fleurs-de-lis"], key: ["a key", "keys"], sword: ["a sword", "swords"],
  anchor: ["an anchor", "anchors"], ship: ["a ship", "ships"], tree: ["a tree", "trees"], pine: ["a pine tree", "pine trees"], palm: ["a palm tree", "palm trees"],
  mount: ["a hill with three peaks", "hills"], peaks: ["a mountain", "mountains"], bell: ["a bell", "bells"], garb: ["a sheaf of wheat", "sheaves of wheat"],
  grapes: ["a bunch of grapes", "bunches of grapes"], pomegranate: ["a pomegranate", "pomegranates"], bezant: ["a disc", "discs"],
  crossCouped: ["a short cross", "short crosses"], crossPattee: ["a cross with flared arms", "crosses with flared arms"],
  crossMoline: ["a cross of Toulouse", "crosses of Toulouse"], saltireCouped: ["an X-shaped cross", "X-shaped crosses"],
  lambda: ["the Greek letter lambda (Λ)", "lambdas"], sigma: ["the Greek letter sigma (Σ)", "sigmas"], club: ["a club", "clubs"],
  trident: ["a trident", "tridents"], lotus: ["a lotus flower", "lotus flowers"], wave: ["a wave", "waves"],
  lion: ["a lion standing on its hind legs", "lions standing on their hind legs"], eagle: ["an eagle with spread wings", "eagles with spread wings"],
  eagle2: ["a double-headed eagle", "double-headed eagles"], bear: ["a bear", "bears"], bearRampant: ["a bear standing on its hind legs", "bears standing"],
  horse: ["a horse", "horses"], bull: ["a bull", "bulls"], sheep: ["a lamb", "lambs"], bird: ["a bird", "birds"], stork: ["a stork", "storks"],
  owl: ["an owl", "owls"], fish: ["a fish", "fish"], elephant: ["an elephant", "elephants"],
  annulet: ["a ring", "rings"], billet: ["a small upright block", "small upright blocks"], lozenge: ["a diamond", "diamonds"], mascle: ["a hollow diamond", "hollow diamonds"],
  crossCrosslet: ["a cross with crossed arms", "crosses with crossed arms"], crossBottony: ["a cross with trefoil ends", "crosses with trefoil ends"],
  cinquefoil: ["a five-petalled flower", "five-petalled flowers"], quatrefoil: ["a four-petalled flower", "four-petalled flowers"], trefoil: ["a clover leaf", "clover leaves"],
  heart: ["a heart", "hearts"], martlet: ["a martlet (a swallow without feet)", "martlets (swallows without feet)"], escallop: ["a scallop shell", "scallop shells"],
  bugle: ["a hunting horn", "hunting horns"], pheon: ["an arrowhead", "arrowheads"], wheel: ["a cartwheel", "cartwheels"], portcullis: ["a portcullis", "portcullises"],
  bee: ["a bee", "bees"], stagHead: ["a stag's head", "stags' heads"], boarHead: ["a boar's head", "boars' heads"], chessRook: ["a chess castle", "chess castles"],
  leaf: ["a linden leaf", "linden leaves"], acorn: ["an acorn", "acorns"], horseshoe: ["a horseshoe", "horseshoes"], book: ["an open book", "open books"],
  bridge: ["a bridge", "bridges"], fountain: ["a fountain (a disc of blue and white waves, for water)", "fountains"], hammer: ["a hammer", "hammers"],
  escarbuncle: ["an escarbuncle (a jewel with eight rays)", "escarbuncles"],
  tomoe: ["three swirling commas (a mitsudomoe)", "mitsudomoe"], sakura: ["a cherry blossom", "cherry blossoms"], kikko: ["a hexagon (a tortoise shell)", "hexagons"],
  chakana: ["a stepped cross (chakana)", "stepped crosses"], boteh: ["a paisley teardrop (boteh)", "paisleys"], wingedDisc: ["a winged sun", "winged suns"],
  rosette: ["a twelve-petalled rosette", "rosettes"], turtle: ["a turtle", "turtles"], fishhook: ["a fish-hook", "fish-hooks"], hibiscus: ["a hibiscus flower", "hibiscus flowers"],
  torii: ["a shrine gate (torii)", "shrine gates"], pagoda: ["a pagoda", "pagodas"], gate: ["a city gate", "city gates"], domedGate: ["a domed gateway", "domed gateways"],
};
const LINE_PLAIN = { indented: "zigzag", dancetty: "deeply zigzagged", embattled: "battlemented", wavy: "wavy", engrailed: "scalloped", invected: "scalloped", nebuly: "cloud-edged" };
const PLAIN_O = {
  cross: [1, "cross"], saltire: [1, "diagonal cross"], fess: [1, "band across the middle"], pale: [1, "stripe down the middle"], bend: [1, "diagonal stripe"],
  bendSinister: [1, "diagonal stripe (the other way)"], bendlets: [0, "three thin diagonal stripes"], chevron: [1, "upside-down V"], pile: [1, "wedge pointing down"],
  base: [1, "band along the bottom"], fessWavy: [1, "wavy band across the middle (for water)"], barsWavy: [0, "wavy bars (for water)"], bendWavy: [1, "wavy diagonal stripe (for a river)"],
  pallets: [0, "vertical stripes"],
  bars: [0, "two bands across"], chevronels: [0, "three thin upside-down Vs"], quarter: [1, "square in the top left quarter"], gyron: [1, "triangle in the top left"],
  pall: [1, "Y-shaped band"], flaunches: [0, "curved pieces at each side"], fret: [1, "lattice of interlaced bands"], inescutcheon: [1, "small shield in the middle"],
};
const withArticle = (word) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);
function plainOrdinary(o) {
  const [one, noun] = PLAIN_O[o.k] ?? [1, o.k];
  const colour = o.t === "e" ? "ermine" : PLAIN_T[o.t];
  const edged = o.line ? ` with ${LINE_PLAIN[o.line] ?? o.line} edges` : "";
  return (one ? withArticle(`${colour} ${noun}`) : `${colour} ${noun}`) + edged;
}
const PLAIN_AT = { aboutChevron: " around it", aboutBend: " either side", aboutBendSinister: " either side", quarters: " in the four corners", saltireAbout: " between its arms",
  aboutPall: " between its arms", onFess: " on the band", orle: " in a ring around the edge", small: "", chiefRow: " along the top", onQuarter: " on the square", dchief: " in the top left", schief: " in the top right", chiefPoint: " at the top", base: " at the bottom", dex: " on the left", sin: " on the right", pale: " in a column", fess: " in a row" };
const PLAIN_N = ["", "", "two", "three", "four", "five", "six", "seven", "eight"];
function plainCharge(c) {
  const [one, many] = PLAIN_C[c.k] ?? [CH[c.k]?.name ?? c.k, CH[c.k]?.plural ?? c.k];
  const n = c.n ?? 1, proper = CH[c.k]?.draw().proper;
  return `${n === 1 ? one : `${PLAIN_N[n] ?? n} ${many}`}${c.t && !proper ? ` in ${PLAIN_T[c.t] ?? ""}` : ""}${PLAIN_AT[c.at] ?? ""}`.replace(/ in ermine \(white with black spots\)/, " in ermine");
}
function plainField(f) {
  if (typeof f === "string") return f === "w" ? "A shield of vair (a blue and white fur)" : cap(withArticle(`${f === "e" ? "ermine" : PLAIN_T[f]} shield`));
  const [d, a, b, line] = f;
  const ta = typeof a === "string" ? PLAIN_T[a] : null, tb = typeof b === "string" ? PLAIN_T[b] : null;
  const by = line ? ` along a ${LINE_PLAIN[line] ?? line} line` : "";
  switch (d) {
    case "perPale": return `A shield split down the middle${by}, ${ta} and ${tb}`;
    case "perFess": return `A shield split across${by}, ${ta} above and ${tb} below`;
    case "bendy": case "bendySinister": return `A shield striped diagonally in ${ta} and ${tb}`;
    case "chevronny": return `A shield of stacked chevrons in ${ta} and ${tb}`;
    case "gyronny": return `A shield divided into eight wedges of ${ta} and ${tb}`;
    case "lozengy": return `A shield covered in diamonds of ${ta} and ${tb}`;
    case "perBend": case "perBendSinister": return `A shield split diagonally, ${ta} and ${tb}`;
    case "perChevron": return `${cap(withArticle(`${ta} shield`))} with a ${tb} base rising to a point`;
    case "perSaltire": return `A shield divided by an X into ${ta} and ${tb}`;
    case "checky": return `A chequered shield of ${ta} and ${tb}`;
    case "barry": return `A shield striped across in ${ta} and ${tb}`;
    case "paly": return `A shield striped upright in ${ta} and ${tb}`;
    case "quarterly": return ta && tb ? `A shield in quarters of ${ta} and ${tb}` : "A shield in quarters, two coats of arms repeated corner to corner";
    case "quarterly4": return "A shield in quarters, one coat of arms in each";
    default: return "A shield";
  }
}
function describe(spec) {
  const parts = [plainField(spec.f ?? "a")];
  if (spec.semy) parts[0] += ` scattered with small ${PLAIN_T[spec.semy.t]} ${(PLAIN_C[spec.semy.k]?.[1] ?? CH[spec.semy.k]?.plural ?? spec.semy.k).replace(/ \(.*\)$/, "")}`;
  const bits = [];
  for (const o of spec.o ?? []) bits.push(plainOrdinary(o));
  for (const c of spec.c ?? []) bits.push(plainCharge(c));
  let s = parts[0] + (bits.length ? `${Array.isArray(spec.f) || spec.semy ? "," : ""} with ${bits.length > 1 ? `${bits.slice(0, -1).join(", ")} and ${bits[bits.length - 1]}` : bits[0]}` : "");
  if (spec.chief) s += `; across the top, a ${PLAIN_T[spec.chief.t]} band${spec.chief.line ? ` with a ${LINE_PLAIN[spec.chief.line] ?? spec.chief.line} edge` : ""}${spec.chief.c ? ` bearing ${plainCharge({ ...spec.chief.c, at: null })}` : ""}`;
  if (spec.canton) s += spec.canton.arms ? `; in the top corner, the arms of ${spec.canton.of ?? "another place"}` : `; in the top corner, a ${PLAIN_T[spec.canton.t]} square${spec.canton.c ? ` with ${plainCharge(spec.canton.c)}` : ""}${spec.canton.honour ? " (an honour)" : ""}`;
  if (spec.bord) s += `; a ${PLAIN_T[spec.bord.t]} border${spec.bord.c ? ` set with ${plainCharge({ ...spec.bord.c, at: null })}` : ""}`;
  if (spec.label) s += `; across the top, a ${PLAIN_T[spec.label.t]} bar with three points (the mark of a younger son)`;
  if (spec.crown === "royal") s += "; topped with a royal crown";
  return s.replace(/ in (\w+)( \w+)? in \1\b/g, " in $1$2") + ".";
}

globalThis.tgArms = {
  svg, dataUri, blazon, describe, lookKey, augment, withLabel, motto, newBase, withCanton, companyArms, famous, fromFacts, difference, shapeFor, cultureOf, tinctureOf, fold, hash,
  shapes: Object.keys(SHAPES), shapeName: (k) => SHAPES[k]?.name ?? k, charges: Object.keys(CH), famousList: FAMOUS.map(([c]) => c),
  isMetal, TNAME,
};

})();
