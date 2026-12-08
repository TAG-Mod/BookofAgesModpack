/**
 * Named Regions — Civ VII UI script
 *
 * As you discover them, the map's natural regions are given names in your
 * civ's language and labelled on the map the way an atlas would:
 *   mountain ranges, seas, oceans, lakes, deserts, forests, continents, islands.
 * Roads between your settlements are named too, when the game reports the two
 * settlements as connected and they are more than 4 tiles apart.
 *
 * Regions are worked out once from the map's terrain (so their outlines never
 * change), but only named and shown once you have discovered enough of them.
 * Names are fixed once given and saved per game.
 *
 * Ctrl+L shows or hides the labels.
 *
 * Spots marked VERIFY depend on engine API details. Every call is wrapped, so
 * a wrong guess logs a line (at most 3 times) and that feature is skipped.
 */
(() => {

const LOG = "[Regions]";
let DEBUG = true;   // also in the Book of Ages Settings

// ---------------------------------------------------------------- Settings
const SETTINGS = {
  showLabels: true,
  notices: true,          // notices beside the game's notifications for new names, battles, wrecks, roads...
  noticeNames: true, noticeWar: true, noticeRoads: true, noticeDisasters: true, noticeQuarters: true,
  zoomFade: "gradual",    // small labels fade as you zoom out: "gradual", "far" (only far out) or "off"
  modelWrecks: true,      // wreckage on old wrecks in shallow water (from the age after)
  modelRuins: true,       // ruins where a settlement was razed
  modelBattles: true,     // a cairn (Antiquity, Modern) or tents (Exploration) on old battlefields
  battleModelsFrom: "next", // "next": once the battle's age has passed; "now": straight away
  battleFire: true,       // a battlefield burns for a moment when the battle is named, if you can see it
  naturalWonders: true,   // natural wonders labelled with their name once discovered
  contested: true,        // ground that keeps changing hands named "the Contested Lands"
  graveyards: true,       // a named sea where many ships went down gets a grim nickname
  traces: true,           // traces of forgotten peoples in some named ranges, forests, hills and deserts, until the tile is worked or built on
  hotkey: "KeyL",         // Ctrl + this key shows/hides labels (null to disable)
  showBattles: true,      // battlefield labels (remembered between sessions once toggled)
  battleHotkey: "KeyB",   // Ctrl + this key shows/hides battlefield labels only (null to disable)
  atlasHotkey: "KeyP",    // Ctrl + this key enters/leaves atlas view for screenshots (null to disable)
  nameHotkey: "KeyN",     // Ctrl + this key starts "Name a place" (null to disable)
  showFounded: true,      // "Est. 1240 BCE" under your settlements
  historyOnBanner: true,  // clicking a settlement's name banner also shows its history (as clicking "Est." does)
  foundedForAll: true,    // ...and under other civs' settlements founded while the mod was running
  showConquered: true,    // "Conquered 1890 CE" beneath that, for a settlement that changed hands (the latest only)
  estBelowBanner: 0.05,   // gap between the bottom of a settlement's banner and its "Est." line, in rem
  estOffset: 1.4,         // only if a banner can't be found: distance below the settlement's centre, in rem
  ageStyles: true,        // label lettering changes with the age: carved, inked, printed
  quarters: true,         // an urban tile with outstanding yields earns a name from its civ's history ("le Quartier latin")
  quartersForAll: true,   // ...for other civs' settlements too, not only yours
  disasters: true,        // floods, eruptions and storms are named ("the Great Flood of the Tiber") and labelled
  markers: true,          // a card tells the story of an old battlefield, wreck or ruin when one of your units steps onto it
  atlasSettlements: true, // in atlas view, settlements are inked names with a map mark instead of the game's banners
  atlasLineStrength: 2.5, // how strongly the atlas paper's chart lines are inked (1 = faint, as before)
  atlasFlourishes: 6,     // in atlas view, up to this many sea creatures and ships in the open ocean, with wind-heads
                          // and a scale bar on the frame (0 = none)
  atlasEngrave: 1,        // in atlas view, how strongly the map under the paper is toned (sepia, or grey in the Modern
                          // Age) and sharpened, so outlines and shadows read like an engraving: 0 = off, 1 = gentle,
                          // 2 = strong. (It needs the game to let its UI filter the 3D map; it does in the current game.)
  minRoadLength: 5,       // settlements must be at least this many tiles apart (over 4)
  seaSize: 110,           // coastal water is divided into seas of roughly this many tiles
  oceanSize: 240,         // open ocean is divided into oceans of roughly this many tiles
  lakeMax: 24,            // enclosed water up to this size is a lake
  passes: true,           // mountain passes named: the gaps that cross a range
  passMinRange: 6, passEvery: 8, passMax: 3, passSpacing: 5,   // a range this many mountains or more; one pass per passEvery mountains, at most passMax, this far apart
  railways: true,         // in the Modern Age, a named road laid with rails becomes a named railway
  isthmuses: true,        // a narrow neck of land between two seas is named, and becomes a canal once a settlement on it joins them
  isthmusDetour: 12,      // ...the two seas mustn't meet by water within this many tiles (nor the lands beyond by land)
  maxIsthmus: 30, isthmusSide: 8,  // ...at most this many tiles of neck, with at least this much land beyond each end
  frontiers: true,        // a border with a rival that holds for many turns gets a name ("the French March")
  frontierTurns: 25, frontierMin: 6,   // ...held this many turns, along at least this many of your tiles
  harbours: true,         // the anchorage of a great port of yours gets a name ("Bristol Roads", "Rade de Brest")
  railShare: 0.7,         // ...once this share of its tiles carry rails
  minLake: 2, minRange: 3, minHills: 5, minDesert: 10, minForest: 8, minIsland: 4, minContinent: 40,
  minBay: 3, maxBay: 35,  // inlets joined to the sea by a narrow mouth
  maxStrait: 14,          // straits: narrow sea between two landmasses, up to this many tiles
  minStraitLand: 4,       // ...each landmass at least this big (not every islet makes a strait)
  minCapeLand: 12,        // capes: only on landmasses of this size or more
  capeWater: 13,          // ...with at least this much sea within two tiles (of 18)
  capeSpacing: 14,        // ...and at least this far from the next named cape
  minRiver: 6,            // river tiles in a connected run before it's named
  placeRange: 12,         // a region is named after a settlement within this many tiles…
  continentPlaceRange: 40, // …(further for continents); until one is free, it waits
  minSea: 20, minOcean: 40,
  revealShare: 0.3,       // name a region once this share of it is discovered…
  revealCap: 25,          // …or this many tiles, whichever is fewer
  rowsRunNorth: true,     // VERIFY: map row 0 is the south edge (affects label angles, and which names count as north/south)
  repeatEvery: { range: 10, ocean: 18, river: 8 },   // long features repeat their name about this often (tiles)
  maxRepeats: 4,          // ...up to this many times
  keepGames: 10,          // the most recently played games whose names are kept (about 20-50 KB each)
};

// --------------------------------------------------------------- Languages
// {place} = a nearby settlement's name; {epithet} = from the group's epithet
// list. An array is a list of complete names, used in order. A kind missing
// from a group falls back to English.
const ENGLISH = {
  range: "the {place} Mountains", sea: "the Sea of {place}", ocean: "the {epithet} Ocean",
  lake: "Lake {place}", desert: "the {place} Desert", forest: "the {place} Forest",
  continent: "the {place} Lands", island: "{place} Isle", road: "the {place} Road", searoute: "the {place} Passage", strait: "the Strait of {place}", cape: "Cape {place}", bay: "{place} Bay", hills: "the {place} Hills", peak: "Mount {place}",
  river: "the {place} River",
  epithets: ["Great", "Western", "Eastern", "Southern", "Northern", "Boundless", "Silent", "Grey", "Stormy", "Endless"],
};

const GROUPS = {
  english: ENGLISH,
  spanish: {
    range: "Sierra de {place}", sea: "Mar de {place}", ocean: "Océano {epithet}", lake: "Lago de {place}",
    desert: "Desierto de {place}", forest: "Selva de {place}", continent: "Tierras de {place}",
    island: "Isla de {place}", road: "Camino de {place}", searoute: "Carrera de {place}", strait: "Estrecho de {place}", cape: "Cabo {place}", bay: "Bahía de {place}", hills: "Lomas de {place}", peak: "Pico de {place}", river: "Río de {place}",
    epithets: ["Grande", "Occidental", "Oriental", "Austral", "Septentrional", "Tenebroso", "Pacífico", "Inmenso"],
  },
  french: {
    range: "Monts de {place}", sea: "Mer de {place}", ocean: "Océan {epithet}", lake: "Lac de {place}",
    desert: "Désert de {place}", forest: "Forêt de {place}", continent: "Terres de {place}",
    island: "Île de {place}", road: "Route de {place}", searoute: "Ligne de {place}", strait: "Détroit de {place}", cape: "Cap {place}", bay: "Baie de {place}", hills: "Collines de {place}", peak: "Mont {place}", river: "Rivière de {place}",
    epithets: ["Occidental", "Oriental", "Austral", "Boréal", "Ténébreux", "Immense", "Pacifique"],
  },
  german: {
    range: "{place}er Gebirge", sea: "{place}-Meer", ocean: "{epithet} Ozean", lake: "{place}er See",
    desert: "Wüste {place}", forest: "{place}er Wald", continent: "{place}land",
    island: "Insel {place}", road: "{place}er Straße", searoute: "{place}er Seeweg", strait: "Straße von {place}", cape: "Kap {place}", bay: "{place}er Bucht", hills: "{place}er Hügel", peak: "{place}er Berg", river: "Fluss {place}",
    epithets: ["Großer", "Westlicher", "Östlicher", "Südlicher", "Nördlicher", "Stiller", "Weiter"],
  },
  latin: {
    range: ["Montes Albi", "Montes Aurei", "Montes Nigri", "Montes Magni", "Montes Ferrei", "Alpes Novae",
            "Montes Septentrionales", "Montes Australes", "Montes Argentei", "Montes Rubri"],
    sea: ["Mare Nostrum", "Mare Internum", "Mare Superum", "Mare Inferum", "Mare Magnum", "Mare Album",
          "Mare Rubrum", "Mare Tranquillum", "Mare Septentrionale", "Mare Australe", "Mare Novum", "Mare Tenebrosum"],
    ocean: ["Oceanus Magnus", "Oceanus Occidentalis", "Oceanus Orientalis", "Oceanus Australis",
            "Oceanus Septentrionalis", "Oceanus Tenebrosus"],
    lake: ["Lacus Albus", "Lacus Niger", "Lacus Placidus", "Lacus Magnus", "Lacus Aureus", "Lacus Serenus", "Lacus Viridis"],
    desert: ["Deserta Magna", "Deserta Arida", "Solitudo Rubra", "Deserta Aurea", "Solitudo Magna"],
    forest: ["Silva Nigra", "Silva Magna", "Silva Antiqua", "Silva Obscura", "Silva Viridis", "Silva Alta"],
    continent: ["Terra Nova", "Terra Incognita", "Terra Australis", "Terra Borealis", "Terra Occidentalis",
                "Terra Orientalis", "Terra Magna"],
    island: ["Insula Alba", "Insula Fortunata", "Insula Nova", "Insula Viridis", "Insula Parva", "Insula Aurea",
             "Insula Serena", "Insula Longa"],
    road: "Via {latinAdj}",   // Via Ostiensis: named for its destination
    searoute: "Cursus {latinAdj}",   // the sea passage to it
    strait: "Fretum {latinAdj}", cape: "Promunturium {latinAdj}",   // Fretum Gaditanum, Promunturium Sacrum
    river: ["Flumen Album", "Flumen Nigrum", "Flumen Aureum", "Flumen Magnum", "Flumen Rapidum"],
    peak: ["Mons Sacer", "Mons Solitarius", "Mons Altus", "Mons Albus", "Mons Aureus", "Mons Niger", "Mons Argenteus"],
    hills: ["Colles Albi", "Colles Aurei", "Colles Magni", "Colles Nigri", "Colles Rubri", "Colles Ferrei", "Colles Argentei"],
    bay: ["Sinus Magnus", "Sinus Placidus", "Sinus Aureus", "Sinus Novus", "Sinus Tranquillus", "Sinus Albus", "Sinus Niger", "Sinus Viridis"],
  },
  arabic: {
    range: "Jibal {place}", sea: "Bahr {place}",
    ocean: ["al-Bahr al-Muhit", "al-Bahr al-Akhdar", "al-Bahr al-Muzlim", "al-Bahr al-Kabir", "al-Bahr al-Gharbi", "al-Bahr al-Sharqi"],
    lake: "Buhayrat {place}", desert: "Sahra' {place}", forest: "Ghabat {place}", continent: "Bilad {place}",
    island: "Jazirat {place}", road: "Darb {place}", searoute: "Darb al-Bahr {place}", strait: "Madiq {place}", cape: "Ras {place}", bay: "Khalij {place}", hills: "Tilal {place}", peak: "Jabal {place}", river: "Nahr {place}",
  },
  persian: {
    range: "Kuh-ha-ye {place}", sea: "Darya-ye {place}",
    ocean: ["Darya-ye Bozorg", "Darya-ye Gharbi", "Darya-ye Sharqi", "Darya-ye Jonubi"],
    lake: "Daryacheh-ye {place}", desert: "Dasht-e {place}", forest: "Jangal-e {place}",
    continent: "Sarzamin-e {place}", island: "Jazireh-ye {place}", road: "Rah-e {place}", searoute: "Rah-e Darya-ye {place}", strait: "Tangeh-ye {place}", cape: "Ras-e {place}", bay: "Khalij-e {place}", hills: "Tappeh-ha-ye {place}", peak: "Kuh-e {place}", river: "Rud-e {place}",
  },
  turkish: {
    range: "{place} Dağları", sea: "{place} Denizi",
    ocean: ["Büyük Okyanus", "Batı Okyanusu", "Doğu Okyanusu", "Güney Okyanusu", "Kuzey Okyanusu"],
    lake: "{place} Gölü", desert: "{place} Çölü", forest: "{place} Ormanı", continent: "{place} Diyarı",
    island: "{place} Adası", road: "{place} Yolu", searoute: "{place} Deniz Yolu", strait: "{place} Boğazı", cape: "{place} Burnu", bay: "{place} Körfezi", hills: "{place} Tepeleri", peak: "{place} Dağı", river: "{place} Irmağı",
  },
  russian: {
    range: "gory {place}", ocean: ["Velikiy okean", "Zapadnyy okean", "Vostochnyy okean", "Yuzhnyy okean", "Severnyy okean"],
    lake: "ozero {place}", desert: "pustynya {place}", island: "ostrov {place}", bay: "zaliv {place}", hills: "kholmy {place}", peak: "gora {place}", river: "reka {place}",
  },
  chinese: {
    range: "{place} Shan", sea: "{place} Hai", ocean: ["Da Yang", "Xi Yang", "Dong Yang", "Nan Yang", "Bei Yang"],
    lake: "{place} Hu", desert: "{place} Shamo", forest: "{place} Lin", continent: "{place} Zhou",
    island: "{place} Dao", road: "{place} Lu", searoute: "{place} Hailu", strait: "{place} Haixia", cape: "{place} Jiao", bay: "{place} Wan", hills: "{place} Qiuling", peak: "{place} Feng", river: "{place} He",
  },
  japanese: {
    range: "{place} Sanmyaku", sea: "{place}-nada", ocean: ["Ōumi", "Nishi no Umi", "Higashi no Umi", "Minami no Umi", "Kita no Umi"],
    lake: "{place}-ko", desert: "{place} Sabaku", forest: "{place} no Mori", continent: "{place} Tairiku",
    island: "{place}-jima", road: "{place} Kaidō", searoute: "{place} Kairo", strait: "{place} Kaikyō", cape: "{place}-misaki", bay: "{place}-wan", hills: "{place} Kyūryō", peak: "{place}-dake", river: "{place}-gawa",
  },
  korean: {
    range: "{place} Sanmaek", sea: "{place}-hae", ocean: ["Daeyang", "Seoyang", "Dongyang", "Namyang"],
    lake: "{place}-ho", desert: "{place} Samak", forest: "{place} Sup", continent: "{place} Daeryuk",
    island: "{place}-do", road: "{place}-ro", searoute: "{place} Haero", strait: "{place} Haehyeop", cape: "{place}-got", bay: "{place}-man", hills: "{place} Guneung", peak: "{place}-bong", river: "{place}-gang",
  },
  vietnamese: {
    range: "Dãy {place}", sea: "Biển {place}", ocean: ["Đại Dương", "Tây Dương", "Đông Dương", "Nam Dương"],
    lake: "Hồ {place}", desert: "Sa mạc {place}", forest: "Rừng {place}", continent: "Lục địa {place}",
    island: "Đảo {place}", road: "Đường {place}", searoute: "Hải trình {place}", strait: "Eo biển {place}", cape: "Mũi {place}", bay: "Vịnh {place}", hills: "Đồi {place}", peak: "Núi {place}", river: "Sông {place}",
  },
  thai: {
    range: "Thio Khao {place}", sea: "Thale {place}", ocean: ["Maha Samut", "Maha Samut Tawan Tok", "Maha Samut Tawan Ok"],
    lake: "Bueng {place}", desert: "Thale Sai {place}", forest: "Pa {place}", continent: "Thawip {place}",
    island: "Ko {place}", road: "Thanon {place}", bay: "Ao {place}", peak: "Doi {place}", river: "Mae Nam {place}",
  },
  khmer: {
    range: "Chuor Phnom {place}", sea: "Samut {place}", lake: "Boeng {place}", forest: "Prey {place}",
    island: "Kaoh {place}", road: "Phlauv {place}", bay: "Chhak {place}", peak: "Phnom {place}", river: "Tonle {place}",
  },
  malay: {
    range: "Banjaran {place}", sea: "Laut {place}", ocean: ["Lautan Besar", "Lautan Barat", "Lautan Timur", "Lautan Selatan"],
    lake: "Tasik {place}", desert: "Gurun {place}", forest: "Hutan {place}", continent: "Benua {place}",
    island: "Pulau {place}", road: "Jalan {place}", searoute: "Laluan Laut {place}", strait: "Selat {place}", cape: "Tanjung {place}", bay: "Teluk {place}", hills: "Bukit {place}", peak: "Gunung {place}", river: "Sungai {place}",
  },
  indic: {
    range: "{place} Parvat", sea: "{place} Sagar",
    ocean: ["Mahasagar", "Paschimi Mahasagar", "Purvi Mahasagar", "Dakshini Mahasagar", "Uttari Mahasagar"],
    lake: "{place} Tal", desert: "{place} Marusthal", forest: "{place} Van", continent: "{place} Dvipa",
    island: "{place} Dweep", road: "{place} Marg", searoute: "{place} Jalmarg", strait: "{place} Jalsandhi", cape: "{place} Antarip", bay: "{place} Khadi", hills: "{place} Pahadiyan", peak: "{place} Shikhar", river: "{place} Nadi",
  },
  tamil: {
    range: "{place} Malai", sea: "{place} Kadal", lake: "{place} Eri", forest: "{place} Kadu",
    island: "{place} Theevu", road: "{place} Salai", searoute: "{place} Kadal Vazhi", strait: "{place} Neerinai", cape: "{place} Munai", hills: "{place} Kundru", peak: "{place} Sigaram", river: "{place} Aaru",
  },
  norse: {
    range: "{place}fjöll", sea: "{place}haf", ocean: ["Úthaf", "Vesturhaf", "Austurhaf", "Suðurhaf", "Norðurhaf"],
    lake: "{place}vatn", desert: "{place}sandur", forest: "{place}skógur", continent: "{place}land",
    island: "{place}ey", road: "{place}vegur", searoute: "{place}leið", strait: "{place}sund", cape: "{place}nes", bay: "{place}fjörður", hills: "{place}hæðir", peak: "{place}tindur", river: "{place}á",
  },
  quechua: { range: "{place} Urqukuna", lake: "{place} Qucha", road: "{place} Ñan", peak: "{place} Urqu", river: "{place} Mayu" },
  mongol: {
    range: "{place} Nuruu", sea: "{place} Dalai", ocean: ["Ikh Dalai", "Baruun Dalai", "Züün Dalai", "Ömnöd Dalai"],
    lake: "{place} Nuur", desert: "{place} Gobi", forest: "{place} Oi", island: "{place} Aral", road: "{place} Zam", peak: "{place} Uul", river: "{place} Gol",
  },
};

// ------------------------------------------------------------- Real names
// Real geographical names from each civ's own part of the world, in the forms
// that civ would use. They're used first, in order (best known first), before
// any settlement-based name. A kind missing from a set falls back as usual.
const REAL = {
  british: {
    range: ["the Pennines", "the Grampians", "the Cairngorms", "the Cambrian Mountains", "Snowdonia", "the Cheviots", "the Brecon Beacons", "the Cuillin", "the Mournes", "the Black Mountains", "the Blue Mountains", "the Great Dividing Range", "the Southern Alps", "the Drakensberg", "the Snowy Mountains", "the Laurentians", "the Selkirks", "the Coast Mountains"],
    hills: ["the Pentlands", "the Cotswolds", "the Chilterns", "the Malverns", "the Mendips", "the Quantocks", "the South Downs", "the North Downs", "the Lammermuirs", "the Ochils"],
    peak: ["Ben Nevis", "Snowdon", "Scafell Pike", "Ben Lomond", "Helvellyn", "Cadair Idris", "Ben Macdui", "Pen y Fan", "Skiddaw", "Slieve Donard", "Mount Kosciuszko", "Aoraki", "Mount Kenya", "Mount Logan", "Table Mountain", "Mount Everest"],
    forest: ["Sherwood Forest", "the New Forest", "the Forest of Dean", "Epping Forest", "Kielder Forest", "Savernake Forest", "Ashdown Forest", "the Caledonian Forest", "Wychwood", "the Weald", "the Daintree", "the Waipoua", "the Otways", "the Kinglake"],
    river: ["the Thames", "the Severn", "the Trent", "the Tyne", "the Mersey", "the Clyde", "the Tay", "the Wye", "the Ouse", "the Avon", "the Dee", "the Tweed", "the Forth", "the Shannon", "the Murray", "the Darling", "the Fraser", "the Waikato", "the St. Lawrence"],
    sea: ["the North Sea", "the Irish Sea", "the Celtic Sea", "the Minch", "the Sea of the Hebrides", "the Narrow Seas", "the Solent", "the Tasman Sea", "the Coral Sea", "the Timor Sea", "the Arafura Sea"],
    island: ["Skye", "Mull", "Anglesey", "the Isle of Wight", "Arran", "Islay", "Lewis", "Orkney", "Shetland", "Jersey", "the Isle of Man", "Lundy", "Tasmania", "Vancouver Island", "Newfoundland", "Barbados", "Jamaica", "St Helena", "Ascension", "the Falklands", "Bermuda", "Malta"],
    lake: ["Loch Lomond", "Loch Ness", "Windermere", "Lough Neagh", "Loch Tay", "Ullswater", "Bala Lake", "Coniston Water", "Lake Eyre", "Lake Taupō", "Lake Winnipeg", "Lake Victoria", "Lake Nyasa"],
    bay: ["Morecambe Bay", "Cardigan Bay", "the Wash", "Lyme Bay", "the Moray Firth", "the Firth of Forth", "the Solway Firth", "Carmarthen Bay", "Botany Bay", "Hudson Bay", "the Bay of Fundy", "Port Phillip Bay", "Moreton Bay", "Table Bay"],
    desert: ["the Simpson Desert", "the Great Victoria Desert", "the Gibson Desert", "the Nullarbor", "the Kalahari", "the Great Sandy Desert", "the Tanami"],
  },
  american: {
    range: ["the Appalachians", "the Rockies", "the Sierra Nevada", "the Cascades", "the Adirondacks", "the Blue Ridge", "the Tetons", "the Alleghenies", "the Smokies"],
    hills: ["the Black Hills", "the Catskills", "the Berkshires", "the Ozarks", "the Poconos", "the Flint Hills", "the Palouse"],
    peak: ["Mount Rainier", "Mount Whitney", "Pikes Peak", "Mount Washington", "Mount Hood", "Mount Shasta", "Longs Peak", "Mount Mitchell"],
    forest: ["the Redwoods", "the Pine Barrens", "the Great North Woods", "the Tongass", "the Big Thicket", "the Olympic Forest"],
    river: ["the Mississippi", "the Missouri", "the Ohio", "the Hudson", "the Colorado", "the Columbia", "the Potomac", "the Rio Grande", "the Delaware", "the Susquehanna", "the Tennessee", "the Arkansas"],
    sea: ["the Gulf of Maine", "Long Island Sound", "Puget Sound", "the Salish Sea", "the Sargasso Sea", "the Bering Sea", "the Gulf of Mexico"],
    island: ["Nantucket", "Martha's Vineyard", "Long Island", "Manhattan", "Roanoke", "Kodiak", "Mackinac", "Catalina", "Key West", "Block Island"],
    lake: ["Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario", "Lake Tahoe", "Lake Champlain", "Crater Lake"],
    bay: ["Chesapeake Bay", "Cape Cod Bay", "Delaware Bay", "Monterey Bay", "San Francisco Bay", "Tampa Bay", "Galveston Bay"],
    desert: ["the Mojave", "the Sonoran", "the Great Basin", "the Painted Desert", "Death Valley", "the Chihuahuan"],
  },
  native_na: {
    range: ["Shaconage", "the Ozarks", "the Alleghenies", "the Cumberlands"],
    hills: ["the Shawnee Hills", "the Knobs", "the Blue Licks"],
    river: ["the Mississippi", "the Ohio", "the Wabash", "the Scioto", "the Muskingum", "the Kanawha", "the Illinois", "the Miami", "the Kentucky"],
    lake: ["Gichigami", "Mishigami", "Erie", "Ontario", "Wiinibiigoo"],
    forest: ["the Great Black Swamp", "the Shawnee Woods"],
  },
  spanish: {
    range: ["Sierra Nevada", "Sierra Morena", "Picos de Europa", "Sierra de Guadarrama", "Sierra de Gredos", "Cordillera Cantábrica", "Montes de Toledo", "Pirineos"],
    hills: ["Montes de León", "Las Alpujarras", "Sierra de la Demanda", "Montes Vascos", "Sierra de Aracena"],
    peak: ["Mulhacén", "Teide", "Aneto", "Veleta", "Moncayo", "Almanzor", "Torre de Cerredo"],
    forest: ["Selva de Irati", "Bosque de Muniellos", "Garajonay", "Hayedo de Montejo", "Bosque de Oma"],
    river: ["Tajo", "Ebro", "Duero", "Guadalquivir", "Guadiana", "Miño", "Júcar", "Segura", "Turia", "Genil"],
    sea: ["Mar Cantábrico", "Mar de Alborán", "Mar Balear", "Golfo de Cádiz", "Mar Menor"],
    island: ["Mallorca", "Menorca", "Ibiza", "Tenerife", "Gran Canaria", "Lanzarote", "La Palma", "Formentera", "Cabrera", "La Gomera"],
    lake: ["Lago de Sanabria", "La Albufera", "Laguna de Gallocanta", "Lago de Banyoles"],
    bay: ["Bahía de Cádiz", "Bahía de Santander", "Ría de Vigo", "Bahía de Palma", "Golfo de Rosas"],
    desert: ["Bardenas Reales", "Desierto de Tabernas", "Los Monegros"],
  },
  mexican: {
    range: ["Sierra Madre Occidental", "Sierra Madre Oriental", "Sierra Madre del Sur", "Sierra Gorda", "Sierra Tarahumara"],
    peak: ["Popocatépetl", "Iztaccíhuatl", "Pico de Orizaba", "Nevado de Toluca", "La Malinche", "Volcán de Colima"],
    forest: ["Selva Lacandona", "Los Chimalapas", "El Cielo", "Calakmul"],
    river: ["Río Bravo", "Usumacinta", "Grijalva", "Lerma", "Balsas", "Pánuco", "Papaloapan", "Yaqui"],
    sea: ["Mar de Cortés", "Golfo de México", "Mar Caribe", "Golfo de Tehuantepec"],
    island: ["Cozumel", "Isla Mujeres", "Holbox", "Isla Tiburón", "Isla Guadalupe", "Isla del Carmen"],
    lake: ["Lago de Chapala", "Pátzcuaro", "Texcoco", "Xochimilco", "Bacalar", "Catemaco"],
    bay: ["Bahía de Banderas", "Bahía de Campeche", "Bahía de Acapulco"],
    desert: ["Desierto de Sonora", "Desierto de Chihuahua", "Gran Desierto de Altar", "El Vizcaíno"],
  },
  french: {
    range: ["les Alpes", "les Pyrénées", "le Massif Central", "les Vosges", "le Jura", "les Cévennes", "le Morvan", "les Monts d'Arrée"],
    hills: ["les Monts du Lyonnais", "les Collines du Perche", "les Monts du Forez", "les Alpilles", "le Bocage"],
    peak: ["Mont Blanc", "Mont Ventoux", "Puy de Dôme", "Mont Aiguille", "le Canigou", "Pic du Midi"],
    forest: ["Forêt de Brocéliande", "Forêt de Fontainebleau", "Forêt de Compiègne", "Forêt d'Orléans", "Forêt de Tronçais", "Forêt des Landes", "Forêt de Rambouillet"],
    river: ["la Seine", "la Loire", "le Rhône", "la Garonne", "la Dordogne", "la Marne", "la Somme", "la Saône", "la Moselle", "la Meuse", "la Charente"],
    sea: ["la Manche", "la Mer d'Iroise", "le Golfe du Lion", "la Mer Ligure", "le Golfe de Gascogne"],
    island: ["Corse", "Belle-Île", "Île de Ré", "Oléron", "Ouessant", "Noirmoutier", "Île d'Yeu", "Porquerolles"],
    lake: ["Lac Léman", "Lac d'Annecy", "Lac du Bourget", "Lac de Grand-Lieu", "Lac de Serre-Ponçon"],
    bay: ["Baie de Somme", "Baie du Mont-Saint-Michel", "Baie de Quiberon", "Rade de Brest", "Golfe du Morbihan", "Baie de Seine"],
  },
  gaulish: {
    range: ["Alpes", "Cebenna", "Vosegus", "Iura", "Pyrenaei"],
    peak: ["Vesontio", "Bibracte", "Gergovia", "Alesia"],
    forest: ["Arduenna Silva", "Hercynia Silva", "Silva Carbonaria", "Silva Bacenis"],
    river: ["Rhodanus", "Liger", "Sequana", "Garumna", "Rhenus", "Arar", "Dubis", "Mosa", "Matrona"],
    island: ["Vectis", "Sena", "Uxantis", "Mona", "Sarnia"],
    lake: ["Lacus Lemannus", "Lacus Brigantinus"],
  },
  german: {
    range: ["Harz", "Erzgebirge", "Riesengebirge", "Fichtelgebirge", "Eifel", "Rhön", "Taunus", "Sudeten"],
    hills: ["Hunsrück", "Westerwald", "Vogelsberg", "Teutoburger Höhen", "Hohe Venn", "Fläming"],
    peak: ["Brocken", "Zugspitze", "Feldberg", "Watzmann", "Schneekoppe", "Fichtelberg"],
    forest: ["Schwarzwald", "Teutoburger Wald", "Thüringer Wald", "Bayerischer Wald", "Spessart", "Odenwald", "Pfälzerwald", "Spreewald"],
    river: ["Rhein", "Elbe", "Oder", "Weser", "Donau", "Main", "Mosel", "Spree", "Havel", "Saale", "Neckar", "Memel"],
    sea: ["Ostsee", "Nordsee", "Wattenmeer", "Kurisches Haff", "Frisches Haff"],
    island: ["Rügen", "Usedom", "Sylt", "Helgoland", "Fehmarn", "Föhr", "Borkum", "Norderney"],
    lake: ["Bodensee", "Müritz", "Chiemsee", "Ammersee", "Starnberger See", "Plöner See"],
    bay: ["Kieler Bucht", "Lübecker Bucht", "Jadebusen", "Dollart", "Pommersche Bucht"],
  },
  roman: {
    range: ["Alpes", "Apenninus", "Pyrenaei Montes", "Haemus", "Taurus", "Atlas"],
    hills: ["Colles Albani", "Montes Sabini", "Colles Euganei", "Montes Lepini", "Colles Tiburtini"],
    peak: ["Vesuvius", "Aetna", "Soracte", "Mons Albanus", "Olympus", "Garganus"],
    forest: ["Silva Ciminia", "Hercynia Silva", "Silva Arduenna", "Silva Sila", "Silva Litana", "Saltus Teutoburgiensis"],
    river: ["Tiberis", "Padus", "Arnus", "Rhenus", "Danuvius", "Rhodanus", "Tamesis", "Liris", "Volturnus", "Anio"],
    sea: ["Mare Tyrrhenum", "Mare Adriaticum", "Mare Ionium", "Mare Ligusticum", "Mare Aegaeum", "Pontus Euxinus"],
    island: ["Sicilia", "Sardinia", "Corsica", "Capreae", "Ilva", "Melita", "Creta", "Cyprus", "Aenaria", "Baleares"],
    lake: ["Lacus Benacus", "Lacus Larius", "Lacus Trasimenus", "Lacus Verbanus", "Lacus Albanus", "Lacus Fucinus"],
    bay: ["Sinus Puteolanus", "Sinus Tarentinus", "Sinus Ligusticus", "Sinus Paestanus"],
  },
  greek: {
    range: ["Pindos", "Taygetos", "Rhodope", "Othrys", "Kithairon", "Parnes"],
    hills: ["Lykabettos", "Pentelikon", "Aigaleos", "Hymettos"],
    peak: ["Olympos", "Parnassos", "Ossa", "Pelion", "Athos", "Helikon", "Ida", "Lykaion"],
    river: ["Alpheios", "Eurotas", "Acheloos", "Peneios", "Axios", "Strymon", "Kephisos", "Ilissos"],
    sea: ["Aigaion Pelagos", "Ionion Pelagos", "Myrtoon Pelagos", "Kretikon Pelagos", "Thrakikon Pelagos", "Propontis", "Pontos Euxeinos"],
    island: ["Kreta", "Rhodos", "Euboia", "Naxos", "Delos", "Lesbos", "Chios", "Samos", "Kerkyra", "Ithaka", "Kythera", "Thera"],
    lake: ["Kopais", "Bolbe", "Trichonis", "Stymphalis"],
    bay: ["Saronikos Kolpos", "Korinthiakos Kolpos", "Thermaikos Kolpos", "Argolikos Kolpos", "Lakonikos Kolpos", "Malliakos Kolpos"],
  },
  bulgarian: {
    range: ["Stara Planina", "Rila", "Pirin", "Rodopi", "Vitosha", "Sredna Gora", "Strandzha", "Osogovo"],
    peak: ["Musala", "Vihren", "Botev", "Cherni Vrah", "Shipka", "Golyam Perelik"],
    forest: ["Deliorman", "Longoza", "Lyulin"],
    river: ["Dunav", "Maritsa", "Iskar", "Struma", "Yantra", "Tundzha", "Osam", "Vit", "Kamchia", "Mesta"],
    sea: ["Cherno More"],
    island: ["Sveta Anastasia", "Sveti Ivan", "Belene"],
    lake: ["Srebarna", "Varnensko Ezero", "Burgasko Ezero", "Atanasovsko Ezero", "Rilski Ezera"],
    bay: ["Burgaski Zaliv", "Varnenski Zaliv"],
  },
  russian: {
    range: ["Ural", "Kavkaz", "Altai", "Sayany", "Khibiny", "Sikhote-Alin", "Stanovoy khrebet", "Verkhoyanskiy khrebet"],
    hills: ["Valday", "Zhiguli", "Timan", "Klin-Dmitrov"],
    peak: ["Elbrus", "Kazbek", "Belukha", "Klyuchevskaya Sopka", "Narodnaya", "Avachinskaya Sopka"],
    forest: ["Belovezhskaya Pushcha", "Meshchera", "Bryanskiye lesa", "Muromskiye lesa", "Pechoro-Ilych"],
    river: ["Volga", "Don", "Dnepr", "Neva", "Ob", "Yenisei", "Lena", "Amur", "Oka", "Kama", "Irtysh", "Ural"],
    sea: ["Baltiyskoye more", "Beloye more", "Chyornoye more", "Azovskoye more", "Barentsevo more", "Okhotskoye more", "Karskoye more"],
    island: ["Sakhalin", "Kotlin", "Solovki", "Valaam", "Kizhi", "Vaygach", "Kolguyev"],
    lake: ["Baykal", "Ladoga", "Onega", "Ilmen", "Chudskoye", "Seliger"],
    bay: ["Finskiy zaliv", "Onezhskaya guba", "Kandalakshskiy zaliv", "Taganrogskiy zaliv", "Kolskiy zaliv"],
  },
  icelandic: {
    range: ["Dyngjufjöll", "Kerlingarfjöll", "Tindafjöll", "Esja", "Hornstrandir"],
    peak: ["Hekla", "Snæfellsjökull", "Herðubreið", "Katla", "Askja", "Hvannadalshnúkur", "Keilir"],
    forest: ["Hallormsstaðaskógur", "Vaglaskógur", "Þórsmörk", "Ásbyrgi"],
    river: ["Þjórsá", "Ölfusá", "Jökulsá á Fjöllum", "Hvítá", "Blanda", "Skjálfandafljót", "Lagarfljót", "Héraðsvötn"],
    sea: ["Grænlandshaf", "Íslandshaf", "Breiðafjörður", "Faxaflói"],
    island: ["Heimaey", "Grímsey", "Viðey", "Hrísey", "Flatey", "Papey", "Surtsey"],
    lake: ["Þingvallavatn", "Mývatn", "Þórisvatn", "Lögurinn", "Hvítárvatn", "Jökulsárlón"],
    bay: ["Eyjafjörður", "Ísafjarðardjúp", "Skagafjörður", "Hvalfjörður", "Seyðisfjörður", "Reyðarfjörður"],
    desert: ["Sprengisandur", "Kjölur", "Ódáðahraun", "Mýrdalssandur"],
  },
  chinese: {
    range: ["Kunlun Shan", "Tian Shan", "Qinling", "Taihang Shan", "Yin Shan", "Daba Shan", "Wuyi Shan", "Nan Ling", "Hengduan Shan", "Qilian Shan"],
    hills: ["Dabie Shan", "Shiwan Dashan", "Funiu Shan", "Dalou Shan", "Mufu Shan"],
    peak: ["Tai Shan", "Hua Shan", "Heng Shan", "Song Shan", "Huang Shan", "Emei Shan", "Lu Shan", "Wutai Shan", "Jiuhua Shan"],
    forest: ["Shennongjia", "Xishuangbanna", "Zhangjiajie", "Da Hinggan Ling", "Xiao Hinggan Ling"],
    river: ["Huang He", "Chang Jiang", "Huai He", "Zhu Jiang", "Wei He", "Han Shui", "Xiang Jiang", "Gan Jiang", "Min Jiang", "Liao He", "Hai He", "Fen He"],
    sea: ["Bo Hai", "Huang Hai", "Dong Hai", "Nan Hai"],
    island: ["Hainan", "Chongming", "Zhoushan", "Penghu", "Dongshan", "Weizhou", "Nanao", "Liugong"],
    lake: ["Dongting Hu", "Poyang Hu", "Tai Hu", "Xi Hu", "Hongze Hu", "Chao Hu", "Qinghai Hu", "Dian Chi"],
    bay: ["Liaodong Wan", "Hangzhou Wan", "Beibu Wan", "Jiaozhou Wan", "Laizhou Wan", "Bohai Wan"],
    desert: ["Gobi", "Taklamakan", "Badain Jaran", "Tengger", "Mu Us", "Kumtag"],
  },
  japanese: {
    range: ["Hida Sanmyaku", "Kiso Sanmyaku", "Akaishi Sanmyaku", "Ōu Sanmyaku", "Hidaka Sanmyaku", "Chūgoku Sanchi", "Shikoku Sanchi", "Kii Sanchi"],
    hills: ["Tama Kyūryō", "Sayama Kyūryō", "Abukuma Kōchi", "Kibi Kōgen"],
    peak: ["Fuji-san", "Asama-yama", "Haku-san", "Tate-yama", "Ontake-san", "Aso-san", "Yari-ga-take", "Daisen"],
    forest: ["Aokigahara", "Shirakami-sanchi", "Kirishima", "Akasawa"],
    river: ["Shinano-gawa", "Tone-gawa", "Ishikari-gawa", "Kiso-gawa", "Yodo-gawa", "Kitakami-gawa", "Mogami-gawa", "Tenryū-gawa", "Kamo-gawa", "Sumida-gawa"],
    sea: ["Seto Naikai", "Nihon-kai", "Genkai-nada", "Enshū-nada", "Suō-nada", "Harima-nada", "Hyūga-nada"],
    island: ["Sado", "Awaji", "Tsushima", "Iki", "Oki", "Yakushima", "Miyajima", "Enoshima", "Shōdoshima"],
    lake: ["Biwa-ko", "Kasumigaura", "Inawashiro-ko", "Hamana-ko", "Ashi-no-ko", "Towada-ko", "Suwa-ko", "Shinji-ko"],
    bay: ["Edo-wan", "Ise-wan", "Ōsaka-wan", "Sagami-wan", "Suruga-wan", "Mutsu-wan", "Kagoshima-wan", "Wakasa-wan"],
  },
  korean: {
    range: ["Taebaek Sanmaek", "Sobaek Sanmaek", "Nangnim Sanmaek", "Hamgyeong Sanmaek", "Charyeong Sanmaek", "Noryeong Sanmaek"],
    peak: ["Baekdu-san", "Halla-san", "Jiri-san", "Seorak-san", "Geumgang-san", "Myohyang-san", "Odae-san", "Gaya-san", "Bukhan-san", "Songni-san"],
    forest: ["Gwangneung", "Gotjawal"],
    river: ["Amnok-gang", "Duman-gang", "Han-gang", "Nakdong-gang", "Geum-gang", "Daedong-gang", "Yeongsan-gang", "Imjin-gang", "Seomjin-gang"],
    sea: ["Donghae", "Seohae", "Namhae"],
    island: ["Jeju-do", "Ulleung-do", "Geoje-do", "Ganghwa-do", "Jin-do", "Namhae-do", "Wan-do", "Baengnyeong-do"],
    lake: ["Cheonji", "Gyeongpo-ho", "Hwajinpo", "Songji-ho"],
    bay: ["Gyeonggi-man", "Asan-man", "Jinhae-man", "Gwangyang-man", "Yeongil-man", "Donghan-man"],
  },
  indian: {
    range: ["Himalaya", "Vindhya", "Satpura", "Aravalli", "Sahyadri", "Shivalik", "Karakoram", "Nilgiri"],
    hills: ["Khasi", "Garo", "Rajmahal", "Kaimur", "Shevaroy", "Mikir"],
    peak: ["Kailash", "Nanda Devi", "Kanchenjunga", "Abu", "Girnar", "Arunachala", "Trikuta", "Doddabetta"],
    forest: ["Dandakaranya", "Naimisharanya", "Sundarban", "Khandavaprastha", "Gir", "Kamyaka"],
    river: ["Ganga", "Yamuna", "Sindhu", "Narmada", "Godavari", "Krishna", "Kaveri", "Brahmaputra", "Sarasvati", "Mahanadi", "Tapti", "Chambal", "Son"],
    sea: ["Sindhu Sagar", "Ratnakara", "Mahodadhi", "Gangasagar"],
    island: ["Lanka", "Rameswaram", "Elephanta", "Diu", "Salsette", "Majuli", "Andaman"],
    lake: ["Manasarovar", "Pushkar", "Dal", "Chilika", "Sambhar", "Loktak", "Wular"],
    bay: ["Khambhat", "Kachchh", "Mannar"],
    desert: ["Thar", "Marusthali", "Rann of Kachchh", "Cholistan"],
  },
  nepali: {
    range: ["Himalaya", "Mahabharat Lekh", "Chure", "Annapurna Himal", "Langtang Himal", "Ganesh Himal"],
    peak: ["Sagarmatha", "Annapurna", "Dhaulagiri", "Manaslu", "Makalu", "Machhapuchhre", "Gauri Shankar", "Kanchenjunga"],
    forest: ["Chitwan", "Bardiya", "Shivapuri", "Makalu Barun"],
    river: ["Koshi", "Gandaki", "Karnali", "Bagmati", "Narayani", "Trishuli", "Seti", "Arun"],
    lake: ["Phewa Tal", "Rara Tal", "Begnas Tal", "Tilicho Tal", "Gosaikunda", "Gokyo"],
  },
  tamil: {
    range: ["Malaya", "Podhigai", "Kolli Malai", "Javadhu Malai", "Palani Malai", "Anaimalai"],
    peak: ["Podhigai", "Arunachalam", "Anamudi", "Velliangiri", "Doddabetta"],
    forest: ["Mudumalai", "Kalakkad", "Sathyamangalam", "Megamalai"],
    river: ["Kaveri", "Vaigai", "Thamirabarani", "Palar", "Kollidam", "Pennai", "Noyyal", "Bhavani"],
    sea: ["Kumari Kadal", "Mannar Kadal", "Vanga Kadal"],
    island: ["Ilankai", "Rameswaram", "Kachchatheevu", "Nainativu", "Pamban"],
    lake: ["Veeranam Eri", "Chembarambakkam Eri", "Pazhaverkadu Eri"],
  },
  persian: {
    range: ["Alborz", "Zagros", "Kopet Dag", "Hindu Kush", "Makran"],
    peak: ["Damavand", "Sabalan", "Alvand", "Dena", "Taftan", "Sahand", "Zard Kuh", "Bisotun"],
    forest: ["Hyrcania", "Arasbaran", "Golestan", "Gisoum"],
    river: ["Karun", "Zayandeh Rud", "Aras", "Sefid Rud", "Karkheh", "Dez", "Helmand", "Atrek", "Oxus", "Jaxartes"],
    sea: ["Darya-ye Khazar", "Khalij-e Fars", "Darya-ye Oman"],
    island: ["Kish", "Qeshm", "Hormuz", "Kharg", "Lavan", "Hengam", "Ashuradeh"],
    lake: ["Urmia", "Namak", "Bakhtegan", "Maharloo", "Hamun", "Parishan"],
    desert: ["Dasht-e Kavir", "Dasht-e Lut", "Dasht-e Margo", "Rigestan"],
  },
  arabic: {
    range: ["Jibal al-Sarawat", "Jibal Lubnan", "Jibal al-Hijaz", "Jibal al-Atlas", "Jibal Ajlun"],
    peak: ["Jabal Musa", "Jabal al-Shaykh", "Jabal Shams", "Jabal Thawr", "Jabal al-Nur", "Jabal Uhud", "Jabal Qasiyun"],
    river: ["Dijla", "al-Furat", "al-Nil", "al-Urdunn", "al-Asi", "Nahr Isa", "Diyala", "al-Zab"],
    sea: ["Bahr al-Rum", "Bahr al-Qulzum", "Bahr Faris", "Bahr al-Hind", "Bahr al-Khazar", "Bahr al-Zanj"],
    island: ["Siqilliya", "Qubrus", "Iqritish", "Awal", "Suqutra", "Kharg", "Rudus"],
    lake: ["Buhayrat Tabariyya", "Buhayrat al-Hula", "Buhayrat Qarun", "Buhayrat al-Habbaniyya"],
    bay: ["Khalij al-Aqaba", "Khalij al-Suways", "Khalij Uman"],
    desert: ["al-Rub' al-Khali", "al-Nafud", "al-Dahna", "Badiyat al-Sham", "Sahra' Sina'"],
  },
  turkish: {
    range: ["Toros Dağları", "Kaçkar Dağları", "Balkan Dağları", "Köroğlu Dağları", "Yıldız Dağları", "Menteşe Dağları"],
    peak: ["Ağrı Dağı", "Erciyes", "Uludağ", "Süphan", "Nemrut Dağı", "Kaz Dağı", "Hasan Dağı", "Ilgaz"],
    forest: ["Belgrad Ormanı", "Yedigöller", "Istranca Ormanları"],
    river: ["Kızılırmak", "Sakarya", "Fırat", "Dicle", "Meriç", "Menderes", "Yeşilırmak", "Seyhan", "Ceyhan", "Tuna"],
    sea: ["Karadeniz", "Akdeniz", "Ege Denizi", "Marmara Denizi", "Kızıldeniz", "Hazar Denizi"],
    island: ["Bozcaada", "Gökçeada", "Büyükada", "Midilli", "Rodos", "Kıbrıs", "Girit", "Sakız"],
    lake: ["Van Gölü", "Tuz Gölü", "Eğirdir Gölü", "Beyşehir Gölü", "İznik Gölü", "Sapanca Gölü"],
    bay: ["Haliç", "İzmit Körfezi", "İskenderun Körfezi", "Saros Körfezi", "Edremit Körfezi", "Gökova Körfezi"],
  },
  mesopotamian: {
    range: ["Hamanu", "Labnanu", "Kashiari", "Lullubi"],
    peak: ["Nisir", "Sirara", "Bishri"],
    river: ["Idiglat", "Purattu", "Zaba Elu", "Zaba Shupalu", "Turnat", "Habur", "Balih"],
    sea: ["Tamtu Elitu", "Tamtu Shaplitu", "Marratu"],
    lake: ["Tamtu sha Nairi"],
    island: ["Dilmun"],
    desert: ["Madbaru"],
  },
  egyptian: {
    peak: ["Ta-Dehent"],
    river: ["Iteru"],
    sea: ["Wadj-wer"],
    lake: ["Mer-wer"],
    island: ["Abu", "Pilak"],
    desert: ["Deshret"],
  },
  aksumite: {
    range: ["Simien", "Choke", "Ahmar"],
    peak: ["Ras Dashen", "Bwahit", "Abuna Yosef", "Debre Damo"],
    river: ["Takkaze", "Abay", "Mareb", "Awash", "Gash"],
    island: ["Dahlak", "Nora", "Dissei"],
    lake: ["Tana", "Ashenge", "Hayq"],
    desert: ["Danakil"],
  },
  carthaginian: {
    range: ["Atlas"],
    peak: ["Zaghouan"],
    river: ["Bagradas", "Baetis", "Iberus"],
    island: ["Ibossim", "Kossura", "Gaulos", "Melite", "Sulcis"],
  },
  songhai: {
    range: ["Aïr", "Adrar des Ifoghas"],
    peak: ["Hombori Tondo", "Gandamia"],
    river: ["Isa Ber", "Bani", "Sankarani"],
    lake: ["Debo", "Faguibine", "Horo", "Tele"],
    desert: ["Azawad", "Tanezrouft", "Ténéré"],
  },
  ganda: {
    range: ["Rwenzori"],
    hills: ["Kasubi", "Mengo", "Rubaga", "Namirembe", "Kololo", "Kibuli"],
    peak: ["Masaba"],
    forest: ["Mabira", "Budongo", "Kibale", "Bwindi"],
    river: ["Kiyira", "Katonga", "Kagera", "Mayanja", "Sezibwa"],
    island: ["Ssese", "Buvuma", "Bugala"],
    lake: ["Nalubaale", "Kyoga", "Wamala"],
  },
  mongol: {
    range: ["Altai", "Khangai Nuruu", "Khentii Nuruu", "Gobi Altai", "Sayan"],
    peak: ["Burkhan Khaldun", "Otgontenger", "Khüiten", "Tsambagarav", "Bogd Khan Uul"],
    forest: ["Darkhad"],
    river: ["Kherlen", "Onon", "Tuul", "Orkhon", "Selenge", "Khovd", "Zavkhan"],
    lake: ["Khövsgöl Nuur", "Uvs Nuur", "Khar Us Nuur", "Buir Nuur", "Ögii Nuur", "Khyargas Nuur"],
    desert: ["Gobi", "Khongoryn Els", "Bayanzag"],
  },
  khmer: {
    range: ["Chuor Phnom Kravanh", "Chuor Phnom Dangrek", "Chuor Phnom Damrei"],
    peak: ["Phnom Aural", "Phnom Kulen", "Phnom Bokor", "Phnom Bakheng", "Phnom Chisor"],
    forest: ["Prey Lang", "Prey Veng"],
    river: ["Mekongk", "Tonle Sab", "Tonle Basak", "Stung Sen"],
    island: ["Kaoh Kong", "Kaoh Rong", "Kaoh Tonsay"],
    lake: ["Tonle Sab", "Boeng Kak", "Yeak Laom"],
  },
  thai: {
    range: ["Thio Khao Tanaosri", "Thio Khao Phetchabun", "Thio Khao Dong Phaya Yen", "Thio Khao Phu Phan", "Daen Lao"],
    peak: ["Doi Inthanon", "Doi Suthep", "Doi Chiang Dao", "Phu Kradueng", "Khao Luang"],
    forest: ["Dong Phaya Yen", "Khao Yai", "Huai Kha Khaeng"],
    river: ["Chao Phraya", "Mae Khong", "Mae Ping", "Mae Nan", "Mae Klong", "Pa Sak", "Mun", "Chi"],
    sea: ["Ao Thai", "Thale Andaman"],
    island: ["Ko Samui", "Ko Chang", "Ko Phangan", "Ko Lanta", "Ko Tao", "Ko Sichang", "Phuket"],
    lake: ["Bueng Boraphet", "Thale Noi", "Kwan Phayao", "Nong Han"],
  },
  vietnamese: {
    range: ["Hoàng Liên Sơn", "Trường Sơn", "Tam Đảo", "Bạch Mã"],
    peak: ["Fansipan", "Ba Vì", "Bà Đen", "Ngọc Linh", "Yên Tử", "Lang Bian"],
    river: ["Sông Hồng", "Sông Đà", "Sông Cửu Long", "Sông Hương", "Sông Mã", "Sông Lô", "Sông Cả", "Sông Đồng Nai", "Bạch Đằng"],
    sea: ["Biển Đông"],
    island: ["Cát Bà", "Côn Đảo", "Phú Quốc", "Lý Sơn", "Cù Lao Chàm", "Bạch Long Vĩ"],
    lake: ["Hồ Gươm", "Hồ Tây", "Ba Bể", "Hồ Lắk", "Hồ Núi Cốc"],
    bay: ["Vịnh Hạ Long", "Vịnh Cam Ranh", "Vịnh Bái Tử Long", "Vịnh Bắc Bộ", "Vịnh Xuân Đài"],
  },
  javanese: {
    range: ["Pegunungan Sewu", "Pegunungan Kendeng", "Dieng", "Tengger"],
    peak: ["Semeru", "Merapi", "Bromo", "Arjuna", "Lawu", "Sumbing", "Rinjani", "Agung", "Penanggungan", "Kelud"],
    forest: ["Alas Purwo", "Alas Roban", "Alas Mentaok", "Baluran", "Meru Betiri"],
    river: ["Brantas", "Bengawan Solo", "Citarum", "Musi", "Kapuas", "Progo", "Serayu", "Ciliwung"],
    sea: ["Laut Jawa", "Selat Bali", "Laut Bali", "Selat Madura", "Laut Banda", "Selat Sunda"],
    island: ["Madura", "Bali", "Lombok", "Bawean", "Nusa Penida", "Karimunjawa", "Sumbawa", "Ternate"],
    lake: ["Ranu Pani", "Ranu Kumbolo", "Toba", "Batur", "Bratan", "Rawa Pening"],
    bay: ["Teluk Jakarta", "Teluk Banten", "Teluk Lampung", "Teluk Bone"],
  },
  hawaiian: {
    range: ["Koʻolau", "Waiʻanae", "Kohala"],
    peak: ["Mauna Kea", "Mauna Loa", "Haleakalā", "Hualālai", "Kaʻala", "Waiʻaleʻale"],
    forest: ["Kīpahulu", "Kōkeʻe", "Waikamoi", "Alakaʻi"],
    river: ["Wailuku", "Waimea", "Wailua", "Hanalei", "Waipiʻo", "Anahulu"],
    sea: ["Kaiwi", "ʻAlenuihāhā", "Pailolo", "Kealaikahiki", "Kaulakahi"],
    island: ["Niʻihau", "Kahoʻolawe", "Lānaʻi", "Molokini", "Lehua", "Kaʻula", "Mokumanu"],
    lake: ["Waiau", "Kauhakō", "Halulu"],
    bay: ["Hanauma", "Kealakekua", "Kāneʻohe", "Hilo", "Waimānalo"],
  },
  tongan: {
    peak: ["Kao", "Tofua", "Fonualei"],
    island: ["Tongatapu", "ʻEua", "Vavaʻu", "Haʻapai", "Niuatoputapu", "Tofua", "Kao", "Late"],
  },
  andean: {
    range: ["Willkapampa", "Waytapallana", "Willkanuta", "Qarwarasu"],
    peak: ["Ausangate", "Salkantay", "Huascarán", "Illimani", "Coropuna", "Chimborazo", "Misti", "Pachatusan"],
    forest: ["Antisuyu", "Manu", "Yungas", "Willkapampa"],
    river: ["Willkamayu", "Apurimaq", "Mantaro", "Amaru Mayu", "Rimaq", "Marañón", "Pachachaka", "Watanay"],
    island: ["Amantaní", "Taquile", "Suriki", "Koati"],
    lake: ["Titiqaqa", "Wiñaymarka", "Piuray", "Huaypo", "Langui"],
    desert: ["Atacama", "Nazca", "Sechura"],
  },
  maya: {
    range: ["Cuchumatanes", "Maya Mountains", "Sierra de las Minas", "Sierra Madre de Chiapas"],
    peak: ["Tajumulco", "Tacaná", "Santa María", "Atitlán", "Fuego", "Agua"],
    forest: ["Lacandón", "Petén", "Calakmul", "Sian Ka'an", "Chiquibul"],
    river: ["Usumacinta", "Motagua", "Grijalva", "Río Hondo", "Pasión", "Chixoy", "Candelaria"],
    island: ["Cozumel", "Isla Mujeres", "Jaina", "Holbox", "Cerritos"],
    lake: ["Petén Itzá", "Atitlán", "Izabal", "Bacalar", "Yaxhá", "Chichancanab"],
    bay: ["Bahía de Chetumal", "Bahía de la Ascensión", "Bahía del Espíritu Santo"],
  },
};

// Generic, period-sounding names used when a civ's real names run out (or it
// has none for that kind), before any settlement-based name.
const GENERIC = {
  english: {
    range: ["the Grey Mountains", "the Iron Mountains", "the Silver Range", "the White Peaks", "the Long Range", "the Storm Peaks", "the Red Ridge", "the High Fells", "the Crown Range", "the Frost Mountains", "the Blue Ridge", "the Spine"],
    hills: ["the Green Hills", "the Rolling Downs", "the Heath Hills", "the Windy Knolls", "the Sheep Hills", "the Golden Downs", "the Chalk Hills", "the Bramble Hills", "the Long Downs", "the Barley Hills"],
    peak: ["the Lone Peak", "the Old Man", "the Watcher", "the Needle", "the Crown", "the Anvil", "the Sentinel", "the Beacon", "the Hermit", "the Spire", "the Thumb", "the Giant's Seat"],
    forest: ["the Greenwood", "the Darkwood", "the Old Forest", "the Kingswood", "the Wildwood", "the Whispering Wood", "the Deepwood", "the Ashwood", "the Elderwood", "the Thornwood"],
    river: ["the Silverrun", "the Blackwater", "the Swift", "the Winding River", "the Greywater", "the Redwater", "the Clearwater", "the Long River", "the Stillwater", "the Coldwater"],
    sea: ["the Grey Sea", "the Narrow Sea", "the Sea of Storms", "the Quiet Sea", "the Shallow Sea", "the Inner Sea", "the Sunset Sea", "the Bitter Sea", "the Sea of Mists", "the Pearl Sea"],
    island: ["Gull Island", "Seal Island", "Lighthouse Island", "Shell Island", "Puffin Isle", "Hermit Isle", "Rocky Isle", "Lantern Island", "Saltmarsh Isle", "Bramble Isle"],
    lake: ["Mirror Lake", "Silver Lake", "Deepwater", "Clear Lake", "Long Lake", "Crane Lake", "Loon Lake", "Still Lake", "Reed Lake", "Echo Lake"],
    bay: ["Shipwreck Bay", "Smugglers' Bay", "Sandy Bay", "Anchor Bay", "Whale Bay", "Pebble Bay", "Gull Bay", "Storm Bay", "Fair Haven", "Safe Harbour"],
    desert: ["the Red Waste", "the Great Sand Sea", "the Barrens", "the Salt Flats", "the Burning Sands", "the Dry Lands", "the Bone Desert", "the Glass Desert", "the Empty Quarter", "the Dust Bowl"],
  },
  spanish: {
    range: ["Sierra Blanca", "Sierra Negra", "Sierra Bermeja", "Sierra Alta", "Sierra Dorada", "Sierra Brava", "Sierra Larga", "Sierra Fría"],
    hills: ["Lomas Verdes", "Lomas Altas", "Las Colinas", "Lomas Blancas", "Lomas Doradas"],
    peak: ["Pico Blanco", "Pico del Águila", "Peña Negra", "Pico Solitario", "El Centinela", "La Atalaya"],
    forest: ["Bosque Viejo", "Selva Oscura", "Bosque Grande", "Bosque del Rey", "Monte Verde"],
    river: ["Río Blanco", "Río Negro", "Río Colorado", "Río Grande", "Río Claro", "Río Frío", "Río Verde", "Río Seco"],
    sea: ["Mar Tranquilo", "Mar Bravo", "Mar de las Perlas", "Mar Verde", "Mar del Sur"],
    island: ["Isla Verde", "Isla de las Gaviotas", "Isla Tortuga", "Isla del Faro", "Isla Perdida", "Isla Bonita"],
    lake: ["Laguna Verde", "Lago Azul", "Laguna Negra", "Lago Claro", "Laguna Salada"],
    bay: ["Bahía Honda", "Bahía Blanca", "Bahía Hermosa", "Bahía del Sol", "Ensenada Grande"],
    desert: ["Desierto Rojo", "Desierto Blanco", "Desierto Salado", "Gran Desierto", "Llano Seco"],
  },
  french: {
    range: ["Monts Blancs", "Monts Noirs", "Monts d'Argent", "Monts de Fer", "Monts Sauvages"],
    hills: ["Collines Vertes", "Collines d'Or", "les Hauts", "Collines Venteuses"],
    peak: ["Pic Blanc", "Pic Solitaire", "Mont Sentinelle", "Pic de l'Aigle", "Mont Chauve"],
    forest: ["Forêt Vieille", "Bois du Roi", "Forêt Profonde", "Forêt Sauvage", "Forêt Noire"],
    river: ["Rivière Blanche", "Rivière Noire", "Rivière Claire", "Rivière Rouge", "Rivière Rapide"],
    sea: ["Mer Calme", "Mer Grise", "Mer des Brumes", "Mer Intérieure", "Mer d'Argent"],
    island: ["Île Verte", "Île aux Mouettes", "Île du Phare", "Île Perdue", "Île Longue", "Île aux Moines"],
    lake: ["Lac Bleu", "Lac Vert", "Lac Miroir", "Lac Clair", "Lac Noir"],
    bay: ["Baie des Anges", "Baie Profonde", "Anse Blanche", "Baie du Sud", "Baie des Pêcheurs"],
    desert: ["Désert Rouge", "Grand Erg", "Désert Blanc", "Désert de Sel"],
  },
  german: {
    range: ["Weißgebirge", "Schwarzgebirge", "Silbergebirge", "Eisengebirge", "Hochgebirge"],
    hills: ["Grüne Höhen", "Hohe Heide", "Kalkhügel", "Windhöhen"],
    peak: ["Einsamer Berg", "Wächter", "Adlerhorn", "Weißhorn", "Schwarzhorn"],
    forest: ["Dunkelwald", "Königswald", "Urwald", "Tiefwald", "Grünwald"],
    river: ["Weißach", "Schwarzach", "Klarbach", "Rotbach", "Lauterbach"],
    sea: ["Stilles Meer", "Graues Meer", "Nebelmeer", "Inneres Meer"],
    island: ["Möweninsel", "Leuchtturminsel", "Seehundinsel", "Grüne Insel"],
    lake: ["Spiegelsee", "Blausee", "Schwarzsee", "Klarsee", "Grünsee"],
    bay: ["Stille Bucht", "Sturmbucht", "Sandbucht", "Walbucht"],
    desert: ["Rote Wüste", "Große Sandwüste", "Salzwüste"],
  },
  chinese: {
    range: ["Yu Shan", "Long Shan", "Xue Shan", "Hei Shan", "Jin Shan", "Yun Shan", "Feng Shan", "Hong Shan"],
    hills: ["Qing Qiu", "Bai Qiu", "Feng Qiu", "Huang Qiu"],
    peak: ["Gu Feng", "Yu Feng", "Tian Feng", "Xue Feng", "Long Feng"],
    forest: ["Zhu Lin", "Song Lin", "Feng Lin", "Yun Lin"],
    river: ["Qing He", "Bai He", "Hei He", "Hong He", "Jin He", "Long He"],
    sea: ["Cang Hai", "Bi Hai", "Yun Hai", "Jing Hai"],
    island: ["Peng Dao", "Ying Dao", "Yun Dao", "Long Dao"],
    lake: ["Jing Hu", "Bi Hu", "Yue Hu", "Qing Hu", "Lian Hu"],
    bay: ["An Wan", "Ping Wan", "Jin Wan"],
    desert: ["Huang Sha", "Bai Sha", "Hong Sha", "Liu Sha"],
  },
};

// Civ -> real-name set. Civs not listed use settlement-based names only.
const CIV_REAL = {
  CIVILIZATION_ENGLAND: "british", CIVILIZATION_GREAT_BRITAIN: "british", CIVILIZATION_PIRATE_REPUBLIC: "british",
  CIVILIZATION_AMERICA: "american", CIVILIZATION_MISSISSIPPIAN: "native_na", CIVILIZATION_SHAWNEE: "native_na",
  CIVILIZATION_SPAIN: "spanish", CIVILIZATION_MEXICO: "mexican",
  CIVILIZATION_FRENCH_EMPIRE: "french", CIVILIZATION_NORMAN: "french", CIVILIZATION_GAULS: "gaulish",
  CIVILIZATION_PRUSSIA: "german", CIVILIZATION_ROME: "roman", CIVILIZATION_GREECE: "greek",
  CIVILIZATION_BULGARIA: "bulgarian", CIVILIZATION_RUSSIA: "russian", CIVILIZATION_ICELAND: "icelandic",
  CIVILIZATION_HAN: "chinese", CIVILIZATION_MING: "chinese", CIVILIZATION_QING: "chinese",
  CIVILIZATION_MEIJI: "japanese",
  CIVILIZATION_SILLA: "korean", CIVILIZATION_GORYEO: "korean", CIVILIZATION_JOSEON: "korean",
  CIVILIZATION_MAURYA: "indian", CIVILIZATION_MUGHAL: "indian", CIVILIZATION_NEPAL: "nepali", CIVILIZATION_CHOLA: "tamil",
  CIVILIZATION_PERSIA: "persian", CIVILIZATION_QAJAR: "persian", CIVILIZATION_ABBASID: "arabic",
  CIVILIZATION_OTTOMANS: "turkish", CIVILIZATION_ASSYRIA: "mesopotamian", CIVILIZATION_BABYLON: "mesopotamian",
  CIVILIZATION_EGYPT: "egyptian", CIVILIZATION_AKSUM: "aksumite", CIVILIZATION_CARTHAGE: "carthaginian",
  CIVILIZATION_SONGHAI: "songhai", CIVILIZATION_BUGANDA: "ganda", CIVILIZATION_MONGOLIA: "mongol",
  CIVILIZATION_KHMER: "khmer", CIVILIZATION_SIAM: "thai", CIVILIZATION_DAI_VIET: "vietnamese",
  CIVILIZATION_MAJAPAHIT: "javanese", CIVILIZATION_HAWAII: "hawaiian", CIVILIZATION_TONGA: "tongan",
  CIVILIZATION_INCA: "andean", CIVILIZATION_MAYA: "maya",
};

// Civ -> language. Anything not listed uses English. VERIFY KEY as in the other mods.
const CIV_GROUP = {
  CIVILIZATION_ROME: "latin", CIVILIZATION_GAULS: "latin",
  CIVILIZATION_HAN: "chinese", CIVILIZATION_MING: "chinese", CIVILIZATION_QING: "chinese",
  CIVILIZATION_KHMER: "khmer", CIVILIZATION_MAURYA: "indic", CIVILIZATION_NEPAL: "indic",
  CIVILIZATION_PERSIA: "persian", CIVILIZATION_QAJAR: "persian", CIVILIZATION_MUGHAL: "persian",
  CIVILIZATION_ABBASID: "arabic", CIVILIZATION_CHOLA: "tamil", CIVILIZATION_DAI_VIET: "vietnamese",
  CIVILIZATION_ENGLAND: "english", CIVILIZATION_GREAT_BRITAIN: "english", CIVILIZATION_AMERICA: "english",
  CIVILIZATION_PIRATE_REPUBLIC: "english",
  CIVILIZATION_SILLA: "korean", CIVILIZATION_GORYEO: "korean", CIVILIZATION_JOSEON: "korean",
  CIVILIZATION_ICELAND: "norse", CIVILIZATION_INCA: "quechua", CIVILIZATION_MAJAPAHIT: "malay",
  CIVILIZATION_MONGOLIA: "mongol", CIVILIZATION_NORMAN: "french", CIVILIZATION_FRENCH_EMPIRE: "french",
  CIVILIZATION_SPAIN: "spanish", CIVILIZATION_MEXICO: "spanish",
  CIVILIZATION_MEIJI: "japanese", CIVILIZATION_OTTOMANS: "turkish", CIVILIZATION_PRUSSIA: "german",
  CIVILIZATION_RUSSIA: "russian", CIVILIZATION_SIAM: "thai",
};

// ---------------------------------------------------------- Mountain passes
// The gaps that cross a range: a tile between mountains on opposite sides,
// with open land beyond on both. Real passes from each civ's part of the world
// come first, then (in English) generic ones, then a nearby settlement's name.
const REAL_PASSES = {
  british: ["the Pass of Killiecrankie", "the Pass of Glencoe", "Hardknott Pass", "Kirkstone Pass", "the Pass of Brander", "Honister Pass",
    "the Bealach na Bà", "the Khyber Pass", "the Bolan Pass"],
  american: ["the Cumberland Gap", "South Pass", "Donner Pass", "Raton Pass", "Cajon Pass", "Snoqualmie Pass", "Berthoud Pass", "Independence Pass"],
  spanish: ["Roncesvalles", "Puerto de Somosierra", "Despeñaperros", "Puerto de Pajares", "Puerto de Navacerrada", "Puerto del Pico", "Puerto de Somport"],
  mexican: ["Paso de Cortés", "Cumbres de Maltrata"],
  french: ["Col du Mont-Cenis", "Col du Petit-Saint-Bernard", "Col du Galibier", "Col de l'Iseran", "Col du Tourmalet", "Col du Lautaret", "Col de la Bonette"],
  gaulish: ["Alpis Graia", "Alpis Poenina", "Alpis Cottia"],
  german: ["Brennerpass", "Arlbergpass", "Gotthardpass", "Fernpass", "Reschenpass", "Simplonpass", "Furkapass", "Grimselpass"],
  roman: ["Alpis Poenina", "Alpis Graia", "Alpis Cottia", "Mons Matrona", "Summus Pyrenaeus", "Furculae Caudinae"],
  greek: ["Thermopylai", "Tempe", "Pylai Kilikiai", "Dervenakia", "Kleisoura"],
  bulgarian: ["Shipka", "Trayanovi Vrata", "Rish", "Kotel", "Vratnik"],
  russian: ["Daryal", "Krestovy Pereval", "Mamisonsky Pereval", "Klukhorsky Pereval"],
  chinese: ["Jiayu Guan", "Shanhai Guan", "Yumen Guan", "Yang Guan", "Hangu Guan", "Tong Guan", "Juyong Guan", "Niangzi Guan", "Jianmen Guan"],
  japanese: ["Hakone Tōge", "Usui Tōge", "Suzuka Tōge", "Shiojiri Tōge", "Daibosatsu Tōge"],
  korean: ["Mungyeong Saejae", "Chupungnyeong", "Daegwallyeong", "Hangyeryeong", "Jungnyeong"],
  indian: ["the Khyber Pass", "the Bolan Pass", "Zoji La", "Nathu La", "Shipki La", "Rohtang"],
  nepali: ["Thorong La", "Kora La", "Nangpa La"],
  tamil: ["the Palghat Gap", "Aralvaimozhi", "the Shencottah Gap"],
  persian: ["the Persian Gates", "the Caspian Gates", "the Zagros Gates", "Gardaneh-ye Asadabad"],
  turkish: ["Gülek Boğazı", "Belen Geçidi", "Zigana Geçidi", "Kop Geçidi", "Sakaltutan Geçidi"],
};
const GENERIC_PASSES = ["the High Pass", "the Eagle's Gap", "the Windy Gap", "the Narrow Pass", "the Giant's Gate", "the Iron Gate",
  "the Cold Pass", "the Shepherd's Pass", "the Wolf's Gap", "the Saddle"];
const PASS_FORMS = {
  english: "the {place} Pass", spanish: "Puerto de {place}", french: "Col de {place}", german: "{place}er Pass", russian: "Pereval {place}",
  turkish: "{place} Geçidi", persian: "Gardaneh-ye {place}", arabic: "Naqb {place}", chinese: "{place} Guan", japanese: "{place} Tōge",
  korean: "{place}-ryeong", vietnamese: "Đèo {place}", malay: "Genting {place}", indic: "{place} Ghat", tamil: "{place} Kanavai",
  norse: "{place}skarð", mongol: "{place} Davaa", thai: "Chong {place}",
};
const LATIN_PASSES = ["Fauces Magnae", "Porta Montium", "Saltus Altus", "Fauces Angustae", "Iugum Magnum", "Porta Ferrea"];
for (const [k, list] of Object.entries(REAL_PASSES)) (REAL[k] ??= {}).pass = list;
(GENERIC.english ??= {}).pass = GENERIC_PASSES;
for (const [g, form] of Object.entries(PASS_FORMS)) if (GROUPS[g]) GROUPS[g].pass = form;
if (GROUPS.latin) GROUPS.latin.pass = LATIN_PASSES;

// ------------------------------------------------------ Isthmuses and canals
// A narrow neck of land between two seas that don't otherwise meet nearby is
// an isthmus. Once a settlement stands on it touching both seas, ships can
// pass through, and it becomes a canal, named by whoever holds that
// settlement: real canals from each civ's history first, then after the
// settlement ("the Corinth Canal", "Canal de Panamá", "Kieler Kanal").
const REAL_ISTHMUSES = {
  british: ["Tarbert", "the Isthmus of Kintyre", "the Forth-Clyde Isthmus", "the Isthmus of Chignecto", "the Isthmus of Auckland"],
  american: ["the Isthmus of Panama", "the Isthmus of Darien", "the Isthmus of Madison", "the Haulover"],
  spanish: ["Istmo de Panamá", "Istmo de Darién", "Istmo de Tehuantepec", "Istmo de Ofqui"],
  mexican: ["Istmo de Tehuantepec", "Istmo de Panamá"],
  french: ["Isthme de Corinthe", "Isthme de Suez", "Isthme de Penthièvre", "Isthme de Kra"],
  german: ["Landenge von Korinth", "Landenge von Suez", "Landenge von Perekop"],
  roman: ["Isthmus Corinthius", "Isthmus Chersonesi", "Isthmus Tauricus", "Isthmus Arabicus"],
  greek: ["Isthmos", "Isthmos tes Chersonesou", "Isthmos Taurikos", "Isthmos Leukados"],
  russian: ["Perekopsky peresheyek", "Karelsky peresheyek"],
  turkish: ["Bolayır Kıstağı", "Süveyş Kıstağı", "Or Kapı"],
  arabic: ["Barzakh al-Suways"],
  egyptian: ["the Ways of Horus", "the Isthmus of Suez"],
  thai: ["Kho Khot Kra"],
  javanese: ["Tanah Genting Kra"],
};
const GENERIC_ISTHMUSES = ["the Neck", "the Narrow Neck", "the Portage", "the Carrying Place", "the Haulover"];
const ISTHMUS_FORMS = {
  english: "the Isthmus of {place}", spanish: "Istmo de {place}", french: "Isthme de {place}", german: "Landenge von {place}",
  latin: "Isthmus {latinAdj}", arabic: "Barzakh {place}", turkish: "{place} Kıstağı", russian: "peresheyek {place}",
  chinese: "{place} Dixia", japanese: "{place} Chikyō", korean: "{place} Jihyeop", vietnamese: "Eo đất {place}",
  malay: "Tanah Genting {place}", thai: "Kho Khot {place}",
};
for (const [k, list] of Object.entries(REAL_ISTHMUSES)) (REAL[k] ??= {}).isthmus = list;
(GENERIC.english ??= {}).isthmus = GENERIC_ISTHMUSES;
for (const [g, form] of Object.entries(ISTHMUS_FORMS)) if (GROUPS[g]) GROUPS[g].isthmus = form;
const REAL_CANALS = {
  british: ["the Crinan Canal", "the Caledonian Canal", "the Forth and Clyde Canal", "the Manchester Ship Canal", "the Bridgewater Canal"],
  american: ["the Panama Canal", "the Cape Cod Canal", "the Chesapeake and Delaware Canal", "the Erie Canal"],
  spanish: ["Canal de Panamá", "Canal de Castilla", "Canal Imperial de Aragón"],
  french: ["Canal du Midi", "Canal de Suez", "Canal de Bourgogne", "Canal du Rhône au Rhin"],
  german: ["Kaiser-Wilhelm-Kanal", "Nord-Ostsee-Kanal", "Ludwigskanal", "Elbe-Lübeck-Kanal"],
  roman: ["Fossa Neronis", "Fossa Drusiana", "Fossa Corbulonis", "Fossa Mariana", "Fossa Traiana", "Fossa Augusta"],
  greek: ["Diolkos", "Dioryx Xerxou"],
  egyptian: ["the Canal of the Pharaohs", "the Canal of Necho"],
  russian: ["Belomorsko-Baltiysky kanal", "Volgo-Donskoy kanal", "Ladozhsky kanal"],
  chinese: ["Ling Qu", "Hong Gou", "Da Yunhe"],
  japanese: ["Biwako Sosui", "Tone Unga"],
  turkish: ["Süveyş Kanalı", "Kanal İstanbul"],
  arabic: ["Qanat al-Suways", "Khalij Amir al-Mu'minin"],
  thai: ["Khlong Kra"],
};
const CANAL_FORMS = {
  english: "the {place} Canal", spanish: "Canal de {place}", french: "Canal de {place}", german: "{place}er Kanal",
  latin: "Fossa {latinAdj}", arabic: "Qanat {place}", persian: "Kanal-e {place}", turkish: "{place} Kanalı",
  russian: "kanal {place}", chinese: "{place} Yunhe", japanese: "{place} Unga", korean: "{place} Unha",
  vietnamese: "Kênh {place}", malay: "Terusan {place}", thai: "Khlong {place}",
};

// --------------------------------------------------------------- Railways
// In the Modern Age a named road laid with rails becomes a railway. The first
// line out of the capital in each direction is a trunk line, named as the
// great companies were ("the Great Western Railway", "Chemin de fer du
// Nord", "Südbahn"); the rest after the towns they join ("the Liverpool and
// Manchester Railway", "Leipzig-Dresdner Eisenbahn").
const RAIL_TRUNK = {
  english: { north: "the Great Northern Railway", south: "the Great Southern Railway", east: "the Great Eastern Railway", west: "the Great Western Railway" },
  french: { north: "Chemin de fer du Nord", south: "Chemin de fer du Midi", east: "Chemin de fer de l'Est", west: "Chemin de fer de l'Ouest" },
  german: { north: "Nordbahn", south: "Südbahn", east: "Ostbahn", west: "Westbahn" },
  spanish: { north: "Ferrocarril del Norte", south: "Ferrocarril del Sur", east: "Ferrocarril del Este", west: "Ferrocarril del Oeste" },
  russian: { north: "Severnaya zheleznaya doroga", south: "Yuzhnaya zheleznaya doroga", east: "Vostochnaya zheleznaya doroga", west: "Zapadnaya zheleznaya doroga" },
};
const RAIL_FORMS = {
  english: "the {a} and {b} Railway", american: "the {a} and {b} Railroad", french: "Chemin de fer de {a} à {b}", spanish: "Ferrocarril de {a} a {b}",
  german: "{a}-{b}er Eisenbahn", russian: "Zheleznaya doroga {a}–{b}", turkish: "{a}-{b} Demiryolu", japanese: "{a}-{b} Tetsudō",
  chinese: "{a}-{b} Tielu", korean: "{a}-{b} Cheoldo", persian: "Rah-e Ahan-e {a}–{b}", arabic: "Sikkat Hadid {a}–{b}",
  vietnamese: "Đường sắt {a}–{b}", malay: "Landasan Kereta Api {a}–{b}", thai: "Thang Rotfai {a}–{b}",
};

// ------------------------------------------------------------- Ship names
// Ships sunk in your wars leave a wreck label named after the ship, drawn
// from these lists by the ship's own civ and the age: real names from each
// navy's history where it has one, best-known first, otherwise names in the
// spirit of that people's gods, heroes, rivers and places. In the Modern Age
// some navies add their prefix (HMS, USS...). Lists run on into the next age's
// names when used up.
const SHIP_NAMES = {
  british: { prefix: "HMS ",
    antiquity: ["Prydwen", "Wave Sweeper", "Albion", "Brigantia", "Belinus", "Manannán", "Cassivellaunus", "Boudica", "Caratacus", "Sulis", "Lir", "Camulos"],
    exploration: ["Golden Hind", "Mary Rose", "Revenge", "Ark Royal", "Great Harry", "Sovereign of the Seas", "Triumph", "Victory", "Elizabeth Jonas", "White Bear", "Defiance", "Swallow", "Dreadnought", "Rainbow", "Vanguard", "Lion", "Nonsuch", "Mayflower", "Endeavour", "Resolution", "Discovery", "Bounty", "Bellerophon", "Temeraire", "Royal Sovereign", "Agamemnon", "Conqueror", "Leviathan", "Colossus", "Minotaur", "Orion", "Swiftsure", "Thunderer", "Ajax", "Achilles", "Polyphemus", "Spartiate", "Mars", "Tonnant", "Britannia"],
    modern: ["Warrior", "Dreadnought", "Hood", "Warspite", "Invincible", "Indomitable", "Inflexible", "Lion", "Queen Elizabeth", "Barham", "Valiant", "Malaya", "Royal Oak", "Rodney", "Nelson", "King George V", "Prince of Wales", "Repulse", "Renown", "Duke of York", "Ark Royal", "Illustrious", "Glorious", "Courageous", "Exeter", "Ajax", "Achilles", "Belfast", "Sheffield", "Glowworm", "Erebus", "Terror", "Beagle", "Challenger", "Implacable", "Vanguard"] },
  american: { prefix: "USS ",
    antiquity: ["Great Turtle", "Thunderbird", "Morning Star", "Grandmother Moon", "Cahokia", "Swift Heron", "Long Otter", "White Deer"],
    exploration: ["Constitution", "Constellation", "United States", "Chesapeake", "President", "Congress", "Essex", "Bonhomme Richard", "Ranger", "Alliance", "Enterprise", "Hornet", "Wasp", "Argus", "Niagara", "Lawrence", "Peacock", "Intrepid", "Philadelphia", "Hancock", "Raleigh", "Randolph", "Providence", "Columbia", "Experiment"],
    modern: ["Monitor", "Hartford", "Kearsarge", "Maine", "Olympia", "Oregon", "Arizona", "Pennsylvania", "Utah", "Oklahoma", "Nevada", "Texas", "New York", "California", "West Virginia", "Tennessee", "Maryland", "Missouri", "Iowa", "New Jersey", "Wisconsin", "Washington", "North Carolina", "South Dakota", "Massachusetts", "Alabama", "Yorktown", "Lexington", "Saratoga", "Enterprise", "Hornet", "Wasp", "Ranger", "Indianapolis", "Houston", "Juneau", "Johnston", "Samuel B. Roberts", "Nautilus"] },
  native_na: { prefix: "",
    antiquity: ["Great Turtle", "Thunderbird", "Morning Star", "Grandmother Moon", "Cahokia", "Swift Heron", "Long Otter", "White Deer", "Red Horn", "Bird Man", "Corn Mother", "Under-Water Panther"],
    exploration: ["Tecumseh", "Tenskwatawa", "Cornstalk", "Blue Jacket", "Black Hoof", "Shooting Star", "Panther Across the Sky", "Spemicalawba", "Kispoko", "Chillicothe", "Scioto", "Wabash", "Mad River", "Ohi:yo"],
    modern: ["Tecumseh", "Blue Jacket", "Black Hoof", "Shooting Star", "Wabash", "Scioto", "Chillicothe", "Great Turtle", "Thunderbird", "Morning Star"] },
  spanish: { prefix: "",
    antiquity: ["Hispania", "Gades", "Tartessos", "Saguntum", "Numantia", "Emerita", "Baetis", "Hiberus", "Malaca", "Carthago Nova"],
    exploration: ["Santa María", "La Pinta", "La Niña", "Victoria", "Trinidad", "Concepción", "San Antonio", "Santiago", "San Martín", "San Juan", "San Felipe", "San Mateo", "San Cristóbal", "Nuestra Señora de Atocha", "Santa Margarita", "San José", "Nuestra Señora de las Mercedes", "Santísima Trinidad", "Santa Ana", "Príncipe de Asturias", "San Juan Nepomuceno", "San Ildefonso", "Rayo", "Neptuno", "Argonauta", "Bahama", "Montañés", "San Agustín", "San Francisco de Asís", "Monarca", "San Justo", "San Leandro"],
    modern: ["Numancia", "Pelayo", "Infanta María Teresa", "Vizcaya", "Almirante Oquendo", "Cristóbal Colón", "Reina Cristina", "Plutón", "Furor", "España", "Alfonso XIII", "Jaime I", "Canarias", "Baleares", "Almirante Cervera", "Méndez Núñez", "Blas de Lezo", "Juan Sebastián de Elcano", "Dédalo", "Galicia"] },
  mexican: { prefix: "",
    antiquity: ["Quetzalcóatl", "Tláloc", "Chalchiuhtlicue", "Tezcatlipoca", "Huitzilopochtli", "Xochiquetzal", "Teotihuacan", "Tenochtitlan"],
    exploration: ["Guadalupe", "Moctezuma", "Anáhuac", "Libertad", "Congreso Mexicano", "Victoria", "Guerrero", "Tampico", "Veracruzano", "Iguala", "Bravo", "Hidalgo", "Morelos"],
    modern: ["Zaragoza", "Durango", "Guanajuato", "Querétaro", "Potosí", "Tampico", "Veracruz", "Independencia", "Libertad", "Cuauhtémoc", "Netzahualcóyotl", "Comodoro Manuel Azueta", "Juárez", "Morelos", "Allende", "Matamoros"] },
  french: { prefix: "",
    antiquity: ["Massalia", "Lugdunum", "Gergovia", "Alesia", "Belenos", "Taranis", "Sequana", "Liger", "Rhodanus", "Lutetia"],
    exploration: ["La Couronne", "Soleil Royal", "La Belle Poule", "La Licorne", "Dauphin Royal", "Royal Louis", "Le Triomphant", "Le Foudroyant", "Ville de Paris", "Formidable", "Bretagne", "L'Orient", "Bucentaure", "Redoutable", "Océan", "Commerce de Marseille", "Vengeur du Peuple", "Achille", "Intrépide", "Neptune", "Héros", "Algésiras", "Fougueux", "Pluton", "Duguay-Trouin", "Mont-Blanc", "Argonaute", "Indomptable", "Scipion", "Formidable", "La Boussole", "L'Astrolabe"],
    modern: ["Gloire", "Napoléon", "Magenta", "Solférino", "Redoutable", "Dévastation", "Amiral Duperré", "Hoche", "Brennus", "Bouvet", "Charlemagne", "Gaulois", "Suffren", "Danton", "Voltaire", "Courbet", "Jean Bart", "Paris", "France", "Bretagne", "Provence", "Lorraine", "Dunkerque", "Strasbourg", "Richelieu", "Béarn", "Algérie", "Surcouf", "Le Fantasque", "Jeanne d'Arc"] },
  gaulish: { prefix: "",
    antiquity: ["Taranis", "Belenos", "Epona", "Sequana", "Toutatis", "Esus", "Cernunnos", "Lugus", "Rosmerta", "Andarta", "Vercingetorix", "Brennos", "Veneti", "Darioritum", "Corbilo", "Morini"],
    exploration: ["Belenos", "Taranis", "Lugus", "Sequana", "Epona", "Esus"],
    modern: ["Belenos", "Taranis", "Lugus", "Sequana"] },
  german: { prefix: "SMS ",
    antiquity: ["Wodan", "Donar", "Freyja", "Hertha", "Nerthus", "Irmin", "Ziu", "Thuringia", "Rhenus", "Albis"],
    exploration: ["Adler von Lübeck", "Peter von Danzig", "Jesus von Lübeck", "Krafel von Lübeck", "Großer Kurfürst", "Kurprinz", "Friedrich Wilhelm zu Pferde", "Churprinz von Brandenburg", "Rother Löwe", "Wappen von Hamburg", "Leopoldus Primus", "Arcona", "Gefion", "Preussischer Adler", "Amazone"],
    modern: ["König Wilhelm", "Kaiser", "Preussen", "Friedrich der Grosse", "Großer Kurfürst", "Brandenburg", "Kaiser Friedrich III", "Wittelsbach", "Nassau", "Westfalen", "Rheinland", "Posen", "Helgoland", "Ostfriesland", "Thüringen", "König", "Markgraf", "Bayern", "Baden", "Von der Tann", "Moltke", "Goeben", "Seydlitz", "Derfflinger", "Lützow", "Hindenburg", "Blücher", "Scharnhorst", "Gneisenau", "Emden", "Dresden", "Nürnberg", "Königsberg", "Leipzig", "Bismarck", "Tirpitz", "Admiral Graf Spee", "Deutschland", "Prinz Eugen", "Hipper"] },
  roman: { prefix: "",
    antiquity: ["Victoria", "Concordia", "Fortuna", "Minerva", "Neptunus", "Mars", "Ops", "Taurus", "Draco", "Isis", "Triptolemus", "Salus", "Libertas", "Pax", "Fides", "Iuno", "Iuppiter", "Castor", "Pollux", "Aquila", "Lupa", "Clementia", "Liber Pater", "Mercurius", "Venus", "Diana", "Apollo", "Hercules", "Aesculapius", "Radians", "Armata", "Augustus", "Triumphus", "Providentia", "Virtus"],
    exploration: ["Roma", "Constantinus", "Theodosius", "Iustinianus", "Belisarius", "Narses", "Ravenna", "Aquileia"],
    modern: ["Caio Duilio", "Andrea Doria", "Giulio Cesare", "Conte di Cavour", "Littorio", "Vittorio Veneto", "Roma", "Trento", "Trieste", "Zara", "Fiume", "Pola", "Gorizia", "Bolzano", "Duca degli Abruzzi"] },
  greek: { prefix: "",
    antiquity: ["Paralos", "Salaminia", "Argo", "Nike", "Eleutheria", "Amphitrite", "Theseus", "Athena", "Poseidon", "Hellas", "Sotira", "Olympias", "Thetis", "Galene", "Hippokampos", "Delphis", "Euploia", "Aristeia", "Demokratia", "Pallas", "Triton", "Nereis", "Kalliste", "Leontophoros", "Syracosia", "Isthmia", "Isis of Athens"],
    exploration: ["Hellas", "Agamemnon", "Ares", "Themistokles", "Kanaris", "Miaoulis", "Psara", "Hydra", "Spetsai", "Karteria", "Pelops", "Epameinondas"],
    modern: ["Georgios Averof", "Elli", "Hydra", "Spetsai", "Psara", "Salamis", "Kilkis", "Lemnos", "Vasilefs Georgios", "Vasilissa Olga", "Aetos", "Ierax", "Panthir", "Leon", "Adrias", "Katsonis"] },
  bulgarian: { prefix: "",
    antiquity: ["Odessos", "Mesembria", "Apollonia", "Anchialos", "Serdica", "Kotys", "Sitalkes", "Orpheus", "Spartacus", "Rhesos"],
    exploration: ["Krum", "Omurtag", "Simeon", "Boris", "Asen", "Kaloyan", "Ivan Asen", "Preslav", "Tarnovo", "Pliska", "Kaliakra", "Varna", "Sozopol", "Dobrotitsa", "Ivanko", "Teodor Svetoslav"],
    modern: ["Nadezhda", "Drazki", "Smeli", "Hrabri", "Shumni", "Strogi", "Bodri", "Kaliakra", "Tsar Ferdinand", "Tsar Boris", "Asparuh", "Mayor Hristov", "Druzki"] },
  russian: { prefix: "",
    antiquity: ["Perun", "Veles", "Dazhbog", "Stribog", "Mokosh", "Svarog", "Volga", "Dnepr", "Borysthenes"],
    exploration: ["Shtandart", "Goto Predestinatsiya", "Poltava", "Ingermanland", "Azov", "Lesnoye", "Ekaterina", "Evstafiy", "Rostislav", "Tri Ierarkha", "Svyatoy Pavel", "Chesma", "Navarin", "Pamiat Merkuria", "Merkuriy", "Azov", "Imperatritsa Mariya", "Rafail", "Vladimir", "Varshava", "Nadezhda", "Neva", "Vostok", "Mirny"],
    modern: ["Aurora", "Varyag", "Knyaz Potemkin-Tavrichesky", "Retvizan", "Tsesarevich", "Petropavlovsk", "Sevastopol", "Poltava", "Oslyabya", "Borodino", "Knyaz Suvorov", "Imperator Aleksandr III", "Orel", "Navarin", "Admiral Nakhimov", "Gangut", "Petropavlovsk", "Imperatritsa Mariya", "Imperator Pavel I", "Andrey Pervozvanny", "Novik", "Askold", "Bogatyr", "Rurik", "Gromoboi", "Rossiya", "Kirov", "Marat", "Oktyabrskaya Revolyutsiya", "Krasny Kavkaz"] },
  icelandic: { prefix: "",
    antiquity: ["Skíðblaðnir", "Naglfar", "Hringhorni", "Ægir", "Rán", "Njörðr", "Freyr", "Sleipnir"],
    exploration: ["Ormrinn Langi", "Ormrinn Skammi", "Tranin", "Visundr", "Gullbringa", "Járnbarðinn", "Mariusuð", "Sæfari", "Skúta", "Knörr Eiríks", "Gnoð", "Hafgerðingur", "Óðinn", "Ingólfur", "Vífill", "Hrafn", "Krákan"],
    modern: ["Óðinn", "Þór", "Ægir", "Týr", "Gautur", "Sæbjörg", "María Júlía", "Albert", "Baldur", "Freyja"] },
  chinese: { prefix: "",
    antiquity: ["Louchuan", "Mengchong", "Douxian", "Chixing", "Fuxi", "Nüwa", "Jinglong", "Feiyun", "Fengxiang", "Longwei", "Xuanwu", "Qinglong"],
    exploration: ["Qinghe", "Huiyuan", "Anji", "Shengping", "Yongning", "Tianfei", "Qingyuan", "Changning", "Xuande", "Yongle", "Zhenhai", "Weihai", "Baochuan", "Tianzi", "Longjiang", "Dingbo", "Fengshun", "Jinghai"],
    modern: ["Dingyuan", "Zhenyuan", "Zhiyuan", "Jingyuan", "Laiyuan", "Jiyuan", "Pingyuan", "Chaoyong", "Yangwei", "Guangjia", "Guangyi", "Guangbing", "Haiqi", "Haichen", "Haichou", "Hairong", "Haichen", "Zhaoyong", "Weiyuan", "Kangji", "Yongfeng", "Zhongshan"] },
  japanese: { prefix: "",
    antiquity: ["Amenotorifune", "Ame-no-Iwafune", "Karano", "Watatsumi", "Susanoo", "Izanagi", "Ōyamatsumi", "Hayatomo"],
    exploration: ["Atakemaru", "Nihonmaru", "Kanrin Maru", "Shōhei Maru", "Kaiyō Maru", "Kankō Maru", "Banryū Maru", "Kaiten", "Chiyoda", "Kasuga", "Fujiyama", "Hōshō Maru", "San Juan Bautista", "Tenchi Maru", "Kōtetsu"],
    modern: ["Mikasa", "Shikishima", "Asahi", "Hatsuse", "Fuji", "Yashima", "Kongō", "Hiei", "Haruna", "Kirishima", "Fusō", "Yamashiro", "Ise", "Hyūga", "Nagato", "Mutsu", "Yamato", "Musashi", "Akagi", "Kaga", "Hōshō", "Sōryū", "Hiryū", "Shōkaku", "Zuikaku", "Chōkai", "Atago", "Takao", "Maya", "Myōkō", "Nachi", "Yūbari", "Yukikaze", "Shimakaze"] },
  korean: { prefix: "",
    antiquity: ["Jang Bogo", "Cheonghaejin", "Munmu", "Gyeonju", "Hwarang", "Seorabeol", "Cheomseongdae", "Baekdu", "Hallasan", "Gwanggaeto"],
    exploration: ["Geobukseon", "Panokseon", "Hansan", "Myeongnyang", "Noryang", "Okpo", "Sacheon", "Dangpo", "Yulpo", "Busanpo", "Chungmu", "Yi Sun-sin", "Wang Geon", "Choe Yeong", "Gang Gam-chan", "Eulji Mundeok"],
    modern: ["Gwanggaeto the Great", "Yi Sun-sin", "Sejong the Great", "Chungmugong", "Munmu the Great", "Daejoyeong", "Wang Geon", "Gang Gam-chan", "Choe Yeong", "Yulgok Yi I", "Seoae Ryu Seong-ryong", "Dokdo", "Marado", "Baengnyeong", "Jang Bogo", "Ahn Jung-geun"] },
  indian: { prefix: "",
    antiquity: ["Samudragupta", "Varuna", "Garuda", "Ashoka", "Chandragupta", "Pataliputra", "Kalinga", "Tamralipti", "Bharukaccha", "Ganga", "Yamuna", "Sindhu", "Indra", "Matsya"],
    exploration: ["Ganj-i-Sawai", "Fateh Muhammadi", "Rahimi", "Salamati", "Ganj-i-Elahi", "Shah-i-Jahan", "Surat", "Jahangir", "Akbari", "Kanhoji", "Fateh Jung", "Ratnagiri", "Vijaydurg", "Sindhudurg"],
    modern: ["Vikrant", "Viraat", "Vikramaditya", "Delhi", "Mysore", "Mumbai", "Rajput", "Ranjit", "Ranvir", "Godavari", "Gomati", "Ganga", "Brahmaputra", "Talwar", "Trishul", "Khukri", "Kalvari", "Shivaji", "Kolkata", "Chennai"] },
  nepali: { prefix: "",
    antiquity: ["Gandaki", "Koshi", "Karnali", "Bagmati", "Sagarmatha", "Lumbini", "Janakpur", "Kapilavastu"],
    exploration: ["Gorkha", "Kantipur", "Lalitpur", "Bhaktapur", "Phewa", "Rara", "Mahakali", "Seti", "Trishuli", "Arun"],
    modern: ["Prithvi Narayan", "Bhimsen Thapa", "Amar Singh Thapa", "Balbhadra Kunwar", "Jung Bahadur", "Gorkha", "Sagarmatha", "Annapurna", "Dhaulagiri", "Kanchenjunga"] },
  tamil: { prefix: "",
    antiquity: ["Kadal Arasan", "Kaveri", "Vaigai", "Thamirabarani", "Pukar", "Korkai", "Muziris", "Arikamedu", "Muthu", "Valampuri", "Murugan", "Kadalpura"],
    exploration: ["Rajaraja", "Rajendra", "Kadaram", "Gangaikonda", "Nagapattinam", "Thanjavur", "Kanyakumari", "Uraiyur", "Kulothunga", "Vira Rajendra", "Sri Vijaya Vendran", "Manigramam", "Thirukkadal", "Ainnurruvar"],
    modern: ["Rajaraja", "Rajendra", "Kaveri", "Vaigai", "Thanjavur", "Madurai", "Kanyakumari", "Pumpuhar", "Chennai"] },
  persian: { prefix: "",
    antiquity: ["Anahita", "Mithra", "Ahura", "Simurgh", "Atar", "Tishtrya", "Vayu", "Haoma", "Persepolis", "Pasargadae", "Susa", "Ecbatana", "Artemisia", "Ariabignes", "Megabazus"],
    exploration: ["Rostam", "Sohrab", "Esfandiyar", "Fereydun", "Kaveh", "Jamshid", "Darya-ye Nur", "Shahin", "Homa", "Babr", "Bandar Abbas", "Hormoz", "Kish", "Siraf", "Nader"],
    modern: ["Persepolis", "Paykan", "Sahand", "Alvand", "Alborz", "Sabalan", "Damavand", "Jamaran", "Babr", "Palang", "Shahbaz", "Simorgh", "Karkas", "Chahbahar", "Bushehr"] },
  arabic: { prefix: "",
    antiquity: ["al-Buraq", "Dilmun", "Magan", "Gerrha", "Saba", "Marib", "Ubar", "Qataban"],
    exploration: ["al-Buraq", "al-Zahra", "Sindbad", "al-Fath", "al-Nasr", "Dar al-Salam", "Basra", "al-Najm", "Hilal", "Sayf al-Bahr", "Ibn Majid", "al-Sirafi", "Sohar", "Qalhat", "Aden", "Jeddah", "al-Mansur", "Harun", "al-Ma'mun", "Zubaida"],
    modern: ["al-Mahroussa", "al-Horriya", "al-Amira Fatima", "Muhammad Ali", "Ibrahim", "al-Nasr", "al-Zafir", "al-Qahir", "Port Said", "Damietta", "Tariq", "Salah al-Din"] },
  turkish: { prefix: "",
    antiquity: ["Tengri", "Ötüken", "Bozkurt", "Umay", "Kök Börü", "Ay Han", "Gün Han", "Oğuz"],
    exploration: ["Kılıç Ali Paşa", "Barbaros Hayreddin", "Turgut Reis", "Piri Reis", "Kemal Reis", "Burak Reis", "Murat Reis", "Seydi Ali Reis", "Göke", "Kebir", "Mahmudiye", "Selimiye", "Fethiye", "Nusretiye", "Mesudiye", "Peyk-i Zafer", "Burc-u Zafer", "Kaplan", "Hüma-yı Zafer"],
    modern: ["Yavuz Sultan Selim", "Hamidiye", "Mecidiye", "Ertuğrul", "Barbaros Hayreddin", "Turgut Reis", "Mesudiye", "Osmaniye", "Orhaniye", "Mahmudiye", "Aziziye", "Peyk-i Şevket", "Berk-i Satvet", "Nusret", "Muavenet-i Milliye", "Gayret-i Vataniye", "Yadigâr-ı Millet"] },
  mesopotamian: { prefix: "",
    antiquity: ["Ningal", "Enki", "Ea", "Gilgamesh", "Utnapishtim", "Ishtar", "Nanshe", "Ashur", "Marduk", "Nabu", "Shamash", "Sin", "Adad", "Tiamat", "Lagash", "Ur", "Eridu", "Dilmun", "Sargon", "Sennacherib", "Ashurbanipal"],
    exploration: ["Marduk", "Nabu", "Shamash", "Ishtar", "Ashur"],
    modern: ["Marduk", "Nabu", "Shamash"] },
  egyptian: { prefix: "",
    antiquity: ["Wild Bull", "Star of the Two Lands", "Beloved of Amun", "Shining in Memphis", "Glory of Ra", "Falcon of Horus", "Gift of the Nile", "Djed of Osiris", "Fury of Sekhmet", "Barque of Khonsu", "Mighty Ruler", "Khufu's Barque", "Ruler of the Two Lands", "Wadj-Wer", "Punt", "Hatshepsut", "Thutmose", "Ramesses", "Ahmose", "Nefertari", "Isis", "Hathor", "Sobek", "Ptah"],
    exploration: ["Fustat", "al-Qahira", "Damietta", "Rosetta", "Alexandria", "Saladin", "Baybars", "Qalawun", "al-Nasir"],
    modern: ["al-Mahroussa", "Muhammad Ali", "Ibrahim", "Ismail", "Tewfik", "al-Nasr", "Port Said", "Damietta", "Rosetta", "Alexandria"] },
  aksumite: { prefix: "",
    antiquity: ["Ezana", "Kaleb", "Adulis", "Gebre Meskel", "Tsion", "Ella Amida", "Wazeba", "Aphilas", "Endubis", "Matara", "Yeha", "Tigray", "Mahrem", "Astar", "Beher"],
    exploration: ["Lalibela", "Gondar", "Zara Yaqob", "Lebna Dengel", "Fasilides", "Massawa", "Dahlak"],
    modern: ["Tewodros", "Yohannes", "Menelik", "Adwa", "Massawa", "Assab"] },
  carthaginian: { prefix: "",
    antiquity: ["Melqart", "Tanit", "Baal Hammon", "Eshmun", "Astarte", "Reshef", "Dagon", "Hanno", "Hamilcar", "Hasdrubal", "Hannibal", "Mago", "Himilco", "Gadir", "Sidon", "Tyre", "Byrsa", "Qart-Hadasht", "Elissa", "Motya", "Utica", "Lixus", "Panormus", "Hadrumetum"],
    exploration: ["Tanit", "Melqart", "Hannibal", "Hamilcar"],
    modern: ["Tanit", "Melqart", "Hannibal"] },
  songhai: { prefix: "",
    antiquity: ["Djoliba", "Faran Maka", "Kukiya", "Dendi", "Harakoy Dikko", "Dongo", "Sorko"],
    exploration: ["Askia", "Sonni Ali", "Askia Muhammad", "Askia Daoud", "Gao", "Timbuktu", "Djenné", "Kabara", "Tendirma", "Hari-farma", "Kabara-farma", "Djoliba", "Faran Maka", "Dongo", "Kukiya"],
    modern: ["Askia", "Sonni Ali", "Gao", "Timbuktu", "Djoliba", "Djenné"] },
  ganda: { prefix: "",
    antiquity: ["Mukasa", "Kintu", "Nnalubaale", "Ssese", "Kibuuka", "Musisi", "Walumbe"],
    exploration: ["Kintu", "Mukasa", "Nnalubaale", "Ssese", "Kibuuka", "Kimera", "Mawanda"],
    modern: ["Mutesa", "Mwanga", "Kabaka", "Mengo", "Kasubi", "Nnalubaale", "Mukasa", "Ssese", "Entebbe", "Kampala", "Gabunga", "Kibuuka"] },
  mongol: { prefix: "",
    antiquity: ["Tengri", "Etügen", "Börte Chino", "Khökh Mönkh", "Altan", "Erdene"],
    exploration: ["Kublai", "Möngke", "Ögedei", "Jochi", "Chagatai", "Tolui", "Sübedei", "Jebe", "Muqali", "Kherlen", "Tuul", "Onon", "Khövsgöl", "Tengri", "Khökh Tenger"],
    modern: ["Sükhbaatar", "Choibalsan", "Bogd Khan", "Kherlen", "Khövsgöl", "Tuul", "Selenge"] },
  khmer: { prefix: "",
    antiquity: ["Funan", "Kaundinya", "Soma", "Naga", "Vyadhapura", "Oc Eo"],
    exploration: ["Garuda", "Naga", "Makara", "Hamsa", "Indra", "Varuna", "Angkor", "Yasodharapura", "Tonle Sap", "Mekong", "Jayavarman", "Suryavarman", "Yasovarman", "Indravarman", "Rajendravarman", "Bayon", "Banteay Srei", "Preah Khan", "Apsara"],
    modern: ["Angkor", "Mekong", "Tonle Sap", "Jayavarman", "Suryavarman", "Garuda", "Naga"] },
  thai: { prefix: "HTMS ",
    antiquity: ["Suvarnabhumi", "Dvaravati", "Nakhon Pathom", "Lavo", "Haripunjaya", "Naga"],
    exploration: ["Suphannahong", "Anantanakkharat", "Narai Song Suban", "Anekkachatphuchong", "Krabi Prap Mueang Man", "Ayutthaya", "Naresuan", "Taksin", "Ramathibodi", "Phra Ruang", "Thonburi", "Chao Phraya"],
    modern: ["Sri Ayudhya", "Thonburi", "Maeklong", "Tachin", "Chakri Naruebet", "Naresuan", "Taksin", "Phra Ruang", "Makut Rajakumarn", "Chao Phraya", "Bangpakong", "Phutthayotfa Chulalok", "Phutthaloetla Naphalai", "Pattani", "Sukhothai", "Ratanakosin"] },
  vietnamese: { prefix: "",
    antiquity: ["Lạc Long Quân", "Âu Cơ", "Văn Lang", "Âu Lạc", "Cổ Loa", "Hai Bà Trưng", "Bà Triệu", "Đông Sơn"],
    exploration: ["Bạch Đằng", "Ngô Quyền", "Lý Thường Kiệt", "Trần Hưng Đạo", "Trần Khánh Dư", "Hàm Tử", "Chương Dương", "Vân Đồn", "Thăng Long", "Hạ Long", "Đinh Tiên Hoàng", "Lê Lợi", "Rồng Vàng", "Phượng Hoàng", "Quang Trung"],
    modern: ["Quang Trung", "Trần Hưng Đạo", "Lý Thái Tổ", "Đinh Tiên Hoàng", "Lê Lợi", "Hai Bà Trưng", "Bạch Đằng", "Hạ Long", "Vân Đồn"] },
  javanese: { prefix: "",
    antiquity: ["Sriwijaya", "Tarumanagara", "Kalingga", "Borobudur", "Mataram", "Sailendra", "Garuda", "Kertanegara"],
    exploration: ["Jong Sakti", "Gajah Mada", "Hayam Wuruk", "Nusantara", "Wilwatikta", "Raden Wijaya", "Mpu Nala", "Tribhuwana", "Trowulan", "Tuban", "Gresik", "Brantas", "Dewaruci", "Bima Suci", "Arung Samudera", "Sabdapalon"],
    modern: ["Dewaruci", "Bima Suci", "Arung Samudera", "Gajah Mada", "Hayam Wuruk", "Diponegoro", "Sultan Hasanuddin", "Martadinata", "Ahmad Yani", "Nusantara", "Irian", "Siliwangi"] },
  hawaiian: { prefix: "",
    antiquity: ["Hōkūleʻa", "Hawaiʻiloa", "Makaliʻi", "Hōkūalakaʻi", "Kanaloa", "Lono", "Kū", "Kāne", "Pele", "Hiʻiaka", "Māui", "Papa", "Wākea"],
    exploration: ["Kamehameha", "Kaʻahumanu", "Keōpūolani", "Kekūhaupiʻo", "Kalanikūpule", "Kahekili", "Kaumualiʻi", "Mauna Kea", "Mauna Loa", "Kīlauea", "Lāhainā", "Kona", "Hilo", "Fair American", "Haʻaheo o Hawaiʻi"],
    modern: ["Kaʻimiloa", "Kalākaua", "Liliʻuokalani", "Kamehameha", "Kaʻahumanu", "Kapiʻolani", "Lunalilo", "Kīnaʻu", "Likelike", "Iolani", "Hawaiʻi Loa"] },
  tongan: { prefix: "",
    antiquity: ["Lomipeau", "Tuʻi Tonga", "ʻAhoʻeitu", "Tangaloa", "Maui", "Hikuleʻo", "Kalia", "Fakafanua", "Mumui", "Tamatou"],
    exploration: ["Takalaʻua", "Kauʻulufonua", "Tuʻi Kanokupolu", "Finau Ulukālala", "Pangai", "Neiafu", "Mua", "Lapaha", "Haʻapai", "Vavaʻu", "ʻEua", "Lomipeau II"],
    modern: ["Tāufaʻāhau", "Salote", "Neiafu", "Pangai", "Savea", "Tupou", "Ngaʻatu", "Velata"] },
  andean: { prefix: "",
    antiquity: ["Viracocha", "Mama Qucha", "Inti", "Illapa", "Pachamama", "Titicaca", "Tiwanaku", "Wari", "Chavín", "Moche", "Kon-Tiki", "Mama Killa"],
    exploration: ["Manco Cápac", "Pachacútec", "Túpac Yupanqui", "Huayna Cápac", "Atahualpa", "Huáscar", "Mama Ocllo", "Cusco", "Vilcabamba", "Machu Picchu", "Sacsayhuamán", "Ollantaytambo", "Túpac Amaru"],
    modern: ["Huáscar", "Independencia", "Unión", "Manco Cápac", "Atahualpa", "Túpac Amaru", "Almirante Grau", "Coronel Bolognesi", "Callao", "Abtao"] },
  maya: { prefix: "",
    antiquity: ["Kʼukʼulkan", "Chaak", "Itzamnaaj", "Ixchel", "Kʼinich Ajaw", "Hun Hunahpu", "Xbalanqué", "Hunahpu", "Bolon Tzʼakab", "Kawiil", "Yum Kaax", "Kʼan Bahlam", "Pakal", "Yax Kʼukʼ Moʼ", "Itzamna", "Kinich Kakmo"],
    exploration: ["Mayapan", "Chichén Itzá", "Uxmal", "Cozumel", "Tulum", "Xicalango", "Kʼukʼulkan", "Ixchel", "Chaak"],
    modern: ["Kʼukʼulkan", "Ixchel", "Chaak", "Tulum", "Cozumel", "Chichén Itzá"] },
};


// ------------------------------------------------------- Straits and capes
// Real names, best-known first, in two sets as with settlements: homeland
// names for straits and capes in a civ's own lands, and colonial names (the
// explorers' and settlers' names) for those in its Distant Lands.
const REAL_COASTS = {
  british: { strait: ["the Strait of Dover", "the Menai Strait", "the North Channel", "the Solent", "the Pentland Firth", "the Minch", "the Sound of Mull", "the Sound of Sleat", "Spithead", "the Kyle of Lochalsh", "the Sound of Jura", "the Swale"],
    cape: ["Land's End", "the Lizard", "Cape Wrath", "Beachy Head", "Flamborough Head", "Duncansby Head", "Dunnet Head", "St Bees Head", "the Mull of Kintyre", "the Mull of Galloway", "Start Point", "Spurn Head", "Hartland Point", "St Abb's Head", "Orford Ness", "Dungeness", "Portland Bill", "Worm's Head"] },
  american: { strait: ["the Golden Gate", "Long Island Sound", "the Straits of Mackinac", "Puget Sound", "the Narrows", "Vineyard Sound", "Carquinez Strait", "Nantucket Sound", "the Race", "Hell Gate"],
    cape: ["Cape Cod", "Cape Hatteras", "Cape Canaveral", "Cape May", "Cape Ann", "Cape Fear", "Cape Flattery", "Cape Mendocino", "Point Reyes", "Point Conception", "Montauk Point", "Cape Lookout", "Cape Henry", "Cape Charles", "Point Arena", "Cape Blanco"] },
  native_na: { strait: ["the Mackinac Passage", "the Narrows of the Great River", "the Turtle Strait", "the Heron Pass"],
    cape: ["Turtle Point", "Thunderbird Head", "Eagle Point", "Heron Point", "the Point of the Morning Star", "Raven Head"] },
  spanish: { strait: ["Estrecho de Gibraltar", "Canal de Menorca", "Canal de Mallorca", "Canal de Ibiza", "Estrecho de Tarifa"],
    cape: ["Cabo de Finisterre", "Cabo de Gata", "Cabo de Palos", "Cabo de la Nao", "Cabo de Creus", "Cabo de Peñas", "Cabo Ortegal", "Cabo de Trafalgar", "Cabo de San Antonio", "Cabo de Ajo", "Cabo Machichaco", "Cabo de Salou", "Cabo Prior", "Cabo Vilán"] },
  mexican: { strait: ["Canal de Yucatán", "Canal del Infiernillo", "Canal de Cozumel", "Canal de Ballenas"],
    cape: ["Cabo San Lucas", "Cabo Catoche", "Cabo Corrientes", "Cabo Rojo", "Punta Eugenia", "Cabo Falso", "Punta Allen", "Cabo Pulmo", "Punta Mita"] },
  french: { strait: ["Pas de Calais", "Raz de Sein", "Bouches de Bonifacio", "Pertuis Breton", "Pertuis d'Antioche", "Passage du Fromveur", "Raz Blanchard", "Passage du Four"],
    cape: ["Pointe du Raz", "Cap Gris-Nez", "Cap de la Hague", "Cap Fréhel", "Cap Corse", "Cap d'Antibes", "Pointe Saint-Mathieu", "Cap Ferret", "Cap Béar", "Cap Sicié", "Cap Blanc-Nez", "Cap d'Antifer", "Pointe de Penmarc'h", "Cap Lardier"] },
  gaulish: { strait: ["Fretum Gallicum", "the Narrows of the Veneti", "the Sound of Sena"],
    cape: ["Gobaeum", "the Point of the Osismii", "Cape Belenos", "Cape Taranis"] },
  german: { strait: ["Fehmarnsund", "Fehmarnbelt", "Strelasund", "Kadetrinne", "Großer Belt", "Kleiner Belt", "Öresund", "Peenestrom"],
    cape: ["Kap Arkona", "Dornbusch", "Darßer Ort", "Brüsterort", "Stoltera", "Hela", "Gellen", "Bülk", "Hörnum Odde"] },
  roman: { strait: ["Fretum Siculum", "Fretum Gaditanum", "Hellespontus", "Bosporus Thracius", "Fretum Gallicum", "Fretum Hydruntinum"],
    cape: ["Promunturium Sacrum", "Lacinium", "Pachynum", "Lilybaeum", "Misenum", "Circeii", "Promunturium Minervae", "Palinurus", "Peloris", "Leucopetra", "Argentarius", "Garganus"] },
  greek: { strait: ["Euripos", "Hellespontos", "Bosporos", "Porthmos", "Kythera Passage", "Kafireas"],
    cape: ["Sounion", "Tainaron", "Maleas", "Artemision", "Mykale", "Kaphereus", "Araxos", "Aktion", "Skyllaion", "Akritas", "Zostir", "Malea"] },
  bulgarian: { strait: ["the Varna Narrows", "the Burgas Passage"], cape: ["Kaliakra", "Emine", "Galata", "Shabla", "Maslen Nos", "Akra"] },
  russian: { strait: ["Kerchensky Proliv", "Proliv Vilkitskogo", "Proliv Karskiye Vorota", "Proliv Yugorsky Shar", "Gorlo Belogo Morya"],
    cape: ["Mys Kanin Nos", "Mys Svyatoy Nos", "Mys Chelyuskin", "Mys Zhelaniya", "Mys Kazantip", "Mys Fiolent", "Mys Aitodor", "Mys Sarych"] },
  icelandic: { strait: ["Grænlandssund", "Breiðasund", "Reykjanesröst", "Hornvíkursund"],
    cape: ["Reykjanes", "Langanes", "Fontur", "Horn", "Snæfellsnes", "Dalatangi", "Rifstangi", "Gerpir", "Straumnes", "Skagatá", "Hvalnes", "Dyrhólaey"] },
  chinese: { strait: ["Qiongzhou Haixia", "Bohai Haixia", "Taiwan Haixia", "Laotieshan Shuidao", "Jintang Shuidao"],
    cape: ["Chengshan Jiao", "Laotieshan Jiao", "Dongji Jiao", "Daxing Jiao", "Shitou Jiao", "Haikou Jiao", "Penglai Jiao"] },
  japanese: { strait: ["Tsugaru Kaikyō", "Kanmon Kaikyō", "Naruto Kaikyō", "Ōsumi Kaikyō", "Tsushima Kaikyō", "Akashi Kaikyō", "Kitan Kaikyō", "Hōyo Kaikyō"],
    cape: ["Sōya-misaki", "Ashizuri-misaki", "Muroto-misaki", "Shiono-misaki", "Erimo-misaki", "Inubō-zaki", "Sata-misaki", "Daiō-zaki", "Irō-zaki", "Nosappu-misaki", "Tappi-zaki", "Kyōga-misaki"] },
  korean: { strait: ["Daehan Haehyeop", "Myeongnyang Haehyeop", "Noryang", "Jindo Channel", "Gyeonnaeryang"],
    cape: ["Homigot", "Ganjeolgot", "Haenam Ttangkkeut", "Jangsangot", "Byeonsan-got", "Dolsangot"] },
  indian: { strait: ["Gulf of Mannar Passage", "Tamralipti Channel", "Kutch Narrows"],
    cape: ["Kanyakumari", "Kodiakkarai", "Diu Head", "Dwarka Point", "Somnath Point", "Konarak Point", "False Point"] },
  nepali: { strait: ["Koshi Narrows", "Gandaki Gorge"], cape: ["Rara Point", "Phewa Point"] },
  tamil: { strait: ["Pāk Neerinai", "Mannar Neerinai", "Pamban Kaal"],
    cape: ["Kanyakumari", "Kodiakkarai", "Dhanushkodi", "Pulicat Point", "Muttam Point"] },
  persian: { strait: ["Tangeh-ye Hormoz", "Tangeh-ye Qeshm", "Tangeh-ye Khwarazm"],
    cape: ["Ras-e Jask", "Ras-e Meydani", "Ras-e Nay Band", "Ras-e Motaf", "Ras-e Halileh"] },
  arabic: { strait: ["Bab al-Mandab", "Madiq Hurmuz", "Madiq Tiran", "Madiq Jubal"],
    cape: ["Ras al-Hadd", "Ras Musandam", "Ras Fartak", "Ras Banas", "Ras Muhammad", "Ras Tanura", "Ras al-Khaimah", "Ras Hafun"] },
  turkish: { strait: ["Çanakkale Boğazı", "İstanbul Boğazı", "Kerch Boğazı", "Sakız Boğazı"],
    cape: ["Baba Burnu", "İnce Burun", "Gelidonya Burnu", "Anamur Burnu", "Kerempe Burnu", "Yasun Burnu", "Kara Burun", "Kumkale Burnu"] },
  mesopotamian: { strait: ["the Narrows of Dilmun", "the Passage of Magan"], cape: ["Cape of Dilmun", "the Point of Eridu", "Ras Tarut"] },
  egyptian: { strait: ["the Narrows of Punt", "the Gate of Tears"], cape: ["Ras Muhammad", "Ras Banas", "Ras Abu Qir", "the Point of Pharos", "Ras el-Bar"] },
  aksumite: { strait: ["Bab al-Mandab", "the Dahlak Passage"], cape: ["Ras Hafun", "Ras Kasar", "the Point of Adulis", "Ras Dumeira"] },
  carthaginian: { strait: ["the Pillars of Melqart", "the Strait of Motya", "the Passage of Kossura"],
    cape: ["Cape Hermaeum", "Cape of Apollo", "Ras Addar", "Cape Bon"] },
  songhai: { strait: ["the Niger Narrows", "the Djoliba Passage"], cape: ["Kabara Point", "Gao Point"] },
  ganda: { strait: ["the Ssese Channel", "the Buvuma Channel"], cape: ["Entebbe Point", "Bukakata Head", "Nnalubaale Point"] },
  mongol: { strait: ["the Khövsgöl Narrows", "the Uvs Passage"], cape: ["Khökh Point", "Tengri Head"] },
  khmer: { strait: ["the Tonle Sap Narrows", "the Kampot Passage"], cape: ["Kep Point", "the Point of Ream", "Phnom Kep"] },
  thai: { strait: ["Chong Samae San", "Chong Ko Chang"], cape: ["Laem Phrom Thep", "Laem Ngop", "Laem Sing", "Laem Chabang", "Laem Talumphuk"] },
  vietnamese: { strait: ["Eo biển Quỳnh Châu", "Cửa Bạch Đằng", "Eo biển Côn Sơn"],
    cape: ["Mũi Cà Mau", "Mũi Né", "Mũi Dinh", "Mũi Kê Gà", "Mũi Đại Lãnh", "Mũi Nai", "Mũi Sa Huỳnh"] },
  javanese: { strait: ["Selat Sunda", "Selat Bali", "Selat Madura", "Selat Lombok", "Selat Karimata", "Selat Alas", "Selat Makassar"],
    cape: ["Tanjung Lesung", "Tanjung Puting", "Tanjung Perak", "Tanjung Priok", "Tanjung Layar", "Tanjung Bumi", "Tanjung Datu"] },
  hawaiian: { strait: ["ʻAlenuihāhā Channel", "Kaʻiwi Channel", "ʻAuʻau Channel", "Pailolo Channel", "Kaulakahi Channel", "Kalohi Channel"],
    cape: ["Ka Lae", "Makapuʻu", "Kaʻena", "Lēʻahi", "Kalaeloa", "Kumukahi", "ʻUpolu Point", "Mōkapu"] },
  tongan: { strait: ["the Haʻapai Passage", "Ava Lahi", "Ava Piliuta"], cape: ["Hufangalupe", "Haʻatafu", "Liku", "Fua'amotu Point"] },
  andean: { strait: ["Estrecho de Tiquina", "the Titicaca Narrows"], cape: ["Punta Pariñas", "Punta Aguja", "the Point of Paracas", "Copacabana Point"] },
  maya: { strait: ["the Cozumel Passage", "the Bacalar Narrows"], cape: ["Cabo Catoche", "the Point of Tulum", "Xcalak Point", "Punta Herrero"] },
};

const REAL_COLONIAL = {
  british: { strait: ["Hudson Strait", "Bass Strait", "Cook Strait", "Torres Strait", "Davis Strait", "Northumberland Strait", "the Strait of Belle Isle", "Palk Strait", "Johore Strait", "Foveaux Strait", "Banks Strait", "Endeavour Strait", "Dampier Strait", "Fury and Hecla Strait", "Barrow Strait", "McClure Strait"],
    cape: ["the Cape of Good Hope", "Cape York", "Cape Comorin", "Cape Race", "Cape Byron", "Cape Otway", "Cape Leeuwin", "Cape Howe", "Cape Reinga", "Cape Farewell", "Cape Tribulation", "Cape Upstart", "Cape Kidnappers", "Cape Foulwind", "Cape Breton", "Cape Sable", "Cape Chidley", "Cape Melville", "Cape Grafton", "Cape Turnagain", "Cape Palliser", "Cape Coast"] },
  american: { strait: ["Surigao Strait", "San Bernardino Strait", "Basilan Strait", "Kaʻiwi Channel", "the Panama Narrows", "the Florida Straits"],
    cape: ["Cape Prince of Wales", "Diamond Head", "Cape Engaño", "Cape Bolinao", "Point Barrow", "Cape Lisburne", "Cape Romanzof", "Cape Spencer"] },
  spanish: { strait: ["Estrecho de Magallanes", "Estrecho de Juan de Fuca", "Estrecho de la Florida", "Canal de Yucatán", "Estrecho de San Juanico", "Mar de Hoces", "Canal de Beagle", "Estrecho de Le Maire"],
    cape: ["Cabo de Hornos", "Cabo San Lucas", "Cabo Catoche", "Cabo Gracias a Dios", "Cabo Vírgenes", "Cabo Engaño", "Cabo Corrientes", "Cabo Blanco", "Cabo de la Vela", "Cabo Frío", "Cabo Deseado", "Cabo San Antonio", "Cabo Bojador", "Cabo Juby", "Cabo Pilar", "Cabo Froward"] },
  mexican: { strait: ["Canal de Ballenas", "Canal de San Lorenzo"], cape: ["Cabo Falso", "Cabo San Lázaro", "Punta Baja"] },
  french: { strait: ["Détroit de Belle-Isle", "Détroit d'Honguedo", "Canal de la Martinique", "Passe de Bougainville", "Détroit de Jacques-Cartier", "Canal du Mozambique"],
    cape: ["Cap-Vert", "Cap Breton", "Cap Diamant", "Cap-Haïtien", "Cap Bon", "Cap Sainte-Marie", "Cap d'Ambre", "Cap Gaspé", "Cap des Rosiers", "Cap Saint-Jacques", "Cap Lopez", "Cap Padaran", "Cap Blanc", "Cap Esterias"] },
  german: { strait: ["Dampier-Straße", "Vitiaz-Straße", "St.-Georgs-Kanal", "Neu-Lauenburg-Passage"],
    cape: ["Kap Cretin", "Kap König Wilhelm", "Kap Friedrich Wilhelm", "Kap Hoskins", "Kap Gazelle", "Kap Lambert", "Kap Frio", "Kap Cross"] },
  roman: { strait: ["Fretum Britannicum", "Fretum Hydruntinum", "Bosporus Cimmerius"],
    cape: ["Promunturium Belerium", "Promunturium Nerium", "Promunturium Artabrum", "Promunturium Mercurii", "Promunturium Sacrum", "Promunturium Pyrenaeum", "Promunturium Cimbrorum", "Promunturium Junonis"] },
  greek: { strait: ["Bosporos Kimmerikos", "Porthmos Messenios", "Stenon Massalias"],
    cape: ["Pelorias", "Lakinion", "Pachynos", "Iapygion Akron", "Akra Kriumetopon", "Akra Hieron", "Akra Herakleion"] },
  russian: { strait: ["Beringov Proliv", "Proliv Laperuza", "Tatarsky Proliv", "Proliv Longa", "Proliv Dmitriya Lapteva", "Proliv Sannikova", "Kurilsky Proliv"],
    cape: ["Mys Dezhnyova", "Mys Lopatka", "Mys Navarin", "Mys Shmidta", "Mys Olyutorsky", "Mys Lazareva", "Mys Yelizavety", "Mys Kamenny"] },
  icelandic: { strait: ["Vínlandssund", "Helluland Sound", "Markland Sound", "Eiríksfjarðarsund"],
    cape: ["Kjalarnes", "Krossanes", "Bjarnarey", "Furðustrandir", "Hvarf", "Herjólfsnes"] },
  chinese: { strait: ["Malaijia Haixia", "Kalimata Haixia", "Xilan Haixia", "Hormuz Haixia"],
    cape: ["Hao Wang Jiao", "Gu Li Jiao", "Mu Gu Du Shu Jiao", "Ma Lin Jiao", "Su Men Da La Jiao"] },
  japanese: { strait: ["Mamiya Kaikyō", "Sōya Kaikyō", "Kunashiri Suidō", "Bashī Kaikyō"],
    cape: ["Shiretoko-misaki", "Nemuro-misaki", "Garanbi-misaki", "Shirasaki", "Ōma-zaki"] },
  turkish: { strait: ["Bab el-Mandeb Boğazı", "Hürmüz Boğazı", "Otranto Boğazı"],
    cape: ["Ras Hafun Burnu", "Matapan Burnu", "Malea Burnu", "Bon Burnu"] },
  arabic: { strait: ["Madiq Mallaqa", "Madiq Zanj", "Madiq Sarandib", "Madiq Jabal Tariq"],
    cape: ["Ras Asir", "Ras Kumari", "Ras Sufala", "Ras Ngomeni", "Ras Kimbiji", "Ras al-Junaiz"] },
  persian: { strait: ["Tangeh-ye Malaka", "Tangeh-ye Sarandib"], cape: ["Ras-e Hafun", "Ras-e Kumari"] },
  tamil: { strait: ["Kadaram Neerinai", "Sri Vijaya Neerinai", "Malaiyur Neerinai"], cape: ["Kadaram Point", "Ilamuridesam Point", "Nakkavaram Point"] },
  indian: { strait: ["Suvarnadvipa Passage", "the Malacca Gate"], cape: ["Suvarnabhumi Point", "Yavadvipa Head"] },
  javanese: { strait: ["Selat Melaka", "Selat Singapura", "Selat Bangka", "Selat Malaka Selatan"], cape: ["Tanjung Piai", "Tanjung Datu", "Tanjung Sambar", "Tanjung Selatan"] },
  korean: { strait: ["Tsushima Haehyeop", "Jeju Haehyeop"], cape: ["Tsushima-got", "Jeju-got"] },
  hawaiian: { strait: ["Kaulakahi Channel", "Kalohi Channel"], cape: ["Kaʻena", "Kalaeloa"] },
};

// When a civ's own names run out: generic period names, homeland and colonial.
const GENERIC_COASTS = {
  english: { strait: ["the Narrows", "the Sound", "the Race", "the Gut", "the Long Reach", "the Devil's Throat", "the Wash", "the Swatch", "the Firth"],
    cape: ["Cape Wrath", "Black Head", "the Old Head", "Grey Point", "Ness Point", "Wolf Point", "the Bill", "Gull Head", "Storm Point", "Fair Head"] },
  spanish: { strait: ["Estrecho Angosto", "Canal Viejo", "Paso de los Vientos"], cape: ["Cabo Blanco", "Cabo Roig", "Punta Negra", "Cabo Bravo", "Punta Grossa"] },
  french: { strait: ["Le Goulet", "Passe des Vents", "Raz Noir"], cape: ["Cap Noir", "Pointe Blanche", "Cap Rouge", "Pointe des Vents", "Cap Gros"] },
  german: { strait: ["Engstraße", "Windsund", "Schwarzer Sund"], cape: ["Weißes Kap", "Hohe Spitze", "Rotes Kliff"] },
  chinese: { strait: ["Feng Shuidao", "Long Shuidao", "Hu Shuidao"], cape: ["Long Jiao", "Shi Jiao", "Feng Jiao", "Bai Jiao"] },
};
const GENERIC_COLONIAL = {
  english: { strait: ["Endeavour Strait", "Discovery Passage", "Resolution Strait", "Adventure Sound", "Providence Channel", "Deliverance Strait", "Fortune Passage", "Unknown Strait"],
    cape: ["Cape Tribulation", "Cape Disappointment", "Cape Turnagain", "Cape Deliverance", "Cape Providence", "Cape Farewell", "Cape Hope", "Cape Upstart", "Cape Desolation", "Cape Comfort", "Cape Thankful", "Cape Foulweather"] },
  spanish: { strait: ["Estrecho de la Providencia", "Paso del Descubrimiento", "Canal de la Esperanza"],
    cape: ["Cabo Deseado", "Cabo Engaño", "Cabo de Buena Esperanza", "Cabo Tormentoso", "Cabo de la Providencia", "Cabo Desolación", "Cabo Santo", "Cabo de las Once Mil Vírgenes"] },
  french: { strait: ["Passe de la Découverte", "Détroit de l'Espérance", "Passe de l'Astrolabe"],
    cape: ["Cap Espérance", "Cap Désiré", "Cap Tourmente", "Cap Désolation", "Cap Bonne-Espérance", "Cap Fidèle"] },
  german: { strait: ["Entdeckerstraße", "Hoffnungssund"], cape: ["Kap Hoffnung", "Kap Verzweiflung", "Kap Glück"] },
};

// Fallback for civs without a list of their own.
const SHIP_GENERIC = {
  antiquity: ["Fortune", "Dawn", "Swift", "Sea Wolf", "Morning Star", "Wave Rider", "Serpent", "Falcon", "Dolphin", "Storm"],
  exploration: ["Fortune", "Endurance", "Good Hope", "Sea Venture", "Lion", "Unicorn", "Pelican", "Swallow", "Falcon", "Griffin", "Phoenix", "Prosperous"],
  modern: ["Resolute", "Valiant", "Indomitable", "Intrepid", "Steadfast", "Vigilant", "Tenacious", "Formidable", "Implacable", "Relentless"],
};


// Words dropped when taking a settlement's name for a region, so "Pons Ostia"
// gives "Ostia" and "Colonia Agrippina" gives "Agrippina".
const STOP = new Set(("port fort new old nueva nuevo nouvelle neu nova novo san santa santo saint sainte st " +
  "de del la el los las le les du des al el of the and mons pons portus castra colonia puerto presidio villa " +
  "ciudad kar dur bandar kota kuala tha pom pak doi kampong phnom gunung jabal marsa jisr ust gorny lesnoy " +
  "musuq haddis xin sin shin tân naya pudu yeni shine nea lower upper jō minato bashi yama po seong jin san " +
  "gang bao kou shan e ye").split(" "));

// ----------------------------------------------------------------- Helpers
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
const compose = (s) => safe("compose", () => Locale.compose(s), String(s));
// A settlement's name as shown on the map: Geographic Titles may show a title
// on another civ's banner without the game renaming it.
const shownName = (n) => globalThis.tgDisplayNames?.get?.(n) ?? n;
const me = () => GameContext.localPlayerID;

function civType(pid = me()) {
  return safe("civ", () => GameInfo.Civilizations.lookup(Players.get(pid).civilizationType)?.CivilizationType, null);
}
function civGroup(pid = me()) {
  return CIV_GROUP[civType(pid)] ?? "english";
}
// A player's language group, or null for one without (an independent people).
function langOf(pid) {
  if (pid === null || pid === undefined || pid < 0) return null;
  const p = safe("player", () => Players.get(pid), null);
  const major = p?.isMajor === true || (p?.isMajor === undefined && !!CIV_GROUP[civType(pid)]);
  return major ? civGroup(pid) : null;
}

// Whose language a place is named in: the civ that holds most of it, or else
// the civ with the nearest settlement; open wilderness falls back to you, as
// its discoverer. So the mountains in another empire's heartland get that
// empire's names, not yours.
function localNamer(seen, at) {
  const owners = new Map();
  let owned = 0;
  for (const t of seen) {
    // VERIFY: tile owner (-1 when nobody holds it).
    const o = safe("owner", () => GameplayMap.getOwner(xOf(t), yOf(t)), -1);
    if (o === null || o === undefined || o < 0) continue;
    owners.set(o, (owners.get(o) ?? 0) + 1);
    owned++;
  }
  if (owned) {
    const top = [...owners.entries()].sort((a, b) => b[1] - a[1])[0];
    // Held mostly by one civ, or at least a fifth of it settled land.
    if (top[1] * 5 >= seen.length && civType(top[0])) return top[0];
  }
  const near = settlementsNear(at).find((s) => s.d <= SETTINGS.placeRange);
  if (near && near.pid !== undefined && civType(near.pid)) return near.pid;
  return me();
}

function placeWord(name) {
  const words = String(name).split(/[\s-]+/).filter(Boolean);
  const kept = words.filter((w) => !STOP.has(w.toLowerCase()));
  return kept[kept.length - 1] ?? words[words.length - 1] ?? String(name);
}

function latinAdj(word) {
  // Ostia -> Ostiensis, Ravenna -> Ravennensis, Londinium -> Londiniensis, Korinthos -> Korinthensis
  return word.replace(/(ium|um|us|os|on|es|is|ae|a|e|i|o)$/i, (m) => (m.toLowerCase() === "ium" ? "i" : "")) + "ensis";
}

// ------------------------------------------------------------------- Map
let W = 0, H = 0, N = 0;
let water, deep, river, riverTile, mountain, hills, desert, forest;
let volcanoTiles = [];             // tiles with a volcano (for naming eruptions after it, and their gains)
let regions = [];               // { key, kind, tiles: Int32Array }
let tileRegions = null;         // tile -> regions over it, built when needed (see regionsAt)
const xOf = (i) => i % W, yOf = (i) => Math.floor(i / W);

function neighbours(i) {
  const x = xOf(i), y = yOf(i), odd = y & 1, out = [];
  const add = (nx, ny) => { if (ny >= 0 && ny < H) out.push(ny * W + ((nx + W) % W)); };
  add(x + 1, y); add(x - 1, y);
  add(x - 1 + odd, y - 1); add(x + odd, y - 1);
  add(x - 1 + odd, y + 1); add(x + odd, y + 1);
  return out;
}

function hexDist(a, b) {
  const y1 = yOf(a), y2 = yOf(b);
  let best = Infinity;
  for (const shift of [-W, 0, W]) {
    const x1 = xOf(a), x2 = xOf(b) + shift;
    const q1 = x1 - (y1 - (y1 & 1)) / 2, q2 = x2 - (y2 - (y2 & 1)) / 2;
    const d = Math.max(Math.abs(q1 - q2), Math.abs(y1 - y2), Math.abs((-q1 - y1) - (-q2 - y2)));
    if (d < best) best = d;
  }
  return best;
}

function readMap() {
  // VERIFY: grid size and terrain calls.
  W = safe("grid", () => GameplayMap.getGridWidth(), 0);
  H = safe("grid", () => GameplayMap.getGridHeight(), 0);
  N = W * H;
  if (!N) { log("Couldn't read the map size; regions are off"); return false; }
  water = new Uint8Array(N); deep = new Uint8Array(N); river = new Uint8Array(N); riverTile = new Uint8Array(N);
  volcanoTiles = [];
  mountain = new Uint8Array(N); hills = new Uint8Array(N); desert = new Uint8Array(N); forest = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = xOf(i), y = yOf(i);
    const t = safe("terrain", () => GameInfo.Terrains.lookup(GameplayMap.getTerrainType(x, y))?.TerrainType ?? "", "");
    const w = !!safe("water", () => GameplayMap.isWater(x, y), /OCEAN|COAST|LAKE/.test(t));
    if (/RIVER/.test(t)) { river[i] = 1; riverTile[i] = 1; continue; }   // navigable rivers aren't seas
    water[i] = w ? 1 : 0;
    if (w) { deep[i] = /OCEAN|DEEP/.test(t) ? 1 : 0; continue; }
    // VERIFY: minor rivers, which run along tile edges.
    if (typeof GameplayMap.isRiver === "function" && safe("river", () => GameplayMap.isRiver(x, y), false)) riverTile[i] = 1;
    mountain[i] = /MOUNTAIN/.test(t) ? 1 : 0;
    hills[i] = /HILL/.test(t) ? 1 : 0;
    const biome = safe("biome", () => GameInfo.Biomes.lookup(GameplayMap.getBiomeType(x, y))?.BiomeType ?? "", "");
    desert[i] = !mountain[i] && /DESERT/.test(biome) ? 1 : 0;
    const f = safe("feature", () => {
      const ft = GameplayMap.getFeatureType(x, y);
      return ft >= 0 ? (GameInfo.Features.lookup(ft)?.FeatureType ?? "") : "";
    }, "");
    forest[i] = /FOREST|TAIGA|WOOD|JUNGLE/.test(f) ? 1 : 0;
    if (/VOLCAN/.test(f)) volcanoTiles.push(i);
  }
  safe("natural wonders", findNaturalWonders, null);
  return true;
}
// The natural wonders on the map, by feature: { type, name, tiles }. Read
// separately from the terrain above, as some (waterfalls) sit on river tiles.
let naturalWonders = [], wonderTile = new Uint8Array(0);
// How a natural wonder is marked in the feature data varies: a NaturalWonder
// flag, a wonder feature class, or a row in Feature_NaturalWonders (as Book of
// Ages checks, which finds them in the game).
let nwTypes = null;
function isNaturalWonderRow(row) {
  if (row.NaturalWonder === true || row.NaturalWonder === 1 || /WONDER/.test(String(row.FeatureClassType ?? ""))) return true;
  nwTypes ??= new Set(safe("natural wonder table", () => Array.from(GameInfo.Feature_NaturalWonders ?? [], (r) => r.FeatureType), []));
  return nwTypes.has(row.FeatureType);
}
function findNaturalWonders() {
  naturalWonders = []; wonderTile = new Uint8Array(N);
  const rows = new Map(), by = new Map();
  for (let i = 0; i < N; i++) {
    const ft = safe("feature", () => GameplayMap.getFeatureType(xOf(i), yOf(i)), -1);
    if (ft === -1 || ft === null || ft === undefined) continue;
    if (!rows.has(ft)) rows.set(ft, safe("feature", () => GameInfo.Features.lookup(ft), null));
    const row = rows.get(ft);
    if (!row || !isNaturalWonderRow(row)) continue;
    const type = String(row.FeatureType);
    if (!by.has(type)) by.set(type, { type, name: compose(row.Name) || type, tiles: [] });
    by.get(type).tiles.push(i);
    wonderTile[i] = 1;
  }
  naturalWonders = [...by.values()];
}
// Each natural wonder is labelled, with the game's own name for it, once you've
// seen any of it; the label sits on its tile nearest the middle.
function updateNaturalWonders() {
  if (!SETTINGS.naturalWonders) return false;
  let changed = false;
  for (const nw of naturalWonders) {
    const key = `natural:${nw.type}`;
    if (state.names[key] || !nw.tiles.some((t) => revealed(xOf(t), yOf(t)))) continue;
    // The middle, allowing for the map wrapping east to west.
    const x0 = xOf(nw.tiles[0]);
    let sx = 0, sy = 0;
    for (const t of nw.tiles) { let dx = xOf(t) - x0; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W; sx += dx; sy += yOf(t); }
    const cx = x0 + sx / nw.tiles.length, cy = sy / nw.tiles.length;
    const dist = (t) => { let dx = xOf(t) - cx; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W; return dx * dx + (yOf(t) - cy) ** 2; };
    const at = nw.tiles.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    state.names[key] = { name: nw.name, kind: "natural", x: xOf(at), y: yOf(at), angle: 0 };
    log(`Natural wonder labelled: ${nw.name}`);
    changed = true;
  }
  return changed;
}

// Connected groups of tiles matching a test. "reach" 2 lets a group bridge
// one-tile gaps (so a pass doesn't split a mountain range).
function components(test, reach = 1) {
  const seen = new Uint8Array(N), out = [];
  for (let s = 0; s < N; s++) {
    if (seen[s] || !test(s)) continue;
    const group = [s]; seen[s] = 1;
    for (let q = 0; q < group.length; q++) {
      let ring = neighbours(group[q]);
      if (reach > 1) ring = [...new Set(ring.flatMap((n) => [n, ...neighbours(n)]))];
      for (const n of ring) if (!seen[n] && test(n)) { seen[n] = 1; group.push(n); }
    }
    out.push(group);
  }
  return out;
}

// Split a set of tiles into compact pieces of roughly `size` tiles, using
// evenly spread seeds (farthest-point) and nearest-seed assignment.
function partition(tiles, size) {
  const k = Math.max(1, Math.round(tiles.length / size));
  if (k === 1) return [tiles];
  const seeds = [Math.min(...tiles)];
  const nearest = new Map(tiles.map((t) => [t, hexDist(t, seeds[0])]));
  while (seeds.length < k) {
    let far = tiles[0], fd = -1;
    for (const t of tiles) { const d = nearest.get(t); if (d > fd) { fd = d; far = t; } }
    if (fd <= 1) break;
    seeds.push(far);
    for (const t of tiles) nearest.set(t, Math.min(nearest.get(t), hexDist(t, far)));
  }
  const pieces = seeds.map(() => []);
  for (const t of tiles) {
    let best = 0, bd = Infinity;
    seeds.forEach((s, j) => { const d = hexDist(t, s); if (d < bd) { bd = d; best = j; } });
    pieces[best].push(t);
  }
  return pieces.filter((p) => p.length);
}

// Which landmass each land tile belongs to (worked out once, on first use),
// so a link between settlements on different landmasses is a sea route.
let landmass = null;
function landmassOf(t) {
  if (!landmass) {
    landmass = new Int32Array(N).fill(-1);
    let id = 0;
    for (let i = 0; i < N; i++) {
      if (water[i] || landmass[i] >= 0) continue;
      const stack = [i]; landmass[i] = id;
      while (stack.length) {
        const cur = stack.pop();
        for (const n of neighbours(cur)) if (!water[n] && landmass[n] < 0) { landmass[n] = id; stack.push(n); }
      }
      id++;
    }
  }
  return landmass[t];
}

// VERIFY: how the game reports Distant Lands (same probes as Colonial Names).
function inDistantLands(pid, t) {
  const x = xOf(t), y = yOf(t), p = safe("player", () => Players.get(pid), null);
  if (!p) return false;
  try { if (typeof p.isDistantLands === "function") return !!p.isDistantLands({ x, y }); } catch (e) { /* next */ }
  try { if (typeof GameplayMap.isDistantLands === "function") return !!GameplayMap.isDistantLands(x, y, pid); } catch (e) { /* next */ }
  try {
    const cap = p.Cities?.getCapital?.();
    if (cap && typeof GameplayMap.getHemisphere === "function") return GameplayMap.getHemisphere(x) !== GameplayMap.getHemisphere(cap.location.x);
  } catch (e) { /* none */ }
  return false;
}

// Straits: sea that narrows between two landmasses (land of both within two
// tiles). Capes: headlands of a sizeable landmass that thrust out into the
// sea, kept well apart so only the most prominent are named.
function findCoasts() {
  const lmSize = new Map();
  for (let i = 0; i < N; i++) if (!water[i]) lmSize.set(landmassOf(i), (lmSize.get(landmassOf(i)) ?? 0) + 1);
  const lake = new Uint8Array(N);
  for (const r of regions) if (r.kind === "lake") for (const t of r.tiles) lake[t] = 1;
  const ring2 = (i) => {
    const one = neighbours(i), set = new Set(one);
    for (const n of one) for (const m of neighbours(n)) if (m !== i) set.add(m);
    return set;
  };
  const strait = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!water[i] || lake[i]) continue;
    const lms = new Set();
    for (const n of ring2(i)) if (!water[n] && lmSize.get(landmassOf(n)) >= SETTINGS.minStraitLand) lms.add(landmassOf(n));
    if (lms.size >= 2) strait[i] = 1;
  }
  let straits = 0, capes = 0;
  for (const g of components((i) => strait[i])) {
    if (g.length > SETTINGS.maxStrait) continue;   // a long coast-to-coast channel, not a strait
    regions.push({ kind: "strait", key: `strait:${Math.min(...g)}`, tiles: Int32Array.from(g) });
    straits++;
  }
  const cand = [];
  for (let i = 0; i < N; i++) {
    if (water[i] || lmSize.get(landmassOf(i)) < SETTINGS.minCapeLand) continue;
    const wet1 = neighbours(i).filter((n) => water[n] && !lake[n]).length;
    if (wet1 < 4) continue;
    const wet2 = [...ring2(i)].filter((n) => water[n] && !lake[n]).length;
    if (wet2 >= SETTINGS.capeWater) cand.push({ i, score: wet2 * 10 + wet1 });
  }
  cand.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of cand) {
    if (chosen.some((o) => hexDist(o, c.i) < SETTINGS.capeSpacing)) continue;
    chosen.push(c.i);
    regions.push({ kind: "cape", key: `cape:${c.i}`, tiles: Int32Array.from([c.i]) });
    capes++;
  }
  return { straits, capes };
}

// neighbours() lists a tile's six in this order round the hex.
const RING = [0, 3, 2, 1, 4, 5];
function findPasses(ranges) {
  for (const g of ranges) {
    if (g.length < SETTINGS.passMinRange) continue;
    const set = new Set(g), looked = new Set(), cand = [];
    for (const m of g) for (const t of neighbours(m)) {
      if (looked.has(t) || set.has(t) || water[t] || mountain[t]) continue;
      looked.add(t);
      const ring = neighbours(t);
      if (ring.length < 6) continue;
      const hill = RING.map((i) => (set.has(ring[i]) ? 1 : 0));
      // Mountains directly opposite each other across the tile...
      if (![0, 1, 2].some((i) => hill[i] && hill[i + 3])) continue;
      // ...in separate arms, with open land in each gap between them.
      let arcs = 0, ok = true;
      for (let i = 0; i < 6; i++) {
        if (hill[i] || !hill[(i + 5) % 6]) continue;
        arcs++;
        let land = false;
        for (let j = i; !hill[j % 6] && j < i + 6; j++) if (!water[ring[RING[j % 6]]]) land = true;
        if (!land) ok = false;
      }
      if (arcs < 2 || !ok) continue;
      cand.push({ t, score: hill.reduce((a, b) => a + b, 0) * 2 + arcs + (riverTile[t] ? 1 : 0) });
    }
    cand.sort((a, b) => b.score - a.score || a.t - b.t);
    const most = Math.min(SETTINGS.passMax, Math.max(1, Math.floor(g.length / SETTINGS.passEvery)));
    const chosen = [];
    for (const c of cand) {
      if (chosen.length >= most) break;
      if (chosen.some((o) => hexDist(o, c.t) < SETTINGS.passSpacing)) continue;
      chosen.push(c.t);
      regions.push({ kind: "pass", key: `pass:${c.t}`, tiles: Int32Array.from([c.t]) });
    }
  }
}

// Isthmuses: land tiles with sea close by on two sides, where those seas
// don't meet by water within isthmusDetour tiles, in a neck no longer than
// maxIsthmus, with at least isthmusSide tiles of land beyond each end that
// doesn't join up within isthmusDetour either (so a neck between two lands,
// not the wall of a fjord or the tip of a cape).
function findIsthmuses() {
  // Sea: water in a body bigger than a lake (ponds and lakes don't count).
  const open = new Uint8Array(N);
  for (const g of components((i) => water[i])) if (g.length > SETTINGS.lakeMax || g.some((i) => deep[i])) for (const t of g) open[t] = 1;
  const sea = (i) => open[i] === 1;
  const land = (i) => !water[i];
  const D = SETTINGS.isthmusDetour;
  // Tiles reached from some starting tiles within so many steps, through tiles
  // passing ok, never through block.
  const within = (from, ok, block, limit) => {
    const seen = new Set(from);
    let frontier = [...from];
    for (let s = 0; s < limit && frontier.length; s++) {
      const next = [];
      for (const t of frontier) for (const n of neighbours(t)) {
        if (seen.has(n) || !ok(n) || block?.has(n)) continue;
        seen.add(n);
        next.push(n);
      }
      frontier = next;
    }
    return seen;
  };
  // The neck itself: a land tile touching sea on two sides, or two land tiles
  // side by side, each touching one of the seas, where the seas don't meet
  // within isthmusDetour tiles. (Along an ordinary coast, neighbouring tiles
  // touch the same water, so nothing is searched there.)
  const seaNext = (i) => neighbours(i).filter(sea);
  const touching = (as, bs) => as.some((x) => bs.includes(x) || neighbours(x).some((n) => bs.includes(n)));
  const reachOf = new Map();
  const reach = (i, s) => { if (!reachOf.has(i)) reachOf.set(i, within([s[0]], sea, null, D)); return reachOf.get(i); };
  const cand = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (water[i]) continue;
    const si = seaNext(i);
    if (!si.length) continue;
    // Sea on two sides of one tile.
    const grp = new Set([si[0]]), q = [si[0]];
    while (q.length) { const t = q.pop(); for (const n of neighbours(t)) if (si.includes(n) && !grp.has(n)) { grp.add(n); q.push(n); } }
    if (grp.size < si.length && si.some((w) => !reach(i, si).has(w))) cand[i] = 1;
    // Or across two tiles.
    for (const u of neighbours(i)) {
      if (u < i || water[u]) continue;
      const su = seaNext(u);
      if (!su.length || touching(si, su)) continue;
      if (!su.some((w) => reach(i, si).has(w))) { cand[i] = 1; cand[u] = 1; }
    }
  }
  const chosen = [];
  for (const g of components((i) => cand[i])) {
    if (g.length > SETTINGS.maxIsthmus) continue;
    if (chosen.some((o) => g.some((t) => hexDist(o, t) < 4))) continue;
    const set = new Set(g);
    const edge = [...new Set(g.flatMap((t) => neighbours(t)))].filter((n) => !set.has(n));
    const landEdge = edge.filter(land), seaEdge = edge.filter(sea);
    if (landEdge.length < 2 || seaEdge.length < 2) continue;
    const landA = within([landEdge[0]], land, set, D);
    const beyond = landEdge.filter((n) => !landA.has(n));
    if (!beyond.length) continue;
    const landB = within([beyond[0]], land, set, D);
    if (landA.size < SETTINGS.isthmusSide || landB.size < SETTINGS.isthmusSide) continue;
    const seaA = within([seaEdge[0]], sea, null, D);
    const sideA = seaEdge.filter((t) => seaA.has(t)), sideB = seaEdge.filter((t) => !seaA.has(t));
    if (!sideB.length) continue;
    // Each sea a little way out, so a settlement just beside the neck counts too.
    const nearA = within(sideA, sea, null, 2), nearB = within(sideB, sea, null, 2);
    chosen.push(g[0]);
    regions.push({ kind: "isthmus", key: `isthmus:${Math.min(...g)}`, tiles: Int32Array.from(g), nearA, nearB });
  }
}

function findRegions() {
  regions = [];
  tileRegions = null;
  const add = (kind, tiles) => regions.push({ kind, key: `${kind}:${Math.min(...tiles)}`, tiles: Int32Array.from(tiles) });

  // Bays: shallow water cut off from the open sea once its narrow mouth is
  // ignored. A "narrow" water tile has land (or river) on 4+ of its 6 sides.
  const isLandish = (i) => !water[i];
  const narrow = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (water[i] && neighbours(i).filter(isLandish).length >= 4) narrow[i] = 1;
  const inBay = new Uint8Array(N);
  for (const g of components((i) => water[i] && !narrow[i])) {
    if (g.length < SETTINGS.minBay || g.length > SETTINGS.maxBay || g.some((i) => deep[i])) continue;
    // Must be mostly ringed by land, and actually open onto larger water
    // through a mouth (otherwise it's a lake, handled below).
    const set = new Set(g), edge = new Set();
    for (const t of g) for (const n of neighbours(t)) if (!set.has(n)) edge.add(n);
    const land = [...edge].filter(isLandish).length;
    if (land / Math.max(1, edge.size) < 0.6) continue;
    const mouth = [...edge].filter((n) => narrow[n]);
    if (!mouth.length) continue;
    const tiles = [...g, ...mouth];
    for (const t of tiles) inBay[t] = 1;
    regions.push({ kind: "bay", key: `bay:${Math.min(...tiles)}`, tiles: Int32Array.from(tiles) });
  }

  for (const g of components((i) => water[i])) {
    if (g.length <= SETTINGS.lakeMax && !g.some((i) => deep[i])) {
      if (g.length >= SETTINGS.minLake) add("lake", g);
      continue;
    }
    const open = g.filter((i) => !inBay[i]);
    for (const p of partition(open.filter((i) => !deep[i]), SETTINGS.seaSize)) if (p.length >= SETTINGS.minSea) add("sea", p);
    for (const p of partition(open.filter((i) => deep[i]), SETTINGS.oceanSize)) if (p.length >= SETTINGS.minOcean) add("ocean", p);
  }
  const ranges = [];
  for (const g of components((i) => mountain[i], 2)) {
    if (g.length >= SETTINGS.minRange) { add("range", g); ranges.push(g); }
    else add("peak", g);   // a lone mountain: no other mountain within 2 tiles
  }
  safe("passes", () => findPasses(ranges), null);
  for (const g of components((i) => hills[i])) if (g.length >= SETTINGS.minHills) add("hills", g);
  for (const g of components((i) => riverTile[i])) if (g.length >= SETTINGS.minRiver) add("river", g);
  for (const g of components((i) => desert[i])) if (g.length >= SETTINGS.minDesert) add("desert", g);
  for (const g of components((i) => forest[i])) if (g.length >= SETTINGS.minForest) add("forest", g);
  for (const g of components((i) => !water[i])) {
    if (g.length >= SETTINGS.minContinent) add("continent", g);
    else if (g.length >= SETTINGS.minIsland) add("island", g);
  }
  safe("coasts", findCoasts, null);
  safe("isthmuses", findIsthmuses, null);
  const count = {};
  for (const r of regions) count[r.kind] = (count[r.kind] ?? 0) + 1;
  log("Regions found:", JSON.stringify(count));
}

// ------------------------------------------------------------ Discovery
let revealWarned = false;
function revealed(x, y) {
  // VERIFY: which tiles the local player has discovered.
  try {
    if (typeof GameplayMap.isPlotRevealed === "function") return !!GameplayMap.isPlotRevealed(me(), x, y);
    if (typeof GameplayMap.getRevealedState === "function") {
      const hidden = typeof RevealedStates !== "undefined" ? RevealedStates.HIDDEN : 0;
      return GameplayMap.getRevealedState(me(), x, y) !== hidden;
    }
  } catch (e) { /* fall through */ }
  if (!revealWarned) { revealWarned = true; log("No discovered-tiles call found; nothing will be named"); }
  return false;
}

// Position and angle for a label, from the discovered part of a region.
function placement(tiles) {
  if (!tiles.length) return null;
  // Lay the region out flat: start just after the widest run of columns it
  // doesn't touch, so a region crossing the map's east-west seam stays in one
  // piece, and a region wider than half the map isn't folded back on itself.
  const cols = new Uint8Array(W);
  for (const t of tiles) cols[xOf(t)] = 1;
  let gapStart = 0, gapLen = 0;
  for (let x = 0; x < W; x++) {
    if (cols[x] || !cols[(x - 1 + W) % W]) continue;
    let len = 0;
    while (len < W && !cols[(x + len) % W]) len++;
    if (len > gapLen) { gapLen = len; gapStart = x; }
  }
  const x0 = gapLen ? (gapStart + gapLen) % W : 0;
  const pts = tiles.map((t) => {
    const y = yOf(t);
    return { t, px: ((xOf(t) - x0 + W) % W) + 0.5 * (y & 1), py: y * 0.866 };
  });
  const mx = pts.reduce((s, p) => s + p.px, 0) / pts.length, my = pts.reduce((s, p) => s + p.py, 0) / pts.length;
  let best = pts[0], bd = Infinity, cxx = 0, cyy = 0, cxy = 0;
  for (const p of pts) {
    const dx = p.px - mx, dy = p.py - my;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = p; }
    cxx += dx * dx; cyy += dy * dy; cxy += dx * dy;
  }
  // Main axis of the shape; only tilt clearly elongated regions.
  let angle = 0;
  const tr = cxx + cyy, det = cxx * cyy - cxy * cxy;
  const l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det));
  if (pts.length >= 4 && l2 >= 0 && l1 > 4.8 * Math.max(l2, 0.01)) angle = tiltFrom(0.5 * Math.atan2(2 * cxy, cxx - cyy));
  return { x: xOf(best.t), y: yOf(best.t), angle };
}

// Long features carry their name several times along their length, as atlases
// do: split the discovered part into stretches and label each one.
function spotsFor(kind, seen) {
  const every = SETTINGS.repeatEvery[kind];
  if (!every || seen.length < 4) return null;
  // Rough length: the farthest pair, found from two sweeps.
  const far = (from) => seen.reduce((best, t) => (hexDist(from, t) > hexDist(from, best) ? t : best), from);
  const a = far(seen[0]), b = far(a), length = hexDist(a, b);
  const count = Math.min(SETTINGS.maxRepeats, Math.floor(length / every) + 1);
  if (count < 2) return null;
  return partition(seen, Math.ceil(seen.length / count)).map(placement).filter(Boolean);
}

// Map angle (radians, rows as drawn) -> screen degrees, kept readable.
function tiltFrom(rad) {
  let deg = rad * 180 / Math.PI;
  if (SETTINGS.rowsRunNorth) deg = -deg;   // row numbers grow up the screen
  if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
  return Math.max(-35, Math.min(35, Math.round(deg)));
}

// ----------------------------------------------------------------- Naming
// names[key] = { name, kind, x, y, angle, date }; places[kind] = settlements already used for that kind
let state = { version: 4, names: {}, used: [], places: {}, sites: [] };
// Set at load: the first look at the settlements after it catches up, telling nothing (see rewindTo).
let catchUp = null;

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

// Two records of one game, the older first (see findGame): the names given
// earlier are kept, along with every battle, wreck and road, and any name you
// chose in either; settlements are as the newer record has them.
function regionSpots(rec) {
  const w = safe("width", () => GameplayMap.getGridWidth(), 0);
  if (!w) return [];
  return Object.entries(rec?.towns ?? {}).map(([t, c]) => [`${Number(t) % w},${Math.floor(Number(t) / w)}`, c?.n]);
}
function joinRegions(a, b) {
  const out = { ...b };
  for (const [k, v] of Object.entries(a)) {
    if (k === "names" || k === "towns" || k === "turn" || k === "tick" || k === "version") continue;
    if (Array.isArray(v)) {
      const seen = new Set();
      out[k] = [...v, ...(b[k] ?? [])].filter((x) => { const j = JSON.stringify(x); if (seen.has(j)) return false; seen.add(j); return true; });
    } else if (v && typeof v === "object") out[k] = { ...(b[k] ?? {}), ...v };
  }
  out.names = { ...(b.names ?? {}), ...(a.names ?? {}) };
  for (const [k, n] of Object.entries(b.names ?? {})) if (n?.userNamed || n?.kind === "custom") out.names[k] = n;
  return out;
}

let loadInfo = "not loaded yet";
function load() {
  const key = storageKey();
  if (!key) { loadInfo = "no game id"; return; }
  safe("tidy", tidyStorage, null);
  const parsed = safe("load", () => findGame("tg-regions", key, regionSpots, joinRegions), null);
  loadInfo = parsed ? `found this game's names (${Object.keys(parsed.names ?? {}).length})` : "nothing saved yet for this game";
  // Older versions named things differently (repeats, no real names, islands
  // before settlement); start those games' names afresh.
  const nowTurn = safe("turn", () => Game.turn, 0);
  // A new game on the same map (a restart) starts afresh rather than
  // inheriting the earlier game's names, battles and wrecks.
  // (Only in the first age: each new age starts the turn count again.)
  const stored = parsed?.tick ?? parsed?.turn ?? 0;
  const restart = parsed && ageRank() === 0 && nowTurn <= 2 && stored < 1000 && stored > nowTurn + 3;
  if (restart) log("New game on the same map: starting afresh");
  else if (parsed?.version === 3 || parsed?.version === 4) state = parsed;
  if (state.version === 3) {
    // Continents used to take a settlement's name; let them be named afresh.
    for (const [key, n] of Object.entries(state.names)) {
      if (n.kind !== "continent") continue;
      state.used = state.used.filter((u) => u !== n.name);
      delete state.names[key];
    }
    state.version = 4;
  }
  const fixed = stripMonths(state);
  if (fixed) log(`Took the month out of ${fixed} saved dates and names`);
  // An earlier save of this game: what came after it didn't happen. Looked
  // for on every load, by the records themselves as well as by when this was
  // last saved (it may have been saved since an earlier save was loaded).
  const nowK = tickNow();
  let rewound = false, revived = {};
  if (!restart && parsed && nowK > 0) {
    const r = safe("rewind", () => rewindTo(nowK), null);
    const later = (parsed.tick ?? 0) > nowK && Math.floor((parsed.tick ?? 0) / 1000) === Math.floor(nowK / 1000);
    if (r && (r.n || r.hands || later)) {
      rewound = true; revived = r.revived;
      log(`An earlier save (stored up to ${parsed.tick}, the game is at ${nowK}): forgot ${r.n} later label(s) and ${r.hands} later change(s) of hands`);
    }
  }
  catchUp = { revived, rewound };
  const unruined = dropAgeStartRuins(state);
  if (unruined) log(`Removed ${unruined} ruins label(s) left by settlements the game cleared away when an age began`);
}
// Before ages were told apart, the first look at a new age labelled the last
// age's city-states as ruins. A razing takes turns, so nothing is truly
// ruined on an age's first turn: those labels go (unless you renamed one).
function isAgeStart(k) { return typeof k === "number" && k >= 1000 && k % 1000 <= 1; }
function dropAgeStartRuins(st) {
  let n = 0;
  for (const [key, e] of Object.entries(st?.names ?? {})) {
    if (e?.kind !== "ruins" || e.userNamed || !isAgeStart(e.k)) continue;
    delete st.names[key];
    if (Array.isArray(st.used)) st.used = st.used.filter((u) => u !== e.name);
    n++;
  }
  return n;
}

// Old battlefields, wrecks and ruins are the records that only ever pile up;
// keep the most recent of each (the chronicle keeps the full account).
// ------------------------------------------------------ Who keeps the spot
// Events marked on the map (battles, wrecks, ruins, disasters) keep their
// label for good, unless something more significant happens on the same tile
// or next to it. Each has a weight: ruins 8, a battle 3 plus one for every two
// units lost (up to 9), a disaster 3, a wreck 2 (more if several ships went
// down there). And each age that has passed since adds a point of legacy, so
// an ancient battle is harder to displace than last century's skirmish. A new
// event takes the spot only if it outweighs every label there by a clear
// point; the older label is then retired from the map (the chronicle keeps
// it, and the Book of Ages Reader shows it up to the turn it gave way).
// Otherwise the new event stays off the map, overshadowed, though it's still
// recorded. Wonders and famous quarters are buildings, not events: they never
// give way and never take another's place.
const SPOT = { radius: 1, margin: 1, disasterRadius: 2 };
const SPOT_KINDS = new Set(["battle", "wreck", "ruins", "disaster"]);
function spotWeight(e, key) {
  // Labels from before this rule carry their turn in their key ("battle:tile:turn").
  const k = e.k ?? (Number(String(key ?? "").split(":")[2]) || tickNow());
  const base = e.kind === "ruins" ? 8 : e.kind === "disaster" ? 3 + Math.min(4, e.gain ?? 0) : e.kind === "wreck" ? 2 + Math.min(2, (e.n ?? 1) - 1)
    : 3 + Math.min(6, Math.floor((e.fell ?? 0) / 2));
  const ages = Math.max(0, ageRank() - Math.floor(k / 1000));
  return base + ages;
}
// Whether a new (or newly grown) label may stand: true if it takes the spot,
// retiring weaker labels there; false if a weightier one keeps it.
function claimSpot(key, entry) {
  const now = tickNow();
  entry.k ??= now;
  const heldBy = entry.overshadowed ? entry.heldBy : null;   // what kept it off the map last time
  delete entry.retiredK; delete entry.overshadowed; delete entry.heldBy;
  const t = entry.y * W + entry.x;
  // Two of the same kind of disaster (eruptions of one volcano, floods on one
  // stretch of river) share a spot over two tiles, and the one that left the
  // land richer keeps it: a later one takes it only with a greater gain.
  const sameDisaster = (e) => entry.kind === "disaster" && e.kind === "disaster" && e.dk === entry.dk;
  const others = Object.entries(state.names).filter(([k, e]) => k !== key && SPOT_KINDS.has(e.kind) && !e.retiredK &&
    hexDist(t, e.y * W + e.x) <= (sameDisaster(e) ? SPOT.disasterRadius : SPOT.radius));
  const w = spotWeight(entry);
  const beats = ([k, e]) => (sameDisaster(e) ? (entry.gain ?? 0) > (e.gain ?? 0) : w >= spotWeight(e, k) + SPOT.margin);
  if (others.every(beats)) {
    for (const [, e] of others) { e.retiredK = now; e.givenWay = entry.name; log(`${e.name} gives way on the map to ${entry.name}`); }
    return true;
  }
  entry.retiredK = now;
  entry.overshadowed = true;
  entry.heldBy = others.find((o) => !beats(o))?.[1].name;
  // A growing battle is weighed again each turn: say so only when the answer changes.
  if (entry.heldBy !== heldBy) log(`${entry.name} is recorded, but ${entry.heldBy} keeps its place on the map`);
  return false;
}

const KEEP_NAMES = { wreck: 300, battle: 200, ruins: 150, trade: 200, disaster: 80 };
function pruneHistory() {
  const byKind = {};
  for (const [k, n] of Object.entries(state.names ?? {})) {
    if (!KEEP_NAMES[n?.kind]) continue;
    // A route still running keeps its name (a missing one would be named afresh).
    if (n.kind === "trade" && n.active) continue;
    (byKind[n.kind] ??= []).push(k);
  }
  let dropped = 0;
  for (const [kind, keys] of Object.entries(byKind)) {
    // Labels already off the map go first, then the oldest.
    const order = [...keys.filter((k) => state.names[k].retiredK), ...keys.filter((k) => !state.names[k].retiredK)];
    for (const k of order.slice(0, Math.max(0, keys.length - KEEP_NAMES[kind]))) { delete state.names[k]; dropped++; }
  }
  if (Array.isArray(state.sites)) {
    const keep = state.sites.filter((s) => !s.key || state.names[s.key]);
    if (keep.length !== state.sites.length) state.sites = keep;
  }
  if (dropped) log(`Forgot ${dropped} of the oldest battle, wreck, ruin and trade labels`);
}

function save() {
  const key = storageKey();
  if (!key) return;
  safe("prune", pruneHistory, null);
  state.turn = safe("turn", () => Game.turn, state.turn ?? 0);
  state.tick = tickNow();
  putGame("tg-regions", key, state, SETTINGS.keepGames, "Named Regions");
}

function dateNow() {
  const d = safe("date", () => (typeof Game.getTurnDate === "function" ? Game.getTurnDate() : null), null);
  return d ? plainDate(compose(String(d))) : `Turn ${safe("turn", () => Game.turn, 0)}`;
}
// Late in the game the date comes with a month ("January, 1774 CE"). A turn can
// span years, so dates and names keep the year alone.
const MONTH_RE = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December),?\s+(?=\d)/g;
function plainDate(s) {
  return String(s ?? "").replace(MONTH_RE, "").replace(/^[^\d,]+,\s*(?=\d)/, "");
}
// Names and dates saved before that, put right once when the game loads.
// (In a name only a month itself goes: "Bataille de Nantes, 1774" stays whole.)
function stripMonths(st) {
  let n = 0;
  const fix = (v, f) => { const p = f(v); if (p !== v) n++; return p; };
  const noMonth = (v) => v.replace(MONTH_RE, "");
  for (const e of Object.values(st?.names ?? {})) {
    if (!e || typeof e !== "object") continue;
    if (typeof e.date === "string") e.date = fix(e.date, plainDate);
    if (typeof e.name === "string" && !e.userNamed) e.name = fix(e.name, noMonth);
    if (typeof e.originalName === "string") e.originalName = fix(e.originalName, noMonth);
  }
  for (const t of Object.values(st?.towns ?? {})) if (t && typeof t.d === "string") t.d = fix(t.d, plainDate);
  if (Array.isArray(st?.used)) st.used = st.used.map((u) => (typeof u === "string" ? fix(u, noMonth) : u));
  return n;
}

// Continents are named after the civ with the most settlements on them, using
// that civ's homeland name; if those are taken, the civ's own name.
const HOMELAND = {
  CIVILIZATION_ENGLAND: ["the British Isles", "Albion"], CIVILIZATION_GREAT_BRITAIN: ["the British Isles", "Albion"],
  CIVILIZATION_PIRATE_REPUBLIC: ["the Spanish Main", "the Caribbees"], CIVILIZATION_AMERICA: ["North America", "the New World", "Columbia"],
  CIVILIZATION_MISSISSIPPIAN: ["Turtle Island"], CIVILIZATION_SHAWNEE: ["the Ohio Country", "Turtle Island"],
  CIVILIZATION_SPAIN: ["the Iberian Peninsula", "Hispania"], CIVILIZATION_MEXICO: ["Anáhuac", "Mesoamerica"],
  CIVILIZATION_FRENCH_EMPIRE: ["l'Hexagone", "Gaul"], CIVILIZATION_NORMAN: ["Neustria", "Francia"], CIVILIZATION_GAULS: ["Gallia", "Celtica"],
  CIVILIZATION_PRUSSIA: ["Germania", "Mitteleuropa"], CIVILIZATION_ROME: ["the Italian Peninsula", "Italia"],
  CIVILIZATION_GREECE: ["Hellas", "the Balkan Peninsula"], CIVILIZATION_BULGARIA: ["the Balkan Peninsula", "Moesia"],
  CIVILIZATION_RUSSIA: ["Rus'", "Muscovy", "Siberia"], CIVILIZATION_ICELAND: ["Thule", "Ísland"],
  CIVILIZATION_HAN: ["Zhongguo", "Tianxia", "the Central Plain"], CIVILIZATION_MING: ["Zhongguo", "Tianxia", "the Central Plain"],
  CIVILIZATION_QING: ["Zhongguo", "Tianxia", "the Central Plain"], CIVILIZATION_MEIJI: ["Nippon", "Yamato"],
  CIVILIZATION_SILLA: ["the Korean Peninsula", "Haedong"], CIVILIZATION_GORYEO: ["the Korean Peninsula", "Haedong"],
  CIVILIZATION_JOSEON: ["the Korean Peninsula", "Haedong"],
  CIVILIZATION_MAURYA: ["Jambudvipa", "Bharatavarsha"], CIVILIZATION_MUGHAL: ["Hindustan", "Jambudvipa"],
  CIVILIZATION_NEPAL: ["Nepal Mandala", "the Himalaya"], CIVILIZATION_CHOLA: ["Tamilakam", "Dravida"],
  CIVILIZATION_PERSIA: ["Eranshahr", "the Iranian Plateau"], CIVILIZATION_QAJAR: ["Iran", "the Iranian Plateau"],
  CIVILIZATION_ABBASID: ["Jazirat al-Arab", "the Mashriq"], CIVILIZATION_OTTOMANS: ["Anatolia", "Rumelia"],
  CIVILIZATION_ASSYRIA: ["Mesopotamia", "Mat Ashur"], CIVILIZATION_BABYLON: ["Mesopotamia", "Akkad", "Sumer"],
  CIVILIZATION_EGYPT: ["Kemet", "Ta-Meri"], CIVILIZATION_AKSUM: ["Abyssinia", "the Horn of Africa"],
  CIVILIZATION_CARTHAGE: ["Libya", "Africa"], CIVILIZATION_SONGHAI: ["the Sahel", "Bilad al-Sudan"],
  CIVILIZATION_BUGANDA: ["the Great Lakes"], CIVILIZATION_MONGOLIA: ["the Steppe"],
  CIVILIZATION_KHMER: ["Kambuja", "Indochina"], CIVILIZATION_SIAM: ["Suvarnabhumi"], CIVILIZATION_DAI_VIET: ["Annam", "Giao Chỉ"],
  CIVILIZATION_MAJAPAHIT: ["Nusantara", "Jawa Dwipa"], CIVILIZATION_HAWAII: ["Hawaiʻi Nei"], CIVILIZATION_TONGA: ["Polynesia"],
  CIVILIZATION_INCA: ["Tawantinsuyu", "the Andes"], CIVILIZATION_MAYA: ["Mayab", "the Yucatán"],
};

// A continent settled from across the sea is a colony's land, not a
// homeland: "New England", "la Nouvelle-France", "Nueva España". It counts as
// colonial when the civ that holds most of it has its capital elsewhere and
// most of its settlements there lie in its Distant Lands. Real names first,
// then "New ___" after the civ in its own tongue.
const COLONIAL_LANDS = {
  CIVILIZATION_ENGLAND: ["New England", "Nova Scotia", "Rupert's Land", "New Albion"],
  CIVILIZATION_GREAT_BRITAIN: ["New South Wales", "New England", "British North America", "Rupert's Land"],
  CIVILIZATION_AMERICA: ["Oregon Country", "the Pacific Territories", "New Columbia"],
  CIVILIZATION_PIRATE_REPUBLIC: ["Libertalia", "the Brethren's Coast"],
  CIVILIZATION_SPAIN: ["Nueva España", "Nueva Granada", "Nueva Castilla", "Tierra Firme", "la Florida"],
  CIVILIZATION_MEXICO: ["Nueva Galicia", "Alta California"],
  CIVILIZATION_FRENCH_EMPIRE: ["la Nouvelle-France", "la Louisiane", "l'Acadie", "la France équinoxiale"],
  CIVILIZATION_NORMAN: ["Outremer", "la Nouvelle-Normandie"],
  CIVILIZATION_GAULS: ["Gallia Nova"],
  CIVILIZATION_PRUSSIA: ["Kaiser-Wilhelmsland", "Neu-Brandenburg", "Neu-Preußen"],
  CIVILIZATION_ROME: ["Africa Nova", "Nova Roma", "Hesperia Nova"],
  CIVILIZATION_GREECE: ["Magna Graecia", "Nea Hellas"],
  CIVILIZATION_BULGARIA: ["Nova Bulgaria"],
  CIVILIZATION_RUSSIA: ["Russkaya Amerika", "Novorossiya", "Primorye"],
  CIVILIZATION_ICELAND: ["Vínland", "Grænland", "Markland", "Helluland"],
  CIVILIZATION_HAN: ["Nanyang", "Xiyang"], CIVILIZATION_MING: ["Xiyang", "Nanyang"], CIVILIZATION_QING: ["Nanyang", "Xiyang"],
  CIVILIZATION_MEIJI: ["Nan'yō", "Shin-Nippon"],
  CIVILIZATION_MAURYA: ["Suvarnadvipa"], CIVILIZATION_CHOLA: ["Kadaram", "Suvarnadvipa"], CIVILIZATION_MUGHAL: ["Suvarnadvipa"],
  CIVILIZATION_ABBASID: ["al-Andalus", "Bilad al-Sind"],
  CIVILIZATION_OTTOMANS: ["Garp Ocakları", "Habeş Eyaleti"],
  CIVILIZATION_ASSYRIA: ["Dilmun", "Magan"], CIVILIZATION_BABYLON: ["Dilmun", "Magan"],
  CIVILIZATION_EGYPT: ["Punt", "Ta-netjer"], CIVILIZATION_AKSUM: ["Himyar"],
  CIVILIZATION_CARTHAGE: ["Iberia Punica", "the Fortunate Isles"],
  CIVILIZATION_HAWAII: ["Kahiki"],
};
// The last resort: "New ___" after the civ, in its language group's form.
const COLONIAL_LAND_FORM = {
  english: "New {land}", spanish: "Nueva {land}", french: "Nouvelle-{land}", german: "Neu-{land}", latin: "Nova {land}",
  russian: "Novaya {land}", turkish: "Yeni {land}", arabic: "{land} al-Jadida", persian: "{land}-e Now", chinese: "Xin {land}",
  japanese: "Shin-{land}", korean: "Sin-{land}", norse: "Nýja-{land}", indic: "Nava {land}", tamil: "Pudu {land}",
  malay: "{land} Baru", thai: "{land} Mai", vietnamese: "Tân {land}", mongol: "Shine {land}", quechua: "Musuq {land}", khmer: "{land} Thmei",
};
// A colony's land under its charter (Colonial Settlement Names): a Crown
// Colony's is raised to a viceroyalty; in the Modern Age a Dominion or a
// Commonwealth takes that title, and lands integrated into the realm drop
// it. Only the label changes: the chronicle keeps the land's name.
const COLONIAL_TITLE = {
  crown: { english: "the Viceroyalty of {land}", spanish: "Virreinato de {land}", french: "la Vice-royauté de {land}", german: "Vizekönigreich {land}",
    latin: "Proregnum {land}", russian: "Namestnichestvo {land}", turkish: "{land} Beylerbeyliği", arabic: "Niyabat {land}", persian: "Farmandari-ye {land}" },
  dominion: { english: "the Dominion of {land}", spanish: "Dominio de {land}", french: "le Dominion de {land}", german: "Dominion {land}", latin: "Dominium {land}" },
  commonwealth: { english: "the Commonwealth of {land}", spanish: "Mancomunidad de {land}", french: "la Communauté de {land}", german: "Gemeinwesen {land}", latin: "Res Publica {land}" },
};

function continentName(region) {
  region.set ??= new Set(region.tiles);
  // Count settlements on this continent by civ.
  const count = new Map();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    const cities = safe("cities", () => p.Cities.getCities(), []).filter((c) => region.set.has(c.location.y * W + c.location.x));
    if (!cities.length) continue;
    const row = safe("civ", () => GameInfo.Civilizations.lookup(p.civilizationType), null);
    if (!row?.CivilizationType) continue;
    const had = count.get(row.CivilizationType);
    count.set(row.CivilizationType, { n: (had?.n ?? 0) + cities.length, row, pid: had?.pid ?? p.id, cities: [...(had?.cities ?? []), ...cities] });
  }
  if (!count.size) return null;   // nobody lives here yet: wait
  const ranked = [...count.values()].sort((a, b) => b.n - a.n);
  for (const { row, pid, cities } of ranked) {
    const colonial = colonialHold(pid, cities, region.set);
    const own = compose(row.Name);
    const options = colonial
      ? [...(COLONIAL_LANDS[row.CivilizationType] ?? []), own ? (COLONIAL_LAND_FORM[CIV_GROUP[row.CivilizationType]] ?? COLONIAL_LAND_FORM.english).replace("{land}", own) : null]
      : [...(HOMELAND[row.CivilizationType] ?? []), own];
    const n = options.filter(Boolean).find(free);
    if (n) return { name: claim(n), ...(colonial ? { colonialOf: pid } : {}) };
  }
  return null;
}
// Whether a civ holds this land as a colony: its capital isn't on it, and
// most of its settlements there are in its Distant Lands.
function colonialHold(pid, cities, set) {
  const cap = safe("capital", () => Players.get(pid)?.Cities?.getCapital?.(), null);
  if (cap?.location && set.has(cap.location.y * W + cap.location.x)) return false;
  const far = cities.filter((c) => inDistantLands(pid, c.location.y * W + c.location.x)).length;
  return far * 2 > cities.length;
}
// Continents named before colonial names were added kept a homeland name
// ("Albion" for the first land Britain settled overseas): put them right,
// once. The chronicle's entries follow the new name.
function fixColonialContinents() {
  let changed = false;
  for (const r of regions) {
    if (r.kind !== "continent") continue;
    const e = state.names[r.key];
    if (!e || e.userNamed || e.colonialOf !== undefined || e.colonialChecked) continue;
    r.set ??= new Set(r.tiles);
    for (const p of safe("players", () => Players.getAlive(), [])) {
      const row = safe("civ", () => GameInfo.Civilizations.lookup(p.civilizationType), null);
      if (!row?.CivilizationType) continue;
      if (![...(HOMELAND[row.CivilizationType] ?? []), compose(row.Name)].includes(e.name)) continue;
      const cities = safe("cities", () => p.Cities.getCities(), []).filter((c) => r.set.has(c.location.y * W + c.location.x));
      if (!cities.length) continue;
      e.colonialChecked = true;
      changed = true;
      if (!colonialHold(p.id, cities, r.set)) break;
      const own = compose(row.Name);
      const options = [...(COLONIAL_LANDS[row.CivilizationType] ?? []),
        own ? (COLONIAL_LAND_FORM[CIV_GROUP[row.CivilizationType]] ?? COLONIAL_LAND_FORM.english).replace("{land}", own) : null];
      const name = options.filter(Boolean).find(free);
      if (!name) break;
      const old = e.name;
      relabel(old, name);
      e.name = name; e.colonialOf = p.id;
      log(`A colonial land, not a homeland: ${old} -> ${name}`);
      break;
    }
  }
  return changed;
}
// The title on your colonies' lands follows your charters: read from
// Colonial Settlement Names, if it's installed.
function updateColonialTitles() {
  const charters = safe("charters", () => globalThis.tgColonialCharter?.(), null);
  let changed = false;
  for (const e of Object.values(state.names)) {
    if (e.kind !== "continent" || e.colonialOf === undefined) continue;
    let want = null;
    if (e.colonialOf === me() && charters && !e.userNamed) {
      const c = charters.modern ?? (charters.exploration === "crown" ? "crown" : null);
      const forms = COLONIAL_TITLE[c];
      if (forms) want = (forms[civGroup()] ?? forms.english).replace("{land}", e.name);
    }
    if ((e.styled ?? null) === want) continue;
    if (want) { e.styled = want; e.styledK = tickNow(); } else { delete e.styled; delete e.styledK; }
    log(want ? `${e.name} is now shown as ${want}` : `${e.name} no longer carries a title`);
    changed = true;
  }
  return changed;
}

// True if any settlement (anyone's) stands on one of this region's tiles.
function settledOn(region) {
  region.set ??= new Set(region.tiles);
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      if (region.set.has(c.location.y * W + c.location.x)) return true;
    }
  }
  return false;
}

// Settlements on discovered tiles, nearest first to a tile index.
function settlementsNear(tile) {
  const out = [];
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      const { x, y } = c.location;
      if (!revealed(x, y)) continue;
      out.push({ name: shownName(compose(c.name)), d: hexDist(tile, y * W + x), mine: p.id === me(), pid: p.id });
    }
  }
  return out.sort((a, b) => a.d - b.d || (b.mine - a.mine));
}

// ------------------------------------------------------------- Contested Lands
// Ground that keeps changing hands gets a name for it, as the borderlands
// of old did: settlements within CONTESTED_RADIUS tiles of each other that
// between them have changed hands CONTESTED_MIN times (a capture, a
// liberation, a sacking) are "the Contested Lands", in the local tongue.
const CONTESTED_MIN = 3, CONTESTED_RADIUS = 4;
const CONTESTED_NAMES = {
  english: ["the Contested Lands", "the Contested Marches", "the Contested Frontier", "the Contested Lands of {town}"],
  french: ["les Terres disputées", "les Marches disputées", "la Frontière disputée", "les Terres disputées de {town}"],
  spanish: ["las Tierras Disputadas", "las Marcas Disputadas", "la Frontera Disputada", "las Tierras Disputadas de {town}"],
  german: ["das Umstrittene Land", "die Umstrittene Mark", "die Umstrittene Grenze", "das Umstrittene Land um {town}"],
  latin: ["Terrae Contentiosae", "Fines Contentiosi", "Marcae Contentiosae", "Terrae Contentiosae {town}"],
};
// Once: changes of hands from before this was added, from Book of Ages's
// record (your own settlements' captures and losses, by tile) and this mod's
// own record of each settlement's latest change of hands.
function backfillFlips() {
  if (state.flipsV >= 1) return false;
  state.flipsV = 1;
  const fromChronicle = new Map();
  const cs = safe("chronicle", () => globalThis.tgChronicle?.state, null);
  for (const e of Array.isArray(cs?.entries) ? cs.entries : []) {
    if ((e.type === "captured" || e.type === "lost") && typeof e.x === "number") {
      const t = e.y * W + e.x;
      fromChronicle.set(t, (fromChronicle.get(t) ?? 0) + 1);
    }
  }
  const flips = (state.flips ??= {});
  for (const [t, town] of Object.entries(state.towns ?? {})) {
    const own = (town.w ? 1 : 0) + (town.w?.before ? 1 : 0);
    flips[t] = Math.max(flips[t] ?? 0, own, fromChronicle.get(Number(t)) ?? 0);
  }
  for (const [t, n] of fromChronicle) flips[t] = Math.max(flips[t] ?? 0, n);
  for (const [t, v] of Object.entries(flips)) if (!v) delete flips[t];
  log(`Contested lands: ${Object.keys(flips).length} settlement site(s) have changed hands before`);
  return true;
}
// The settlement a stretch of contested land is named after: one standing (or
// razed) among those that changed hands, else the nearest one.
function contestedTown(group, spot) {
  for (const [t] of group) {
    const n = state.towns?.[t]?.n ?? state.names[`ruins:${t}`]?.city;
    if (n) return String(n);
  }
  return safe("near", () => settlementsNear(spot)[0]?.name, null) ?? "";
}
function contestedName(list, town) {
  const names = list.filter((n) => !n.includes("{town}") || town).map((n) => n.replace("{town}", town));
  const pick = names.find((n) => free(n));
  if (pick) return pick;
  const base = town ? names[names.length - 1] : names[0];
  for (const r of ["II", "III", "IV", "V", "VI"]) if (free(`${base} ${r}`)) return `${base} ${r}`;
  return base;
}
// Once: Contested Lands named with no town ("the Contested Lands of ") are named again.
function fixContested() {
  if ((state.contestedV ?? 0) >= 1) return false;
  state.contestedV = 1;
  for (const [key, e] of Object.entries(state.names)) {
    if (!key.startsWith("contested:") || e.userNamed || (e.town && !/\s$/.test(e.name))) continue;
    const spot = e.y * W + e.x, seed = Number(key.slice(10));
    const group = Object.keys(state.flips ?? {}).map(Number).filter((t) => hexDist(seed, t) <= CONTESTED_RADIUS).map((t) => [t]);
    const town = contestedTown(group.length ? group : [[seed]], spot);
    const list = CONTESTED_NAMES[civGroup(localNamer([spot], spot))] ?? CONTESTED_NAMES.english;
    state.used = (state.used ?? []).filter((u) => u !== e.name);
    const name = claim(contestedName(list, town));
    relabel(e.name, name);
    e.name = name; e.town = town;
  }
  return true;
}
function updateContested() {
  if (!SETTINGS.contested) return false;
  let changed = safe("flips", backfillFlips, false);
  const flips = Object.entries(state.flips ?? {}).map(([t, n]) => [Number(t), n]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!flips.length) return changed;
  const done = Object.entries(state.names).filter(([k]) => k.startsWith("contested:")).map(([, v]) => v.y * W + v.x);
  const used = new Set();
  for (const [seed] of flips) {
    if (used.has(seed)) continue;
    const group = flips.filter(([t]) => !used.has(t) && hexDist(seed, t) <= CONTESTED_RADIUS);
    const total = group.reduce((a, [, n]) => a + n, 0);
    if (total < CONTESTED_MIN) continue;
    for (const [t] of group) used.add(t);
    if (done.some((d) => hexDist(d, seed) <= CONTESTED_RADIUS + 2)) continue;   // already named
    // On open land among them, off the settlements themselves.
    const towns = new Set(Object.keys(state.towns ?? {}).map(Number));
    const cx = group.reduce((a, [t]) => a + xOf(t), 0) / group.length, cy = group.reduce((a, [t]) => a + yOf(t), 0) / group.length;
    let spot = null, best = Infinity;
    for (const [t] of group) for (const n of [t, ...neighbours(t)]) {
      if (water[n] || mountain[n] || towns.has(n) || !revealed(xOf(n), yOf(n))) continue;
      const d = (xOf(n) - cx) ** 2 + (yOf(n) - cy) ** 2;
      if (d < best) { best = d; spot = n; }
    }
    if (spot === null) continue;
    const group0 = civGroup(localNamer([spot], spot));
    const list = CONTESTED_NAMES[group0] ?? CONTESTED_NAMES.english;
    const town = contestedTown(group, spot);
    const name = contestedName(list, town);
    const key = `contested:${seed}`;
    state.names[key] = { name: claim(name), kind: "contested", x: xOf(spot), y: yOf(spot), angle: 0, date: dateNow(), k: tickNow(), town, times: total };
    claimSpot(key, state.names[key]);
    done.push(spot);
    tellChronicle({ type: "contested", name, town, times: total, x: xOf(spot), y: yOf(spot) });
    log(`Contested lands: ${name} (around ${town}, ${total} changes of hands)`);
    changed = true;
  }
  return changed;
}

// ------------------------------------------------------------- Frontiers
// A border between you and a rival that holds for many turns gets a name, as
// the marches of old did: "the French March", *Marca de Brest*, *Mark Ulm*,
// *Limes Ostiensis*. It's looked at every few turns (the whole map's
// ownership is read, so not every turn); a border that breaks before it has
// held long enough starts counting again. One name for each neighbour, kept
// for good once given, labelled on your side of the line.
const FRONTIER_EVERY = 5;   // turns between looks
const FRONTIER_FORMS = {
  english: ["the {adj} March", "the {adj} Marches", "the {adj} Frontier"],
  spanish: ["Marca de {town}", "Frontera de {town}"], french: ["Marche de {town}", "Confins de {town}"],
  german: ["Mark {town}", "{town}er Grenzmark"], latin: ["Limes {latinAdj}", "Marca {latinAdj}"],
};
let frontierLookTurn = null;
function updateFrontiers() {
  if (!SETTINGS.frontiers) return false;
  const turn = turnNow();
  if (frontierLookTurn !== null && turn - frontierLookTurn < FRONTIER_EVERY && turn >= frontierLookTurn) return false;
  frontierLookTurn = turn;
  const mine = me();
  // Only the land about your settlements is read (your borders lie within a
  // few tiles of them), each tile once.
  const owners = new Map();
  const ownerAt = (i) => {
    if (!owners.has(i)) { const o = safe("owner", () => GameplayMap.getOwner(xOf(i), yOf(i)), -1); owners.set(i, typeof o === "number" ? o : -1); }
    return owners.get(i);
  };
  const near = new Set();
  for (const c of safe("cities", () => Players.get(mine).Cities.getCities(), [])) {
    let ring = [c.location.y * W + c.location.x];
    near.add(ring[0]);
    for (let d = 0; d < 6; d++) {
      const next = [];
      for (const t of ring) for (const n of neighbours(t)) if (!near.has(n)) { near.add(n); next.push(n); }
      ring = next;
    }
  }
  const border = new Map();   // rival -> your tiles along the line
  for (const i of near) {
    if (ownerAt(i) !== mine) continue;
    for (const n of neighbours(i)) {
      const o = ownerAt(n);
      if (o < 0 || o === mine) continue;
      if (!border.has(o)) border.set(o, new Set());
      border.get(o).add(i);
    }
  }
  state.frontiers ??= {};
  const now = tickNow();
  let changed = false;
  for (const [pid, rec] of Object.entries(state.frontiers)) {
    if (rec.key) continue;
    if ((border.get(Number(pid))?.size ?? 0) < SETTINGS.frontierMin) { delete state.frontiers[pid]; changed = true; }
  }
  for (const [pid, tiles] of border) {
    if (tiles.size < SETTINGS.frontierMin || !langOf(pid)) continue;   // a major civ's border, long enough
    const rec = (state.frontiers[pid] ??= { since: now });
    if (rec.key) continue;
    // Held long enough, within this age (each age starts its turns again).
    if (Math.floor(rec.since / 1000) !== Math.floor(now / 1000)) { rec.since = now; changed = true; continue; }
    if (now - rec.since < SETTINGS.frontierTurns) continue;
    const seen = [...tiles].filter((t) => revealed(xOf(t), yOf(t)));
    const at = placement(seen.length ? seen : [...tiles]);
    if (!at) continue;
    const name = frontierName(Number(pid), at.y * W + at.x);
    if (!name) continue;
    const key = `frontier:${pid}`;
    rec.key = key;
    const rival = safe("civ", () => compose(GameInfo.Civilizations.lookup(Players.get(Number(pid)).civilizationType)?.Name), "") || "a neighbour";
    state.names[key] = { name, kind: "frontier", ...at, date: dateNow(), k: now, rival, turns: now - rec.since };
    tellChronicle({ type: "frontier", name, rival, turns: now - rec.since, x: at.x, y: at.y });
    log(`Frontier: ${name} (with ${rival}, ${now - rec.since} turns)`);
    changed = true;
  }
  return changed;
}
function frontierName(pid, tile) {
  const group = civGroup();
  const forms = FRONTIER_FORMS[group] ?? FRONTIER_FORMS.english;
  const adj = safe("adj", () => compose(GameInfo.Civilizations.lookup(Players.get(pid).civilizationType)?.Adjective), "");
  // The rival's settlement nearest the line, for forms named after a town.
  const town = settlementsNear(tile).find((st) => st.pid === pid)?.name;
  for (const f of (FRONTIER_FORMS[group] ? forms : FRONTIER_FORMS.english)) {
    if (f.includes("{adj}") && !adj) continue;
    if (f.includes("{town}") || f.includes("{latinAdj}")) { if (!town) continue; }
    const w = town ? placeWord(town) : "";
    const n = f.replace("{adj}", adj).replace("{town}", w).replace("{latinAdj}", latinAdj(w));
    if (free(n)) return claim(n);
  }
  // A language with no form of its own, or every form taken: in English.
  for (const f of FRONTIER_FORMS.english) { if (!adj) break; const n = f.replace("{adj}", adj); if (free(n)) return claim(n); }
  return null;
}

// ---------------------------------------------------------------- Harbours
// The anchorage of a great port of yours (a coastal city grown large) gets a
// name, as roadsteads did: "Bristol Roads", "the Pool of London" for the
// capital, *Rade de Brest*, *Rada de Cádiz*, *Kieler Reede*, *Portus
// Ostiensis*. One for every five of your settlements at most, the largest
// ports first, each labelled on its open water.
const HARBOUR_POP = [10, 15, 22];   // population a port needs, by age
const HARBOUR_FORMS = {
  english: ["{city} Roads", "{city} Harbour"], spanish: ["Rada de {city}", "Dársena de {city}"], french: ["Rade de {city}", "Port de {city}"],
  german: ["{city}er Reede", "{city}er Hafen"], latin: ["Portus {latinAdj}", "Statio {latinAdj}"], russian: ["Reyd {city}", "Gavan {city}"],
  turkish: ["{city} Limanı"], arabic: ["Mina' {city}"], persian: ["Langargah-e {city}"], chinese: ["{city} Gang"], japanese: ["{city}-kō"],
  korean: ["{city}-hang"], vietnamese: ["Cảng {city}"], malay: ["Pelabuhan {city}"], indic: ["{city} Bandargah"], norse: ["{city}höfn"],
};
function updateHarbours() {
  if (!SETTINGS.harbours) return false;
  const cities = safe("cities", () => Players.get(me()).Cities.getCities(), []);
  const have = Object.values(state.names).filter((e) => e.kind === "harbour").length;
  let room = Math.max(1, Math.floor(cities.length / 5)) - have;
  if (room <= 0) return false;
  const lake = (t) => regionsAt(t).some((r) => r.kind === "lake");
  const need = HARBOUR_POP[ageRank()] ?? HARBOUR_POP[2];
  const ports = cities.map((c) => ({ c, t: c.location.y * W + c.location.x, pop: Number(safe("pop", () => c.population, 0)) || 0 }))
    .filter((p) => p.pop >= need && !state.names[`harbour:${p.t}`])
    .map((p) => ({ ...p, sea: neighbours(p.t).filter((n) => water[n] && !lake(n)) }))
    .filter((p) => p.sea.length)
    .sort((a, b) => b.pop - a.pop);
  let changed = false;
  for (const p of ports) {
    if (room <= 0) break;
    // The open water off the city: the tile with the most water about it.
    const spot = p.sea.reduce((a, b) => (neighbours(b).filter((n) => water[n]).length > neighbours(a).filter((n) => water[n]).length ? b : a));
    const raw = compose(p.c.name);
    const city = globalThis.tgTitles?.original?.(raw) ?? raw;
    const group = civGroup();
    const forms = [...(p.c.isCapital && group === "english" ? ["the Pool of {city}"] : []), ...(HARBOUR_FORMS[group] ?? HARBOUR_FORMS.english)];
    const name = forms.map((f) => f.replace("{city}", f.includes("{city}er") ? placeWord(city).replace(/e$/, "") : city).replace("{latinAdj}", latinAdj(placeWord(city)))).find(free);
    if (!name) continue;
    const key = `harbour:${p.t}`;
    state.names[key] = { name: claim(name), kind: "harbour", x: xOf(spot), y: yOf(spot), angle: 0, date: dateNow(), k: tickNow(), city: raw };
    claimSpot(key, state.names[key]);
    tellChronicle({ type: "harbour", name, city: raw, x: xOf(spot), y: yOf(spot) });
    log(`Harbour: ${name} (${raw}, population ${p.pop})`);
    room--;
    changed = true;
  }
  return changed;
}

// ------------------------------------------------------------- Ship graveyards
// A named sea, bay, strait or lake where GRAVEYARD_MIN ships or more have gone
// down gets a sailors' nickname, beside its wrecks, in the language of the
// water's own name.
const GRAVEYARD_MIN = 4;
const GRAVEYARD_KINDS = new Set(["sea", "bay", "strait", "lake"]);
const GRAVEYARD_NAMES = {
  english: ["the Ships' Graveyard", "the Widowmaker", "the Drowned Fleet", "the Sailors' Grave"],
  french: ["le Cimetière des Navires", "la Faiseuse de Veuves", "la Flotte engloutie", "la Tombe des Marins"],
  spanish: ["el Cementerio de Barcos", "la Hacedora de Viudas", "la Flota Hundida", "la Tumba de los Marinos"],
  german: ["der Schiffsfriedhof", "die Witwenmacherin", "die Versunkene Flotte", "das Seemannsgrab"],
  latin: ["Sepulcrum Navium", "Classis Submersa", "Mare Viduarum"],
};
function updateGraveyards() {
  if (!SETTINGS.graveyards || !(state.wrecks?.length)) return false;
  const lost = new Map();   // region key -> { n, wrecks }
  for (const w of state.wrecks) {
    for (const r of regionsAt(w.t)) {
      if (!GRAVEYARD_KINDS.has(r.kind) || !state.names[r.key]) continue;
      const rec = lost.get(r.key) ?? { n: 0, wrecks: [], r };
      rec.n += w.n ?? 1; rec.wrecks.push(w.t);
      lost.set(r.key, rec);
    }
  }
  let changed = false;
  for (const [rk, rec] of lost) {
    const key = `graveyard:${rk}`;
    if (rec.n < GRAVEYARD_MIN || state.names[key]) continue;
    // Among its wrecks: the one nearest their middle.
    const cx = rec.wrecks.reduce((a, t) => a + xOf(t), 0) / rec.wrecks.length, cy = rec.wrecks.reduce((a, t) => a + yOf(t), 0) / rec.wrecks.length;
    const at = rec.wrecks.reduce((a, t) => ((xOf(t) - cx) ** 2 + (yOf(t) - cy) ** 2 < (xOf(a) - cx) ** 2 + (yOf(a) - cy) ** 2 ? t : a));
    const region = state.names[rk];
    const list = GRAVEYARD_NAMES[region.lang ?? civGroup()] ?? GRAVEYARD_NAMES.english;
    const h = traceHash(`${storageKey() ?? ""}|${key}`);
    let name = null;
    for (let i = 0; i < list.length && !name; i++) if (free(list[(h + i) % list.length])) name = list[(h + i) % list.length];
    name ??= `${list[h % list.length]} (${region.name})`;
    // Just off the wrecks' own labels: the next water tile out.
    const spot = [at, ...neighbours(at)].find((n) => water[n] && !state.wrecks.some((w) => w.t === n)) ?? at;
    state.names[key] = { name: claim(name), kind: "graveyard", x: xOf(spot), y: yOf(spot), angle: 0, date: dateNow(), k: tickNow(), region: region.name, ships: rec.n };
    claimSpot(key, state.names[key]);
    tellChronicle({ type: "graveyard", name, region: region.name, ships: rec.n, x: xOf(spot), y: yOf(spot) });
    log(`Ship graveyard: ${name} in ${region.name} (${rec.n} ships lost)`);
    changed = true;
  }
  return changed;
}

function claim(name) { state.used.push(name); return name; }
const free = (name) => name && !state.used.includes(name);

// ------------------------------------------------------------- Directions
// Names that carry a direction ("the North Sea", "Western Ocean", Nan Hai,
// Donghae, al-Bahr al-Gharbi) are only given where the direction fits: north
// and south by where the feature lies on the map, east and west relative to
// the naming civ's capital. Direction-free names go anywhere.
const DIRECTION_WORDS = {
  north: ["North", "Northern", "Nord", "Nordsee", "Norte", "Nördlicher", "Septentrional", "Septentrionale", "Septentrionalis",
    "Septentrionales", "Boréal", "Boreal", "Borealis", "Kuzey", "Severnyy", "Bei", "Kita", "Uttari", "Utara", "Norðurhaf",
    "Bukhae", "Shomali", "Shamali"],
  south: ["South", "Southern", "Süd", "Südlicher", "Sud", "Sur", "Austral", "Australe", "Australis", "Australes", "Meridional",
    "Güney", "Yuzhnyy", "Nan", "Minami", "Jonubi", "Janubi", "Selatan", "Dakshini", "Suðurhaf", "Ömnöd", "Namhae",
    "Namyang", "Nam Dương"],
  east: ["East", "Eastern", "Ost", "Ostsee", "Östlicher", "Oriental", "Orientalis", "Sharqi", "Doğu", "Vostochnyy", "Dong",
    "Donghae", "Dongyang", "Higashi", "Timur", "Purvi", "Austurhaf", "Đông Dương", "Tawan Ok", "Züün", "Este"],
  west: ["West", "Western", "Westlicher", "Westerwald", "Occidental", "Occidentalis", "Gharbi", "Batı", "Zapadnyy", "Xi", "Nishi",
    "Barat", "Paschimi", "Vesturhaf", "Tây Dương", "Seohae", "Seoyang", "Tawan Tok", "Baruun", "Ouest", "Oeste"],
};
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DIRECTION_RES = Object.fromEntries(Object.entries(DIRECTION_WORDS).map(([d, words]) =>
  [d, new RegExp(`(^|[\\s'’-])(${words.map(reEsc).join("|")})(?=$|[\\s'’-])`, "u")]));
const directionsIn = (name) => Object.keys(DIRECTION_RES).filter((d) => DIRECTION_RES[d].test(String(name)));
// Directions a feature can rightly be named for, from its tiles.
function allowedDirections(tiles, pid) {
  if (!tiles?.length) return null;
  const x0 = xOf(tiles[0]);
  let sx = 0, sy = 0;
  for (const t of tiles) {
    let dx = xOf(t) - x0;
    if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
    sx += dx; sy += yOf(t);
  }
  const cx = (x0 + sx / tiles.length + W) % W, cy = sy / tiles.length;
  const dirs = new Set();
  const northness = SETTINGS.rowsRunNorth ? cy / Math.max(1, H - 1) : 1 - cy / Math.max(1, H - 1);
  if (northness > 0.6) dirs.add("north");
  if (northness < 0.4) dirs.add("south");
  const cap = safe("capital", () => Players.get(pid)?.Cities?.getCities?.().find((c) => c.isCapital), null);
  let dx = cx - (cap ? cap.location.x : W / 2);
  if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
  if (dx > W * 0.08) dirs.add("east");
  if (dx < -W * 0.08) dirs.add("west");
  return dirs;
}
const fitsDirections = (name, dirs) => !dirs || directionsIn(name).every((d) => dirs.has(d));

// Returns a name, or null when this region should wait: each settlement lends
// its name to only one region of each kind, and must be reasonably close.
function makeName(kind, tile, groupName, placeHints, pid = me(), colonial = false, dirs = null) {
  const coast = kind === "strait" || kind === "cape";
  const ok = (n) => free(n) && fitsDirections(n, dirs);
  // Real names from the civ's own part of the world come first.
  const realList = coast ? (colonial ? REAL_COLONIAL : REAL_COASTS)[CIV_REAL[civType(pid)]]?.[kind] : REAL[CIV_REAL[civType(pid)]]?.[kind];
  if (realList && !placeHints) {
    const n = realList.find(ok);
    if (n) return claim(n);
  }
  // Then generic names in the civ's language, before any settlement's name.
  const genericList = coast ? (colonial ? GENERIC_COLONIAL : GENERIC_COASTS)[groupName]?.[kind] : GENERIC[groupName]?.[kind];
  if (genericList && !placeHints) {
    const n = genericList.find(ok);
    if (n) return claim(n);
  }
  const group = GROUPS[groupName] ?? ENGLISH;
  const tpl = group[kind] ?? ENGLISH[kind];
  if (Array.isArray(tpl)) {
    // A fitting direction first, then direction-free names.
    const n = [...tpl.filter((x) => directionsIn(x).length && fitsDirections(x, dirs)), ...tpl.filter((x) => !directionsIn(x).length)].find(free);
    if (n) return claim(n);
  } else if (tpl.includes("{epithet}")) {
    const epithets = group[kind] ? (group.epithets ?? ENGLISH.epithets) : ENGLISH.epithets;
    // A fitting direction first (an ocean to the west is "the Western Ocean"),
    // then direction-free epithets; never a direction that doesn't fit.
    const names = epithets.map((e) => tpl.replace("{epithet}", e));
    const directional = names.filter((n) => directionsIn(n).length && fitsDirections(n, dirs));
    const n = [...directional, ...names.filter((n) => !directionsIn(n).length)].find(free);
    if (n) return claim(n);
  } else {
    const used = (state.places[kind] ??= []);
    const range = kind === "continent" ? SETTINGS.continentPlaceRange : SETTINGS.placeRange;
    // The namer's own settlements come first, then anyone's.
    const places = placeHints ?? settlementsNear(tile).filter((s) => s.d <= range)
      .sort((a, b) => (b.pid === pid) - (a.pid === pid) || a.d - b.d).map((s) => placeWord(s.name));
    for (const p of places) {
      if (!placeHints && used.includes(p)) continue;
      const n = tpl.replace("{place}", p).replace("{latinAdj}", latinAdj(p));
      if (free(n)) { used.push(p); return claim(n); }
    }
    if (!placeHints) return null;   // wait until a free settlement is nearby
  }
  // Every option taken: reuse the first option in the same language with a
  // Roman numeral ("Mar de Cádiz II"), as maps do for repeated names.
  const nearest = placeWord(settlementsNear(tile)[0]?.name ?? "Terra");
  const base = Array.isArray(tpl) ? tpl[0]
    : tpl.replace("{place}", nearest).replace("{latinAdj}", latinAdj(nearest))
         .replace("{epithet}", (group.epithets ?? ENGLISH.epithets)[0]);
  const ROMAN = ["II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  for (const r of ROMAN) { const n = `${base} ${r}`; if (free(n)) return claim(n); }
  return claim(`${base} ${state.used.length}`);
}

// Hand new names to Book of Ages, if it's installed.
// Without the chronicle nothing takes them, so only the latest few hundred
// are kept waiting.
const INBOX_MAX = 500;
// A label renamed quietly (put into the right language): the chronicle's
// entries follow, with nothing added to its history.
function relabel(from, to) {
  if (!from || !to || from === to) return;
  state.used = (state.used ?? []).filter((u) => u !== from);
  if (!state.used.includes(to)) state.used.push(to);
  const inbox = (globalThis.tgRegionsInbox ??= []);
  inbox.push({ type: "relabel", from, to });
  log(`Renamed ${from} -> ${to}`);
}
function tellChronicle(entry) {
  const inbox = (globalThis.tgRegionsInbox ??= []);
  inbox.push({ ...entry, date: dateNow() });
  if (inbox.length > INBOX_MAX) inbox.splice(0, inbox.length - INBOX_MAX);
  safe("notice", () => notice(entry), null);   // and a notice beside the game's own
}

// ---------------------------------------------------------------- Notices
// New names, battles, wrecks, ruins and the like are announced at the right of
// the screen, beside the game's own notifications and in the same round
// buttons: one for each kind, with a count, and the game's tooltip listing the
// latest. Click one to look at the newest (it then leaves the list, as the
// game's stacked notifications do); right-click to dismiss them all. The
// game's own notifications come from the game itself, so these are this mod's,
// placed beside them; they last until dismissed, for the session.
const NOTICE_STACKS = {
  names:     { title: "New names on the map", icon: "blp:action_lookout", setting: "noticeNames" },
  war:       { title: "Battles and ships lost", icon: "blp:Action_Attack", setting: "noticeWar" },
  roads:     { title: "Roads and trade routes", icon: "blp:action_civilianunits", setting: "noticeRoads" },
  disasters: { title: "Disasters and ruins", icon: "blp:bonustype_crisis", setting: "noticeDisasters" },
  quarters:  { title: "Famous quarters", icon: "blp:bonustype_cultural", setting: "noticeQuarters" },
};
const NOTICE_OF = { canal: "names", frontier: "names", harbour: "names", named: "names", trace: "names", battle: "war", wreck: "war", road: "roads", trade: "roads", disaster: "disasters", ruins: "disasters", quarter: "quarters" };
const NOTICE_MAX = 30;           // kept in each button; the oldest go first
const noticeItems = new Map();   // button -> [{ text, x, y }], oldest first
let noticeCol = null, noticesArmed = false, noticeRightAt = 0;
const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const upFirst = (s) => { s = String(s ?? ""); return s.charAt(0).toUpperCase() + s.slice(1); };

function placeOfName(name) {
  for (const n of Object.values(state.names ?? {})) {
    if (n?.name === name && Number.isFinite(n.x) && Number.isFinite(n.y)) return { x: n.x, y: n.y };
  }
  return null;
}
function noticeText(e) {
  const name = upFirst(e.name);
  switch (e.type) {
    case "named": return `${name}${KIND_WORD[e.kind] ? ` (${KIND_WORD[e.kind]})` : ""}`;
    case "road": case "trade": return e.from && e.to ? `${name}, ${e.from} to ${e.to}` : name;
    case "battle": return e.fell ? `${name}: ${e.fell} fell` : name;
    case "quarter": return e.city ? `${name}, ${e.city}` : name;
    case "trace": return `${name} (a trace of a forgotten people)`;
    case "canal": return e.city ? `${name} opens at ${e.city}` : name;
    default: return name;
  }
}
// Called with everything this mod tells the chronicle.
function notice(e) {
  if (!SETTINGS.notices || !noticesArmed || !e?.name) return;
  if (e.type === "trace" && e.event !== "seen") return;
  const stack = NOTICE_OF[e.type];
  if (!stack || !SETTINGS[NOTICE_STACKS[stack].setting]) return;
  const at = placeOfName(e.name);
  const items = noticeItems.get(stack) ?? [];
  items.push({ text: noticeText(e), x: at?.x, y: at?.y });
  if (items.length > NOTICE_MAX) items.splice(0, items.length - NOTICE_MAX);
  noticeItems.set(stack, items);
  safe("notices", renderNotices, null);
}
function lookAtTile(x, y) {
  return safe("camera", () => { Camera.lookAtPlot({ x, y }); return true; }, false);
}
function showNewest(stack) {
  const items = noticeItems.get(stack) ?? [];
  const it = items.pop();
  if (!items.length) noticeItems.delete(stack);
  if (it && Number.isFinite(it.x)) lookAtTile(it.x, it.y);
  renderNotices();
}
function dismissNotices(stack) {
  noticeRightAt = Date.now();
  noticeItems.delete(stack);
  renderNotices();
}
function renderNotices() {
  if (!noticeCol) {
    noticeCol = document.createElement("div");
    Object.assign(noticeCol.style, { position: "fixed", right: "5.5rem", bottom: "9rem", display: "flex", flexDirection: "column-reverse",
      alignItems: "center", pointerEvents: "none", zIndex: "1" });
    document.body.appendChild(noticeCol);
  }
  while (noticeCol.firstChild) noticeCol.removeChild(noticeCol.firstChild);
  for (const [stack, info] of Object.entries(NOTICE_STACKS)) {
    const items = noticeItems.get(stack);
    if (!items?.length) continue;
    const b = document.createElement("div");
    Object.assign(b.style, { position: "relative", width: "2.3333rem", height: "2.3333rem", marginTop: "0.35rem", cursor: "pointer",
      pointerEvents: "auto", backgroundImage: "url(\"blp:hud_notif_bk\")", backgroundSize: "cover", transform: "scale(1)" });
    const icon = document.createElement("div");
    Object.assign(icon.style, { position: "absolute", left: "18%", top: "18%", width: "64%", height: "64%", pointerEvents: "none",
      backgroundImage: `url("${info.icon}")`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" });
    b.appendChild(icon);
    if (items.length > 1) {
      const n = document.createElement("div");
      n.textContent = String(items.length);
      Object.assign(n.style, { position: "absolute", right: "-0.25rem", top: "-0.25rem", minWidth: "1.1rem", height: "1.1rem", padding: "0 0.15rem",
        borderRadius: "0.55rem", backgroundColor: "rgba(24,18,10,0.95)", border: "1px solid rgba(214,190,140,0.8)", color: "#f6ead0",
        fontFamily: "BodyFont, serif", fontSize: "0.7rem", lineHeight: "1.1rem", textAlign: "center", pointerEvents: "none" });
      b.appendChild(n);
    }
    const latest = items.slice(-4).reverse().map((it) => `<div>${escHtml(glyphSafe(it.text, "BodyFont, serif"))}</div>`).join("");
    const more = items.length > 4 ? `<div>...and ${items.length - 4} more</div>` : "";
    b.setAttribute("data-tooltip-content", `<div>${escHtml(info.title)}</div>${latest}${more}<div>Click to look at the newest; right-click to dismiss</div>`);
    b.addEventListener("mouseenter", () => { b.style.transform = "scale(1.125)"; });
    b.addEventListener("mouseleave", () => { b.style.transform = "scale(1)"; });
    const stop = (ev) => { ev.stopPropagation?.(); ev.preventDefault?.(); };
    b.addEventListener("mousedown", (ev) => { if (ev.button === 2) { stop(ev); dismissNotices(stack); } else ev.stopPropagation?.(); });
    b.addEventListener("contextmenu", stop);
    // The game's own buttons dismiss on its right-click input, as here.
    b.addEventListener("engine-input", (ev) => {
      const d = ev.detail;
      const done = typeof InputActionStatuses === "undefined" || d?.status === InputActionStatuses.FINISH;
      if (d?.name === "mousebutton-right" && done) { stop(ev); if (Date.now() - noticeRightAt > 300) dismissNotices(stack); }
    });
    b.addEventListener("click", (ev) => { ev.stopPropagation?.(); if (Date.now() - noticeRightAt > 300) showNewest(stack); });
    noticeCol.appendChild(b);
  }
  placeNotices();
}
// Beside the game's notifications: just to the left of them, level with
// their foot, and hidden whenever they are (another screen is open).
function placeNotices() {
  if (!noticeCol) return;
  if (!noticeCol.firstChild || atlas) { noticeCol.style.display = "none"; return; }
  const train = safe("notification train", () => document.querySelector(".notification-train, panel-notification-train"), null);
  let shownNow = true;
  if (train) {
    const r = train.getBoundingClientRect();
    for (let n = train; n && n !== document.body && shownNow; n = n.parentElement) {
      const cs = safe("style", () => getComputedStyle(n), null);
      if (cs && (cs.display === "none" || cs.visibility === "hidden" || (cs.opacity !== "" && Number(cs.opacity) === 0))) shownNow = false;
    }
    if (r.width > 0 && r.height > 0) {
      noticeCol.style.right = `${Math.max(0, Math.round(window.innerWidth - r.left + 6))}px`;
      noticeCol.style.bottom = `${Math.max(0, Math.round(window.innerHeight - r.bottom + 8))}px`;
    }
  }
  noticeCol.style.display = shownNow ? "flex" : "none";
}

// -------------------------------------------------------------- Zoom fade
// Zoomed out, the small labels (roads, capes, quarters, wrecks, "Est." dates,
// then battles, peaks and lakes) fade away, leaving the seas, oceans,
// continents and ranges, as an atlas does. How far out the camera is, is
// measured from the labels themselves (how far apart on screen two labelled
// tiles are), against the nearest and furthest seen so far (remembered between
// sessions), so it needs no camera call. Until you have zoomed most of the way
// in and out once, nothing fades. Atlas view always shows everything.
const FADE_TIER = { road: 2, searoute: 2, trade: 2, est: 2, quarter: 2, cape: 2, wreck: 2, river: 2,
  battle: 1, ruins: 1, trace: 1, disaster: 1, contested: 0, graveyard: 1, peak: 1, pass: 1, isthmus: 1, harbour: 2, frontier: 1, hills: 1, lake: 1, bay: 1, island: 1, strait: 1, wonder: 1, natural: 1, custom: 1, monument: 1 };
// Where in the zoom range (0 = furthest out, 1 = closest in) each tier has
// gone completely and where it's back in full.
const FADE_STYLES = {
  gradual: { 2: [0.15, 0.5], 1: [0.04, 0.3] },
  far: { 2: [0.04, 0.22], 1: [0, 0.1] },
};
let zoomRange = null, zoomSavedAt = 0, zoomNow = null, fadeKey = "";
const smooth = (a, b, t) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))) ** 2 * (3 - 2 * Math.max(0, Math.min(1, (t - a) / (b - a)))));
// Pixels on screen between neighbouring tiles, per 1000 pixels of screen
// height, from labels near the middle of the screen; null if there aren't two.
function measureZoom() {
  const vw = window.innerWidth, vh = window.innerHeight;
  if (!vw || !vh) return null;
  const pts = [];
  for (const cur of shown.values()) {
    if (!Number.isFinite(cur.x) || !Number.isFinite(cur.y) || !cur.el) continue;
    const r = cur.el.getBoundingClientRect();
    if (!(r.left > 0 && r.left < vw && r.top > 0 && r.top < vh)) continue;
    pts.push({ i: cur.y * W + cur.x, x: r.left, y: r.top, c: Math.hypot(r.left - vw / 2, r.top - vh / 2) });
  }
  if (pts.length < 2) return null;
  pts.sort((a, b) => a.c - b.c);
  const near = pts.slice(0, 14);
  const across = [], any = [];
  for (let a = 0; a < near.length; a++) {
    for (let b = a + 1; b < near.length; b++) {
      const d = hexDist(near[a].i, near[b].i);
      if (d < 3) continue;
      const px = Math.hypot(near[a].x - near[b].x, near[a].y - near[b].y) / d;
      any.push(px);
      if (Math.abs(yOf(near[a].i) - yOf(near[b].i)) <= 1) across.push(Math.abs(near[a].x - near[b].x) / d);
    }
  }
  const use = across.length >= 2 ? across : any;
  if (!use.length) return null;
  use.sort((a, b) => a - b);
  return (use[Math.floor(use.length / 2)] * 1000) / vh;
}
function loadZoomRange() {
  const z = safe("zoom range", () => sharedGet("tg-regions")?.prefs?.zoomRange, null);
  if (z && Number.isFinite(z.min) && Number.isFinite(z.max) && z.min > 0 && z.max > z.min) zoomRange = { min: z.min, max: z.max };
}
function noteZoom(z) {
  if (!(z > 0)) return;
  if (!zoomRange) zoomRange = { min: z, max: z };
  const grew = z < zoomRange.min * 0.97 || z > zoomRange.max * 1.03;
  zoomRange.min = Math.min(zoomRange.min, z); zoomRange.max = Math.max(zoomRange.max, z);
  if (grew && Date.now() - zoomSavedAt > 20000) {
    zoomSavedAt = Date.now();
    safe("zoom range", () => { const sec = sharedGet("tg-regions") ?? {}; sec.prefs = { ...(sec.prefs ?? {}), zoomRange: { ...zoomRange } }; sharedPut("tg-regions", sec); }, null);
    log(`Zoom range seen so far: ${zoomRange.min.toFixed(0)} to ${zoomRange.max.toFixed(0)}`);
  }
}
// How much of a label of this kind shows now (1 = all).
function fadeFor(kind) {
  const tier = FADE_TIER[kind];
  const style = FADE_STYLES[SETTINGS.zoomFade];
  if (!tier || !style || atlas || zoomNow === null || !zoomRange || zoomRange.max / zoomRange.min < 1.8) return 1;
  const t = (Math.log(zoomNow) - Math.log(zoomRange.min)) / (Math.log(zoomRange.max) - Math.log(zoomRange.min));
  const [gone, full] = style[tier];
  return smooth(gone, full, t);
}
function applyFade(force) {
  const f2 = fadeFor("road"), f1 = fadeFor("battle");
  const key = `${f2.toFixed(2)}|${f1.toFixed(2)}|${shown.size}`;
  if (!force && key === fadeKey) return;
  fadeKey = key;
  for (const cur of shown.values()) if (cur.fadeBox) cur.fadeBox.style.opacity = String(fadeFor(cur.kind));
  for (const tag of estTags.values()) tag.style.opacity = String((atlas ? 0.4 : 1) * f2);
}
// ------------------------------------------------------------- Map models
// Some of the places this mod names get a model on the map, as a bit of
// flair, using the game's own models (what a mod can place was found by
// testing; see the Model Probe): wreckage on old wrecks, ruins where a
// settlement was razed, and on old battlefields a cairn (Antiquity and the
// Modern Age, as memorials) or an army's tents (the Age of Exploration). Only
// on a tile you've discovered with nothing on it (no settlement, district,
// improvement, resource, river, mountain, volcano or natural wonder), and gone if
// anything is built there. Wrecks and battlefields get theirs once their age
// has passed (battlefields straight away if you choose); wreckage only shows
// well in shallow water, so wrecks only get it on coast and lake tiles.
// Models are only drawn, never part of the game or its save. When a battle is
// named while you can see the field, it burns for a moment (the game's own
// fire effect, which plays once).
const MODEL = { wreck: "IMPROVEMENT_WRECKAGE", ruins: "IMPROVEMENT_RUINS", cairn: "IMPROVEMENT_CAIRN", tents: "IMPROVEMENT_TENTS" };
const BATTLE_FIRE = "VFX_ADDED_TO_MAP_PLOTEFFECT_IS_BURNING";
const MODELS_MAX = 100;    // at most this many on the map, the oldest first (traces of the lost last)
let modelGroup = null, fireGroup = null, fireTimer = null, modelSig = null;
// The age an entry was recorded in (0 Antiquity, 1 Exploration, 2 Modern).
function ageOfEntry(n, key) {
  if (Number.isFinite(n.k)) return Math.floor(n.k / 1000);
  const m = /:(\d+)$/.exec(key);
  return m ? Math.floor(Number(m[1]) / 1000) : null;
}
// A battlefield of the last age: a cairn for the dead (tents for the
// Exploration Age's), or about one in two the wreckage left on the field
// (broken siege engines and carts), the same for a field every time.
function battleModel(age, key) {
  if (traceHash(`battle|${key}`) % 2) return MODEL.wreck;
  return age === 1 ? MODEL.tents : MODEL.cairn;
}
function naturalWonderTile(x, y, countVolcano = true) {
  const ft = safe("feature", () => GameplayMap.getFeatureType(x, y), -1);
  if (ft === -1 || ft === null || ft === undefined) return false;
  const row = safe("feature", () => GameInfo.Features.lookup(ft), null);
  if (!row) return false;
  return row.NaturalWonder === true || row.NaturalWonder === 1 || /WONDER/.test(String(row.FeatureClassType ?? "")) ||
    (countVolcano && /VOLCAN/.test(String(row.FeatureType ?? "")));
}
// Nothing on a tile, by the game's own checks (MapCities, MapConstructibles):
// no settlement, district, improvement or other building, resource or natural
// wonder. Anything unknown counts as something there.
function bareTile(x, y, volcanoOk = false) {
  // (Not MapCities.getCity: that says which settlement a tile belongs to, so
  // it answers for every tile inside borders. A settlement's own tile has
  // buildings on it, which the check below finds.)
  const d = safe("district", () => MapCities.getDistrict(x, y), "?");
  if (d === "?" || (d !== null && d !== undefined && d?.id !== -1)) return false;
  if (safe("constructibles", () => MapConstructibles.getConstructibles(x, y)?.length ?? 0, 1) > 0) return false;
  const r = safe("resource", () => GameplayMap.getResourceType(x, y), -1);
  const none = typeof ResourceTypes !== "undefined" ? ResourceTypes.NO_RESOURCE : -1;
  if (r !== undefined && r !== null && r !== -1 && r !== none) return false;
  return !naturalWonderTile(x, y, !volcanoOk);
}
// A tile for a model: one you've discovered, with nothing on it.
function emptyForModel(x, y, volcanoOk = false) {
  const hidden = typeof RevealedStates !== "undefined" ? RevealedStates.HIDDEN : 0;
  if (safe("revealed", () => GameplayMap.getRevealedState(me(), x, y), hidden) === hidden) return false;
  return bareTile(x, y, volcanoOk);
}
const blockedLogged = new Set();
function wantedModels() {
  const out = new Map();   // tile -> model
  const now = ageRank();
  for (const [key, n] of Object.entries(state.names ?? {})) {
    if (out.size >= MODELS_MAX) break;
    if (!n || n.retiredK || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
    const i = n.y * W + n.x;
    if (i < 0 || i >= N || out.has(i)) continue;
    // Never on a river, navigable or along the tile's edge; except ruins, which
    // stand where their settlement stood (often beside a river), only not in one.
    if (river[i] || (riverTile[i] && n.kind !== "ruins")) continue;
    let model = null;
    if (n.kind === "ruins" && SETTINGS.modelRuins) {
      // Fresh from the sack, for the rest of the age it fell in: smoking
      // wreckage; from the next age on, ruins.
      const age = ageOfEntry(n, key);
      if (!water[i] && !mountain[i]) model = age !== null && age === now ? MODEL.wreck : MODEL.ruins;
    } else if (n.kind === "wreck" && SETTINGS.modelWrecks && SETTINGS.showBattles) {
      const age = ageOfEntry(n, key);
      if (age !== null && age < now && water[i] && !deep[i]) model = MODEL.wreck;
    } else if (n.kind === "battle" && SETTINGS.modelBattles && SETTINGS.showBattles) {
      const age = ageOfEntry(n, key);
      const due = SETTINGS.battleModelsFrom === "now" ? age !== null : age !== null && age < now;
      if (due && !water[i] && !mountain[i]) model = battleModel(age, key);
    }
    if (!model) continue;
    if (!emptyForModel(n.x, n.y)) {
      if (n.kind === "ruins" && !blockedLogged.has(key)) { blockedLogged.add(key); log(`No ruins model at ${n.name}: something is on its tile`); }
      continue;
    }
    out.set(i, model);
  }
  // Traces of the lost, while they last.
  if (SETTINGS.traces) for (const tr of Object.values(state.traces ?? {})) {
    if (out.size >= MODELS_MAX) break;
    if (!tr || tr.gone || !Number.isFinite(tr.t) || out.has(tr.t)) continue;
    if (emptyForModel(xOf(tr.t), yOf(tr.t), tr.m === CAVE)) out.set(tr.t, tr.m);
  }
  // None on tiles you haven't charted (as after loading an earlier save).
  for (const i of [...out.keys()]) if (!tileKnown(xOf(i), yOf(i))) out.delete(i);
  return out;
}
// Puts the models on the map; redrawn only when the set has changed.
// Has the player seen this tile (now or before)?
function tileKnown(x, y) {
  if (x === undefined || y === undefined || typeof GameplayMap === "undefined") return true;
  const hidden = typeof RevealedStates !== "undefined" ? RevealedStates.HIDDEN : 0;
  return safe("revealed", () => GameplayMap.getRevealedState(me(), Math.round(x), Math.round(y)), 1) !== hidden;
}
function placeModels() {
  if (!ready || typeof WorldUI === "undefined" || !N) return;
  const want = wantedModels();
  const sig = [...want].map(([i, m]) => `${i}:${m}`).join(",");
  if (sig === modelSig && !retryModels) return;
  modelSig = sig;
  retryModels = false;
  modelGroup ??= safe("model group", () => WorldUI.createModelGroup("tgRegionsModels"), null);
  if (!modelGroup) return;
  safe("models", () => modelGroup.clear(), null);
  let placed = 0;
  const missing = new Set();
  // The game takes a tile as { i, j } here (interface-mode-move-to.js).
  const put = (name, i) => safe("model", () => { const r = modelGroup.addModelAtPlot(name, { i: xOf(i), j: yOf(i) }, { x: 0, y: 0, z: 0 }); return r !== undefined && r !== null && r !== false; }, false);
  // Each choice in order: a model that has loaded once is good for the session;
  // one is given up only after failing on three different tiles (not on one
  // bad try), and each failure is logged.
  const tryName = (name, i) => {
    const rec = modelTries.get(name) ?? { ok: false, failed: new Set(), tries: 0 };
    modelTries.set(name, rec);
    if (!rec.ok && (rec.failed.size >= 3 || rec.tries >= 6)) return false;
    if (put(name, i)) { rec.ok = true; return true; }
    if (!rec.ok) {
      rec.tries++;
      const fresh = !rec.failed.has(i);
      rec.failed.add(i);
      const given = rec.failed.size >= 3 || rec.tries >= 6;
      if (fresh || given) log(`Model ${name} didn't load at ${xOf(i)},${yOf(i)}${given ? " (not tried again this session)" : ""}`);
    }
    return false;
  };
  const used = {};
  for (const [i, model] of want) {
    let ok = false;
    for (const name of MODEL_CHOICES[model] ?? [model]) {
      if (!tryName(name, i)) continue;
      ok = true;
      // Settled for a fallback while the first choice may yet load: try again next time.
      const first = MODEL_CHOICES[model]?.[0];
      if (first && name !== first) { const rec = modelTries.get(first); if (rec && !rec.ok && rec.failed.size < 3 && rec.tries < 6) retryModels = true; }
      if (MODEL_CHOICES[model]) {
        const k = `${model} -> ${name}`;
        used[k] = (used[k] ?? 0) + 1;
        if (modelUsed.get(model) !== name && name === MODEL_CHOICES[model][0]) modelUsed.set(model, name);
      }
      break;
    }
    if (ok) placed++; else missing.add(model);
  }
  const usedText = Object.entries(used).map(([k, n]) => `${k} (${n})`).join(", ");
  if (usedText !== lastUsedText) { lastUsedText = usedText; if (usedText) log(`Models with choices: ${usedText}`); }
  log(`Map models: ${placed} on the map${missing.size ? `; the game didn't load ${[...missing].join(", ")}` : ""}`);
}
// A battle just named, where you can see it: the field burns for a moment.
function battleFire(x, y) {
  if (!SETTINGS.battleFire || !noticesArmed || typeof WorldUI === "undefined") return;
  const visible = typeof RevealedStates !== "undefined" ? RevealedStates.VISIBLE : 2;
  if (safe("visible", () => GameplayMap.getRevealedState(me(), x, y), 0) !== visible) return;
  fireGroup ??= safe("fire group", () => WorldUI.createModelGroup("tgRegionsFire"), null);
  if (!fireGroup) return;
  safe("fire", () => fireGroup.addVFXAtPlot(BATTLE_FIRE, { i: x, j: y }, { x: 0, y: 0, z: 0 }), null);
  if (fireTimer) clearTimeout(fireTimer);
  fireTimer = setTimeout(() => { fireTimer = null; safe("fire", () => fireGroup.clear(), null); }, 20000);
}

// ------------------------------------------------------- Traces of the lost
// Here and there in a named range, forest, hills or desert stands a trace of
// a people the histories forgot: a hidden fortress by the mountains, tents or
// a dead campfire in the woods, standing stones, a barrow or a nomads' camp
// in the hills, a stele in the desert, each with a name out of legend in your
// language ("the Hollow Keep", "les Pierres qui murmurent"). Only some named
// regions have one, never near a settlement, and the same ones each time the
// game loads (chosen from the map). Like a battlefield's model, it may stand
// inside borders, and is gone for good once the tile is worked or built on.
const TRACE_SHARE = 45;   // percent of named ranges, forests, hills and deserts that have one
// Independent powers live among the remnants of older peoples: a named region
// within TRACE_NEAR_INDEP tiles of one has a trace more often, and its trace
// leans towards spots 2 to TRACE_NEAR_INDEP tiles from the power's home.
const TRACE_SHARE_NEAR_INDEP = 75, TRACE_NEAR_INDEP = 5;
// Coasts are named far more often than land on maps of islands and inlets,
// so trading posts by a named sea, bay or strait are rarer: this many percent
// (and this many near an independent power).
const TRACE_SHARE_SHORE = 15, TRACE_SHARE_SHORE_NEAR_INDEP = 30;
// (Ranges once had lower odds of their own; that thinned the hidden fortresses
// to almost none, so they have the usual odds again: see tracesV 9.)
const traceShare = (kind, nearIndep) => (SHORE_TRACE.has(kind)
  ? (nearIndep ? TRACE_SHARE_SHORE_NEAR_INDEP : TRACE_SHARE_SHORE)
  : (nearIndep ? TRACE_SHARE_NEAR_INDEP : TRACE_SHARE));
const INDEPENDENT_HOMES = new Set(["IMPROVEMENT_VILLAGE", "IMPROVEMENT_ENCAMPMENT", "IMPROVEMENT_RICH"]);
// The tiles of independent powers' homes (villages and encampments), from the
// improvements on the map. Looked at only when a trace is being decided.
const conTypeOf = new Map();   // constructible type (hash) -> its ConstructibleType
function independentHomes() {
  const out = [];
  for (let i = 0; i < N; i++) {
    const ids = safe("constructibles", () => MapConstructibles.getConstructibles(xOf(i), yOf(i)), null);
    if (!ids?.length) continue;
    for (const id of ids) {
      const con = safe("constructible", () => Constructibles.getByComponentID(id), null);
      if (!con) continue;
      if (!conTypeOf.has(con.type)) conTypeOf.set(con.type, safe("con type", () => GameInfo.Constructibles.lookup(con.type)?.ConstructibleType ?? null, null));
      if (INDEPENDENT_HOMES.has(conTypeOf.get(con.type))) { out.push(i); break; }
    }
  }
  return out;
}
const TRACE_KINDS = {
  // (No hillfort, Emporium, Coastal Edifice or Shipwreck: the game has no
  // models by those names, the improvement probe found.)
  range: ["IMPROVEMENT_HIDDEN_FORTRESS", "IMPROVEMENT_MONASTERY"],
  forest: ["IMPROVEMENT_TENTS", "IMPROVEMENT_CAMPFIRE", "IMPROVEMENT_FESTIVAL_GROUNDS"],
  hills: ["IMPROVEMENT_MEGALITH", "IMPROVEMENT_CAIRN", "IMPROVEMENT_ORTOO", "IMPROVEMENT_MONASTERY"],
  desert: ["IMPROVEMENT_HAWELT", "IMPROVEMENT_CAIRN"],
  // On the shore beside it: the ruins of a trading post (the potkop's or a
  // village's model, which look the part), and from the Exploration Age a
  // company post.
  sea: ["IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE", "IMPROVEMENT_TRADING_FACTORY"],
  bay: ["IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE", "IMPROVEMENT_TRADING_FACTORY"],
  strait: ["IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE", "IMPROVEMENT_TRADING_FACTORY"],
};
// Caves: cut into the mountain itself, on a tropical mountain or a volcano in
// a named range or peak (the model sits in the mountain, its mouth showing).
const CAVE = "IMPROVEMENT_CAVE";
const CAVE_KINDS = new Set(["range", "peak"]);
const biomeTypeOf = new Map();
function tropical(t) {
  const b = safe("biome", () => GameplayMap.getBiomeType(xOf(t), yOf(t)), null);
  if (b === null || b === undefined) return false;
  if (!biomeTypeOf.has(b)) biomeTypeOf.set(b, safe("biome", () => String(GameInfo.Biomes.lookup(b)?.BiomeType ?? ""), ""));
  return /TROPIC/.test(biomeTypeOf.get(b));
}
function caveTiles(r, cityTiles) {
  return [...r.tiles].filter((t) => (volcanoTiles.includes(t) || (mountain[t] && tropical(t))) &&
    !cityTiles.some((c) => hexDist(c, t) < 2) && bareTile(xOf(t), yOf(t), true));
}
// Models of a later age: chosen only for regions named from then on (a
// monastery or a company post isn't an ancient ruin). 1 Exploration, 2 Modern.
const TRACE_FROM_AGE = { IMPROVEMENT_MONASTERY: 1, IMPROVEMENT_TRADING_FACTORY: 1 };
// Some traces try several of the game's models in turn, the first the game
// loads being used: the trading post is the economic city-states' Emporium
// (IMPROVEMENT_SOUQ, found with the improvement probe), else the caravanserai.
const MODEL_CHOICES = {
  TRADING_POST: ["IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE", "IMPROVEMENT_CARAVANSERAI"],
  IMPROVEMENT_POTKOP: ["IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE", "IMPROVEMENT_CARAVANSERAI"],
  IMPROVEMENT_VILLAGE: ["IMPROVEMENT_VILLAGE", "IMPROVEMENT_POTKOP", "IMPROVEMENT_CARAVANSERAI"],
  IMPROVEMENT_FESTIVAL_GROUNDS: ["IMPROVEMENT_FESTIVAL_GROUNDS", "IMPROVEMENT_CAMPFIRE"],
  // If the game has no model for the hillfort itself, the hidden fortress.
  IMPROVEMENT_HILLFORT: ["IMPROVEMENT_HILLFORT", "IMPROVEMENT_HIDDEN_FORTRESS"],
  IMPROVEMENT_TRADING_FACTORY: ["IMPROVEMENT_TRADING_FACTORY", "IMPROVEMENT_POTKOP", "IMPROVEMENT_VILLAGE"],
  IMPROVEMENT_MONASTERY: ["IMPROVEMENT_MONASTERY", "IMPROVEMENT_HIDDEN_FORTRESS"],
};
const modelUsed = new Map();   // choice -> the model the game loaded for it this session
const modelTries = new Map();  // model name -> { ok: loaded once, failed: tiles it failed on }
let lastUsedText = "", retryModels = false;
const SHORE_TRACE = new Set(["sea", "bay", "strait"]);
const TRACE_ROLE = { IMPROVEMENT_HIDDEN_FORTRESS: "keep", IMPROVEMENT_TENTS: "camp", IMPROVEMENT_CAMPFIRE: "fire",
  IMPROVEMENT_MEGALITH: "temple", IMPROVEMENT_CAIRN: "barrow", IMPROVEMENT_ORTOO: "riders", IMPROVEMENT_HAWELT: "stele", TRADING_POST: "post", IMPROVEMENT_CARAVANSERAI: "post", IMPROVEMENT_HILLFORT: "hillfort",
  IMPROVEMENT_POTKOP: "post", IMPROVEMENT_VILLAGE: "post", IMPROVEMENT_FESTIVAL_GROUNDS: "tree", IMPROVEMENT_CAVE: "cave",
  IMPROVEMENT_TRADING_FACTORY: "company", IMPROVEMENT_MONASTERY: "monastery" };
// Names out of legend, by language and kind of trace. {r} is the region's
// name without its article; a name that would run too long is skipped.
const TRACE_NAMES = {
  english: {
    keep: ["the Hollow Keep", "the Nameless Hold", "the Old Watch", "the Last Bastion", "the Shrouded Citadel", "Keep of {r}"],
    camp: ["the Vanished Camp", "Camp of the Forgotten", "the Silent Tents", "the Wanderers' Rest", "the Lost Tribe"],
    fire: ["the Last Fire", "the Cold Hearth", "the Ember Hearth", "Fire of the Ancients"],
    cave: ["the Cave of the Ancestors", "the Dragon's Mouth", "the Painted Cave", "the Oracle's Cave", "the Cave of {r}"],
    temple: ["the Ancient Temple", "the Temple of the Old Gods", "the Forgotten Sanctuary", "the Roofless Temple", "Temple of {r}"],
    tree: ["the Sacred Tree", "the Old Oak of the Gathering", "the Spirit Tree", "the Tree of Offerings", "the Sacred Tree of {r}"],
    stones: ["the Whispering Stones", "the Watchers", "the Old Kings' Stones", "the Sleeping Giants", "Stones of {r}"],
    barrow: ["Barrow of the Old Kings", "the Unknown Barrow", "the Grey Barrow", "Cairn of the Nameless"],
    riders: ["the Riders' Camp", "the Wind Yurts", "Camp of the Horse Lords"],
    stele: ["the Sun Stele", "the Stone of Ages", "the Forgotten Stele", "Obelisk of the Lost"],
    post: ["the Old Trading Post", "the Merchants' Landing", "the Forgotten Factory", "the Strangers' Wharf", "Landing of {r}"],
    company: ["the Old Company House", "the Abandoned Factory", "the Company's Wharf", "Company Landing", "Factory of {r}"],
    monastery: ["the Silent Abbey", "the Ruined Priory", "the Hermitage", "the Roofless Cloister", "Abbey of {r}"],
    hillfort: ["the Old Hillfort", "the Green Ramparts", "the Ring of Earth", "the Fort of the Ancients", "Hillfort of {r}"],
  },
  french: {
    keep: ["la Citadelle oubliée", "le Fort des Disparus", "la Garde perdue", "le Donjon sans nom", "le Dernier Bastion"],
    camp: ["le Camp oublié", "le Camp des Errants", "les Tentes silencieuses", "le Repos des Nomades"],
    fire: ["le Dernier Feu", "le Foyer froid", "le Feu des Anciens"],
    cave: ["la Grotte des Ancêtres", "la Gueule du Dragon", "la Grotte peinte", "la Grotte de l'Oracle", "la Grotte de {r}"],
    temple: ["le Temple ancien", "le Temple des Anciens Dieux", "le Sanctuaire oublié", "le Temple sans toit", "le Temple de {r}"],
    tree: ["l'Arbre sacré", "le Chêne des Assemblées", "l'Arbre aux Esprits", "l'Arbre aux Offrandes"],
    stones: ["les Pierres qui murmurent", "les Veilleurs", "les Pierres des Rois", "les Géants endormis"],
    barrow: ["le Tertre des Rois", "le Tertre sans nom", "le Cairn gris", "le Tumulus oublié"],
    riders: ["le Camp des Cavaliers", "les Yourtes du Vent"],
    stele: ["la Stèle du Soleil", "la Pierre des Âges", "la Stèle oubliée"],
    post: ["le Comptoir oublié", "l'Escale des Marchands", "le Vieux Comptoir", "le Quai des Étrangers"],
    company: ["le Comptoir de la Compagnie", "la Vieille Factorerie", "le Quai de la Compagnie", "le Comptoir de {r}"],
    monastery: ["l'Abbaye oubliée", "le Prieuré en ruine", "l'Ermitage", "le Cloître sans toit", "l'Abbaye de {r}"],
    hillfort: ["l'Oppidum oublié", "le Vieux Camp retranché", "les Remparts de Terre", "l'Oppidum de {r}"],
  },
  spanish: {
    keep: ["la Fortaleza Olvidada", "el Fuerte de los Perdidos", "la Atalaya Vieja", "el Último Bastión"],
    camp: ["el Campamento Olvidado", "las Tiendas Silenciosas", "el Reposo de los Errantes"],
    fire: ["el Último Fuego", "el Hogar Frío"],
    cave: ["la Cueva de los Antepasados", "la Boca del Dragón", "la Cueva Pintada", "la Cueva del Oráculo", "la Cueva de {r}"],
    temple: ["el Templo Antiguo", "el Templo de los Viejos Dioses", "el Santuario Olvidado", "el Templo de {r}"],
    tree: ["el Árbol Sagrado", "el Roble de las Reuniones", "el Árbol de los Espíritus", "el Árbol de las Ofrendas"],
    stones: ["las Piedras que Susurran", "los Vigías", "los Gigantes Dormidos"],
    barrow: ["el Túmulo de los Reyes", "el Túmulo sin Nombre"],
    riders: ["el Campamento de los Jinetes"],
    stele: ["la Estela del Sol", "la Piedra de las Edades"],
    post: ["la Factoría Olvidada", "el Desembarco de los Mercaderes", "el Viejo Puesto"],
    company: ["la Factoría de la Compañía", "el Viejo Almacén", "el Muelle de la Compañía", "la Factoría de {r}"],
    monastery: ["el Monasterio Olvidado", "el Priorato en Ruinas", "la Ermita", "el Claustro sin Techo", "la Abadía de {r}"],
    hillfort: ["el Castro Olvidado", "el Viejo Castro", "las Murallas de Tierra", "el Castro de {r}"],
  },
  german: {
    keep: ["die Vergessene Feste", "die Alte Wacht", "die Namenlose Burg", "die Letzte Bastei"],
    camp: ["das Verlassene Lager", "die Stillen Zelte", "die Rast der Wanderer"],
    fire: ["das Letzte Feuer", "der Kalte Herd"],
    cave: ["die Höhle der Ahnen", "der Drachenschlund", "die Bemalte Höhle", "die Orakelhöhle", "die Höhle von {r}"],
    temple: ["der Alte Tempel", "der Tempel der Alten Götter", "das Vergessene Heiligtum", "der Tempel von {r}"],
    tree: ["der Heilige Baum", "die Thingeiche", "der Geisterbaum", "der Opferbaum"],
    stones: ["die Flüsternden Steine", "die Wächter", "die Schlafenden Riesen"],
    barrow: ["das Hügelgrab der Könige", "das Namenlose Grab"],
    riders: ["das Reiterlager"],
    stele: ["die Sonnenstele", "der Stein der Zeitalter"],
    post: ["das Alte Kontor", "die Landestelle der Händler", "der Vergessene Handelsposten"],
    company: ["das Alte Kompaniehaus", "die Verlassene Faktorei", "die Kompaniewerft", "die Faktorei von {r}"],
    monastery: ["das Vergessene Kloster", "die Klosterruine", "die Einsiedelei", "der Dachlose Kreuzgang", "die Abtei von {r}"],
    hillfort: ["die Alte Wallburg", "der Ringwall", "die Vergessene Fliehburg", "die Wallburg von {r}"],
  },
  latin: {
    keep: ["Castellum Desertum", "Arx Oblita", "Specula Vetus"],
    camp: ["Castra Oblita", "Tabernacula Silentia"],
    fire: ["Focus Ultimus", "Ignis Antiquus"],
    cave: ["Spelunca Maiorum", "Os Draconis", "Antrum Oraculi", "Spelunca Picta"],
    temple: ["Templum Antiquum", "Fanum Desertum", "Templum Deorum Veterum"],
    tree: ["Arbor Sacra", "Lucus Sacer", "Arbor Donorum"],
    stones: ["Lapides Susurrantes", "Vigiles Lapidei", "Saxa Regum"],
    barrow: ["Tumulus Regum", "Tumulus Ignotus"],
    riders: ["Castra Equitum"],
    stele: ["Stela Solis", "Lapis Aetatum"],
    post: ["Emporium Desertum", "Statio Mercatorum"],
    company: ["Factoria Deserta", "Statio Societatis"],
    monastery: ["Coenobium Desertum", "Eremus", "Claustrum Antiquum"],
    hillfort: ["Oppidum Desertum", "Castellum Antiquum"],
  },
};
function traceHash(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
const regionCore = (name) => String(name ?? "").replace(/^(the|la|le|les|el|los|las|die|der|das)\s+/i, "").replace(/^l'/i, "");
// A region's name put into a trace's: with its article where the language
// keeps it, contracted as it should be ("Temple of the Pennines", "le Temple
// des Monts d'Arrée", "el Templo del Montseny"); otherwise without it.
function fillRegion(template, regionName, group) {
  const full = String(regionName ?? "");
  if (/\bde \{r\}/.test(template)) {
    const art = full.match(/^(les|le|la|el|los|las|l')\s*/i)?.[1]?.toLowerCase();
    const rest = art ? full.slice(full.match(/^(les|le|la|el|los|las|l')\s*/i)[0].length) : full;
    let slot;
    if (art === "les") slot = `des ${rest}`;
    else if (art === "le") slot = `du ${rest}`;
    else if (art === "el") slot = `del ${rest}`;
    else if (art) slot = `de ${art === "l'" ? "l'" : `${art} `}${rest}`;
    else slot = group === "french" && /^[aeiouhéèêàâîôûAEIOUHÉÈÊÀÂÎÔÛ]/.test(full) ? `d'${full}` : `de ${full}`;
    return template.replace("de {r}", slot);
  }
  if (/\bof \{r\}/.test(template)) return template.replace("{r}", full.replace(/^The /, "the "));
  return template.replace("{r}", regionCore(full));
}
function traceName(model, regionName, h, taken, group = civGroup(me())) {
  const lang = TRACE_NAMES[group] ?? TRACE_NAMES.english;
  const list = (lang[TRACE_ROLE[model]] ?? TRACE_NAMES.english[TRACE_ROLE[model]] ?? ["the Lost Place"])
    .map((n) => fillRegion(n, regionName, group)).filter((n) => n.length <= 32);
  for (let i = 0; i < list.length; i++) {
    const n = list[(h + i) % list.length];
    if (!taken.has(n)) return n;
  }
  return list[h % list.length];
}
// A spot for a trace: in the region (beside it, for a range), on land that's
// not a mountain, river, volcano or natural wonder,
// with nothing on it, at least three tiles from any settlement (inside
// borders or not); towards the middle of it.
function traceTile(r, h, cityTiles, homes = [], crowded = () => false) {
  const inRegion = new Set(r.tiles);
  let cands = [];
  if (r.kind === "range" || SHORE_TRACE.has(r.kind)) {
    const near = new Set();
    for (const t of r.tiles) for (const n of neighbours(t)) if (!inRegion.has(n)) near.add(n);
    cands = [...near];
  } else cands = [...r.tiles];
  const ok = (t) => {
    if (water[t] || mountain[t] || river[t] || riverTile[t] || volcanoTiles.includes(t) || crowded(t)) return false;
    const x = xOf(t), y = yOf(t);
    if (cityTiles.some((c) => hexDist(c, t) < 3)) return false;
    return bareTile(x, y);   // no resource, improvement or anything else on it
  };
  cands = cands.filter(ok);
  if (!cands.length) return null;
  // Most hemmed in by the region first (for a range, by its mountains), hills first beside a range.
  const nearHome = (t) => homes.some((m) => { const d = hexDist(m, t); return d >= 2 && d <= TRACE_NEAR_INDEP; });
  const score = (t) => neighbours(t).filter((n) => inRegion.has(n)).length + (r.kind === "range" && hills[t] ? 3 : 0) + (nearHome(t) ? 4 : 0);
  const best = Math.max(...cands.map(score));
  const top = cands.filter((t) => score(t) >= best - 1);
  return top[h % top.length];
}
// Each update: erase the traces whose tiles have been worked or built on, and choose
// traces for regions newly named. True if anything changed.
let homesLogged = false;
// The language a region's trace is named in: that of the region's name (saved
// with names given from this version), else whoever's land it is now.
function traceLang(r, t) {
  const saved = state.names[r.key]?.lang;
  if (saved) return saved;
  const local = civGroup(localNamer(regionSeen(r).seen, t));
  // Named before regions remembered their language: if the chronicle recorded
  // the name as another civ's, it's that of the nearest other civ.
  const name = state.names[r.key]?.name;
  const foreign = safe("chronicle", () => (globalThis.tgChronicle?.state?.entries ?? []).some((e) => e.type === "named" && e.name === name && e.foreign), false);
  if (foreign && local === civGroup()) {
    const other = settlementsNear(t).find((c) => !c.mine && langOf(c.pid));
    if (other) return langOf(other.pid);
  }
  return local;
}
function updateTraces() {
  if (!SETTINGS.traces || !N) return false;
  state.traces ??= {};
  let changed = false;
  if ((state.tracesV ?? 1) < 2) {
    // Earlier, borders erased a trace; now only working or building on the
    // tile does, so those erased by borders come back if their tile is bare.
    for (const tr of Object.values(state.traces)) {
      if (tr?.gone && !tr.none && !tr.built && Number.isFinite(tr.t) && bareTile(xOf(tr.t), yOf(tr.t))) { tr.gone = false; changed = true; }
    }
    state.tracesV = 2;
    changed = true;
  }
  if (state.tracesV < 3) {
    // The last version took every tile inside borders for built on (it asked
    // which settlement a tile belongs to), so traces your borders reached were
    // erased: those whose tiles are still bare come back.
    for (const tr of Object.values(state.traces)) {
      if (tr?.gone && !tr.none && Number.isFinite(tr.t) && bareTile(xOf(tr.t), yOf(tr.t))) { tr.gone = false; tr.built = false; }
    }
    state.tracesV = 3;
    changed = true;
  }
  if (state.tracesV < 5) {
    // Traces used to be named in your language even in another civ's lands
    // ("las Tiendas Silenciosas" in Sherwood Forest): put them in the local one.
    const mine = civGroup(me());
    const taken0 = new Set(Object.values(state.traces).map((tr) => tr?.name).filter(Boolean));
    for (const [rk, tr] of Object.entries(state.traces)) {
      // (Version 4 did this but could take another civ's land for yours.)
      if (!tr || tr.none || !tr.name || !Number.isFinite(tr.t)) continue;
      const r = regions.find((x) => x.key === rk);
      if (!r || !state.names[rk]) continue;
      const group = traceLang(r, tr.t);
      tr.lang = group;
      const role = TRACE_ROLE[tr.m];
      const ownList = (TRACE_NAMES[mine] ?? TRACE_NAMES.english)[role] ?? [];
      const wasMine = ownList.some((n) => n.replace("{r}", regionCore(state.names[rk].name)) === tr.name || fillRegion(n, state.names[rk].name, mine) === tr.name);
      const label = state.names[`trace:${rk}`];
      if (group === mine || !wasMine || label?.userNamed) continue;
      const name = traceName(tr.m, state.names[rk].name, traceHash(`${storageKey() ?? ""}|${rk}`) >>> 3, taken0, group);
      if (name === tr.name) continue;
      taken0.add(name);
      relabel(tr.name, name);
      if (label) label.name = name;
      tr.name = name;
    }
    state.tracesV = 5;
    changed = true;
  }
  if (state.tracesV < 6) {
    // Coastal posts were as common as land traces: those not yet come across
    // are drawn again at the coasts' own odds (ones you've seen stay).
    let homes6 = null, dropped = 0;
    for (const [rk, tr] of Object.entries(state.traces)) {
      if (!tr || tr.none || tr.gone || tr.seen) continue;
      const r = regions.find((x) => x.key === rk);
      if (!r || !SHORE_TRACE.has(r.kind)) continue;
      homes6 ??= safe("independents", independentHomes, []);
      const near = homes6.some((m) => { for (const t of r.tiles) if (hexDist(m, t) <= TRACE_NEAR_INDEP) return true; return false; });
      const h = traceHash(`${String(storageKey() ?? "")}|${rk}`);
      if (h % 100 < traceShare(r.kind, near)) continue;
      state.traces[rk] = { gone: true, none: true };
      delete state.names[`trace:${rk}`];
      dropped++;
    }
    if (dropped) log(`Traces: ${dropped} coastal trading post${dropped === 1 ? "" : "s"} not yet found thinned to the coasts' odds`);
    state.tracesV = 6;
    changed = true;
  }
  if (state.tracesV < 7) {
    // The Emporium has no model, so coastal posts all showed caravanserais:
    // they take the potkop's or a village's (names unchanged). And megaliths
    // are ancient temples now: renamed (the chronicle following quietly),
    // unless you named one yourself.
    const seed7 = String(storageKey() ?? ""), mine = civGroup(me());
    const taken7 = new Set(Object.values(state.traces).map((tr) => tr?.name).filter(Boolean));
    for (const [rk, tr] of Object.entries(state.traces)) {
      if (!tr || tr.none || !tr.m) continue;
      const h = traceHash(`${seed7}|${rk}`);
      if (tr.m === "TRADING_POST" || (tr.m === "IMPROVEMENT_CARAVANSERAI" && SHORE_TRACE.has(regions.find((x) => x.key === rk)?.kind))) {
        tr.m = h & 1 ? "IMPROVEMENT_VILLAGE" : "IMPROVEMENT_POTKOP";
      } else if (tr.m === "IMPROVEMENT_MEGALITH" && tr.name && state.names[rk]) {
        const label = state.names[`trace:${rk}`];
        if (label?.userNamed) continue;
        const name = traceName(tr.m, state.names[rk].name, h >>> 3, taken7, tr.lang ?? mine);
        if (name === tr.name) continue;
        taken7.add(name);
        if (label) { relabel(tr.name, name); label.name = name; }
        tr.name = name;
      }
    }
    state.tracesV = 7;
    changed = true;
  }
  if (state.tracesV < 8) {
    // Hidden fortresses stood in too many ranges: those not yet come across
    // are drawn again at the ranges' own odds (ones you've seen stay, as the
    // chronicle tells of them; caves and monasteries are left be).
    let homes8 = null, cities8 = null, dropped = 0;
    const seed8 = String(storageKey() ?? "");
    for (const [rk, tr] of Object.entries(state.traces)) {
      if (!tr || tr.none || tr.gone || tr.seen || tr.m !== "IMPROVEMENT_HIDDEN_FORTRESS") continue;
      const r = regions.find((x) => x.key === rk);
      if (!r || r.kind !== "range") continue;
      homes8 ??= safe("independents", independentHomes, []);
      cities8 ??= safe("cities", () => Players.getAlive().flatMap((p) => p.Cities.getCities().map((c) => c.location.y * W + c.location.x)), []);
      const near = homes8.some((m) => { for (const t of r.tiles) if (hexDist(m, t) <= TRACE_NEAR_INDEP) return true; return false; });
      const caveOk = safe("caves", () => caveTiles(r, cities8), []).length > 0;
      if (traceHash(`${seed8}|${rk}`) % 100 < traceShare(r.kind, near, caveOk)) continue;
      state.traces[rk] = { gone: true, none: true };
      delete state.names[`trace:${rk}`];
      dropped++;
    }
    if (dropped) log(`Traces: ${dropped} hidden fortress${dropped === 1 ? "" : "es"} not yet found thinned to the ranges' odds`);
    state.tracesV = 8;
    changed = true;
  }
  if (state.tracesV < 9) {
    // Undoing tracesV 8: ranges that were left without a trace are drawn again
    // at the usual odds (those that lose the draw again stay empty; in the
    // Exploration Age a range may now get a monastery instead of a fortress).
    let redrawn = 0;
    for (const r of regions) {
      if (r.kind !== "range") continue;
      const tr = state.traces[r.key];
      if (!tr || !tr.none || tr.name || tr.seen) continue;
      delete state.traces[r.key];
      redrawn++;
    }
    if (redrawn) log(`Traces: ${redrawn} mountain range${redrawn === 1 ? "" : "s"} without a trace drawn again at the usual odds`);
    state.tracesV = 9;
    changed = true;
  }
  const hidden = typeof RevealedStates !== "undefined" ? RevealedStates.HIDDEN : 0;
  // Two traces may not stand on one tile or side by side (two regions can share
  // the land beside a range, and each chose its own spot): the one seen first
  // keeps its place, the other is chosen again elsewhere in its region.
  const live = (tr) => tr && !tr.none && !tr.gone && Number.isFinite(tr.t);
  const claimed = [];
  const order = Object.entries(state.traces).filter(([, tr]) => live(tr))
    .sort(([ka, a], [kb, b]) => (!!b.seen - !!a.seen) || ka.localeCompare(kb));
  for (const [rk, tr] of order) {
    if (claimed.some((c) => c === tr.t || hexDist(c, tr.t) <= 1)) {
      log(`${tr.name} stood beside another trace; it moves`);
      delete state.traces[rk];
      delete state.names[`trace:${rk}`];
      changed = true;
      continue;
    }
    claimed.push(tr.t);
  }
  const crowded = (t) => claimed.some((c) => c === t || hexDist(c, t) <= 1);
  const taken = new Set(Object.values(state.traces).map((tr) => tr?.name).filter(Boolean));
  const seed = String(storageKey() ?? "");
  let cityTiles = null, homes = null;
  for (const r of regions) {
    const models = TRACE_KINDS[r.kind] ?? (CAVE_KINDS.has(r.kind) ? [] : null);
    if (!models || state.traces[r.key] || !state.names[r.key]) continue;   // only named regions, decided once
    const h = traceHash(`${seed}|${r.key}`);
    changed = true;
    if (homes === null) {
      homes = safe("independents", independentHomes, []);
      if (!homesLogged) { homesLogged = true; log(`Traces: ${homes.length} independent power${homes.length === 1 ? "" : "s"} on the map`); }
    }
    const near = homes.filter((m) => { for (const t of r.tiles) if (hexDist(m, t) <= TRACE_NEAR_INDEP) return true; return false; });
    cityTiles ??= safe("cities", () => Players.getAlive().flatMap((p) => p.Cities.getCities().map((c) => c.location.y * W + c.location.x)), []);
    // A cave where the region has a tropical mountain or a volcano to cut it into.
    const caves = CAVE_KINDS.has(r.kind) ? safe("caves", () => caveTiles(r, cityTiles).filter((t) => !crowded(t)), []) : [];
    if (h % 100 >= traceShare(r.kind, near.length > 0)) { state.traces[r.key] = { gone: true, none: true }; continue; }
    const ofAge = [...models.filter((m) => (TRACE_FROM_AGE[m] ?? 0) <= ageRank()), ...(caves.length ? [CAVE] : [])];
    if (!ofAge.length) { state.traces[r.key] = { gone: true, none: true }; continue; }
    const model = ofAge[(h >>> 13) % ofAge.length];
    const t = model === CAVE ? caves[(h >>> 7) % caves.length] : traceTile(r, h >>> 7, cityTiles, near, crowded);
    if (t === null || t === undefined) { state.traces[r.key] = { gone: true, none: true }; continue; }
    // In the language of the region's own name (another civ's, in its lands).
    const group = traceLang(r, t);
    const name = traceName(model, state.names[r.key].name, h >>> 3, taken, group);
    taken.add(name);
    state.traces[r.key] = { t, m: model, name, region: state.names[r.key].name, lang: group };
    claimed.push(t);
    log(`A trace of the lost in ${state.names[r.key].name}: ${name} (${model})`);
  }
  for (const [rk, tr] of Object.entries(state.traces)) {
    if (!tr || tr.gone) continue;
    const x = xOf(tr.t), y = yOf(tr.t), key = `trace:${rk}`;
    // Gone once the tile is worked or built on: an improvement, a district or a settlement.
    const district = safe("district", () => MapCities.getDistrict(x, y), null);
    const built = (district !== null && district !== undefined && district?.id !== -1) ||
      safe("constructibles", () => MapConstructibles.getConstructibles(x, y)?.length ?? 0, 0) > 0;
    if (built) {
      tr.gone = true; tr.built = true;
      delete state.names[key];
      changed = true;
      log(`${tr.name} is gone: the land has been worked or built on`);
      if (tr.seen) tellChronicle({ type: "trace", event: "lost", name: tr.name, role: TRACE_ROLE[tr.m] });
      continue;
    }
    // Chosen on a tile with a resource or a natural wonder (earlier versions
    // didn't look): chosen again, somewhere bare in the same region, next time.
    if (!bareTile(x, y, tr.m === CAVE)) {
      delete state.traces[rk];
      delete state.names[key];
      changed = true;
      log(`${tr.name} stood on a tile with something on it; it moves`);
      continue;
    }
    // Its name goes on the map once you've seen the spot (and comes back if
    // something took it off, such as loading an earlier save).
    if (!state.names[key] && safe("revealed", () => GameplayMap.getRevealedState(me(), x, y), hidden) !== hidden) {
      state.names[key] = { name: tr.name, kind: "trace", x, y, angle: 0, date: null, role: TRACE_ROLE[tr.m] };
      changed = true;
      // The first sight of it goes in the chronicle and the notices.
      if (!tr.seen) {
        tr.seen = true;
        tellChronicle({ type: "trace", event: "seen", name: tr.name, role: TRACE_ROLE[tr.m], region: tr.region ?? state.names[rk]?.name ?? null });
      }
    } else if (state.names[key] && !tr.seen) {
      tr.seen = true;   // seen before the chronicle was told of traces: not news now
      state.names[key].role ??= TRACE_ROLE[tr.m];
      changed = true;
    }
  }
  return changed;
}

function zoomTick() {
  if (!ready) return;
  if (SETTINGS.zoomFade !== "off" && SETTINGS.showLabels && !atlas && shown.size) {
    const z = safe("zoom", measureZoom, null);
    if (z) { zoomNow = z; noteZoom(z); }
  }
  applyFade(false);
}

// A tile, once discovered, stays discovered. So for each region remember which
// of its tiles have been seen and only ask the game about the rest; a region
// that hasn't grown since last time costs nothing.
function regionSeen(r) {
  if (!r.unseen) {
    r.flags = new Uint8Array(r.tiles.length);
    r.unseen = Array.from({ length: r.tiles.length }, (_, i) => i);
    r.seenList = null;
  }
  let grew = false;
  if (r.unseen.length) {
    const still = [];
    for (const i of r.unseen) {
      const t = r.tiles[i];
      if (revealed(xOf(t), yOf(t))) { r.flags[i] = 1; grew = true; } else still.push(i);
    }
    r.unseen = still;
  }
  if (grew || !r.seenList) {
    const list = [];
    for (let i = 0; i < r.tiles.length; i++) if (r.flags[i]) list.push(r.tiles[i]);
    r.seenList = list;
  }
  return { seen: r.seenList, grew };
}

function updateRegions() {
  let changed = false;
  for (const r of regions) {
    const { seen, grew } = regionSeen(r);
    const named = state.names[r.key];
    if (!named) {
      if (r.kind === "peak" && wonderTile.length && Array.prototype.some.call(r.tiles, (t) => wonderTile[t])) continue;   // the wonder's own label names it
      const need = Math.max(Math.min(2, r.tiles.length), Math.min(Math.ceil(r.tiles.length * SETTINGS.revealShare), SETTINGS.revealCap));
      if (seen.length < need) continue;
      if (r.kind === "island" && !settledOn(r)) continue;   // islands are named once someone lives there
      if (r.kind === "pass" && !SETTINGS.passes) continue;
      if (r.kind === "isthmus" && !SETTINGS.isthmuses) continue;
      const at = placement(seen);
      const tile = at.y * W + at.x;
      const namer = r.kind === "continent" ? me() : localNamer(seen, tile);
      // Straits and capes in the namer's Distant Lands take colonial names.
      const colonial = (r.kind === "strait" || r.kind === "cape") && inDistantLands(namer, tile);
      const dirs = allowedDirections(r.tiles, namer);
      const cont = r.kind === "continent" ? continentName(r) : null;
      const name = r.kind === "continent" ? cont?.name ?? null : makeName(r.kind, tile, civGroup(namer), undefined, namer, colonial, dirs);
      if (!name) continue;   // no free settlement nearby yet
      state.names[r.key] = { name, kind: r.kind, ...at, spots: spotsFor(r.kind, seen), date: dateNow(), lang: r.kind === "continent" ? civGroup() : civGroup(namer),
        ...(cont?.colonialOf !== undefined ? { colonialOf: cont.colonialOf } : {}) };
      // Named in another civ's language: not something your people named, so
      // the chronicle shows it on its map but doesn't claim it in the history.
      tellChronicle({ type: "named", kind: r.kind, name, foreign: namer !== me() });
      log(`Named ${r.kind}: ${name}`);
      changed = true;
    } else if (seen.length && (grew || !r.placed)) {
      // Keep the label centred on what's been discovered so far (it only moves
      // when more has been discovered).
      r.placed = true;
      const at = placement(seen);
      const spots = spotsFor(r.kind, seen);
      if (at.x !== named.x || at.y !== named.y || at.angle !== named.angle ||
          JSON.stringify(spots) !== JSON.stringify(named.spots ?? null)) {
        Object.assign(named, at, { spots });
        changed = true;
      }
    }
  }
  return changed;
}

// ------------------------------------------------------------------ Roads
// A road is named between two of your settlements when the game reports both
// as connected to your capital by land, and they are more than 4 tiles apart.
// Each settlement is linked to its nearest connected neighbour that lies
// closer to the capital, giving a network of roads radiating outwards.
let roadWarned = false;
// A road to a settlement that's been razed outlives it, as "the Old Road to
// Barcelona": for the rest of that age as it was, faded through the next, and
// then gone. Only the label is renamed (unless you named it): the chronicle
// keeps the name it had in its day.
const OLD_ROAD = {
  english: "the Old Road to {town}", french: "l'Ancienne Route de {town}", spanish: "el Camino Viejo a {town}",
  german: "die Alte Straße nach {town}", latin: "Via Vetus ad {town}",
};
function oldRoads(t, town) {
  for (const [key, e] of Object.entries(state.names)) {
    if (e?.kind !== "road" || e.old) continue;
    const ends = [e.ay * W + e.ax, e.by * W + e.bx];
    if (!ends.includes(t)) continue;
    e.old = { age: ageRank(), k: tickNow(), was: e.name };
    if (e.userNamed) continue;
    const name = (OLD_ROAD[civGroup()] ?? OLD_ROAD.english).replace("{town}", town);
    e.name = name;
    log(`Old road: ${e.old.was} is now ${name}`);
  }
}
// Old roads: faded in the age after, gone after that.
const oldRoadGone = (e) => !!e.old && ageRank() >= e.old.age + 2;
const oldRoadFaded = (e) => !!e.old && ageRank() === e.old.age + 1;

function updateRoads() {
  const player = Players.get(me());
  const cities = safe("cities", () => player.Cities.getCities(), []);
  const capital = cities.find((c) => c.isCapital);
  if (!capital) return false;
  const idx = (c) => c.location.y * W + c.location.x;
  const connected = cities.filter((c) => {
    if (c.isCapital) return true;
    // VERIFY: connection check (documented as city.Trade.isConnectedToOwnersCapitalByLand).
    const fn = c.Trade?.isConnectedToOwnersCapitalByLand;
    if (typeof fn !== "function") {
      if (!roadWarned) { roadWarned = true; log("No road-connection call found; roads won't be named"); }
      return false;
    }
    return !!safe("connected", () => fn.call(c.Trade), false);
  });
  const capIdx = idx(capital);
  let changed = false;
  for (const c of connected) {
    if (c.isCapital) continue;
    const ci = idx(c), toCap = hexDist(ci, capIdx);
    // One road per settlement: the link it had when first connected. Later
    // towns founded in between don't re-route or re-name it.
    if ((state.roadTo ??= []).includes(ci)) continue;
    const parent = connected
      .filter((o) => o !== c && hexDist(idx(o), capIdx) < toCap)
      .sort((a, b) => hexDist(ci, idx(a)) - hexDist(ci, idx(b)))[0];
    if (!parent) continue;
    const pi = idx(parent), length = hexDist(ci, pi);
    if (length < SETTINGS.minRoadLength) continue;
    const key = `road:${Math.min(ci, pi)}-${Math.max(ci, pi)}`;
    if (state.names[key]) { state.roadTo.push(ci); continue; }
    const dest = compose(c.name), origin = compose(parent.name);
    const groupName = civGroup();
    // On different landmasses the link runs over water: a sea route, not a road.
    const sea = landmassOf(ci) !== landmassOf(pi);
    let name = makeName(sea ? "searoute" : "road", ci, groupName, [placeWord(dest), placeWord(origin)]);
    // Midpoint and direction of the road, for its label.
    let dx = xOf(ci) - xOf(pi);
    if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
    const mx = (xOf(pi) + Math.round(dx / 2) + W) % W, my = Math.round((yOf(ci) + yOf(pi)) / 2);
    const angle = tiltFrom(Math.atan2((yOf(ci) - yOf(pi)) * 0.866, dx + 0.5 * ((yOf(ci) & 1) - (yOf(pi) & 1))));
    state.names[key] = { name, kind: sea ? "searoute" : "road", x: mx, y: my, angle, from: origin, to: dest, date: dateNow(),
      ax: xOf(pi), ay: yOf(pi), bx: xOf(ci), by: yOf(ci) };
    state.roadTo.push(ci);
    tellChronicle({ type: "road", name, from: origin, to: dest, length, ...(sea ? { sea: true } : {}) });
    log(`Named road: ${name} (${origin} to ${dest}, ${length} tiles)`);
    changed = true;
  }
  return changed;
}

// The road tiles between two settlements, as a list of tile indexes from one
// to the other, or null if the game doesn't say where roads are. Searching
// only through road tiles keeps the label on the road itself rather than on
// the straight line between the towns.
let routeWarned = false;
function isRoad(t) {
  // VERIFY: route type on a tile (-1 when there's none).
  if (typeof GameplayMap.getRouteType !== "function") {
    if (!routeWarned) { routeWarned = true; log("No road-tile call found; road labels go midway between towns"); }
    return false;
  }
  const r = safe("route", () => GameplayMap.getRouteType(xOf(t), yOf(t)), -1);
  if (r === null || r === undefined || r === -1 || r === false) return false;
  const row = safe("route", () => GameInfo.Routes?.lookup?.(r), undefined);
  return row === undefined ? true : !!row;
}
function roadPath(a, b) {
  if (a === b || typeof GameplayMap.getRouteType !== "function") { isRoad(a); return null; }
  const limit = hexDist(a, b) * 3 + 6;
  const near = (t) => hexDist(t, a) <= 1 || hexDist(t, b) <= 1;   // town centres and their districts
  const from = new Map([[a, -1]]);
  let frontier = [a];
  for (let step = 0; step < limit && frontier.length; step++) {
    const next = [];
    for (const t of frontier) {
      for (const n of neighbours(t)) {
        if (from.has(n)) continue;
        if (n !== b && !near(n) && !isRoad(n)) continue;
        from.set(n, t);
        if (n === b) {
          const path = [b];
          for (let c = t; c !== -1; c = from.get(c)) path.push(c);
          return path.reverse();
        }
        next.push(n);
      }
    }
    frontier = next;
  }
  return null;
}
const routes = new Map();   // road key -> path, refreshed each update
// Label spot along a path: tile at fraction f, angled along its stretch.
function spotOnPath(path, f) {
  const i = Math.max(0, Math.min(path.length - 1, Math.round((path.length - 1) * f)));
  const p = path[Math.max(0, i - 2)], q = path[Math.min(path.length - 1, i + 2)];
  let dx = xOf(q) - xOf(p);
  if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
  const angle = tiltFrom(Math.atan2((yOf(q) - yOf(p)) * 0.866, dx + 0.5 * ((yOf(q) & 1) - (yOf(p) & 1))));
  return { x: xOf(path[i]), y: yOf(path[i]), angle };
}
const railRoute = new Map();   // route type -> whether it's a railway
function isRail(t) {
  const r = safe("route", () => GameplayMap.getRouteType(xOf(t), yOf(t)), -1);
  if (r === null || r === undefined || r === -1 || r === false) return false;
  if (!railRoute.has(r)) railRoute.set(r, /RAIL/i.test(String(safe("route", () => GameInfo.Routes?.lookup?.(r)?.RouteType, "") ?? "")));
  return railRoute.get(r);
}
// Named roads that have been laid with rails become railways (see RAIL_FORMS).
// The road keeps its name in the chronicle; the label shows the railway's.
function updateRailways() {
  if (!SETTINGS.railways || ageType() !== "AGE_MODERN" || typeof GameplayMap.getRouteType !== "function") return false;
  const cap = safe("capital", () => Players.get(me())?.Cities?.getCapital?.(), null);
  let changed = false;
  for (const [key, e] of Object.entries(state.names)) {
    if (e.kind !== "road" || e.rail || e.userNamed || oldRoadGone(e)) continue;
    const path = routes.get(key);
    if (!path || path.length < 3) continue;
    const ends = [path[0], path[path.length - 1]];
    const inner = path.filter((t) => !ends.some((x) => hexDist(t, x) <= 1));
    const run = inner.length ? inner : path;
    if (run.filter(isRail).length < run.length * SETTINGS.railShare) continue;
    const group = civGroup();
    const a = placeWord(e.from ?? ""), b = placeWord(e.to ?? "");
    let name = null;
    // A trunk line: from the capital, the first in its direction.
    if (cap?.location && e.ax === cap.location.x && e.ay === cap.location.y && RAIL_TRUNK[group]) {
      let dx = (e.bx ?? 0) - e.ax;
      if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
      const dy = ((e.by ?? 0) - e.ay) * 0.866;
      const dir = Math.abs(dy) > Math.abs(dx) ? ((dy > 0) === !!SETTINGS.rowsRunNorth ? "north" : "south") : (dx > 0 ? "east" : "west");
      const trunk = RAIL_TRUNK[group][dir];
      if (trunk && free(trunk)) name = trunk;
    }
    if (!name) {
      const form = civType() === "CIVILIZATION_AMERICA" ? RAIL_FORMS.american : (RAIL_FORMS[group] ?? RAIL_FORMS.english);
      const base = form.replace("{a}", a).replace("{b}", group === "german" ? b.replace(/e$/, "") : b);
      name = free(base) ? base : ["II", "III", "IV"].map((r) => `${base} ${r}`).find(free) ?? null;
    }
    if (!name) continue;
    claim(name);
    Object.assign(e, { rail: name, railDate: dateNow(), styled: name, styledK: tickNow() });
    tellChronicle({ type: "road", rail: true, name, road: e.name, from: e.from, to: e.to });
    log(`Railway: ${e.name} -> ${name}`);
    changed = true;
  }
  return changed;
}

// A named isthmus becomes a canal once a settlement (anyone's, that you can
// see) stands on or beside it touching both seas: the game lets ships through
// a settlement, so the two seas are joined there. The canal is named by the
// settlement's civ; the label shows the canal, and the chronicle keeps the
// isthmus under its own name and records the opening.
function waterNameNear(tiles) {
  for (const t of tiles) for (const r of regionsAt(t)) {
    const e = state.names[r.key];
    if (e && ["sea", "ocean", "bay", "strait", "lake"].includes(r.kind)) return e.name;
  }
  return null;
}
function canalName(pid, town) {
  const real = REAL_CANALS[CIV_REAL[civType(pid)]]?.find(free);
  if (real) return real;
  const p = placeWord(town);
  const form = CANAL_FORMS[civGroup(pid)] ?? CANAL_FORMS.english;
  const base = form.replace("{place}", form.startsWith("{place}er") ? p.replace(/e$/, "") : p).replace("{latinAdj}", latinAdj(p));
  return free(base) ? base : ["II", "III", "IV"].map((r) => `${base} ${r}`).find(free) ?? null;
}
function updateCanals() {
  if (!SETTINGS.isthmuses) return false;
  let towns = null;
  let changed = false;
  // The first time a game is seen with canals, ones already there are shown
  // without being reported as news.
  const quiet = !state.canalsSeen;
  if (quiet) { state.canalsSeen = true; changed = true; }
  for (const r of regions) {
    if (r.kind !== "isthmus") continue;
    const e = state.names[r.key];
    if (!e || e.canal || e.userNamed) continue;
    towns ??= safe("players", () => Players.getAlive(), []).flatMap((p) => safe("cities", () => p.Cities.getCities(), [])
      .map((c) => ({ t: c.location.y * W + c.location.x, pid: p.id, name: shownName(compose(c.name)), x: c.location.x, y: c.location.y })));
    r.near ??= new Set([...r.tiles, ...Array.from(r.tiles).flatMap((t) => neighbours(t))]);
    const town = towns.find((c) => r.near.has(c.t) && !water[c.t] && revealed(c.x, c.y)
      && neighbours(c.t).some((n) => r.nearA.has(n)) && neighbours(c.t).some((n) => r.nearB.has(n)));
    if (!town) continue;
    const name = canalName(town.pid, town.name);
    if (!name) continue;
    claim(name);
    Object.assign(e, { canal: name, canalCity: town.name, canalDate: dateNow(), styled: name, styledK: tickNow() });
    const a = waterNameNear(r.nearA), b = waterNameNear(r.nearB);
    if (quiet) { e.canalDate = null; log(`Canal (already there): ${e.name} -> ${name} (${town.name})`); }
    else {
      tellChronicle({ type: "canal", name, isthmus: e.name, city: town.name, a, b, ...(town.pid !== me() ? { foreign: true } : {}) });
      log(`Canal: ${e.name} -> ${name} (${town.name})`);
    }
    changed = true;
  }
  return changed;
}

// Roads named before sea routes existed that actually cross water between
// landmasses become sea routes (once, at load).
function fixSeaRoads() {
  let changed = false;
  for (const e of Object.values(state.names)) {
    if (e.kind !== "road") continue;
    const ends = roadEnds(e);
    if (e.userNamed) { if (ends && landmassOf(ends[1] * W + ends[0]) !== landmassOf(ends[3] * W + ends[2])) e.kind = "searoute"; continue; }
    if (!ends || landmassOf(ends[1] * W + ends[0]) === landmassOf(ends[3] * W + ends[2])) continue;
    const name = makeName("searoute", ends[3] * W + ends[2], civGroup(), [placeWord(e.to), placeWord(e.from)]);
    state.used = state.used.filter((u) => u !== e.name);
    log(`Road across water renamed: ${e.name} -> ${name}`);
    Object.assign(e, { name, kind: "searoute" });
    changed = true;
  }
  return changed;
}

// Names given before directions were checked that point the wrong way
// ("the Southern Ocean" in the far north) are renamed, once, at load.
function fixDirections() {
  // First free every misdirected name, so two can swap ("Northern" and
  // "Southern" given the wrong way round), then rename them.
  const wrong = [];
  for (const r of regions) {
    const e = state.names[r.key];
    if (!e || e.userNamed || r.kind === "continent" || !directionsIn(e.name).length) continue;
    const tile = e.y * W + e.x;
    const namer = localNamer(Array.from(r.tiles), tile);
    const dirs = allowedDirections(r.tiles, namer);
    if (fitsDirections(e.name, dirs)) continue;
    wrong.push({ r, e, tile, namer, dirs, old: e.name });
  }
  for (const w of wrong) state.used = state.used.filter((u) => u !== w.old);
  for (const w of wrong) {
    const name = makeName(w.r.kind, w.tile, civGroup(w.namer), undefined, w.namer, false, w.dirs);
    if (!name) { state.used.push(w.old); continue; }
    w.e.name = name;
    log(`Renamed to fit its direction: ${w.old} -> ${name}`);
  }
  return wrong.length > 0;
}

function updateRoutes() {
  let changed = false;
  for (const [key, e] of Object.entries(state.names)) {
    if (e.kind !== "road") continue;
    const ends = roadEnds(e);
    const path = ends ? roadPath(ends[1] * W + ends[0], ends[3] * W + ends[2]) : null;
    if (!path || path.length < 3) { routes.delete(key); continue; }
    routes.set(key, path);
    const sp = spotOnPath(path, 0.5);
    if (sp.x !== e.x || sp.y !== e.y || sp.angle !== e.angle) { Object.assign(e, sp); changed = true; }
  }
  return changed;
}

// ----------------------------------------------------------- Trade routes
// Trade routes your merchants run are named for the goods at the far end, as
// the Silk Road and the Amber Road were: "the Silk Road", "the Incense Route",
// "the Spice Run" by sea; where there are no goods to name it after, for the
// far settlement ("the Athenai Trade"). Labelled faintly midway while the
// route runs, and recorded in the chronicle when it opens.
const TRADE_FORMS = { land: ["the {g} Road", "the {g} Route", "the {g} Way"], sea: ["the {g} Run", "the {g} Lane"] };
let tradeProbed = false, tradeFieldsLogged = false;
function tradeList() {
  // VERIFY: where the game lists trade routes. Tries likely calls on the
  // player and on each settlement, and logs what's there the first time.
  const fns = ["getTradeRoutes", "getRoutes", "getOutgoingRoutes", "getAllRoutes", "getOutgoingTradeRoutes"];
  const player = Players.get(me());
  const call = (obj) => {
    for (const fn of fns) {
      if (typeof obj?.[fn] !== "function") continue;
      const v = safe("trade", () => obj[fn](), null);
      if (Array.isArray(v)) return v;
    }
    return null;
  };
  if (!tradeProbed) {
    tradeProbed = true;
    safe("trade probe", () => log("Trade calls on the player:", Object.getOwnPropertyNames(Object.getPrototypeOf(player?.Trade ?? {})).join(", ") || "(none)"), null);
  }
  const all = call(player?.Trade);
  if (all) return all;
  const out = [];
  for (const c of safe("cities", () => player.Cities.getCities(), [])) {
    const v = call(c.Trade);
    if (v) out.push(...v.map((r) => (r && typeof r === "object" ? { _from: c, ...r } : r)));
  }
  return out;
}
function cityFrom(v) {
  if (!v) return null;
  if (v.location) return v;
  const c = safe("city", () => Cities.get(v), null);
  return c?.location ? c : null;
}
function tradeRoutes() {
  const routes = [];
  for (const r of tradeList()) {
    if (!r || typeof r !== "object") continue;
    if (!tradeFieldsLogged) { tradeFieldsLogged = true; log("A trade route's fields:", Object.keys(r).join(", ")); }
    const a = cityFrom(r.originCity ?? r.origin ?? r.fromCity ?? r.from ?? r.originCityId ?? r.sourceCity ?? r.source ?? r._from);
    const b = cityFrom(r.destinationCity ?? r.destination ?? r.toCity ?? r.to ?? r.destinationCityId ?? r.targetCity ?? r.target);
    if (a && b && a !== b) routes.push({ a, b });
  }
  return routes;
}
function goodsNear(t) {
  const counts = new Map();
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = (xOf(t) + dx + W) % W, y = yOf(t) + dy;
    if (y < 0 || y >= H) continue;
    const r = safe("resource", () => GameplayMap.getResourceType(x, y), -1);
    if (r === -1 || r === null || r === undefined) continue;
    const name = safe("resource", () => compose(GameInfo.Resources.lookup(r)?.Name ?? ""), "");
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((p, q) => q[1] - p[1]).map(([n]) => n);
}
function updateTrade() {
  const routes = tradeRoutes();
  let changed = false;
  const live = new Set();
  for (const { a, b } of routes) {
    const ai = a.location.y * W + a.location.x, bi = b.location.y * W + b.location.x;
    const key = `trade:${Math.min(ai, bi)}-${Math.max(ai, bi)}`;
    live.add(key);
    const e = state.names[key];
    if (e) {
      if (!e.active) { e.active = true; e.runK = tickNow(); changed = true; }
      else if (!Number.isFinite(e.runK)) { e.runK = tickNow(); changed = true; }   // running since before this was kept
      continue;
    }
    // Your end and the far end.
    const [home, far] = a.owner === me() || Players.get(me())?.Cities?.getCities?.().includes?.(a) ? [a, b] : [b, a];
    const hi = home.location.y * W + home.location.x, fi = far.location.y * W + far.location.x;
    const sea = landmassOf(hi) !== landmassOf(fi);
    const farName = compose(far.name), homeName = compose(home.name);
    let name = null;
    for (const g of goodsNear(fi)) {
      const forms = TRADE_FORMS[sea ? "sea" : "land"];
      const pick = forms[(hi + fi) % forms.length];
      const n = pick.replace("{g}", g);
      if (free(n)) { name = claim(n); break; }
    }
    if (!name) { const n = `the ${placeWord(farName)} Trade`; name = free(n) ? claim(n) : claim(`${n} (${turnNow()})`); }
    let dx = xOf(fi) - xOf(hi);
    if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
    const mx = (xOf(hi) + Math.round(dx / 2) + W) % W, my = Math.round((yOf(fi) + yOf(hi)) / 2);
    const angle = tiltFrom(Math.atan2((yOf(fi) - yOf(hi)) * 0.866, dx + 0.5 * ((yOf(fi) & 1) - (yOf(hi) & 1))));
    state.names[key] = { name, kind: "trade", x: mx, y: my, angle, from: homeName, to: farName, date: dateNow(), active: true, runK: tickNow() };
    tellChronicle({ type: "trade", name, from: homeName, to: farName, ...(sea ? { sea: true } : {}) });
    log(`Named trade route: ${name} (${homeName} to ${farName})`);
    changed = true;
  }
  // Routes no longer running keep their name but lose their label.
  for (const [key, e] of Object.entries(state.names)) {
    if (e.kind === "trade" && e.active && !live.has(key)) { e.active = false; delete e.runK; changed = true; }
  }
  return changed;
}

// ---------------------------------------------------------------- Battles
// Where enough fighting happens in one place, the spot is named as a
// battlefield ("Battle of Varna") and labelled with the year. Fighting is
// read from military units: one that disappears while its civ is at war and
// near the enemy counts as fallen (unless it was simply folded into a
// commander's army next to it), and one that takes damage counts as fighting.
const BATTLE = {
  minFallen: 6,        // units lost on one spot before it's named…
  minScore: 20,        // …or this much fighting overall (a fallen unit counts 3, a wound 1)
  radius: 2,           // fighting within this many tiles counts as the same skirmish
  mergeRadius: 4,      // fighting this close to an already-named battlefield adds to that battle
  forgetAfter: 15,     // turns before quiet, unnamed skirmish sites are forgotten
};
const BATTLE_NAMES = {
  english: "Battle of {place}", spanish: "Batalla de {place}", french: "Bataille de {place}",
  german: "Schlacht bei {place}", latin: "Pugna {latinAdj}", arabic: "Ma'rakat {place}",
  persian: "Nabard-e {place}", turkish: "{place} Muharebesi", chinese: "{place} zhi Zhan",
  japanese: "{place} no Tatakai", korean: "{place} Jeontu", vietnamese: "Trận {place}",
  malay: "Pertempuran {place}", indic: "{place} ka Yuddh", tamil: "{place} Por", norse: "Orrustan við {place}",
};
const ORDINALS = ["Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh"];
const ROMAN_N = ["II", "III", "IV", "V", "VI", "VII"];

let lastUnits = null;          // unit key -> { pid, x, y, dmg, cmd, mil }
let unitsWarned = false;

function unitsOf(pid) {
  // VERIFY: a player's units, and looking a unit up by id.
  return safe("units", () => {
    const comp = Players.get(pid)?.Units;
    const list = comp?.getUnitIds?.() ?? comp?.getUnits?.() ?? null;
    if (!list) {
      if (!unitsWarned) { unitsWarned = true; log("No unit list found; battlefields won't be named"); }
      return [];
    }
    return list.map((u) => (u && u.location ? u : Units.get(u))).filter(Boolean);
  }, []);
}

const unitRows = new Map();
function isMilitary(u) {
  if (!unitRows.has(u.type)) unitRows.set(u.type, safe("unit type", () => GameInfo.Units.lookup(u.type), null));
  const row = unitRows.get(u.type);
  if (!row) return false;
  if (row.CoreClass) return /MILITARY/.test(row.CoreClass);
  return (row.Combat ?? 0) > 0 || (row.RangedCombat ?? 0) > 0;
}
// A naval unit: true or false from the unit's domain (or its formation class),
// null when the game's data says neither.
// VERIFY: the column names (Domain "DOMAIN_SEA", FormationClass "..._NAVAL").
function isNaval(u) {
  if (!unitRows.has(u.type)) unitRows.set(u.type, safe("unit type", () => GameInfo.Units.lookup(u.type), null));
  const row = unitRows.get(u.type);
  if (!row) return null;
  if (typeof row.Domain === "string" && row.Domain) return /SEA/.test(row.Domain);
  if (typeof row.FormationClass === "string" && row.FormationClass) return /NAVAL/.test(row.FormationClass);
  return null;
}

function atWar(a, b) {
  return !!safe("war", () => {
    const d = Players.get(a)?.Diplomacy;
    return typeof d?.isAtWarWith === "function" ? d.isAtWarWith(b) : false;
  }, false);
}

const turnNow = () => safe("turn", () => Game.turn, 0);

function recordFighting(x, y, weight, fell, enemy) {
  const t = y * W + x, turn = turnNow(), now = tickNow();
  // Fighting near a named battlefield adds to that battle only while it's
  // still going on; years later it's a new battle.
  const recent = (s) => (s.lastK !== undefined ? now - s.lastK <= BATTLE.forgetAfter : turn >= s.last && turn - s.last <= BATTLE.forgetAfter);
  let site = state.sites.find((s) => s.key && s.enemy === enemy && hexDist(s.t, t) <= BATTLE.mergeRadius && recent(s))
    ?? state.sites.find((s) => !s.key && s.enemy === enemy && hexDist(s.t, t) <= BATTLE.radius);
  if (!site) { site = { t, enemy, score: 0, fallen: 0, last: turn, key: null }; state.sites.push(site); }
  site.score += weight;
  if (fell) site.fallen++;
  site.last = turn;
  site.lastK = now;
}

// A battle takes the name of the nearest settlement when there's one close
// by. Fought on a named river, hills, forest, lake or sea with the nearest
// settlement two tiles off or more, or far from any settlement, it takes the
// name of the land instead: "Battle of the Green Hills", "Bataille des
// Alpes", "Battle of Mare Tyrrhenum". (Such a battlefield can later give its
// name to a settlement founded on it: Geographic Settlement Titles.)
const BATTLE_LAND = { pass: 10, isthmus: 9, river: 9, hills: 8, forest: 8, strait: 8, range: 7, peak: 7, bay: 7, desert: 6, lake: 6, cape: 5, sea: 5, island: 4, ocean: 3 };
function regionsAt(t) {
  if (!tileRegions) {
    tileRegions = new Map();
    for (const r of regions) for (const i of r.tiles) {
      const list = tileRegions.get(i) ?? [];
      list.push(r);
      tileRegions.set(i, list);
    }
  }
  return tileRegions.get(t) ?? [];
}
function landNear(t) {
  let best = null;
  const consider = (key, d) => {
    const e = state.names[key];
    if (!e || !BATTLE_LAND[e.kind] || e.retiredK) return;
    const score = BATTLE_LAND[e.kind] - d * 4;
    if (!best || score > best.score) best = { key, name: e.name, kind: e.kind, d, score };
  };
  for (const r of regionsAt(t)) consider(r.key, 0);
  for (const n of neighbours(t)) for (const r of regionsAt(n)) consider(r.key, 1);
  return best;
}
function battlePlace(t) {
  const town = settlementsNear(t)[0];
  const land = landNear(t);
  if (land && land.d === 0 && (!town || town.d >= 2)) return { place: land.name, land: true, kind: land.kind };
  if (town && town.d <= 3) return { place: town.name, land: false };
  if (land) return { place: land.name, land: true, kind: land.kind };
  return { place: town?.name ?? "the Field", land: false };
}
// "Battle of" a named piece of land, in each language, minding its article.
function landBattleName(group, tpl, name) {
  const n = String(name);
  const art = n.match(/^(The|Les|La|Le|L'|El|Los|Las|Die|Der|Das)\s*(.*)$/);
  if (group === "english") return tpl.replace("{place}", art?.[1] === "The" ? `the ${art[2]}` : n);
  if (group === "french") {
    if (!art) return `Bataille ${/^[aeiouyhàâéèêëîïôûüœ]/i.test(n) ? "d'" : "de "}${n}`;
    return `Bataille ${{ Les: "des ", La: "de la ", Le: "du ", "L'": "de l'" }[art[1]] ?? "de "}${art[2]}`;
  }
  if (group === "spanish") {
    if (!art) return `Batalla de ${n}`;
    return `Batalla ${{ El: "del ", La: "de la ", Los: "de los ", Las: "de las " }[art[1]] ?? "de "}${art[2]}`;
  }
  if (group === "latin") return `Pugna ad ${n}`;
  return tpl.replace("{place}", art ? art[2] : n).replace("{latinAdj}", latinAdj(placeWord(n)));
}
function nameBattle(site) {
  const group = civGroup(localNamer([site.t], site.t));
  const tpl = BATTLE_NAMES[group] ?? BATTLE_NAMES.english;
  const where = battlePlace(site.t);
  site.place = where.place; site.land = where.land; site.lk = where.kind ?? null;
  const place = where.land ? where.place : placeWord(where.place);
  const base = where.land ? landBattleName(group, tpl, where.place) : tpl.replace("{place}", place).replace("{latinAdj}", latinAdj(place));
  if (free(base)) return claim(base);
  // A second battle near the same place: "Second Battle of Varna" in English,
  // a numeral elsewhere ("Batalla de Varna II").
  for (let i = 0; i < ORDINALS.length; i++) {
    const n = tpl === BATTLE_NAMES.english ? `${ORDINALS[i]} ${base}` : `${base} ${ROMAN_N[i]}`;
    if (free(n)) return claim(n);
  }
  return claim(`${base} (${turnNow()})`);
}

// Battlefields named under an earlier, lower bar that don't meet the current
// one lose their map label (the chronicle keeps its entry); their sites go on
// counting, so a fight that grows past the bar is named again.
function pruneBattles() {
  let changed = false;
  for (const site of state.sites ?? []) {
    if (!site.key || site.fallen >= BATTLE.minFallen || site.score >= BATTLE.minScore) continue;
    const entry = state.names[site.key];
    if (entry) {
      state.used = state.used.filter((u) => u !== entry.name);
      delete state.names[site.key];
      log(`Dropped battle below the new bar: ${entry.name}`);
    }
    site.key = null;
    changed = true;
  }
  return changed;
}

function updateBattles() {
  state.sites ??= [];
  const bar = `${BATTLE.minFallen}/${BATTLE.minScore}`;
  const pruned = state.battleBar !== bar && pruneBattles();
  state.battleBar = bar;
  const myId = me();
  const alive = safe("players", () => Players.getAlive(), []);
  const enemies = alive.filter((p) => p.id !== myId && atWar(myId, p.id)).map((p) => p.id);
  if (!enemies.length && !(lastUnits && lastUnits.size)) { lastUnits = new Map(); return pruned; }

  const now = new Map();
  for (const pid of [myId, ...enemies]) {
    for (const u of unitsOf(pid)) {
      const loc = u.location;
      if (!loc || loc.x < 0) continue;
      now.set(JSON.stringify(u.id), { pid, x: loc.x, y: loc.y, dmg: safe("health", () => u.Health?.damage ?? 0, 0),
        cmd: !!(u.isCommanderUnit || u.isArmyCommander), mil: isMilitary(u), sea: isNaval(u), type: u.type, uname: u.name });
    }
  }
  const before = lastUnits;
  lastUnits = now;
  if (!before) return pruned;   // first look: just remember where everyone is

  const at = (u) => u.y * W + u.x;
  const foesOf = (pid) => (pid === myId ? enemies : enemies.includes(pid) ? [myId] : []);
  const enemyNear = (u, foes) => {
    for (const set of [before, now]) for (const n of set.values()) if (foes.includes(n.pid) && hexDist(at(n), at(u)) <= 3) return n.pid;
    for (const f of foes) for (const c of safe("cities", () => Players.get(f).Cities.getCities(), [])) {
      if (hexDist(c.location.y * W + c.location.x, at(u)) <= 3) return f;
    }
    return null;
  };

  // Units that are gone
  let wrecked = false;
  for (const [k, old] of before) {
    if (now.has(k) || !old.mil || old.cmd) continue;
    const foes = foesOf(old.pid);
    if (!foes.length) continue;
    const packed = old.dmg === 0 && [...now.values()].some((n) => n.pid === old.pid && n.cmd && hexDist(at(n), at(old)) <= 1);
    if (packed) continue;   // folded into a commander's army, not lost
    const foe = enemyNear(old, foes);
    if (foe === null) continue;
    recordFighting(old.x, old.y, 3, true, old.pid === myId ? foe : old.pid);
    if (safe("wreck", () => recordWreck(old, old.pid === myId ? foe : old.pid), false)) wrecked = true;
    const vet = old.pid === myId ? state.vets?.[k] : null;
    if (vet?.nick && !vet.fell) {
      vet.fell = dateNow();
      tellChronicle({ type: "veteranFell", name: vet.nick, unit: vet.unit, battles: vet.sites.length });
      log(`Veterans lost: ${vet.nick}`);
    }
  }
  // Units that were hurt
  for (const [k, n] of now) {
    const old = before.get(k);
    if (!old || !n.mil || n.dmg <= old.dmg) continue;
    const foes = foesOf(n.pid);
    const foe = foes.length ? enemyNear(n, foes) : null;
    if (foe === null) continue;
    recordFighting(n.x, n.y, 1, false, n.pid === myId ? foe : n.pid);
  }

  let changed = pruned || wrecked;
  const turn = turnNow();
  for (const site of state.sites) {
    if (site.key) {
      const entry = state.names[site.key];
      if (entry && entry.fell !== site.fallen) {
        entry.fell = site.fallen;
        changed = true;
        // A battle that was overshadowed may grow to take the spot after all.
        if (entry.overshadowed) claimSpot(site.key, entry);
        if (safe("veterans", () => creditVeterans(site, now, myId).fresh.length, 0)) changed = true;
      }
      continue;
    }
    if (site.fallen < BATTLE.minFallen && site.score < BATTLE.minScore) continue;
    const name = nameBattle(site);
    // Keyed by the point in the whole game (the turn count restarts each age),
    // so a later battle on the same tile never takes an earlier one's place.
    site.key = `battle:${site.t}:${tickNow()}`;
    state.names[site.key] = { name, kind: "battle", x: site.t % W, y: Math.floor(site.t / W), angle: 0,
      date: dateNow(), fell: site.fallen, k: tickNow(), place: site.place, ...(site.land ? { land: true, lk: site.lk } : {}) };
    claimSpot(site.key, state.names[site.key]);
    safe("battle fire", () => battleFire(site.t % W, Math.floor(site.t / W)), null);
    const vets = safe("veterans", () => creditVeterans(site, now, myId), { present: [], fresh: [] });
    tellChronicle({ type: "battle", name, enemy: site.enemy, fell: site.fallen, ...(vets.present.length ? { veterans: vets.present } : {}) });
    for (const v of vets.fresh) tellChronicle({ type: "veteran", name: v.nick, unit: v.unit, battles: v.battles });
    log(`Named battle: ${name} (${site.fallen} units fell)`);
    changed = true;
  }
  // Forget small skirmishes that went quiet
  const keep = state.sites.filter((s) => s.key || turn - s.last <= BATTLE.forgetAfter || turn < s.last);
  if (keep.length !== state.sites.length) { state.sites = keep; changed = true; }
  return changed;
}

// ------------------------------------------------------------- Veterans
// Your military units within VETERAN_RANGE tiles of a battle, still standing
// after it, have come through it; one that has come through VETERAN_BATTLES
// battles earns a name among the troops, in your tongue, after the first of
// them ("la Vieja Guardia de Barcelona"). The chronicle tells of it, of the
// battles it fights in after, and of its fall.
const VETERAN_RANGE = 2, VETERAN_BATTLES = 3;
const VETERAN_NAMES = {
  english: ["the Old Guard of {place}", "the Lions of {place}", "the Veterans of {place}", "the Iron Company of {place}", "the Unbroken"],
  french: ["la Vieille Garde de {place}", "les Lions de {place}", "les Vétérans de {place}", "la Compagnie de Fer de {place}", "les Invaincus"],
  spanish: ["la Vieja Guardia de {place}", "los Leones de {place}", "los Veteranos de {place}", "la Compañía de Hierro de {place}", "los Invictos"],
  german: ["die Alte Garde von {place}", "die Löwen von {place}", "die Veteranen von {place}", "die Eiserne Kompanie von {place}", "die Unbesiegten"],
  latin: ["Veterani {place}", "Leones {place}", "Cohors Ferrea {place}", "Invicti"],
};
function creditVeterans(site, now, myId) {
  const present = [], fresh = [];
  if (!site.key) return { present, fresh };
  state.vets ??= {};
  for (const [k, u] of now) {
    if (u.pid !== myId || !u.mil || u.cmd || hexDist(u.y * W + u.x, site.t) > VETERAN_RANGE) continue;
    const v = (state.vets[k] ??= { sites: [], unit: compose(u.uname) || "", first: null });
    if (v.fell) continue;
    if (!v.sites.includes(site.key)) {
      v.sites.push(site.key);
      v.first ??= state.names[site.key]?.place ?? null;
      if (!v.nick && v.sites.length >= VETERAN_BATTLES) {
        const place = v.first ?? shownName(String(state.names[v.sites[0]]?.name ?? "").replace(/^(Battle of|Batalla de|Bataille de|Schlacht bei|Proelium apud)\s+/i, ""));
        const group = civGroup();
        const list = (VETERAN_NAMES[group] ?? VETERAN_NAMES.english).map((n) => (place ? fillRegion(n.replace("{place}", "{r}"), place, group) : n.replace("{place}", "")));
        const h = traceHash(k);
        let nick = null;
        for (let i = 0; i < list.length && !nick; i++) { const n = list[(h + i) % list.length]; if (!/ (of|de|von)\s*$/.test(n) && free(n)) nick = n; }
        v.nick = claim(nick ?? `${list[list.length - 1]} ${Object.values(state.vets).filter((x) => x.nick).length + 1}`);
        fresh.push({ nick: v.nick, unit: v.unit, battles: v.sites.map((key) => state.names[key]?.name).filter(Boolean) });
        log(`Veterans: ${v.unit} named ${v.nick}`);
      }
    }
    if (v.nick) present.push(v.nick);
  }
  return { present, fresh };
}

// ------------------------------------------------------ Historical markers
// When one of your units steps onto an old battlefield, wreck or ruin (one
// from an earlier age, or MARKER.minTurns turns ago or more), a card tells
// what happened there: the chronicle's own words where Book of Ages has
// them, otherwise what the label knows. Each place tells its story once.
const MARKER = { kinds: new Set(["battle", "wreck", "ruins", "trace"]), minTurns: 40 };
const MARKER_WORDS = {
  battle: { what: "An old battlefield", verb: "walks the old field" },
  wreck: { what: "A wreck", verb: "passes over the wreck" },
  ruins: { what: "Ruins", verb: "stands among the ruins" },
  trace: { what: "A trace of a forgotten people", verb: "explores the place" },
  natural: { what: "A natural wonder", verb: "stands in awe before it" },
};
// Natural wonders: a traveller's tale for each (written for this mod, as told
// in the world of the game), by name, else by what kind of wonder it is.
const NATURAL_LEGENDS = [
  [/iguaz/i, "Travellers say the falls were once a single quiet river, until the earth split beneath it in one night; the mist that rises now is the river still trying to climb back."],
  [/gullfoss/i, "Fishermen say a giantess bathes beneath the falls on midwinter nights, and that the rainbow over them is her comb."],
  [/valley of flowers/i, "Shepherds say the valley blooms where the gods once walked, and that a flower picked here wilts before you reach the pass."],
  [/uluru/i, "Travellers say the great rock holds the day's heat long into the night, and that those who sleep in its lee wake knowing the way home."],
  [/barrier reef/i, "Sailors say the reef is a city of the sea, older than any of ours, and that it rebuilds by night whatever a keel breaks by day."],
  [/everest/i, "Herders say the mountain is the roof of the sky, and that a fire on its summit, if anyone could light one, would be seen from every land at once."],
  [/machapuchare/i, "The fishtail peak, they say, is the home of a spirit that wants no visitors; climbers turn back at the same ridge, and none can say why."],
  [/zhangjiajie/i, "They say the stone pillars were the spears of a giant army, turned to stone and left standing when the war of the gods was done."],
  [/bermuda/i, "Sailors say the compass forgets the north in these waters, and that the ships that vanish here sail on still, somewhere else."],
  [/blue hole/i, "Divers say the blue deepens as you go down until it is black, and that what lives at the bottom has never seen the sun."],
  [/vihren/i, "Shepherds say the storm keeps its anvil on the summit; when thunder rolls about the peak, it is forging the rain."],
  [/mapu|vaea|blowhole/i, "They say the sea breathes here; when the blowholes whistle together, the old ones are singing beneath the rocks."],
  [/vinicunca|rainbow/i, "They say the mountain was painted by the setting sun, which paused here once too long and left its colours behind."],
  [/hoerikwaggo|table mountain/i, "Sailors say a cloth of cloud is laid upon the flat mountain whenever a storm is coming: a table set for the wind."],
  [/torres|paine/i, "Riders say the towers were three brothers turned to stone for daring to look the sky in the face."],
  [/kilimanjaro/i, "They say snow on a mountain so near the sun is a promise kept, and that while it lasts the rains will come."],
  [/redwood/i, "Woodsmen say the great trees were old when the first people came, and that they whisper to each other over the heads of men."],
  [/grand canyon/i, "They say the river carved the canyon in a single season of grief, and that the colours in its walls are the years it remembers."],
];
const NATURAL_KIND_LEGEND = {
  waterfall: "Travellers say the roar of the falls carries a day's walk away, and that the mist hides a door to somewhere else.",
  volcano: "The mountain smokes and grumbles, and the people of the land leave offerings at its foot to keep it sleeping.",
  peak: "Herders say no one has ever stood upon its summit, and that the mountain prefers it so.",
  canyon: "They say the walls remember every flood, layer upon layer, like the pages of a book no one can read.",
  rock: "Travellers say the great stone glows at dusk as though it were lit from within.",
  flowers: "They say the flowers here bloom out of season, and that their scent carries a long way on the wind.",
  forest: "Woodsmen say these trees are older than any kingdom, and that it is unlucky to raise an axe among them.",
  reef: "Sailors give these waters a wide berth: beautiful from above, and death to any keel.",
  whirl: "Sailors tell of strange currents here, and of ships that went in and were never seen again.",
  lake: "They say the water is so clear that on a still day you can see the bottom, and things lying there no one remembers dropping.",
  gem: "Travellers who reach this place speak of it for the rest of their lives.",
};
const NATURAL_KIND_OF = [
  ["waterfall", /falls|foss|cascad|iguaz|kaieteur|angel/i],
  ["volcano", /volcan|thera|santorini|kilimanjaro|alayta|etna|vesuv|fuji|krakatoa|erebus|hekla|teide|stromboli|popocat|mauna/i],
  ["reef", /reef|barrier|coral|atoll/i],
  ["whirl", /bermuda|triangle|maelstrom|whirl|blowhole|mapu|vaea/i],
  ["canyon", /canyon|zhangjiajie|pillar|gorge|causeway|vinicunca|rainbow/i],
  ["rock", /uluru|ayers|rock|stone|monolith/i],
  ["flowers", /flower|bloom|meadow|valley/i],
  ["forest", /redwood|forest|sundarban|wood|grove|jungle/i],
  ["lake", /lake|spring|geyser|lagoon|blue hole/i],
  ["peak", /everest|machapuchare|torres|paine|hoerikwaggo|mount|peak|vihren|old man/i],
];
function naturalLegend(name) {
  const own = NATURAL_LEGENDS.find(([re]) => re.test(name));
  if (own) return own[1];
  const kind = NATURAL_KIND_OF.find(([, re]) => re.test(name))?.[0] ?? "gem";
  return NATURAL_KIND_LEGEND[kind];
}
// For traces of the lost, by kind: what your unit does there, and what it finds.
const TRACE_MARKER = {
  keep: ["climbs to the hidden walls", "Walls of fitted stone, built into the mountain's flank so cunningly that they are hard to see from below. No banner flies, and no record names its builders."],
  camp: ["walks among the empty tents", "Tents still stand, their canvas grey with age, as though their people left one morning meaning to come back."],
  fire: ["stirs the cold ashes", "A ring of blackened stones and cold ashes. Whoever sat here watched the same stars, and then was gone."],
  cave: ["peers into the cave mouth", "A dark mouth in the mountainside, its walls painted with hands and beasts in ochre. The air inside is warm, and somewhere deep within, water drips."],
  temple: ["enters the ancient temple", "Great stones raised into walls and lintels, open to the sky now, where a people long gone worshipped gods whose names went with them."],
  tree: ["stands beneath the sacred tree", "An ancient tree in a ring of trodden earth, its branches hung with faded ribbons and charms. People gathered here once; some still leave offerings, though no one knows to whom."],
  stones: ["walks among the stones", "Great stones stand in a ring, set there by hands no one remembers. Some say they mark the sun's road; others that they are best left alone."],
  barrow: ["stands before the barrow", "A long mound of earth and stone. Whoever lies beneath was laid to rest with care, by a people whose name is lost."],
  riders: ["rides through the empty camp", "The camp of horsemen who wandered these plains, its yurts empty and its herds long scattered."],
  stele: ["studies the weathered stone", "A tall carved stone, its inscription worn almost smooth, in a script that no one living can read."],
  company: ["walks the empty wharf", "A company's warehouses and counting-house on the shore, its flag long gone. The ledgers rotted where they were left; whose company it was, no one now can say."],
  monastery: ["walks the empty cloister", "Roofless walls round a cloister gone to weeds, and a bell tower with no bell. Whoever prayed here left long ago, and took the name of the place with them."],
  hillfort: ["climbs the old ramparts", "Rings of earthen banks and ditches crown the hill, grassed over now. Whoever dug them could see an enemy coming for miles."],
  post: ["walks the empty landing", "A landing and storehouses on the shore, where traders from somewhere far away once came and went. No one remembers whose ships they were."],
};
let markerQueue = [], markerCard = null;
function oldEnough(e) {
  const now = tickNow(), k = typeof e.k === "number" ? e.k : null;
  if (k === null) return true;
  return Math.floor(k / 1000) < Math.floor(now / 1000) || now - k >= MARKER.minTurns;
}
function onUnitArrived(data) {
  if (!SETTINGS.markers || !W) return;
  const loc = data?.location, unit = data?.unit;
  if (!loc || !unit || unit.owner !== me()) return;
  const t = loc.y * W + loc.x;
  state.told ??= [];
  for (const [key, e] of Object.entries(state.names)) {
    if (!MARKER.kinds.has(e.kind) || e.y * W + e.x !== t || state.told.includes(key) || !oldEnough(e)) continue;
    state.told.push(key);
    save();
    markerQueue.push({ key, e, unit });
    if (!markerCard) nextMarker();
    return;
  }
  // A natural wonder: on any of its tiles or beside one (some, like a great
  // peak, can't be entered at all).
  if (!SETTINGS.naturalWonders) return;
  for (const nw of naturalWonders) {
    const key = `natural:${nw.type}`, e = state.names[key];
    if (!e || state.told.includes(key) || !nw.tiles.some((n) => hexDist(n, t) <= 1)) continue;
    state.told.push(key);
    save();
    markerQueue.push({ key, e, unit });
    if (!markerCard) nextMarker();
    return;
  }
}
function markerStory(e) {
  const told = safe("story", () => globalThis.tgChronicle?.storyOf?.(e.name, 3) ?? [], []);
  if (told.length && e.kind !== "trace" && e.kind !== "natural") return told;
  if (e.kind === "battle") return [`${e.fell ? `${e.fell} units fell here` : "Armies met here"}${e.date ? ` in ${e.date}` : ""}.`];
  if (e.kind === "ruins") return [`Here stood ${e.city ?? "a settlement"}${e.date ? `, until it was destroyed in ${e.date}` : ""}.`];
  if (e.kind === "wreck") return [`${(e.n ?? 1) > 1 ? `${e.n} ships lie` : "A ship lies"} on the sea floor here${e.date ? `, lost in ${e.date}` : ""}.`];
  if (e.kind === "trace") return [TRACE_MARKER[e.role]?.[1] ?? "Something was built here once, by a people no one remembers."];
  if (e.kind === "natural") return [naturalLegend(String(e.name))];
  return [];
}
function nextMarker() {
  const m = markerQueue.shift();
  markerCard = null;
  if (!m) return;
  const { e } = m;
  const words = MARKER_WORDS[e.kind] ?? MARKER_WORDS.battle;
  const card = namingBox({ top: "14%", width: "28rem", textAlign: "left", padding: "0.9rem 1.2rem 0.8rem", boxShadow: "0 0.4rem 1.6rem rgba(0,0,0,0.6)" });
  const line = (text, style) => {
    const d = document.createElement("div");
    d.textContent = glyphSafe(text);
    Object.assign(d.style, style);
    card.appendChild(d);
    return d;
  };
  line(`${words.what}${e.date ? `, ${e.date}` : ""}`, { fontSize: "0.8rem", fontStyle: "italic", opacity: "0.75", marginBottom: "0.15rem" });
  line(upFirst(e.name), { fontSize: "1.3rem", marginBottom: "0.5rem", color: "#f6e7c1" });
  for (const text of markerStory(e)) line(text, { fontSize: "0.95rem", lineHeight: "1.45", marginBottom: "0.35rem" });
  const unitName = safe("unit", () => { const u = Units.get(m.unit); return u ? compose(u.name) : null; }, null);
  const verb = e.kind === "trace" ? (TRACE_MARKER[e.role]?.[0] ?? words.verb) : words.verb;
  if (unitName) line(`Your ${unitName} ${verb}.`, { fontSize: "0.85rem", opacity: "0.7", marginTop: "0.3rem" });
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", flexDirection: "row", justifyContent: "flex-end", marginTop: "0.6rem" });
  const close = () => {
    card.parentElement?.removeChild(card);
    window.removeEventListener("keydown", onKey, true);
    markerCard = null;
    if (markerQueue.length) setTimeout(() => { if (!markerCard) nextMarker(); }, 250);
  };
  const onKey = (ev) => { if (ev.key === "Escape" || ev.code === "Escape") { ev.stopPropagation?.(); close(); } };
  row.appendChild(namingButton("Continue", close));
  card.appendChild(row);
  window.addEventListener("keydown", onKey, true);
  document.body.appendChild(card);
  markerCard = card;
  log(`Marker: ${e.name}`);
}

// ----------------------------------------------------------- Earlier saves
// These records are kept beside the game, not in its save, so loading an
// earlier save has to take back what came after it: the battles, wrecks,
// ruins, disasters, wonders, trade, roads and changes of hands later than the
// save are forgotten (and a label that gave way to one of them comes back).
// And the first look at the settlements after any load only catches up with
// the game, telling nothing: a settlement founded after the save isn't
// "destroyed", and one razed after it is standing again with its old
// founding date, not "founded" anew.
const AFTER_KINDS = new Set(["ruins", "battle", "wreck", "disaster", "wonder", "trade", "road", "searoute", "quarter", "frontier", "harbour"]);
function yearOf(d) {
  const m = String(d ?? "").match(/(\d+)\s*(BCE|BC|CE|AD)?/i);
  if (!m) return null;
  return /^B/i.test(m[2] ?? "") ? -Number(m[1]) : Number(m[1]);
}
// Later than the save: in this age and later by its point in the game, and
// later by its year too where it has one (so a misread age or turn can never
// take back what really happened).
function afterSave(rec, tick, year) {
  const byTick = typeof rec?.k === "number" ? rec.k > tick && Math.floor(rec.k / 1000) === Math.floor(tick / 1000) : null;
  const y = yearOf(rec?.date ?? rec?.d);
  const byYear = y !== null && year !== null ? y > year : null;
  if (byTick === null) return byYear === true;
  return byYear === null ? byTick : byTick && byYear;
}
function rewindTo(tick) {
  const year = yearOf(dateNow());
  const gone = new Set();
  const revived = {};
  let n = 0;
  for (const [key, e] of Object.entries(state.names)) {
    if (!AFTER_KINDS.has(e.kind) || !afterSave(e, tick, year)) continue;
    if (e.kind === "ruins") revived[key.slice("ruins:".length)] = e.was ?? { n: e.city, d: null };
    gone.add(e.name);
    delete state.names[key];
    n++;
  }
  for (const e of Object.values(state.names)) {
    if (e.retiredK !== undefined && e.retiredK > tick) { delete e.retiredK; delete e.givenWay; delete e.overshadowed; delete e.heldBy; }
  }
  state.used = (state.used ?? []).filter((u) => !gone.has(u));
  for (const [type, d] of Object.entries(state.wondersBuilt ?? {})) {
    if (!state.names[`wonder:${type}`] && afterSave({ date: d }, tick, year)) delete state.wondersBuilt[type];
  }
  if (Array.isArray(state.sites)) state.sites = state.sites.filter((x) => (x.key ? !!state.names[x.key] : (x.lastK ?? -1e9) <= tick));
  if (Array.isArray(state.wrecks)) state.wrecks = state.wrecks.filter((w) => !w.key || !!state.names[w.key]);
  let hands = 0;
  for (const town of [...Object.values(state.towns ?? {}), ...Object.values(revived)]) {
    if (!town.w || !afterSave(town.w, tick, year)) continue;
    if (town.w.from !== undefined) town.o = town.w.from;
    if (town.w.before && !afterSave(town.w.before, tick, year)) town.w = town.w.before; else delete town.w;
    hands++;
  }
  return { n, hands, revived };
}
function catchUpSettlements(now, revived, rewound) {
  let changed = false;
  for (const [t, c] of now) {
    const old = state.towns[t];
    if (!old) {
      const was = revived[t];
      state.towns[t] = { ...(was ?? {}), n: c.n, o: c.o, f: was?.f ?? (rewound ? undefined : c.o), d: was ? was.d ?? null : rewound ? null : dateNow() };
      if (state.names[`ruins:${t}`]) delete state.names[`ruins:${t}`];
      changed = true;
    } else if (old.n !== c.n || old.o !== c.o) {
      Object.assign(old, { n: c.n, o: c.o });
      changed = true;
    }
  }
  for (const t of Object.keys(state.towns)) if (!now.has(Number(t))) { delete state.towns[t]; changed = true; }
  state.townsAge = ageRank();
  if (changed) log("Caught up with this save's settlements (nothing told: what differed came after the save)");
  return changed;
}

// ------------------------------------------------------------ Settlements
// Settlements are tracked by tile: when one disappears during an age (it was
// razed), its site is labelled as ruins, and each new one has its founding
// date noted for the "Est." line under your settlements. When a new age
// begins the game clears away the last age's city-states and places new ones:
// those settlements are simply gone, not ruined, so they leave no label.
const RUINS_NAMES = {
  english: "Ruins of {place}", spanish: "Ruinas de {place}", french: "Ruines de {place}",
  german: "Ruinen von {place}", latin: "Ruinae {latinAdj}", arabic: "Atlal {place}",
  persian: "Virane-ye {place}", turkish: "{place} Harabeleri", chinese: "{place} Yizhi",
  japanese: "{place} Iseki", korean: "{place} Yujeok", vietnamese: "Phế tích {place}",
  malay: "Runtuhan {place}", indic: "{place} ke Khandahar", norse: "Rústir {place}",
};
const turnNow2 = () => safe("turn", () => Game.turn, 0);

// The language a settlement's ruins are named in: its last holder's, or for an
// independent people's, that of whoever's nearest.
function ruinsLang(t, old) {
  return langOf(founderOf(old)) ?? langOf(old?.o) ?? civGroup(localNamer([Number(t)], Number(t)));
}
// Who founded a settlement: as recorded from this version, else the first
// holder this mod saw it change hands from, else its holder.
function founderOf(town) {
  if (!town) return null;
  if (town.f !== undefined && town.f !== null) return town.f;
  let w = town.w, from = null;
  while (w) { if (w.from !== undefined) from = w.from; w = w.before; }
  return from ?? town.o;
}
// Once: ruins of another civ's settlement that were named in your language
// ("Ruinas de Glasgow") take their own ("Ruins of Glasgow").
function fixRuinsLang() {
  if ((state.ruinsLangV ?? 0) >= 3) return false;   // (version 1 missed civs without a language of their own)
  const v = state.ruinsLangV ?? 0;
  state.ruinsLangV = 3;
  // Version 3: ruins are named in their founders' language, not that of the
  // last to hold them ("Ruinas de Boston", taken and razed by Spain, becomes
  // "Ruins of Boston").
  for (const e of Object.values(state.names)) {
    if (e?.kind !== "ruins" || e.userNamed || !e.city || !e.was) continue;
    const founder = langOf(founderOf(e.was)), holder = langOf(e.was.o);
    if (!founder || !holder || founder === holder) continue;
    const tpl = RUINS_NAMES[holder] ?? RUINS_NAMES.english;
    const base = tpl.replace("{place}", e.city).replace("{latinAdj}", latinAdj(placeWord(e.city)));
    if (e.name !== base && !String(e.name).startsWith(`${base} `)) continue;
    state.used = (state.used ?? []).filter((u) => u !== e.name);
    const name = ruinsName(e.city, founder);
    relabel(e.name, name);
    e.name = name;
  }
  if (v >= 2) return true;
  const mine = civGroup();
  for (const e of Object.values(state.names)) {
    if (e?.kind !== "ruins" || e.userNamed || !e.city) continue;
    const group = langOf(founderOf(e.was)) ?? langOf(e.was?.o);
    if (!group || group === mine) continue;
    const tpl = RUINS_NAMES[mine] ?? RUINS_NAMES.english;
    const base = tpl.replace("{place}", e.city).replace("{latinAdj}", latinAdj(placeWord(e.city)));
    if (e.name !== base && !String(e.name).startsWith(`${base} `)) continue;
    const name = ruinsName(e.city, group);
    relabel(e.name, name);
    e.name = name;
  }
  return true;
}
function ruinsName(city, group = civGroup()) {
  const tpl = RUINS_NAMES[group] ?? RUINS_NAMES.english;
  const base = tpl.replace("{place}", city).replace("{latinAdj}", latinAdj(placeWord(city)));
  if (free(base)) return claim(base);
  for (const r of ["II", "III", "IV", "V"]) if (free(`${base} ${r}`)) return claim(`${base} ${r}`);
  return claim(`${base} (${turnNow2()})`);
}

function updateSettlements() {
  const now = new Map();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      now.set(c.location.y * W + c.location.x, { n: compose(c.name), o: p.id });
    }
  }
  if (!state.towns) {
    // First look in this game: only settlements appearing from now on get a
    // founding date, unless the game has only just begun.
    state.towns = {};
    const early = turnNow2() <= 2;
    for (const [t, c] of now) state.towns[t] = { n: c.n, o: c.o, d: early ? dateNow() : null };
    return true;
  }
  if (catchUp) {
    if (!now.size) return false;   // not ready yet
    const { revived, rewound } = catchUp;
    catchUp = null;
    return catchUpSettlements(now, revived, rewound);
  }
  const gone = Object.keys(state.towns).filter((t) => !now.has(Number(t)));
  // Safety: if the settlement list comes back empty or mostly missing (a
  // failed call, a loading screen), don't mistake that for mass destruction.
  if (gone.length && (!now.size || gone.length > Math.max(3, Object.keys(state.towns).length / 2))) {
    log("Settlement list looks incomplete; skipping ruins check this time");
    return false;
  }
  const age = ageRank();
  const newAge = state.townsAge !== undefined && state.townsAge !== age;
  state.townsAge = age;
  let changed = newAge;
  for (const [t, c] of now) {
    const old = state.towns[t];
    if (!old) {
      state.towns[t] = { n: c.n, o: c.o, f: c.o, d: dateNow() };
      // A new settlement on old ruins takes the place of their label.
      if (state.names[`ruins:${t}`]) delete state.names[`ruins:${t}`];
      changed = true;
    } else if (old.n !== c.n || old.o !== c.o) {
      // Changed hands: only the latest is kept.
      if (old.o !== c.o && !newAge) {
        const before = old.w ? { ...old.w } : null;
        if (before) delete before.before;
        old.w = { d: dateNow(), how: changeOfHands(old.o, c.o, Number(t), old.w), k: tickNow(), from: old.o, ...(before ? { before } : {}) };
        (state.flips ??= {})[t] = (state.flips[t] ?? 0) + 1;
      }
      Object.assign(old, { n: c.n, o: c.o });
      changed = true;
    }
  }
  if (newAge && gone.length) {
    for (const t of gone) delete state.towns[t];
    log(`New age: ${gone.length} settlement(s) of the last age are gone (city-states and the like); no ruins for those`);
    return true;
  }
  for (const t of gone) {
    const old = state.towns[t];
    delete state.towns[t];
    changed = true;
    const x = Number(t) % W, y = Math.floor(Number(t) / W);
    if (!revealed(x, y)) continue;
    const name = ruinsName(old.n, ruinsLang(t, old));
    if (old.w) (state.flips ??= {})[t] = (state.flips[t] ?? 0) + 1;   // taken, then put to the torch
    safe("old roads", () => oldRoads(Number(t), old.n), null);
    state.names[`ruins:${t}`] = { name, kind: "ruins", x, y, angle: 0, date: dateNow(), city: old.n, k: tickNow(), was: old };
    claimSpot(`ruins:${t}`, state.names[`ruins:${t}`]);
    tellChronicle({ type: "ruins", name, city: old.n, mine: old.o === me() });
    log(`Ruins: ${name}`);
  }
  return changed;
}

// Founding date for one of your settlements: recorded when it appeared, or
// from the Book of Ages record if it was founded before this mod saw it.
// Settlements already standing when this was installed: Book of Ages's
// "founded" entries first, then its map replay (the first turn a settlement
// appears on that tile, unless it was already there when recording began).
// How a settlement changed hands: "conquered" in war (or where fighting was
// close by of late), otherwise "liberated" (to a city-state, or handed
// straight back after being taken), "annexed" (from a city-state) or "ceded".
function atWarWith(a, b) {
  return !!safe("atWar", () => {
    const d = Players.get(a)?.Diplomacy;
    if (typeof d?.isAtWarWith === "function") return d.isAtWarWith(b);
    if (typeof d?.isAtWar === "function") return d.isAtWar(b);
    return false;
  }, false);
}
function changeOfHands(from, to, t, last) {
  const now = tickNow();
  const fought = (state.sites ?? []).some((f) => now - (f.lastK ?? -99) <= 3 && hexDist(t, f.t) <= 2);
  if (fought || atWarWith(from, to) || atWarWith(to, from)) return heldOnce(state.towns[t], to) ? "reconquered" : "conquered";
  const minor = (id) => safe("player", () => Players.get(id)?.isMajor === false, false);
  if (minor(to)) return "liberated";
  if (last && now - (last.k ?? -99) <= 1) return "liberated";
  return minor(from) ? "annexed" : "ceded";
}
const HANDOVER_WORD = { conquered: "Conquered", reconquered: "Reconquered", liberated: "Liberated", ceded: "Ceded", annexed: "Annexed", freed: "Freed" };
// Had this player held the settlement before (founded it, or held it before
// the changes of hands this mod saw)?
function heldOnce(town, pid) {
  if (!town || pid === undefined || pid === null) return false;
  if (town.f === pid) return true;
  for (let w = town.w; w; w = w.before) if (w.from === pid) return true;
  return false;
}
// The chronicle's word for a change of hands, from its record.
function handoverFromEntry(e) {
  if (e.type === "captured") return e.how === "joined" ? "annexed" : e.how === "ceded" ? "ceded" : e.again ? "reconquered" : "conquered";
  if (e.type === "lost") return e.how === "liberated" ? "liberated" : e.how === "ceded" ? "ceded" : e.free ? "freed" : e.again ? "reconquered" : "conquered";
  return e.to === null ? "freed" : e.again ? "reconquered" : "conquered";   // a rival's town
}
// The latest change of hands at each settlement Book of Ages recorded:
// yours by tile, rivals' by name. Rebuilt with the founding dates.
function chronicleHandovers() {
  const byTile = new Map(), byName = new Map();
  const cs = safe("chronicle", () => globalThis.tgChronicle?.state, null);
  for (const e of Array.isArray(cs?.entries) ? cs.entries : []) {
    if ((e.type === "captured" || e.type === "lost") && typeof e.x === "number") byTile.set(e.y * W + e.x, e);
  }
  for (const r of Array.isArray(cs?.rivals) ? cs.rivals : []) if (r.type === "rcaptured" && r.name) byName.set(String(r.name), r);
  return { byTile, byName };
}
// A settlement's latest change of hands: { d, how }, or null. The chronicle's
// record of your own settlements is the fuller one; this mod's own, from the
// moment it happened, otherwise.
function lastHandover(t, town, known) {
  // Only a change of hands of this settlement: not one of an earlier settlement
  // on the same tile, razed before this one was founded.
  const fy = yearOf(foundedDate(t, town));
  const ours = (e) => {
    const ey = yearOf(e?.date);
    return fy !== null && ey !== null ? ey >= fy : String(e?.name) === String(town.n);
  };
  let ec = known.byTile.get(Number(t)) ?? null;
  if (ec && !ours(ec)) ec = null;
  const own = town.w && ours({ date: town.w.d, name: town.n }) ? town.w : null;
  if (ec && (!own || (ec.k ?? 0) >= (own.k ?? 0) - 1)) return { d: plainDate(ec.date), how: handoverFromEntry(ec) };
  // (Taken back by one who had held it before: from this mod's own record,
  // for changes of hands from before "reconquered" was told apart.)
  if (own) return own.how === "conquered" && heldOnce({ ...town, w: own.before ? { ...own.before } : null, f: town.f }, town.o) ? { ...own, how: "reconquered" } : own;
  const rv = known.byName.get(String(town.n));
  return rv && ours(rv) ? { d: plainDate(rv.date), how: handoverFromEntry(rv) } : null;
}
const handoverLine = (h) => (h?.d && HANDOVER_WORD[h.how] ? `${HANDOVER_WORD[h.how]} ${h.d}` : null);

function foundedDate(t, town) {
  if (town.d) return town.d;
  const cs = safe("chronicle", () => globalThis.tgChronicle?.state, null);
  if (!cs) return null;
  const e = Array.isArray(cs.entries) ? cs.entries.find((x) => x.type === "founded" && x.name === town.n) : null;
  if (e?.date) return (town.d = e.date);
  const frames = cs.map?.frames;
  if (Array.isArray(frames) && cs.map.w === W) {
    const tile = Number(t);
    for (let i = 0; i < frames.length; i++) {
      if (!frames[i].s?.some((c) => c[0] === tile && c[1] >= 0)) continue;
      // In the very first frame it may have stood long before: unknown,
      // unless recording began at the start of the game.
      if (i === 0 && !(frames[0].t <= 2)) return null;
      return (town.d = frames[i].d);
    }
  }
  return null;
}

// ------------------------------------------------------------ Shipwrecks
// A warship sunk in one of your wars, on water you've explored, leaves a
// wreck label named after the ship ("Wreck of HMS Bellerophon"), with its
// year. Ships lost near an existing wreck share its label (a contested sea
// lane keeps one wreck, not one per fight); each loss still gets its own line
// in the chronicle. Shown and hidden with the battlefields.
const WRECK = { mergeRadius: 3 };   // a sinking this close to an existing wreck label shares it
const AGE_KEY = { AGE_ANTIQUITY: "antiquity", AGE_EXPLORATION: "exploration", AGE_MODERN: "modern" };
const WRECK_NAMES = { english: "Wreck of {ship}", spanish: "Pecio del {ship}", french: "Épave du {ship}", german: "Wrack der {ship}" };

function shipName(pid) {
  const list = SHIP_NAMES[CIV_REAL[civType(pid)]];
  const age = AGE_KEY[ageType()] ?? "exploration";
  const order = { antiquity: ["antiquity", "exploration", "modern"], exploration: ["exploration", "modern", "antiquity"],
    modern: ["modern", "exploration", "antiquity"] }[age];
  const prefix = age === "modern" ? (list?.prefix ?? "") : "";
  for (const a of order) {
    for (const n of (list?.[a] ?? SHIP_GENERIC[a])) {
      const full = prefix + n;
      if (free(full)) return claim(full);
    }
  }
  const base = prefix + ((list?.[age] ?? SHIP_GENERIC[age])[0]);
  for (const r of ["II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]) if (free(`${base} ${r}`)) return claim(`${base} ${r}`);
  return claim(`${base} (${turnNow()})`);
}

function wreckLabel(ship) {
  const tpl = WRECK_NAMES[civGroup()] ?? WRECK_NAMES.english;
  // English: "Wreck of the Victory", but "Wreck of HMS Victory".
  if (tpl === WRECK_NAMES.english && !/^([A-Z]{2,5} |(La|Le|Les|L'|El|Los|Las|Il|Der|Die|Das|al-)\s?)/.test(ship)) return `Wreck of the ${ship}`;
  return tpl.replace("{ship}", ship);
}

// Where a ship went down: off a nearby settlement, else in a named sea.
let waterSets = null;
function whereAtSea(t) {
  const near = settlementsNear(t)[0];
  if (near && near.d <= 5) return `off ${placeWord(near.name)}`;
  waterSets ??= regions.filter((r) => ["sea", "ocean", "lake", "bay"].includes(r.kind)).map((r) => ({ key: r.key, set: new Set(r.tiles) }));
  const r = waterSets.find((w) => w.set.has(t));
  const named = r ? state.names[r.key]?.name : null;
  return named ? `in ${named}` : "at sea";
}

function recordWreck(u, enemy) {
  const t = u.y * W + u.x, turn = turnNow();
  // Ships only: a land unit lost while embarked is a battle casualty, not a wreck.
  if (u.sea === false) return false;
  if (!water?.[t] || !revealed(u.x, u.y)) return false;
  const ship = shipName(u.pid);
  const where = whereAtSea(t);
  state.wrecks ??= [];
  const near = state.wrecks.find((w) => hexDist(w.t, t) <= WRECK.mergeRadius);
  let label = null;
  if (near) {
    near.n++;
    const entry = near.key ? state.names[near.key] : null;
    if (entry) { entry.n = near.n; if (entry.overshadowed) claimSpot(near.key, entry); }
  } else {
    label = wreckLabel(ship);
    const key = `wreck:${t}:${tickNow()}`;
    state.wrecks.push({ t, turn, n: 1, key });
    if (state.wrecks.length > 1000) state.wrecks = state.wrecks.slice(-1000);
    state.names[key] = { name: label, kind: "wreck", x: u.x, y: u.y, angle: 0, date: dateNow(), n: 1, k: tickNow() };
    claimSpot(key, state.names[key]);
  }
  tellChronicle({ type: "wreck", ship, name: label, owner: u.pid, mine: u.pid === me(), where, enemy });
  log(`Ship lost: ${ship} ${where}`);
  return true;
}

// ---------------------------------------------------------------- Wonders
// Every completed wonder on land you've explored gets a label with the year
// it was finished. Wonders already standing when the mod started take their
// year from Book of Ages if it recorded them (yours), otherwise no year.
const conRows = new Map();
let lastWonderTurn = -1;
function updateWonders() {
  const turn = turnNow();
  if (turn === lastWonderTurn) return false;   // once a turn is plenty
  lastWonderTurn = turn;
  const first = !state.wondersBuilt;
  state.wondersBuilt ??= {};
  let changed = first;
  const chron = safe("chronicle", () => globalThis.tgChronicle?.state?.entries, null);
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      // VERIFY: a settlement's constructibles, and a constructible's tile.
      const ids = safe("constructibles", () => c.Constructibles?.getIds?.() ?? [], []);
      for (const id of ids) {
        const con = safe("constructible", () => Constructibles.getByComponentID(id), null);
        if (!con || con.complete === false) continue;
        if (!conRows.has(con.type)) conRows.set(con.type, safe("con type", () => GameInfo.Constructibles.lookup(con.type), null));
        const row = conRows.get(con.type);
        if (row?.ConstructibleClass !== "WONDER") continue;
        const type = row.ConstructibleType, name = compose(row.Name);
        if (!(type in state.wondersBuilt)) {
          let d = first ? null : dateNow();
          if (first && Array.isArray(chron)) d = chron.find((e) => e.type === "wonder" && e.wonder === name)?.date ?? null;
          state.wondersBuilt[type] = d;
          changed = true;
        }
        const loc = con.location && con.location.x >= 0 ? con.location : c.location;
        const key = `wonder:${type}`;
        if (state.names[key] || !revealed(loc.x, loc.y)) continue;
        state.names[key] = { name, kind: "wonder", x: loc.x, y: loc.y, angle: 0, date: state.wondersBuilt[type] ?? null, ...(state.wondersBuilt[type] ? { k: tickNow() } : {}) };
        changed = true;
      }
    }
  }
  return changed;
}

// --------------------------------------------------------------- Disasters
// Floods, eruptions, storms and the like are named as the great ones were:
// "the Great Flood of the Tiber", "the Eruption of the Alps", "the Great Storm
// of 1703"; after the river, peaks, sea or desert where they struck when it
// has a name, otherwise the nearest settlement or the year. The name is in the
// language of whoever holds the land (as other names are). Each leaves a label
// with its year beneath, like a battle, and goes to the chronicle when it
// strikes your land or near your settlements.
// VERIFY: how the game reports a disaster. Three ways are tried: the
// random-event engine event, each notification as it arrives, and a look over
// your notifications each turn.
const DISASTER_KINDS = [
  [/FLOOD/i, "flood"], [/VOLCAN|ERUPT/i, "eruption"], [/DUST|SANDSTORM/i, "duststorm"],
  [/BLIZZARD|SNOWSTORM/i, "blizzard"], [/SQUALL|STORM|HURRICANE|TYPHOON|CYCLONE|TORNADO|GALE/i, "storm"], [/DROUGHT/i, "drought"],
];
// The first form whose blanks can all be filled is used. {de:river} is the
// river with the French "de" ("de la Seine", "du Rhône"); {del:river} the
// Spanish ("del Ebro").
const DISASTER_FORMS = {
  english: {
    flood: ["the Great Flood of {river}", "the {place} Flood", "the Great Flood of {year}"],
    eruption: ["the Eruption of {volcano}", "the Eruption of {peak}", "the {place} Eruption", "the Great Eruption of {year}"],
    duststorm: ["the Great Dust Storm of {desert}", "the {place} Dust Storm", "the Black Blizzard of {year}"],
    blizzard: ["the Great Blizzard of {year}", "the {place} Blizzard"],
    storm: ["the Great Storm of {year}", "the Tempest of {sea}", "the {place} Hurricane"],
    drought: ["the Great Drought of {year}", "the {place} Drought"],
  },
  french: {
    flood: ["la Grande Crue {de:river}", "la Crue {de:place}", "la Grande Crue de {year}"],
    eruption: ["l'Éruption {de:volcano}", "l'Éruption {de:peak}", "l'Éruption {de:place}"],
    duststorm: ["la Tempête de sable {de:place}"],
    blizzard: ["le Grand Hiver de {year}", "la Tempête de neige {de:place}"],
    storm: ["la Grande Tempête de {year}", "l'Ouragan {de:place}"],
    drought: ["la Grande Sécheresse de {year}"],
  },
  spanish: {
    flood: ["la Gran Riada {del:river}", "la Riada {del:place}", "la Gran Riada de {year}"],
    eruption: ["la Erupción {del:volcano}", "la Erupción {del:peak}", "la Erupción {del:place}"],
    duststorm: ["la Tormenta de polvo {del:place}"],
    blizzard: ["la Gran Nevada de {year}"],
    storm: ["la Gran Tormenta de {year}", "el Huracán {del:place}"],
    drought: ["la Gran Sequía de {year}"],
  },
  german: {
    flood: ["die Große Flut von {year}", "die Flut von {place}"],
    eruption: ["der Ausbruch am {volcano}", "der Große Ausbruch von {year}", "der Ausbruch bei {place}"],
    duststorm: ["der Staubsturm von {place}"],
    blizzard: ["der Große Schneesturm von {year}"],
    storm: ["die Große Sturmflut von {year}", "der Orkan von {place}"],
    drought: ["die Große Dürre von {year}"],
  },
  latin: {
    flood: ["Diluvium Magnum"], eruption: ["Eruptio {volcano}", "Eruptio Magna"], storm: ["Tempestas Magna"],
    duststorm: ["Procella Pulveris"], blizzard: ["Hiems Magna"], drought: ["Siccitas Magna"],
  },
};
const DISASTER_REACH = { river: 2, peak: 3, sea: 2, desert: 2 };
const DISASTER_FEATURES = { river: ["river"], peak: ["peak", "range", "hills"], sea: ["sea", "ocean", "bay", "lake", "strait"], desert: ["desert"] };
function prepForm(prep, n) {
  if (prep === "de") {
    if (/^le /i.test(n)) return `du ${n.slice(3)}`;
    if (/^les /i.test(n)) return `des ${n.slice(4)}`;
    if (/^(la |l')/i.test(n)) return `de ${n}`;
    return /^[aeiouéèêh]/i.test(n) ? `d'${n}` : `de ${n}`;
  }
  if (prep === "del") {
    if (/^el /i.test(n)) return `del ${n.slice(3)}`;
    return `de ${n}`;
  }
  return n;
}
function disasterKindOf(text) {
  for (const [re, k] of DISASTER_KINDS) if (re.test(String(text ?? ""))) return k;
  return null;
}
// The year as written on the map: "1240", "250 BCE" (no "CE"); null in turns.
function yearText() {
  const d = dateNow();
  if (/^Turn /.test(d)) return null;
  return d.replace(/\s+(CE|AD)\s*$/i, "").trim();
}
// The name of the nearest named region of these kinds, within reach.
function featureNear(t, kinds, reach) {
  let best = null;
  for (const r of regions) {
    if (!kinds.includes(r.kind) || !state.names[r.key]) continue;
    let d = Infinity;
    for (const i of r.tiles) { const di = hexDist(t, i); if (di < d) d = di; if (d === 0) break; }
    if (d <= reach && (!best || d < best.d || (d === best.d && r.tiles.length < best.n))) best = { d, n: r.tiles.length, name: state.names[r.key].name };
  }
  return best?.name ?? null;
}
// How the last name came about, for the Chronicle's headlines: the how-many-th
// of its name (the "VII" of "der Ausbruch am Eyjafjallajökull VII") and the
// volcano's own name, so a paper can say "Eyjafjallajökull erupts again".
let disasterNaming = { count: 1, volcano: null };
function disasterName(kind, t, near, pid) {
  const group = civGroup(pid);
  const forms = [...((DISASTER_FORMS[group] ?? DISASTER_FORMS.english)[kind] ?? []), ...DISASTER_FORMS.english[kind], "the Great Calamity"];
  const fill = { place: near?.name ?? null, year: yearText(), volcano: kind === "eruption" ? volcanoName(t % W, Math.floor(t / W)) : null };
  for (const [hole, kinds] of Object.entries(DISASTER_FEATURES)) fill[hole] = featureNear(t, kinds, DISASTER_REACH[hole]);
  for (const f of forms) {
    const holes = [...f.matchAll(/\{(?:\w+:)?(\w+)\}/g)].map((m) => m[1]);
    if (holes.some((h) => !fill[h])) continue;
    const base = f.replace(/\{(?:(\w+):)?(\w+)\}/g, (m, prep, h) => {
      const v = fill[h];
      return prep ? prepForm(prep, v) : f.startsWith("{") ? v : v.replace(/^The /, "the ");
    }).replace(/(^| )the the /g, "$1the ");
    disasterNaming = { count: 1, volcano: fill.volcano ?? null };
    if (free(base)) return claim(base);
    // An active volcano can erupt a dozen times in an age: keep counting
    // ("the Fourteenth Eruption of Etna", "l'Éruption de l'Etna XIV") rather
    // than running out and naming it after something else.
    for (let n = 2; n < 100; n++) {
      const name = /^the /.test(base) ? base.replace(/^the /, `the ${ordinalWord(n)} `) : `${base} ${romanNumeral(n)}`;
      if (free(name)) { disasterNaming.count = n; return claim(name); }
    }
  }
  return null;
}
const ORDINAL_WORDS = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth",
  "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth", "Twentieth"];
function ordinalWord(n) {
  if (ORDINAL_WORDS[n]) return ORDINAL_WORDS[n];
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s}`;
}
function romanNumeral(n) {
  let out = "";
  for (const [v, r] of [[90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= v) { out += r; n -= v; }
  return out;
}
// A volcano's own name, as the game's tile tooltip gives it ("Yeak Laom
// Volcano"), without the word "Volcano" ("the Eruption of Yeak Laom").
// VERIFY: the call for a volcano's name; without it, eruptions are named after
// the peaks or the nearest settlement.
function volcanoName(x, y) {
  const idx = y * W + x;
  const calls = [];
  // (MapFeatures wants a tile number here; given a tile object it logs an
  // error. GameplayMap wants the tile's x and y: given a tile number it logs
  // "Argument conversion failed" for the missing y, so that isn't tried.)
  if (typeof MapFeatures !== "undefined") calls.push(() => MapFeatures.getVolcanoName?.(idx));
  calls.push(() => GameplayMap.getVolcanoName?.(x, y));
  for (const call of calls) {
    const v = safe("volcano name", () => { const r = call(); return r ? compose(String(r)) : null; }, null);
    if (v && !/^LOC_/.test(v)) return v.replace(/\s+(Volcano|Volcan|Volcán|Vulkan|Vulcano)$/i, "").trim() || v;
  }
  return null;
}
// The volcano an eruption belongs to: its own tile, or the nearest volcano
// within two tiles of where the game reported it.
function volcanoNear(t) {
  let best = null;
  for (const v of volcanoTiles) { const d = hexDist(t, v); if (d <= 2 && (!best || d < best.d)) best = { d, v }; }
  return best ? best.v : t;
}

// What a disaster leaves: floods and eruptions enrich the land about them.
// Each turn the yields of the tiles they can reach (river tiles, and the land
// round each volcano) are noted, so a disaster's gain can be measured: the
// extra yields on the tiles about it since the turn before. A flood or
// eruption that leaves more behind than the last one there is the one
// remembered on the map (see claimSpot).
let yieldSnap = null, watched = null;
const yieldsCallable = () => typeof GameplayMap.getYields === "function" || typeof GameplayMap.getYield === "function";
function tileTotal(i) {
  const x = i % W, y = Math.floor(i / W);
  const owner = safe("owner", () => GameplayMap.getOwner(x, y), -1);
  return tileYields(x, y, owner >= 0 ? owner : me())?.total ?? 0;
}
function snapYields() {
  if (!SETTINGS.disasters || !yieldsCallable()) { yieldSnap = null; return; }
  if (!watched) {
    watched = new Set();
    for (let i = 0; i < N; i++) if (riverTile[i] && !water[i]) watched.add(i);
    for (const v of volcanoTiles) { watched.add(v); for (const n of neighbours(v)) if (!water[n]) watched.add(n); }
  }
  const snap = new Map();
  for (const i of watched) if (revealed(i % W, Math.floor(i / W))) snap.set(i, tileTotal(i));
  yieldSnap = snap;
}
function disasterGain(kind, t) {
  if (!yieldSnap) return 0;
  const reach = kind === "flood" ? 2 : 1;
  let gain = 0;
  for (const [i, before] of yieldSnap) {
    if (hexDist(t, i) > reach) continue;
    const now = tileTotal(i);
    if (now > before) gain += now - before;
  }
  return gain;
}
// Labels from before gains were measured: of two of the same kind of disaster
// on the same spot, the first is kept (eruptions placed on their volcano).
// Cheap (there are few disasters), so it's simply checked every turn.
function tidyDisasters() {
  let changed = false;
  const live = Object.entries(state.names).filter(([, e]) => e.kind === "disaster" && !e.retiredK);
  for (const [, e] of live) {
    if (e.dk !== "eruption") continue;
    const v = volcanoNear(e.y * W + e.x);
    if (v !== e.y * W + e.x) { e.x = v % W; e.y = Math.floor(v / W); changed = true; }
  }
  live.sort(([, a], [, b]) => (b.gain ?? 0) - (a.gain ?? 0) || (a.k ?? 0) - (b.k ?? 0));
  const kept = [];
  for (const [, e] of live) {
    const t = e.y * W + e.x;
    const over = kept.find((k) => k.dk === e.dk && hexDist(t, k.y * W + k.x) <= SPOT.disasterRadius);
    if (over) { e.retiredK = e.k ?? tickNow(); e.overshadowed = true; e.givenWay = over.name; changed = true; log(`${e.name}: ${over.name} keeps the spot`); }
    else kept.push(e);
  }
  return changed;
}

function recordDisaster(kind, x, y) {
  if (!SETTINGS.disasters || !W || !(x >= 0 && y >= 0 && x < W && y < H)) return false;
  if (!revealed(x, y)) return false;
  let t = y * W + x;
  const now = tickNow();
  if (kind === "eruption") { t = volcanoNear(t); x = t % W; y = Math.floor(t / W); }
  // One disaster reported tile by tile (or twice) is one disaster.
  for (const e of Object.values(state.names)) {
    if (e.kind === "disaster" && e.dk === kind && now - (e.k ?? 0) <= 3 && hexDist(t, e.y * W + e.x) <= 6) return false;
  }
  const close = settlementsNear(t)[0];
  const near = close && close.d <= 8 ? close : null;
  const owner = safe("owner", () => GameplayMap.getOwner(x, y), -1);
  const pid = owner >= 0 ? owner : near?.pid ?? me();
  const name = disasterName(kind, t, near, pid);
  if (!name) return false;
  let key = `disaster:${t}:${now}`;
  for (let i = 2; state.names[key]; i++) key = `disaster:${t}:${now}:${i}`;
  // The year goes beneath, as for a battle (unless the name already gives it).
  const year = yearText();
  state.names[key] = { name, kind: "disaster", dk: kind, x, y, angle: 0, date: year && !name.includes(year) ? year : null, k: now, gain: disasterGain(kind, t) };
  claimSpot(key, state.names[key]);
  const mine = owner === me() || (!!near?.mine && near.d <= 6);
  if (mine) tellChronicle({ type: "disaster", name, kind, near: near?.name ?? null, mine, gain: state.names[key].gain,
    ...(disasterNaming.count > 1 ? { count: disasterNaming.count } : {}), ...(disasterNaming.volcano ? { volcano: disasterNaming.volcano } : {}) });
  log(`Disaster: ${name} (${kind}) at ${x},${y}`);
  return true;
}
function plotXY(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return v >= 0 && W ? { x: v % W, y: Math.floor(v / W) } : null;
  if (typeof v === "object" && Number(v.x) >= 0 && Number(v.y) >= 0) return { x: Number(v.x), y: Number(v.y) };
  return null;
}
function onRandomEvent(data) {
  if (!ready) return;
  safe("disaster event", () => {
    const type = data?.eventType ?? data?.randomEventType ?? data?.type;
    const row = safe("event row", () => GameInfo.RandomEvents?.lookup?.(type), null);
    const text = `${row?.RandomEventType ?? ""} ${row?.Name ? compose(row.Name) : ""} ${typeof type === "string" ? type : ""}`;
    const at = plotXY(data?.location ?? data?.plot ?? data?.plotIndex ?? (data?.x !== undefined ? { x: data.x, y: data.y } : null));
    const kind = disasterKindOf(text);
    if (kind && at && recordDisaster(kind, at.x, at.y)) { save(); renderLabels(); }
  }, null);
}
const disasterSeen = new Set();
function checkNotification(id) {
  if (id === null || id === undefined) return false;
  const key = JSON.stringify(id);
  if (disasterSeen.has(key)) return false;
  disasterSeen.add(key);
  const n = safe("notification", () => Game.Notifications.find(id), null);
  if (!n) return false;
  const typeName = String(safe("notification type", () => GameInfo.Notifications?.lookup?.(n.Type)?.NotificationType, null)
    ?? safe("notification type", () => Game.Notifications.getTypeName?.(n.Type), null) ?? "");
  const text = [n.Message, n.Summary].filter(Boolean).map((s) => compose(String(s))).join(" ");
  const at = plotXY(n.Location ?? n.location);
  if (!at) return false;
  // The type is the surest sign; the words of the message count only when the
  // type is some kind of event.
  const kind = disasterKindOf(typeName) ?? (/RANDOM|DISASTER|EVENT|WEATHER/i.test(typeName) ? disasterKindOf(text) : null);
  return kind ? recordDisaster(kind, at.x, at.y) : false;
}
function scanNotifications() {
  if (!SETTINGS.disasters) return false;
  if (typeof Game.Notifications?.getIdsForPlayer !== "function") return false;
  const ids = safe("notifications", () => Game.Notifications.getIdsForPlayer(me()) ?? [], []);
  let changed = false;
  for (const id of ids) changed = checkNotification(id) || changed;
  return changed;
}

// ---------------------------------------------------------------- Quarters
// An urban tile whose buildings yield far more than the rest of the realm's
// (good adjacency usually) earns a name, as famous quarters did: the Latin
// Quarter for learning, the Arsenal for industry, the Exchange for trade.
// The name follows the tile's chief yield and comes from the owner's own
// history (QUARTER_CIV) where there's one, and once given it stays, as such
// names do (unless the buildings are gone). Settlement centres don't count.
const QUARTERS = {
  factor: 1.6,   // a tile's yields must be at least this many times the realm's typical built-up tile...
  min: { AGE_ANTIQUITY: 8, AGE_EXPLORATION: 14, AGE_MODERN: 22 },   // ...and at least this much in all
  perSettlements: 2,   // at most one named quarter per this many of the owner's settlements (and 12 in all)
};
const QUARTER_KIND = { YIELD_SCIENCE: "science", YIELD_CULTURE: "culture", YIELD_GOLD: "gold", YIELD_PRODUCTION: "production",
  YIELD_FOOD: "food", YIELD_HAPPINESS: "happiness", YIELD_DIPLOMACY: "influence" };
const QUARTER_NAMES = {
  english: {
    science: ["the Latin Quarter", "Academy Hill", "the Scholars' Quarter", "Observatory Hill", "the College Close"],
    culture: ["the Artists' Quarter", "Theatre Row", "the Muses' Quarter", "Gallery Street", "the Bohemian Quarter"],
    gold: ["the Merchants' Quarter", "the Exchange", "Golden Row", "the Bankers' Quarter", "Counting-House Street"],
    production: ["the Arsenal", "Forge Row", "the Foundry Quarter", "the Ironworks", "Smiths' Lane"],
    food: ["the Market Gardens", "Granary Row", "the Corn Exchange", "the Bread Market", "Mill Street"],
    happiness: ["the Pleasure Gardens", "the Promenade", "the Festival Quarter", "Fountain Square"],
    influence: ["Embassy Row", "the Diplomatic Quarter", "Envoys' Court", "the Chancery"],
  },
  french: {
    science: ["le Quartier latin", "le Quartier des Écoles", "la Colline de l'Observatoire", "la Montagne des Savants"],
    culture: ["le Quartier des Artistes", "la Rue des Théâtres", "la Butte des Peintres", "le Quartier des Muses"],
    gold: ["le Quartier des Marchands", "la Bourse", "la Rue des Changeurs", "le Quartier des Banquiers"],
    production: ["l'Arsenal", "la Rue des Forges", "le Quartier des Fonderies", "les Ateliers"],
    food: ["les Halles", "le Marché aux Grains", "la Rue des Moulins", "le Marché aux Herbes"],
    happiness: ["les Jardins", "la Promenade", "le Quartier des Fêtes", "la Place des Fontaines"],
    influence: ["le Quartier des Ambassades", "la Chancellerie", "la Cour des Envoyés"],
  },
  spanish: {
    science: ["el Barrio Latino", "el Barrio de las Escuelas", "la Colina del Observatorio"],
    culture: ["el Barrio de los Artistas", "la Calle de los Teatros", "el Barrio de las Musas"],
    gold: ["el Barrio de los Mercaderes", "la Lonja", "la Calle de los Cambistas"],
    production: ["la Atarazana", "la Calle de las Fraguas", "el Barrio de las Fundiciones"],
    food: ["la Alhóndiga", "el Mercado de Granos", "la Calle de los Molinos"],
    happiness: ["la Alameda", "los Jardines", "el Paseo"],
    influence: ["el Barrio de las Embajadas", "la Cancillería"],
  },
  german: {
    science: ["das Gelehrtenviertel", "das Universitätsviertel", "der Sternwartenberg"],
    culture: ["das Künstlerviertel", "die Theatergasse", "das Musenviertel"],
    gold: ["das Kaufmannsviertel", "die Börse", "die Wechslergasse"],
    production: ["das Zeughaus", "die Schmiedegasse", "das Gießereiviertel"],
    food: ["der Kornmarkt", "die Markthalle", "die Mühlengasse"],
    happiness: ["der Lustgarten", "die Promenade", "der Prater"],
    influence: ["das Gesandtenviertel", "die Kanzlei"],
  },
  latin: {
    science: ["Vicus Scholarum", "Collis Academiae"],
    culture: ["Vicus Artificum", "Theatrum"],
    gold: ["Forum Mercatorum", "Vicus Argentarius"],
    production: ["Armamentarium", "Vicus Fabrorum"],
    food: ["Forum Frumentarium", "Horrea"],
    happiness: ["Horti", "Ambulatio"],
    influence: ["Vicus Legatorum", "Tabularium"],
  },
};

// Each civ's own famous quarters, from its history, used first in its
// settlements: the kind of place each was famous for decides the yield it
// stands for. A kind a civ has no names for falls back to its language's
// list (QUARTER_NAMES), then to English.
const QUARTER_CIV = {
  CIVILIZATION_ROME: { science: ["Argiletum", "Athenaeum"], culture: ["Campus Martius", "Circus Flaminius"],
    gold: ["Emporium", "Vicus Tuscus"], production: ["Navalia", "Subura"], food: ["Forum Holitorium", "Forum Boarium"],
    happiness: ["Circus Maximus", "Horti Sallustiani"], influence: ["Graecostasis", "Tabularium"] },
  CIVILIZATION_GREECE: { science: ["the Academy", "the Lyceum"], culture: ["the Odeion", "the Theatre of Dionysos"],
    gold: ["the Agora", "the Emporion"], production: ["the Kerameikos", "the Kolonos Agoraios"],
    happiness: ["the Stadion", "the Gymnasion"], influence: ["the Prytaneion", "the Pnyx"] },
  CIVILIZATION_EGYPT: { science: ["Per Ankh", "the Mouseion"], culture: ["Ipet-Sut"], production: ["Set Maat"],
    food: ["the Granaries of Amun"] },
  CIVILIZATION_HAN: { science: ["Taixue", "the Shiqu Pavilion"], culture: ["Yuefu"], gold: ["the East Market", "the West Market"],
    production: ["Tieguan"], food: ["the Ever-Normal Granary"], happiness: ["Shanglin Park"], influence: ["Da Honglu"] },
  CIVILIZATION_PERSIA: { gold: ["the Royal Treasury"], happiness: ["Pairidaeza"], influence: ["the Apadana", "the Gate of All Nations"] },
  CIVILIZATION_MAURYA: { science: ["Takshashila"] },
  CIVILIZATION_KHMER: { science: ["Preah Khan"], food: ["the West Baray"], happiness: ["the Terrace of the Elephants"] },
  CIVILIZATION_CARTHAGE: { gold: ["the Merchant Harbour"], production: ["the Cothon"], influence: ["Byrsa"] },
  CIVILIZATION_ABBASID: { science: ["Bayt al-Hikma"], culture: ["Suq al-Warraqin"], gold: ["al-Karkh"],
    production: ["Dar al-Tiraz"], happiness: ["the Gardens of al-Khuld"], influence: ["Dar al-Khilafa"] },
  CIVILIZATION_NORMAN: { culture: ["the Scriptorium"], gold: ["the Exchequer"], influence: ["the Curia Regis"] },
  CIVILIZATION_SPAIN: { science: ["la Escuela de Traductores"], culture: ["el Barrio de las Letras"],
    gold: ["la Casa de Contratación", "la Lonja"], production: ["las Atarazanas"], food: ["la Alhóndiga"],
    happiness: ["el Paseo del Prado", "la Alameda de Hércules"], influence: ["el Alcázar"] },
  CIVILIZATION_MONGOLIA: { gold: ["the Saracen Quarter"], production: ["the Craftsmen's Quarter"], happiness: ["the Silver Tree"] },
  CIVILIZATION_INCA: { science: ["Yachaywasi"], production: ["Acllawasi"], food: ["the Qollqa"], happiness: ["Huacaypata"] },
  CIVILIZATION_SONGHAI: { science: ["Sankore"] },
  CIVILIZATION_MING: { science: ["Guozijian", "the Hanlin Academy"], gold: ["Dashilan"], production: ["the Longjiang Shipyard"],
    happiness: ["the Qinhuai River"], influence: ["Huitong Guan"] },
  CIVILIZATION_QING: { science: ["Guozijian", "the Hanlin Academy"], culture: ["Liulichang"], gold: ["the Thirteen Factories", "Dashilan"],
    production: ["the Jiangnan Arsenal"], happiness: ["Yuanmingyuan"], influence: ["the Zongli Yamen"] },
  CIVILIZATION_AMERICA: { science: ["Harvard Yard"], culture: ["Broadway", "Greenwich Village"], gold: ["Wall Street"],
    production: ["the Navy Yard"], food: ["Fulton Market"], happiness: ["Central Park", "Coney Island"], influence: ["Embassy Row"] },
  CIVILIZATION_FRENCH_EMPIRE: { science: ["le Quartier latin", "la Montagne Sainte-Geneviève"], culture: ["Montmartre", "Montparnasse"],
    gold: ["la Bourse", "le Palais-Royal"], production: ["l'Arsenal", "le Faubourg Saint-Antoine"], food: ["les Halles"],
    happiness: ["les Grands Boulevards", "les Tuileries"], influence: ["le Quai d'Orsay"] },
  CIVILIZATION_GREAT_BRITAIN: { science: ["Bloomsbury"], culture: ["the West End", "Covent Garden"], gold: ["the City", "Lombard Street"],
    production: ["the Arsenal", "the Docklands"], food: ["Smithfield", "Billingsgate"], happiness: ["Vauxhall Gardens"],
    influence: ["Whitehall", "Downing Street"] },
  CIVILIZATION_PRUSSIA: { science: ["Unter den Linden"], culture: ["die Museumsinsel"], gold: ["der Gendarmenmarkt"],
    production: ["das Zeughaus", "die Borsig-Werke"], happiness: ["der Tiergarten", "Sanssouci"], influence: ["die Wilhelmstraße"] },
  CIVILIZATION_RUSSIA: { science: ["Vasilyevsky Island"], culture: ["Nevsky Prospect"], gold: ["Kitay-gorod", "Gostiny Dvor"],
    production: ["the Admiralty", "the Putilov Works"], food: ["Okhotny Ryad"], happiness: ["the Summer Garden"], influence: ["the German Quarter"] },
  CIVILIZATION_MEIJI: { science: ["Hongō"], culture: ["Ueno"], gold: ["Nihonbashi", "Kabutochō"], production: ["the Yokosuka Arsenal", "the Tomioka Silk Mill"],
    food: ["Tsukiji"], happiness: ["Asakusa", "Ginza"], influence: ["Kasumigaseki", "the Rokumeikan"] },
  CIVILIZATION_MEXICO: { science: ["San Ildefonso"], culture: ["Coyoacán"], gold: ["el Parián"], food: ["la Merced"],
    happiness: ["la Alameda Central", "Chapultepec"], influence: ["el Zócalo"] },
  CIVILIZATION_MUGHAL: { culture: ["the Kitabkhana"], gold: ["Chandni Chowk"], production: ["the Karkhanas"],
    happiness: ["Shalimar Bagh"], influence: ["the Diwan-i-Am"] },
  CIVILIZATION_OTTOMANS: { science: ["the Süleymaniye Medreses"], gold: ["the Grand Bazaar"], production: ["the Tersane-i Amire", "Tophane"],
    food: ["the Spice Bazaar"], happiness: ["Sadabad"], influence: ["the Sublime Porte"] },
  CIVILIZATION_SIAM: { gold: ["Yaowarat"], happiness: ["Sanam Luang"] },
  CIVILIZATION_BUGANDA: { influence: ["Mengo"] },
  CIVILIZATION_NEPAL: { gold: ["Asan Tole"], influence: ["Durbar Square"] },
};

// A tile's yields: total and chief kind. VERIFY: GameplayMap.getYields(plot,
// player) (pairs of yield type and amount), else getYield per yield type.
let yieldRows = null, quarterWarned = false;
function tileYields(x, y, pid) {
  yieldRows ??= safe("yields", () => [...GameInfo.Yields], []);
  const idx = safe("plot index", () => (typeof GameplayMap.getIndexFromXY === "function" ? GameplayMap.getIndexFromXY(x, y) : y * W + x), y * W + x);
  const byType = new Map();
  const list = safe("tile yields", () => (typeof GameplayMap.getYields === "function" ? GameplayMap.getYields(idx, pid) : null), null);
  if (Array.isArray(list) && list.length) {
    for (const v of list) {
      const t = Array.isArray(v) ? v[0] : v?.yieldType ?? v?.type;
      const a = Number(Array.isArray(v) ? v[1] : v?.amount ?? v?.value) || 0;
      const row = yieldRows.find((r) => r.$hash === t || r.YieldType === t || r.$index === t);
      if (row) byType.set(row.YieldType, (byType.get(row.YieldType) ?? 0) + a);
    }
  } else if (typeof GameplayMap.getYield === "function") {
    for (const r of yieldRows) {
      const a = Number(safe("tile yield", () => GameplayMap.getYield(x, y, r.$index ?? r.$hash, pid), 0)) || 0;
      if (a) byType.set(r.YieldType, a);
    }
  }
  if (!byType.size) {
    const callable = typeof GameplayMap.getYields === "function" || typeof GameplayMap.getYield === "function";
    if (!callable && !quarterWarned) { quarterWarned = true; log("Quarters: no call for a tile's yields found; quarters won't be named"); }
    return callable ? { total: 0, kind: "gold" } : null;
  }
  let total = 0, chief = null, best = -Infinity;
  for (const [t, a] of byType) { total += a; if (QUARTER_KIND[t] && a > best) { best = a; chief = t; } }
  return { total, kind: QUARTER_KIND[chief] ?? "gold" };
}

// Built-up tiles (one or more finished buildings, not the settlement centre)
// of each player's settlements: tile -> { pid, city, x, y }.
function builtTiles() {
  const out = new Map();
  for (const p of safe("players", () => Players.getAlive(), [])) {
    if (!SETTINGS.quartersForAll && p.id !== me()) continue;
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      const centre = c.location;
      for (const id of safe("constructibles", () => c.Constructibles?.getIds?.() ?? [], [])) {
        const con = safe("constructible", () => Constructibles.getByComponentID(id), null);
        if (!con || con.complete === false) continue;
        if (!conRows.has(con.type)) conRows.set(con.type, safe("con type", () => GameInfo.Constructibles.lookup(con.type), null));
        if (conRows.get(con.type)?.ConstructibleClass !== "BUILDING") continue;
        const loc = con.location;
        if (!loc || !(loc.x >= 0) || (loc.x === centre.x && loc.y === centre.y)) continue;
        const t = loc.y * W + loc.x;
        if (!out.has(t)) out.set(t, { pid: p.id, city: shownName(compose(c.name)), x: loc.x, y: loc.y });
      }
    }
  }
  return out;
}

// The civ's own names for the kind first, then its language's, then English.
function quarterName(kind, pid) {
  const own = QUARTER_CIV[civType(pid)]?.[kind] ?? [];
  const lang = (QUARTER_NAMES[civGroup(pid)] ?? QUARTER_NAMES.english)[kind] ?? [];
  const list = [...own, ...lang, ...(QUARTER_NAMES.english[kind] ?? QUARTER_NAMES.english.gold)];
  const n = list.find(free);
  if (n) return claim(n);
  for (const r of ["II", "III", "IV", "V", "VI"]) if (free(`${list[0]} ${r}`)) return claim(`${list[0]} ${r}`);
  return null;
}

let lastQuarterTurn = -1;
function updateQuarters() {
  if (!SETTINGS.quarters) return false;
  const turn = turnNow();
  if (turn === lastQuarterTurn) return false;   // once a turn is plenty
  lastQuarterTurn = turn;
  let changed = false;
  // Named quarters whose tile no settlement holds any more lose their name.
  for (const [key, n] of Object.entries(state.names)) {
    if (n?.kind !== "quarter") continue;
    if (safe("owner", () => GameplayMap.getOwner(n.x, n.y), 0) < 0) { state.used = state.used.filter((u) => u !== n.name); delete state.names[key]; changed = true; }
  }
  const tiles = builtTiles();
  if (!tiles.size) return changed;
  // Each owner's tiles judged against that owner's own realm.
  const byOwner = new Map();
  for (const [t, info] of tiles) {
    const y = tileYields(info.x, info.y, info.pid);
    if (!y) return changed;
    if (!byOwner.has(info.pid)) byOwner.set(info.pid, []);
    byOwner.get(info.pid).push({ t, ...info, ...y });
  }
  const floor = QUARTERS.min[ageType()] ?? QUARTERS.min.AGE_EXPLORATION;
  for (const [pid, list] of byOwner) {
    const sorted = list.map((q) => q.total).sort((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const bar = Math.max(floor, typical * QUARTERS.factor);
    const settlements = safe("cities", () => Players.get(pid).Cities.getCities().length, 1);
    const cap = Math.min(12, Math.max(1, Math.ceil(settlements / QUARTERS.perSettlements)));
    let named = Object.values(state.names).filter((n) => n?.kind === "quarter" && n.pid === pid).length;
    for (const q of list.filter((q) => q.total >= bar).sort((a, b) => b.total - a.total)) {
      if (named >= cap) break;
      const key = `quarter:${q.t}`;
      if (state.names[key] || !revealed(q.x, q.y)) continue;
      const name = quarterName(q.kind, pid);
      if (!name) continue;
      state.names[key] = { name, kind: "quarter", x: q.x, y: q.y, angle: 0, date: dateNow(), city: q.city, yield: q.kind, pid };
      named++;
      changed = true;
      if (pid === me()) tellChronicle({ type: "quarter", name, city: q.city, yield: q.kind });
      log(`Named quarter: ${name} in ${q.city} (${q.total} ${q.kind}-led, bar ${bar.toFixed(1)})`);
    }
  }
  return changed;
}

// The "Est." line hangs from the settlement's own banner, just under its
// name, so it sits right beneath the banner whatever its size or position
// (and whatever other mods do to banners). Settlements whose banner can't be
// found get a line pinned to the map instead.
const estTags = new Map();   // banner name element -> our line (placed beside it, never inside)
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
// Text with every such letter reduced to its bare form ("Bien Dong"), for
// matching a banner whose text was made drawable against the real name.
function glyphBare(text) {
  let out = "";
  for (const ch of String(text ?? "")) { const alts = GLYPH_FALLBACK.get(ch); out += alts ? alts[alts.length - 1] : ch; }
  return out;
}

function plainText(el) {
  // The name's own text, ignoring anything another mod may have put inside it.
  let t = "";
  for (const n of Array.from(el.childNodes ?? [])) if (n.nodeType === 3) t += n.textContent;
  return (t || el.textContent || "").trim().toLowerCase();
}
function makeEstTag() {
  const tag = document.createElement("div");
  Object.assign(tag.style, { position: "absolute", left: "50%", top: "100%", marginTop: `${SETTINGS.estBelowBanner}rem`,
    transform: "translateX(-50%)", whiteSpace: "nowrap", pointerEvents: "auto", cursor: "pointer", textTransform: "none",
    fontFamily: "BodyFont, serif", fontSize: "0.8rem", fontWeight: "normal", letterSpacing: "0.1em",
    textAlign: "center", lineHeight: "1.3",
    color: "#f6ead0", opacity: "1", padding: "0.05rem 0.5rem", borderRadius: "0.3rem",
    backgroundColor: "rgba(24,18,10,0.6)", textShadow: "0 0 0.2rem rgba(0,0,0,0.9)" });
  return tag;
}
let wantCache = null, wantAt = 0;
const wantTile = new Map();   // banner name -> its settlement's tile, for the history card
function decorateBanners(force) {
  const done = new Set();
  if (!state.towns) return done;
  // The list of founding dates only changes when settlements do, so the
  // once-a-second refresh reuses it for a few seconds.
  let want;
  if (!force && wantCache && Date.now() - wantAt < 5000) want = wantCache;
  else {
    want = new Map();
    wantTile.clear();
    const known = SETTINGS.showConquered ? chronicleHandovers() : null;
    for (const [t, town] of Object.entries(state.towns)) {
      // Yours: also from the Book of Ages record. Others': only dates seen
      // first-hand, since the chronicle doesn't know when they were founded.
      const mine = town.o === me();
      const d = !SETTINGS.showFounded ? null : mine ? foundedDate(t, town) : SETTINGS.foundedForAll ? town.d : null;
      // Beneath it, the latest change of hands ("Conquered 1890 CE").
      const h = known && (mine || SETTINGS.foundedForAll) ? handoverLine(lastHandover(t, town, known)) : null;
      // The seat of your colonies (Colonial Settlement Names): "Seat of the Viceroy".
      const seat = mine ? safe("seat", () => globalThis.tgColonialSeat?.(), null) : null;
      const sl = seat && seat.x === Number(t) % W && seat.y === Math.floor(Number(t) / W) ? seat.title : null;
      const lines = [d ? `Est. ${d}` : null, h, sl].filter(Boolean);
      if (lines.length) { want.set(String(town.n).trim().toLowerCase(), lines.join("\n")); wantTile.set(String(town.n).trim().toLowerCase(), t); }
    }
    for (const [k, d] of [...want]) { const b = glyphBare(k); if (b !== k && !want.has(b)) { want.set(b, d); wantTile.set(b, wantTile.get(k)); } }
    wantCache = want; wantAt = Date.now();
  }
  const names = safe("banner names", () => Array.from(document.querySelectorAll(".city-banner__name")), []);
  const seen = new Set();
  // Banners showing a title from Geographic Titles: match them by original name.
  const alias = new Map();
  for (const [orig, shown] of globalThis.tgDisplayNames ?? []) {
    alias.set(String(shown).toLowerCase(), String(orig).toLowerCase());
    alias.set(glyphBare(String(shown).toLowerCase()), String(orig).toLowerCase());
  }
  for (const nameEl of names) {
    seen.add(nameEl);
    const raw = plainText(nameEl);
    const key = alias.get(raw) ?? alias.get(glyphBare(raw)) ?? raw;
    const d = want.get(key) ?? want.get(glyphBare(key));
    const host = nameEl.parentElement;
    // Clicking the name itself: the game opens the city, and its history shows too.
    if (host && !host.dataset?.tgHistoryHook) {
      host.dataset.tgHistoryHook = "1";
      host.addEventListener("click", () => {
        if (!SETTINGS.historyOnBanner) return;
        const t = safe("banner tile", () => tileForBanner(plainText(nameEl)), null);
        if (t !== null && t !== undefined) setTimeout(() => openHistory(t), 80);
      });
    }
    let tag = estTags.get(nameEl);
    if (tag && tag.parentElement !== host) { tag.parentElement?.removeChild(tag); estTags.delete(nameEl); tag = null; }
    if (!d || !host) { if (tag) { host?.removeChild(tag); estTags.delete(nameEl); } continue; }
    if (!tag) {
      tag = makeEstTag();
      // Clicking it opens the settlement's history (and not the game's city screen).
      const stop = (ev) => { ev.stopPropagation?.(); ev.stopImmediatePropagation?.(); };
      tag.addEventListener("mousedown", stop);
      tag.addEventListener("pointerdown", stop);
      tag.addEventListener("click", (ev) => { stop(ev); ev.preventDefault?.(); if (tag.dataset.tile) openHistory(tag.dataset.tile); });
      // The line is placed against the banner's name row; that row needs to be
      // positioned, but only change it if it isn't already.
      safe("banner style", () => {
        const pos = typeof getComputedStyle === "function" ? getComputedStyle(host).position : host.style.position;
        if (!pos || pos === "static") host.style.position = "relative";
      }, null);
      host.appendChild(tag);
      estTags.set(nameEl, tag);
    }
    // A row each: "Est. 1240 BCE", and beneath it "Conquered 1890 CE".
    if (tag.dataset.text !== d) {
      tag.dataset.text = d;
      while (tag.firstChild) tag.removeChild(tag.firstChild);
      for (const line of d.split("\n")) { const row = document.createElement("div"); row.textContent = line; tag.appendChild(row); }
    }
    const tileKey = wantTile.get(key) ?? wantTile.get(glyphBare(key));
    if (tileKey !== undefined && tag.dataset.tile !== String(tileKey)) tag.dataset.tile = String(tileKey);
    tag.style.display = SETTINGS.showLabels ? "block" : "none";
    tag.style.opacity = String((atlas ? 0.4 : 1) * fadeFor("est"));
    done.add(key);
  }
  // Banners the game has thrown away.
  for (const [nameEl, tag] of estTags) {
    if (seen.has(nameEl)) continue;
    tag.parentElement?.removeChild(tag);
    estTags.delete(nameEl);
  }
  return done;
}

// --------------------------------------------------- Settlement histories
// Clicking a settlement's "Est." line (or choosing "History of..." after
// Ctrl+N on it) opens its story: the chronicle's account of one of yours
// (founding, new names, changes of hands, wonders, roads, trade, charters),
// what this mod saw of anyone else's; the battle it was named for, battles
// fought close by, its named quarters, and settlements named after it.
let historyCard = null;
function townHistory(t) {
  const town = state.towns?.[t];
  if (!town) return null;
  const tile = Number(t), x = tile % W, y = Math.floor(tile / W);
  const lines = [];
  const ec = safe("stories", () => globalThis.tgChronicle?.settlementStories?.() ?? [], []);
  const story = ec.find((st) => st.name === town.n);
  if (story) lines.push(...story.lines);
  else {
    const d = town.d ?? (town.o === me() ? foundedDate(t, town) : null);
    if (d) lines.push({ date: d, text: "Founded." });
    const h = handoverLine(lastHandover(t, town, chronicleHandovers()));
    if (h) lines.push({ date: null, text: `${h}.` });
  }
  const near = (kind, r) => Object.values(state.names).filter((e) => e.kind === kind && hexDist(tile, e.y * W + e.x) <= r)
    .sort((a, b) => (a.k ?? 0) - (b.k ?? 0));
  const field = safe("field", () => globalThis.tgTitles?.field?.(`${x},${y}`) ?? null, null);
  const esc = String(town.n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const after = new RegExp(`(^|[\\s-])${esc}$`);
  const children = Object.values(state.towns).filter((o) => o !== town && o.o === town.o && after.test(String(o.n))).map((o) => o.n);
  return { name: town.n, est: [town.d ?? foundedDate(t, town) ? `Est. ${town.d ?? foundedDate(t, town)}` : null].filter(Boolean),
    lines, field, battles: near("battle", 2), quarters: near("quarter", 3), children };
}
// The settlement a banner's name belongs to (its tile), by the name shown,
// a Geographic Title's original, or the name without accents.
function tileForBanner(raw) {
  const key = String(raw ?? "").trim().toLowerCase();
  const alias = new Map();
  for (const [orig, shown] of globalThis.tgDisplayNames ?? []) { alias.set(String(shown).toLowerCase(), String(orig).toLowerCase()); alias.set(glyphBare(String(shown).toLowerCase()), String(orig).toLowerCase()); }
  const want = alias.get(key) ?? alias.get(glyphBare(key)) ?? key;
  if (wantTile.has(want)) return wantTile.get(want);
  for (const [t, town] of Object.entries(state.towns ?? {})) {
    const n = String(town.n).trim().toLowerCase();
    if (n === want || glyphBare(n) === glyphBare(want)) return t;
  }
  return null;
}
function closeHistory() {
  historyCard?.parentElement?.removeChild(historyCard);
  historyCard = null;
  // And any left on the screen from before (another copy of this script, after
  // restarts, could leave one this copy has no hold on).
  safe("old cards", () => { for (const el of Array.from(document.querySelectorAll("[data-tg-history]"))) el.parentElement?.removeChild(el); }, null);
  window.removeEventListener("keydown", historyKey, true);
  window.removeEventListener("mousedown", historyAway, true);
}
// A click anywhere else (on the map, another banner) puts the history away.
// (Not a click on Civic Heraldry's large view of the arms, opened from the card.)
const inArmsView = (el) => { for (let n = el; n; n = n.parentElement) if (n.getAttribute?.("data-tg-arms-big")) return true; return false; };
const armsViewOpen = () => safe("arms view", () => !!document.querySelector("[data-tg-arms-big]"), false);
function historyAway(ev) { if (historyCard && !historyCard.contains(ev.target) && !inArmsView(ev.target)) closeHistory(); }
function historyKey(ev) { if ((ev.key === "Escape" || ev.code === "Escape") && !armsViewOpen()) { ev.stopPropagation?.(); closeHistory(); } }
function openHistory(t) {
  const h = safe("history", () => townHistory(t), null);
  if (!h) return;
  closeHistory();
  const card = namingBox({ top: "12%", width: "30rem", textAlign: "left", padding: "0.9rem 1.2rem 0.8rem", boxShadow: "0 0.4rem 1.6rem rgba(0,0,0,0.6)",
    maxHeight: "70vh", overflowY: "auto", cursor: "pointer" });
  card.setAttribute("data-tg-history", "1");
  // Clicking the card itself closes it too.
  card.addEventListener("click", (ev) => { ev.stopPropagation?.(); closeHistory(); });
  const line = (text, style, parent = card) => {
    const d = document.createElement("div");
    d.textContent = glyphSafe(text);
    Object.assign(d.style, style);
    parent.appendChild(d);
    return d;
  };
  // The name, with the city's arms beside it if Civic Heraldry gives it any.
  const head = document.createElement("div");
  Object.assign(head.style, { display: "flex", flexDirection: "row", alignItems: "center" });
  card.appendChild(head);
  const tile = Number(t);
  const arms = W ? safe("arms", () => globalThis.tgHeraldry?.badge?.(tile % W, Math.floor(tile / W), 5) ?? null, null) : null;
  // (Click the shield to see it large.)
  if (arms) { arms.style.marginRight = "0.8rem"; head.appendChild(arms); }
  line(h.name, { fontSize: "1.35rem", color: "#f6e7c1" }, head);
  if (h.est.length || h.field) line(upFirst([...h.est, h.field ? `named for the ${String(h.field).replace(/^The /, "")}` : null].filter(Boolean).join(", ")), { fontSize: "0.85rem", fontStyle: "italic", opacity: "0.75", marginBottom: "0.5rem" });
  const section = (title) => line(title, { fontSize: "0.9rem", color: "#e8d3a2", marginTop: "0.55rem", marginBottom: "0.15rem", borderBottom: "1px solid rgba(214,190,140,0.3)" });
  // Its arms in words, from Civic Heraldry: what they show, the blazon, why.
  const ad = W ? safe("arms text", () => globalThis.tgHeraldry?.describeAt?.(tile % W, Math.floor(tile / W)) ?? null, null) : null;
  if (ad) {
    section("Arms");
    line(ad.plain, { fontSize: "0.9rem", lineHeight: "1.4" });
    line(ad.blazon, { fontSize: "0.8rem", fontStyle: "italic", opacity: "0.8", lineHeight: "1.35", marginTop: "0.1rem" });
    line(`${ad.why}${ad.date ? `, granted ${ad.date}` : ""}.${ad.motto ? ` Motto: “${ad.motto}”` : ""}`, { fontSize: "0.8rem", opacity: "0.75", lineHeight: "1.35", marginTop: "0.1rem" });
  }
  if (h.lines.length) {
    section("History");
    for (const l of h.lines) line(`${l.date ? `${l.date}: ` : ""}${l.text}`, { fontSize: "0.9rem", lineHeight: "1.4", marginBottom: "0.15rem" });
  }
  if (h.battles.length) {
    section("Battles fought close by");
    for (const b of h.battles) line(`${upFirst(b.name)}${b.date ? `, ${b.date}` : ""}${b.fell ? ` (${b.fell} fell)` : ""}`, { fontSize: "0.9rem", lineHeight: "1.4" });
  }
  if (h.quarters.length) {
    section("Named quarters");
    for (const q of h.quarters) line(upFirst(q.name), { fontSize: "0.9rem", lineHeight: "1.4" });
  }
  if (h.children.length) {
    section("Named after it");
    line(h.children.join(", "), { fontSize: "0.9rem", lineHeight: "1.4" });
  }
  if (!h.lines.length && !h.battles.length && !h.quarters.length && !h.children.length) line("Nothing is recorded of it yet.", { fontSize: "0.9rem", opacity: "0.75" });
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", flexDirection: "row", justifyContent: "flex-end", marginTop: "0.6rem" });
  row.appendChild(namingButton("Close", closeHistory));
  card.appendChild(row);
  window.addEventListener("keydown", historyKey, true);
  document.body.appendChild(card);
  historyCard = card;
  // (Armed a moment later, so the click that opened it doesn't close it.)
  setTimeout(() => { if (historyCard === card) window.addEventListener("mousedown", historyAway, true); }, 200);
}

// ----------------------------------------------------------------- Labels
// Plain text pinned to map tiles, styled like an atlas. The pinning uses the
// same world-anchor mechanism as the game's settlement banners.
const STYLE = {
  ocean:     { size: "1.7rem", color: "#d7e9f2", italic: true,  caps: false, spacing: "0.35em" },
  sea:       { size: "1.2rem", color: "#cfe6f3", italic: true, caps: false, spacing: "0.3em" },
  lake:      { size: "0.9rem", color: "#cfe6f3", italic: true, caps: false, spacing: "0.15em" },
  continent: { size: "1.25rem", color: "#f4ead2", italic: false, caps: true, spacing: "0.4em", opacity: "0.7" },
  bay:       { size: "0.9rem", color: "#cfe6f3", italic: true, caps: false, spacing: "0.15em" },
  island:    { size: "1rem",   color: "#f4ead2", italic: false, caps: true, spacing: "0.25em" },
  range:     { size: "1.05rem", color: "#efe0c2", italic: false, caps: true, spacing: "0.35em" },
  hills:     { size: "0.9rem", color: "#efe0c2", italic: true,  caps: true, spacing: "0.25em" },
  peak:      { size: "0.9rem", color: "#f4ead2", italic: false, caps: false, spacing: "0.12em" },
  river:     { size: "0.8rem", color: "#cfe6f3", italic: true,  caps: false, spacing: "0.2em" },
  desert:    { size: "1.05rem", color: "#f6e3b8", italic: true,  caps: true, spacing: "0.3em" },
  forest:    { size: "1.05rem", color: "#e2efd2", italic: true,  caps: true, spacing: "0.3em" },
  road:      { size: "0.85rem", color: "#f1e2c4", italic: true,  caps: false, spacing: "0.06em" },
  strait:    { size: "0.85rem", color: "#cfe6f3", italic: false, caps: false, spacing: "0.18em" },
  cape:      { size: "0.8rem", color: "#f4ead2", italic: false, caps: false, spacing: "0.08em" },
  pass:      { size: "0.8rem", color: "#f4ead2", italic: true, caps: false, spacing: "0.1em" },
  isthmus:   { size: "0.82rem", color: "#f4ead2", italic: true, caps: false, spacing: "0.12em" },
  searoute:  { size: "0.8rem", color: "#cfe6f3", italic: false, caps: false, spacing: "0.14em", opacity: "0.85" },
  battle:    { size: "0.9rem", color: "#f3c4b0", italic: false, caps: false, spacing: "0.05em" },
  wonder:    { size: "0.85rem", color: "#f2d58a", italic: false, caps: true, spacing: "0.14em" },
  natural:   { size: "0.95rem", color: "#d8efd9", italic: true, caps: false, spacing: "0.14em" },
  wreck:     { size: "0.8rem", color: "#c3d6df", italic: false, caps: false, spacing: "0.06em", opacity: "0.88" },
  custom:    { size: "0.95rem", color: "#f8ecc9", italic: false, caps: false, spacing: "0.1em" },
  ruins:     { size: "0.85rem", color: "#ddd2c0", italic: false, caps: false, spacing: "0.1em", opacity: "0.85" },
  trace:     { size: "0.8rem", color: "#e6dcc4", italic: false, caps: false, spacing: "0.12em", opacity: "0.8" },
  contested: { size: "0.95rem", color: "#f0b9a0", italic: true, caps: true, spacing: "0.22em", opacity: "0.9" },
  graveyard: { size: "0.9rem", color: "#b9cbd4", italic: true, caps: false, spacing: "0.1em", opacity: "0.9" },
  frontier:  { size: "0.95rem", color: "#e9d3a8", italic: true, caps: true, spacing: "0.24em", opacity: "0.85" },
  harbour:   { size: "0.78rem", color: "#cfe6f3", italic: true, caps: false, spacing: "0.1em", opacity: "0.9" },
  est:       { size: "0.65rem", color: "#f1e2c4", italic: false, caps: false, spacing: "0.12em", opacity: "0.85" },
  trade:     { size: "0.8rem", color: "#ecd9a0", italic: false, caps: false, spacing: "0.08em", opacity: "0.75" },
  monument:  { size: "0.72rem", color: "#f1e2c4", italic: false, caps: false, spacing: "0.06em", opacity: "0.9" },
  settlement: { size: "0.95rem", color: "#f4ead2", italic: false, caps: false, spacing: "0.1em" },
  quarter:   { size: "0.78rem", color: "#f0dcae", italic: false, caps: true, spacing: "0.12em", opacity: "0.9" },
  disaster:  { size: "0.85rem", color: "#e8c9a6", italic: false, caps: false, spacing: "0.06em", opacity: "0.9" },
};

// Lettering changes with the age, as maps did: carved capitals in Antiquity,
// inked cartography in Exploration, a clean printed atlas in the Modern Age.
// Only the lettering changes; sizes, colours of water and special labels stay.
const WATER = new Set(["ocean", "sea", "lake", "bay", "river", "searoute", "strait", "harbour"]);
const NEUTRAL_LAND = new Set(["continent", "island", "range", "hills", "peak", "cape", "pass", "isthmus"]);
const AGE_LOOK = {
  AGE_ANTIQUITY: { font: "TitleFont, serif", landCaps: true, spacing: 1.5, land: "#e9dfc8", water: "#c8dbe3",
    shadow: "0 0 0.2rem rgba(20,14,8,0.95), 0 0 0.5rem rgba(0,0,0,0.6)" },
  AGE_EXPLORATION: { font: "BodyFont, serif", landCaps: null, spacing: 1.1, land: "#f0d9ae", water: "#d6e3e6",
    shadow: "0 0 0.25rem rgba(45,28,10,0.9), 0 0 0.6rem rgba(30,18,6,0.5)" },
  AGE_MODERN: { font: "BodyFont, serif", landCaps: null, spacing: 0.75, land: "#f7f5ef", water: "#b9dcf2",
    shadow: "0 0.05rem 0.12rem rgba(0,0,0,0.95), 0 0 0.3rem rgba(0,0,0,0.5)" },
};
let ageCache = null;
function ageType() {
  if (ageCache === null) ageCache = safe("age", () => GameInfo.Ages.lookup(Game.age)?.AgeType ?? "", "");
  return ageCache;
}
const lookCache = new Map();
function look(kind) {
  if (lookCache.has(kind)) return lookCache.get(kind);
  const result = lookUncached(kind);
  lookCache.set(kind, result);
  return result;
}
function lookUncached(kind) {
  const base = STYLE[kind] ?? STYLE.sea;
  const font = kind === "continent" || kind === "range" ? "TitleFont, serif" : "BodyFont, serif";
  const out = { ...base, font, spacing: parseFloat(base.spacing) || 0,
    shadow: "0 0 0.25rem rgba(0,0,0,0.85), 0 0 0.6rem rgba(0,0,0,0.5)" };
  const a = SETTINGS.ageStyles ? AGE_LOOK[ageType()] : null;
  if (a && kind !== "est") {
    out.spacing *= a.spacing;
    out.shadow = a.shadow;
    if (WATER.has(kind)) out.color = a.water;
    else if (NEUTRAL_LAND.has(kind)) out.color = a.land;
    if (!WATER.has(kind) && !["battle", "road", "ruins", "wonder", "wreck"].includes(kind)) {
      if (a.font) out.font = a.font;
      if (a.landCaps !== null) out.caps = a.landCaps;
    }
  }
  return atlas ? atlasLook(kind, out) : out;
}

// In atlas view the labels are inked onto the map, in the manner of the age:
// see ATLAS_THEMES below for the colours. The great names (oceans, seas,
// continents, ranges, your own places) are larger and full strength; the
// small detail (roads, passages, rivers, capes, battles, wrecks, ruins) is
// drawn smaller and faint.
const ATLAS_MAJOR = new Set(["ocean", "sea", "continent", "range", "desert", "forest", "island", "custom"]);
const ATLAS_MINOR = new Set(["road", "searoute", "river", "peak", "pass", "isthmus", "harbour", "cape", "battle", "wreck", "ruins", "trace", "est", "trade"]);
function atlasLook(kind, out) {
  const t = atlasTheme();
  const r = { ...out };
  r.color = WATER.has(kind) ? t.ink.water
    : kind === "battle" || kind === "disaster" ? t.ink.battle
    : kind === "wonder" ? t.ink.wonder
    : kind === "custom" ? t.ink.custom
    : t.ink.land;
  r.shadow = t.halo;
  if (ATLAS_MAJOR.has(kind)) {
    r.size = `${((parseFloat(out.size) || 1) * 1.25).toFixed(2)}rem`;
    r.opacity = "1";
    r.font = t.majorFont;
    if (!WATER.has(kind) || t.waterCaps) r.caps = true;
    r.spacing = Math.max(r.spacing, t.majorSpacing);
  } else if (ATLAS_MINOR.has(kind)) {
    r.size = `${((parseFloat(out.size) || 1) * 0.85).toFixed(2)}rem`;
    r.opacity = t.minorOpacity;
    r.shadow = t.minorHalo;
    if (t.minorFont) r.font = t.minorFont;
  } else {
    r.opacity = "0.85";
  }
  if (t.allCaps && !WATER.has(kind)) r.caps = true;
  return r;
}

// Rebuild every label (used when entering or leaving atlas view).
function restyleLabels() {
  lookCache.clear();
  lastArrangeSig = "";
  for (const cur of shown.values()) { releaseAnchor(cur.handle); cur.el.parentElement?.removeChild(cur.el); }
  shown.clear();
  safe("render", renderLabels, null);
  safe("banners", decorateBanners, null);
}

let layer = null, anchorsOk = true, anchorsWorked = false;
const shown = new Map();   // key -> { el, handle, x, y, angle, name }

function anchorAt(x, y) {
  // VERIFY: the world-anchor call used by the game's settlement banners.
  if (typeof WorldAnchors === "undefined" || typeof WorldAnchors.RegisterFixedWorldAnchor !== "function") return null;
  return safe("anchor", () => WorldAnchors.RegisterFixedWorldAnchor({ x, y }, { x: 0, y: 0, z: 0 }), null);
}
function releaseAnchor(handle) {
  if (handle === null || handle === undefined) return;
  // The game releases these with UnregisterFixedWorldAnchor (world-anchor-text.js).
  safe("unanchor", () => (WorldAnchors.UnregisterFixedWorldAnchor ?? WorldAnchors.UnregisterWorldAnchor)?.call(WorldAnchors, handle), null);
}

// Small inked marks for the atlas's monuments: a star for the seat of the
// realm, an anchor for the first colony, crossed swords where a settlement
// changed hands, a cross where a civilisation fell.
function monumentIcon(kind, ink) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  g.translate(32, 32);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round";
  g.shadowColor = "rgba(244,232,200,0.9)"; g.shadowBlur = 6;
  if (kind === "capital") {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 26 : 11, a = -Math.PI / 2 + i * Math.PI / 5;
      if (i === 0) g.moveTo(r * Math.cos(a), r * Math.sin(a)); else g.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    g.closePath(); g.fill();
  } else if (kind === "colony") {
    g.beginPath(); g.arc(0, -20, 5, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 24); g.stroke();
    g.beginPath(); g.moveTo(-12, -7); g.lineTo(12, -7); g.stroke();
    g.beginPath(); g.arc(0, 4, 20, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  } else if (kind === "fallen") {
    g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 26); g.moveTo(-14, -10); g.lineTo(14, -10); g.stroke();
  } else if (kind === "memorial" || kind === "seat") {
    // A memorial's obelisk; the colonies' seat, a flagstaff.
    if (kind === "memorial") { g.beginPath(); g.moveTo(-7, 24); g.lineTo(-4, -16); g.lineTo(0, -26); g.lineTo(4, -16); g.lineTo(7, 24); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-14, 25); g.lineTo(14, 25); g.stroke(); }
    else { g.beginPath(); g.moveTo(-8, 26); g.lineTo(-8, -26); g.stroke(); g.beginPath(); g.moveTo(-8, -26); g.lineTo(18, -18); g.lineTo(-8, -10); g.closePath(); g.fill(); }
  } else {
    g.lineWidth = 5.5;
    for (const s of [-1, 1]) {
      g.save(); g.rotate(s * Math.PI / 4);
      g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 16); g.stroke();
      g.beginPath(); g.moveTo(-8, 12); g.lineTo(8, 12); g.stroke();
      g.restore();
    }
  }
  return c;
}

// Settlements in atlas view, marked as old maps marked them: a capital with a
// double ring and a dot, a city with a ringed dot, a town with a small circle;
// the name lettered beneath (capitals and cities in capitals) and the year it
// was founded under that.
const SETTLEMENT_RANK = {
  capital: { size: 1.2, caps: true, mark: 1.3 },
  city: { size: 1, caps: true, mark: 1.05 },
  town: { size: 0.85, caps: false, mark: 0.8 },
};
const rankOfSettlement = (e) => SETTLEMENT_RANK[e.icon] ?? SETTLEMENT_RANK.city;
function settlementLook(e) {
  const s = look("settlement"), rank = rankOfSettlement(e);
  return { s, rank, size: (parseFloat(s.size) || 1) * rank.size, caps: rank.caps || !!s.caps };
}
// Its room on the map, for keeping other labels clear: the mark, centred on
// the tile, with the name and year below it.
function settlementBox(e, x, y) {
  const { s, rank, size, caps } = settlementLook(e);
  const w = Math.max(rank.mark, size * String(e.name).length * ((caps ? 0.7 : 0.52) + s.spacing) + 0.4,
    e.date ? 0.7 * 0.6 * String(e.date).length + 0.4 : 0);
  const h = rank.mark + 0.1 + size * 1.2 + (e.date ? 0.9 : 0);
  return { cx: (x + 0.5 * (y & 1)) * TILE_REM, cy: (SETTINGS.rowsRunNorth ? -y : y) * ROW_REM - rank.mark / 2 + h / 2, w, h };
}
function settlementMark(icon, ink) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  g.translate(32, 32);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 5;
  g.shadowColor = "rgba(244,232,200,0.9)"; g.shadowBlur = 5;
  const ring = (r) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  const dot = (r) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); };
  if (icon === "capital") { ring(25); ring(14); dot(6); }
  else if (icon === "town") { g.lineWidth = 6; ring(16); }
  else { ring(21); dot(11); }
  return c;
}
function makeSettlementLabel(entry, handle) {
  const { s, rank, size, caps } = settlementLook(entry);
  const t = atlasTheme();
  const outer = document.createElement("div");
  Object.assign(outer.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none" });
  outer.setAttribute("data-bind-style-transform2d", `{{FixedWorldAnchors.offsetTransforms[${handle}].value}}`);
  outer.setAttribute("data-bind-style-opacity", `{{FixedWorldAnchors.visibleValues[${handle}]}}`);
  const icon = safe("settlement mark", () => settlementMark(entry.icon, t.ink.land), null);
  if (icon) {
    Object.assign(icon.style, { position: "absolute", left: "0", top: `${(-rank.mark / 2).toFixed(2)}rem`,
      width: `${rank.mark}rem`, height: `${rank.mark}rem`, transform: "translateX(-50%)", opacity: "0.95" });
    outer.appendChild(icon);
  }
  const nameTop = rank.mark / 2 + 0.1;
  const name = document.createElement("div");
  name.textContent = glyphSafe(caps ? entry.name.toUpperCase() : entry.name, entry.icon === "capital" ? t.majorFont : s.font);
  Object.assign(name.style, { position: "absolute", left: "0", top: `${nameTop.toFixed(2)}rem`, whiteSpace: "nowrap",
    lineHeight: "1.2", textAlign: "center", transform: "translateX(-50%)",
    fontFamily: entry.icon === "capital" ? t.majorFont : s.font, fontSize: `${size.toFixed(2)}rem`, fontStyle: "normal",
    letterSpacing: `${(caps ? Math.max(s.spacing, 0.14) : s.spacing).toFixed(3)}em`,
    color: s.color, opacity: "1", textShadow: s.shadow });
  outer.appendChild(name);
  if (entry.date) {
    const year = document.createElement("div");
    year.textContent = entry.date;
    Object.assign(year.style, { position: "absolute", left: "0", top: `${(nameTop + size * 1.2).toFixed(2)}rem`,
      whiteSpace: "nowrap", lineHeight: "1.2", textAlign: "center", transform: "translateX(-50%)",
      fontFamily: "BodyFont, serif", fontSize: "0.7rem", fontStyle: "normal", letterSpacing: "0.08em",
      color: s.color, opacity: "0.75", textShadow: t.minorHalo });
    outer.appendChild(year);
  }
  return outer;
}
// Every settlement on land you've discovered, for atlas view.
function atlasSettlementEntries() {
  const out = [];
  const known = SETTINGS.showConquered ? chronicleHandovers() : null;
  for (const p of safe("players", () => Players.getAlive(), [])) {
    for (const c of safe("cities", () => p.Cities.getCities(), [])) {
      const { x, y } = c.location;
      if (!revealed(x, y)) continue;
      const t = y * W + x;
      const town = state.towns?.[t];
      const est = !SETTINGS.showFounded || !town ? null : p.id === me() ? foundedDate(t, town) : SETTINGS.foundedForAll ? town.d : null;
      const h = known && town && (p.id === me() || SETTINGS.foundedForAll) ? handoverLine(lastHandover(t, town, known)) : null;
      const d = [est ? `Est. ${est}` : null, h].filter(Boolean).join(", ");
      // VERIFY: city.isTown (a town rather than a city); unknown counts as a city.
      const icon = c.isCapital ? "capital" : c.isTown === true ? "town" : "city";
      out.push([t, { name: shownName(compose(c.name)), kind: "settlement", icon, x, y, angle: 0,
        date: d || null, key: `town:${t}` }]);
    }
  }
  return out;
}
// The game's settlement banners, each one's outermost element (the largest
// that holds only that one banner's name), for hiding in atlas view. Never an
// element that holds this mod's labels.
function bannerRoots() {
  const roots = new Set();
  for (const nameEl of safe("banner names", () => Array.from(document.querySelectorAll(".city-banner__name")), [])) {
    let node = nameEl;
    while (node.parentElement && node.parentElement !== document.body && !(layer && node.parentElement.contains(layer)) &&
           node.parentElement.querySelectorAll(".city-banner__name").length === 1) node = node.parentElement;
    if (!(layer && node.contains(layer))) roots.add(node);
  }
  return roots;
}

function makeLabel(entry, handle) {
  if (entry.kind === "settlement") return makeSettlementLabel(entry, handle);
  if (entry.kind === "flourish") return makeFlourish(entry, handle);
  const s = look(entry.kind);
  const outer = document.createElement("div");
  Object.assign(outer.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none" });
  outer.setAttribute("data-bind-style-transform2d", `{{FixedWorldAnchors.offsetTransforms[${handle}].value}}`);
  outer.setAttribute("data-bind-style-opacity", `{{FixedWorldAnchors.visibleValues[${handle}]}}`);
  // Vertical positions are worked out in rem from the font size, with a fixed
  // line height, rather than with percentage offsets: the game's UI engine
  // doesn't size those reliably, which put battle years over their names.
  const size = parseFloat(s.size) || 1;
  const battle = TWO_LINE.has(entry.kind) && !!entry.date;
  const lineH = 1.2;
  const shift = labelShift(entry, entry.offset || 0);
  // A battle's name sits just above the spot and its year just below, so the
  // pair is centred on the battlefield.
  const nameTop = entry.kind === "est" ? SETTINGS.estOffset + shift
    : entry.kind === "monument" ? shift + 0.15
    : shift - (battle ? 1.0 : lineH / 2) * size;
  if (entry.kind === "monument") {
    const icon = safe("monument", () => monumentIcon(entry.icon, entry.icon === "lost" || entry.icon === "taken" || entry.icon === "fallen" ? atlasTheme().ink.battle : atlasTheme().ink.land), null);
    if (icon) {
      Object.assign(icon.style, { position: "absolute", left: "0", top: `${(shift - 1.55).toFixed(2)}rem`, width: "1.5rem", height: "1.5rem",
        transform: "translateX(-50%)", opacity: "0.9" });
      outer.appendChild(icon);
    }
  }
  const text = document.createElement("div");
  // On the map a name starts with a capital: "The Coventry Road", "Les Alpes".
  text.textContent = glyphSafe(s.caps ? entry.name.toUpperCase() : entry.name.charAt(0).toUpperCase() + entry.name.slice(1), s.font);
  Object.assign(text.style, {
    position: "absolute", left: "0", top: `${nameTop.toFixed(2)}rem`, whiteSpace: "nowrap",
    lineHeight: `${lineH}`, textAlign: "center",
    transform: `translateX(-50%) rotate(${entry.angle || 0}deg)`,
    fontFamily: s.font,
    // Always upright: the game's interface font has no italic face, and italic
    // text draws nothing. Water is told apart by colour and spacing instead.
    fontSize: s.size, fontStyle: "normal", letterSpacing: `${s.spacing.toFixed(3)}em`,
    color: s.color, opacity: String((parseFloat(s.opacity ?? "0.92") || 0.92) * (entry.kind === "road" && oldRoadFaded(entry) ? 0.5 : 1)),
    textShadow: s.shadow,
  });
  outer.appendChild(text);
  if (battle) {
    // Battle sites carry their year underneath, as on historical maps.
    const year = document.createElement("div");
    year.textContent = entry.date;
    Object.assign(year.style, { position: "absolute", left: "0", top: `${(shift + 0.25 * size).toFixed(2)}rem`,
      whiteSpace: "nowrap", lineHeight: `${lineH}`, textAlign: "center",
      transform: "translateX(-50%)", fontFamily: "BodyFont, serif", fontSize: "0.7rem", fontStyle: "normal",
      letterSpacing: "0.08em", color: s.color, opacity: atlas ? s.opacity : "0.8", textShadow: s.shadow });
    outer.appendChild(year);
  }
  return outer;
}

// The page element that holds the game's settlement banners. Labels go in
// the same place, so the game's menus and screens draw over them just as they
// do over banners.
function bannerHost() {
  const banner = safe("banners", () => document.querySelector("city-banner, .city-banner, [class*='city-banner']"), null);
  let node = banner;
  while (node && node.parentElement && node.parentElement !== document.body) node = node.parentElement;
  return node && node !== document.body ? node : null;
}

function placeLayer() {
  const host = bannerHost();
  if (host) {
    if (layer.parentElement !== host) host.insertBefore(layer, host.firstChild);
  } else if (layer.parentElement !== document.body ||
      (document.body.firstChild !== layer && !(atlasUnder && document.body.firstChild === atlasUnder && atlasUnder.nextSibling === layer))) {
    // No banners yet: sit at the very bottom of the page's stack for now.
    document.body.insertBefore(layer, document.body.firstChild);
  }
}

// Keep labels from landing on top of each other (or on a settlement banner).
// Point features keep their spot; roads slide along their own route to a clear
// stretch; anything still crowded is stacked a line above or below.
// Labels drawn with their year on a second line.
const TWO_LINE = new Set(["battle", "wreck", "wonder", "disaster"]);
const LABEL_PRIORITY = { flourish: 20, disaster: 0.5, settlement: -2, quarter: -0.3, monument: -0.6, trade: 8, custom: -0.5, cape: 1, strait: 2, est: -1, ruins: 0, battle: 0, wonder: 0, natural: 0.5, contested: 1.5, graveyard: 1, wreck: 0, peak: 1, island: 1, lake: 1, bay: 2, river: 3, range: 3, hills: 4, forest: 4,
  desert: 4, sea: 5, ocean: 6, continent: 7, road: 8, searoute: 8 };

function roadEnds(entry) {
  if (entry.ax !== undefined) return [entry.ax, entry.ay, entry.bx, entry.by];
  // Roads named before this version: find their ends by settlement name.
  const find = (name) => {
    for (const p of safe("players", () => Players.getAlive(), [])) {
      for (const c of safe("cities", () => p.Cities.getCities(), [])) if (compose(c.name) === name) return c.location;
    }
    return null;
  };
  const a = find(entry.from), b = find(entry.to);
  return a && b ? [a.x, a.y, b.x, b.y] : null;
}

function pointAlong(ax, ay, bx, by, f) {
  let dx = bx - ax;
  if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
  return { x: (ax + Math.round(dx * f) + W) % W, y: Math.round(ay + (by - ay) * f) };
}

// Vertical shift in rem for a label stacked n steps away from its spot:
// 1 = below, 2 = above, 3 = two below, ... A step is a whole label's height
// (two lines for a battle and its year).
function labelShift(entry, n) {
  if (!n) return 0;
  const size = parseFloat((STYLE[entry.kind] ?? STYLE.sea).size) || 1;
  const battle = TWO_LINE.has(entry.kind) && !!entry.date;
  return (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (battle ? 2.8 : 1.45) * size;
}

// Rough on-screen box of a label, in rem, from its text length, font size,
// letter spacing and angle. Tiles are taken at a middling zoom; zoomed right
// out labels can still touch, zoomed in there's room to spare.
const TILE_REM = 4.6, ROW_REM = 3.6;
function labelBox(e, x, y, n) {
  if (e.kind === "settlement") return settlementBox(e, x, y);
  if (e.kind === "flourish") return flourishBox(e, x, y);
  const s = look(e.kind);
  const size = parseFloat(s.size) || 1;
  const spacing = s.spacing;
  const len = String(e.name).length;
  let w = size * len * ((s.caps ? 0.7 : 0.52) + spacing) + 0.4;
  let h = size * 1.2 * (TWO_LINE.has(e.kind) && e.date ? 2.1 : 1);
  const a = Math.abs((e.angle || 0) * Math.PI / 180);
  if (a) { const cw = w * Math.cos(a) + h * Math.sin(a); h = w * Math.sin(a) + h * Math.cos(a); w = cw; }
  const below = e.kind === "est" ? SETTINGS.estOffset + h / 2 : 0;
  return { cx: (x + 0.5 * (y & 1)) * TILE_REM, cy: (SETTINGS.rowsRunNorth ? -y : y) * ROW_REM + labelShift(e, n) + below, w, h };
}
function boxesClash(a, b) {
  let dx = Math.abs(a.cx - b.cx);
  dx = Math.min(dx, Math.abs(W * TILE_REM - dx));   // the map wraps east to west
  return dx < (a.w + b.w) / 2 + 0.3 && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 + 0.15;
}

// Most important labels are placed first and keep their spot; each later one
// takes the first clear position, trying (for roads) other stretches of the
// road before stacking above or below. Settlement banners count as taken.
function arrangeLabels(wanted) {
  const taken = [];
  // In atlas view with inked settlements the banners are hidden, and the
  // settlements' own labels (placed first) take their room instead.
  if (!(atlas && SETTINGS.atlasSettlements)) {
    for (const p of safe("players", () => Players.getAlive(), [])) {
      for (const c of safe("cities", () => p.Cities.getCities(), [])) {
        const { x, y } = c.location;
        taken.push({ cx: (x + 0.5 * (y & 1)) * TILE_REM, cy: (SETTINGS.rowsRunNorth ? -y : y) * ROW_REM - 0.6, w: 9, h: 2.6 });
      }
    }
  }
  const items = [...wanted.values()].sort((a, b) => (LABEL_PRIORITY[a.kind] ?? 5) - (LABEL_PRIORITY[b.kind] ?? 5));
  for (const e of items) {
    // A settlement's mark always stays on its own tile.
    if (e.kind === "settlement") { e.offset = 0; taken.push(labelBox(e, e.x, e.y, 0)); continue; }
    // A drawing in the ocean goes where it was put, or not at all.
    if (e.kind === "flourish") {
      const box = labelBox(e, e.x, e.y, 0);
      e.offset = 0;
      e.hidden = taken.some((b) => boxesClash(box, b));
      if (!e.hidden) taken.push(box);
      continue;
    }
    const spots = [{ x: e.x, y: e.y, angle: e.angle }];
    if (e.kind === "road" || e.kind === "searoute") {
      const path = routes.get(e.key);
      const ends = path ? null : roadEnds(e);
      for (const f of [0.35, 0.65, 0.25, 0.75, 0.45, 0.55]) {
        const p = path ? spotOnPath(path, f) : ends ? { ...pointAlong(...ends, f), angle: e.angle } : null;
        if (p) spots.push(p);
      }
    }
    // Only boxes in nearby rows can clash; skip the rest quickly.
    const ownRow = labelBox(e, e.x, e.y, 0).cy;
    const near = taken.filter((b) => Math.abs(b.cy - ownRow) < 60);
    let best = null;
    for (let n = 0; n <= 6 && !best; n++) {
      for (const sp of spots) {
        const box = labelBox({ ...e, angle: sp.angle }, sp.x, sp.y, n);
        if (!near.some((b) => boxesClash(box, b))) { best = { sp, n, box }; break; }
      }
    }
    // Nowhere clear: least-bad is its own spot, unstacked.
    best ??= { sp: spots[0], n: 0, box: labelBox(e, e.x, e.y, 0) };
    Object.assign(e, best.sp);
    e.offset = best.n;
    taken.push(best.box);
  }
}

let lastArrangeSig = "", lastArrangement = null;
function renderLabels() {
  if (!anchorsOk) return;
  if (!layer) {
    layer = document.createElement("div");
    Object.assign(layer.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%",
      pointerEvents: "none", display: SETTINGS.showLabels ? "block" : "none" });
  }
  safe("layer", placeLayer, null);
  if (!layer.parentElement) safe("layer", () => document.body.appendChild(layer), null);
  // One label per spot: most regions have one, long ones several.
  const wanted = new Map();
  for (const [key, entry] of Object.entries(state.names)) {
    if ((entry.kind === "battle" || entry.kind === "wreck") && !SETTINGS.showBattles) continue;
    if (entry.kind === "trade" && !entry.active) continue;
    if (entry.kind === "trace" && !SETTINGS.traces) continue;
    if (entry.kind === "natural" && !SETTINGS.naturalWonders) continue;
    if (entry.kind === "pass" && !SETTINGS.passes) continue;
    if (entry.kind === "isthmus" && !SETTINGS.isthmuses) continue;
    if (entry.kind === "contested" && !SETTINGS.contested) continue;
    if (entry.kind === "frontier" && !SETTINGS.frontiers) continue;
    if (entry.kind === "harbour" && !SETTINGS.harbours) continue;
    if (entry.kind === "road" && oldRoadGone(entry)) continue;
    if (entry.kind === "graveyard" && (!SETTINGS.graveyards || !SETTINGS.showBattles)) continue;
    if (entry.retiredK) continue;   // given way to a weightier event there (see claimSpot)
    const spots = entry.spots?.length ? entry.spots : [{ x: entry.x, y: entry.y, angle: entry.angle }];
    // Never on land or sea you haven't charted: after loading an earlier save,
    // names given later (to places this save hasn't found yet) stay hidden
    // until you come upon those places again.
    // A colony's land under a charter shows its title ("the Viceroyalty of ...").
    const shownAs = entry.styled ? { name: entry.styled } : {};
    spots.forEach((sp, i) => { if (entry.kind === "custom" || tileKnown(sp.x, sp.y)) wanted.set(`${key}#${i}`, { ...entry, ...sp, key, ...shownAs }); });
  }
  const onBanners = safe("banners", () => decorateBanners(true), new Set());
  // Monuments, in atlas view only (from Book of Ages).
  const inked = !!atlas && SETTINGS.atlasSettlements;
  if (atlas) {
    const mons = safe("monuments", () => globalThis.tgChronicle?.monuments?.() ?? [], []);
    // (With inked settlements the capital's own mark stands for the "seat of the realm".)
    mons.forEach((m, i) => { if (m && m.x !== undefined && !(inked && m.kind === "capital")) wanted.set(`mon:${i}`, { name: m.caption, kind: "monument", icon: m.kind, x: m.x, y: m.y, angle: 0, key: `mon:${i}` }); });
    if (inked) for (const [t, entry] of safe("settlements", atlasSettlementEntries, [])) wanted.set(`town:${t}`, entry);
    for (const f of safe("flourishes", flourishSpots, [])) wanted.set(`fl:${f.t}`, { name: "", kind: "flourish", icon: f.icon, flip: f.flip, x: f.x, y: f.y, angle: 0, key: `fl:${f.t}` });
  }
  if ((SETTINGS.showFounded || SETTINGS.showConquered) && state.towns && !inked) {
    const known = SETTINGS.showConquered ? chronicleHandovers() : null;
    for (const [t, town] of Object.entries(state.towns)) {
      if (town.o !== me() || onBanners.has(String(town.n).trim().toLowerCase())) continue;
      const d = SETTINGS.showFounded ? foundedDate(t, town) : null;
      const h = known ? handoverLine(lastHandover(t, town, known)) : null;
      if (!d && !h) continue;
      const i = Number(t);
      wanted.set(`est:${t}`, { name: [d ? `Est. ${d}` : null, h].filter(Boolean).join(", "), kind: "est", x: i % W, y: Math.floor(i / W), angle: 0, key: `est:${t}` });
    }
  }
  // Re-arrange only when labels or settlements have changed since last time.
  const cityTiles = safe("players", () => Players.getAlive(), []).flatMap((p) =>
    safe("cities", () => p.Cities.getCities(), []).map((c) => c.location.y * W + c.location.x)).join(",");
  let sig = cityTiles + "|";
  for (const [k, e] of wanted) sig += `${k}:${e.x},${e.y},${e.angle},${e.name.length};`;
  if (sig === lastArrangeSig && lastArrangement) {
    for (const [k, e] of wanted) { const a = lastArrangement.get(k); if (a) Object.assign(e, a); }
  } else {
    safe("arrange", () => arrangeLabels(wanted), null);
    lastArrangeSig = sig;
    lastArrangement = new Map([...wanted].map(([k, e]) => [k, { x: e.x, y: e.y, angle: e.angle, offset: e.offset, hidden: !!e.hidden }]));
  }
  for (const [key, cur] of shown) {
    if (wanted.has(key) && !wanted.get(key).hidden) continue;
    releaseAnchor(cur.handle); cur.el.parentElement?.removeChild(cur.el); shown.delete(key);
  }
  for (const [key, entry] of wanted) {
    if (entry.hidden) continue;
    const cur = shown.get(key);
    if (cur && cur.x === entry.x && cur.y === entry.y && cur.angle === entry.angle && cur.name === entry.name &&
        cur.offset === entry.offset && cur.icon === entry.icon && cur.date === entry.date) continue;
    if (cur) { releaseAnchor(cur.handle); cur.el.parentElement?.removeChild(cur.el); shown.delete(key); }
    const handle = anchorAt(entry.x, entry.y);
    if (handle === null || handle === undefined) {
      // Never worked at all: this version can't pin labels. Otherwise it's a
      // passing failure: skip this label and try it again next time.
      if (!anchorsWorked) {
        anchorsOk = false;
        log("Can't pin labels to the map in this version; names still go to the chronicle");
        return;
      }
      log("Couldn't pin a label this time; trying again on the next update");
      continue;
    }
    anchorsWorked = true;
    const el = makeLabel(entry, handle);
    // Everything inside goes in one box, which the zoom fade dims as a whole.
    const fadeBox = document.createElement("div");
    Object.assign(fadeBox.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none" });
    while (el.firstChild) fadeBox.appendChild(el.firstChild);
    el.appendChild(fadeBox);
    layer.appendChild(el);
    shown.set(key, { el, fadeBox, kind: entry.kind, handle, x: entry.x, y: entry.y, angle: entry.angle, name: entry.name, offset: entry.offset, icon: entry.icon, date: entry.date });
  }
  safe("fade", () => applyFade(true), null);
}

function toggleLabels() {
  SETTINGS.showLabels = !SETTINGS.showLabels;
  if (layer) layer.style.display = SETTINGS.showLabels ? "block" : "none";
  for (const tag of estTags.values()) tag.style.display = SETTINGS.showLabels ? "block" : "none";
}

// Battlefields have their own switch, for when a long war clutters the map.
// The choice is remembered on this computer; battles are still named (and
// recorded in the chronicle) while their labels are hidden.
function loadBattleToggle() {
  const v = safe("prefs", () => sharedGet("tg-regions")?.prefs?.showBattles, undefined);
  if (typeof v === "boolean") SETTINGS.showBattles = v;
}
function toggleBattles() {
  SETTINGS.showBattles = !SETTINGS.showBattles;
  safe("prefs", () => { const sec = sharedGet("tg-regions") ?? {}; sec.prefs = { ...(sec.prefs ?? {}), showBattles: SETTINGS.showBattles }; sharedPut("tg-regions", sec); }, null);
  log(`Battlefield labels ${SETTINGS.showBattles ? "shown" : "hidden"}`);
  safe("render", renderLabels, null);
  safe("map models", placeModels, null);   // their models go and come with them
  return SETTINGS.showBattles;
}

// --------------------------------------------------------- Your own places
// "Name a place" (the chronicle's button): click a tile, type a name, and it's
// labelled like the rest of the atlas and recorded in the chronicle. Clicking
// a place you've named lets you rename it or remove the name.
let namingBar = null, namingDialog = null, namingArmed = false;

function pickPlot(e) {
  const px = e.clientX ?? e.x, py = e.clientY ?? e.y;
  // VERIFY: the tile under a screen point (the game's world-input code uses
  // Camera.pickPlotFromPoint; the plot cursor is the fallback).
  let p = safe("pick", () => (typeof Camera !== "undefined" && typeof Camera.pickPlotFromPoint === "function" ? Camera.pickPlotFromPoint(px, py) : null), null);
  if (!p || !(p.x >= 0)) p = safe("cursor", () => (typeof PlotCursor !== "undefined" ? PlotCursor.plotCursorCoords : null), null);
  if (!p || !(p.x >= 0) || !(p.y >= 0) || p.x >= W || p.y >= H) return null;
  return { x: p.x, y: p.y };
}

function closeNaming() {
  namingArmed = false;
  for (const el of [namingBar, namingDialog]) el?.parentElement?.removeChild(el);
  namingBar = namingDialog = null;
}

function namingBox(style) {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "fixed", left: "50%", transform: "translateX(-50%)", zIndex: "100002",
    backgroundColor: "rgba(28,22,16,0.95)", border: "1px solid rgba(214,190,140,0.7)", borderRadius: "0.4rem",
    color: "#f3e6c8", padding: "0.6rem 1rem", pointerEvents: "auto", fontFamily: "BodyFont, serif", ...style });
  return d;
}
function namingButton(label, fn) {
  const b = document.createElement("div");
  b.textContent = glyphSafe(label);
  Object.assign(b.style, { padding: "0.25rem 0.8rem", marginLeft: "0.5rem", cursor: "pointer",
    border: "1px solid rgba(214,190,140,0.6)", borderRadius: "0.3rem" });
  b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
  return b;
}

// The game turns key presses into its own "engine-input" events for
// shortcuts (advisors, unit actions...). While the naming box is open those
// are stopped before the game sees them; ordinary typing still reaches the box.
function blockGameInput(e) {
  if (!namingDialog) return;
  e.stopImmediatePropagation?.(); e.stopPropagation?.(); e.preventDefault?.();
}

function startNaming() {
  if (!ready) return false;
  closeNaming();
  namingBar = namingBox({ top: "6rem", fontSize: "0.9rem" });
  namingBar.textContent = "Click a place on the map to name it · Esc to cancel";
  document.body.appendChild(namingBar);
  // Arm on the next tick, so the click that opened this doesn't count.
  setTimeout(() => { namingArmed = true; }, 50);
  return true;
}

function onNamingClick(e) {
  if (!namingArmed || namingDialog) return;
  if (namingBar && (e.target === namingBar)) return;
  const at = pickPlot(e);
  if (!at) { if (namingBar) namingBar.textContent = "Couldn't tell which tile that was · try again, or Esc to cancel"; return; }
  e.stopPropagation?.(); e.preventDefault?.();
  namingArmed = false;
  openNamingChooser(at);
}

// What's already named at a tile: a label on the tile itself first (most
// likely what was clicked), then the regions it lies in (smallest first, so a
// strait before its sea), then labels next to it (battles, wrecks, ruins,
// wonders, quarters, roads, capes, disasters).
const KIND_WORD = { range: "mountains", peak: "peak", hills: "hills", forest: "forest", desert: "desert", river: "river",
  lake: "lake", bay: "bay", sea: "sea", ocean: "ocean", strait: "strait", cape: "cape", island: "island", continent: "continent", isthmus: "isthmus",
  road: "road", searoute: "passage", battle: "battlefield", wreck: "wreck", ruins: "ruins", wonder: "wonder", disaster: "disaster",
  quarter: "quarter", trace: "lost site", natural: "natural wonder", contested: "contested land", graveyard: "ships' graveyard" };
const RENAMEABLE_LABELS = new Set(["battle", "wreck", "ruins", "trace", "wonder", "road", "searoute", "cape", "disaster", "quarter", "contested", "graveyard"]);
function namedHere(x, y) {
  const t = y * W + x;
  const on = [], next = [];
  for (const [key, e] of Object.entries(state.names)) {
    if (key.startsWith("custom:") || e?.retiredK || !RENAMEABLE_LABELS.has(e?.kind)) continue;
    const d = hexDist(t, e.y * W + e.x);
    if (d === 0) on.push(key); else if (d === 1) next.push(key);
  }
  const inside = [...regionsAt(t)].sort((a, b) => a.tiles.length - b.tiles.length)
    .map((r) => r.key).filter((k) => state.names[k]);
  return [...new Set([...on, ...inside, ...next])].slice(0, 6);
}

function openNamingChooser(at) {
  const targets = namedHere(at.x, at.y);
  const townHere = state.towns?.[at.y * W + at.x] ? String(at.y * W + at.x) : null;
  if (!targets.length && !townHere) return openNamingDialog(at);
  namingDialog = namingBox({ top: "38%", minWidth: "24rem", textAlign: "center" });
  const title = document.createElement("div");
  title.textContent = "What would you like to name?";
  Object.assign(title.style, { fontSize: "1.05rem", marginBottom: "0.5rem" });
  namingDialog.appendChild(title);
  const choice = (label, fn) => {
    const b = namingButton(label, fn);
    Object.assign(b.style, { marginLeft: "0", marginTop: "0.35rem" });
    namingDialog.appendChild(b);
  };
  if (townHere) choice(`History of ${state.towns[townHere].n}`, () => { closeNaming(); openHistory(townHere); });
  for (const key of targets) {
    const e = state.names[key];
    choice(`Rename ${e.name} (${KIND_WORD[e.kind] ?? e.kind})`, () => { closeNaming(); openRenameDialog(key); });
  }
  choice("Name just this spot instead", () => { closeNaming(); openNamingDialog(at); });
  choice("Cancel", closeNaming);
  document.body.appendChild(namingDialog);
  namingBar?.parentElement?.removeChild(namingBar); namingBar = null;
}

// Rename one of the mod's own names (a mountain range, a sea, a battle...). The
// original is kept so it can be restored, and no automatic correction ever
// overrides a name you chose.
// The compact naming box. The attribute "consume-keyboard-input" is what the
// game's own text boxes (save names, city names) use to tell the engine the
// player is typing, so letters stop reaching the shortcuts (T for the tech
// tree, C for civics...). Enter/Escape are read on key-up as the game does.
function namingInput(value, onEnter) {
  const input = document.createElement("input");
  input.type = "text";
  input.setAttribute("consume-keyboard-input", "true");
  input.setAttribute("tabindex", "-1");
  input.value = value;
  input.maxLength = 40;
  Object.assign(input.style, { width: "20rem", fontSize: "1rem", padding: "0.3rem 0.5rem", color: "#2a1f12",
    backgroundColor: "#f3e6c8", border: "1px solid rgba(90,60,28,0.8)", borderRadius: "0.2rem",
    pointerEvents: "auto" });
  let done = false;
  const key = (ev) => {
    ev.stopPropagation?.();
    if (done) return;
    if (ev.key === "Enter" || ev.code === "Enter" || ev.code === "NumpadEnter") { done = true; onEnter(); }
    else if (ev.key === "Escape" || ev.code === "Escape") { done = true; closeNaming(); }
  };
  input.addEventListener("keyup", key);
  input.addEventListener("keydown", (ev) => ev.stopPropagation?.());
  input.addEventListener("keypress", (ev) => ev.stopPropagation?.());
  return input;
}

// Give the box keyboard focus the way the game does (its focus manager), with
// plain focus() as the fallback.
function focusNamingInput(input) {
  safe("focus", () => { input.focus(); input.setSelectionRange?.(0, -1); }, null);
  safe("game focus", () => {
    import("/core/ui-next/services/focus-manager.js")
      .then((m) => { if (input.isConnected) { m.FocusManager.get().setFocus(input); input.focus(); } })
      .catch(() => {});
  }, null);
}

function openRenameDialog(key) {
  const e = state.names[key];
  if (!e) return;
  namingDialog = namingBox({ top: "40%", minWidth: "22rem", textAlign: "center" });
  const title = document.createElement("div");
  title.textContent = glyphSafe(`Rename ${e.name}`);
  Object.assign(title.style, { fontSize: "1.05rem", marginBottom: "0.5rem" });
  const input = namingInput(e.name, () => commit());
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", flexDirection: "row", justifyContent: "center", marginTop: "0.6rem" });
  const finish = () => { save(); closeNaming(); safe("render", renderLabels, null); };
  const commit = () => {
    const name = String(input.value ?? "").trim().slice(0, 40);
    if (!name || name === e.name) return closeNaming();
    const old = e.name;
    e.originalName ??= old;
    e.name = name;
    e.userNamed = name !== e.originalName;
    if (!e.userNamed) delete e.originalName;
    state.used.push(name);
    tellChronicle({ type: "custom", name, renamed: old });
    finish();
  };
  const restore = () => {
    const old = e.name;
    e.name = e.originalName;
    delete e.originalName; delete e.userNamed;
    tellChronicle({ type: "custom", name: e.name, renamed: old });
    finish();
  };
  // Ruins, a battlefield, a wreck or a disaster that shouldn't be there (one
  // left from a game you went back on) can be taken off the map.
  const remove = () => {
    delete state.names[key];
    state.used = state.used.filter((u) => u !== e.name && u !== e.originalName);
    if (Array.isArray(state.sites)) state.sites = state.sites.filter((x) => x.key !== key);
    if (Array.isArray(state.wrecks)) state.wrecks = state.wrecks.filter((w) => w.key !== key);
    log(`Removed from the map: ${e.name}`);
    finish();
  };
  row.appendChild(namingButton("Save", commit));
  if (e.originalName && e.originalName !== e.name) row.appendChild(namingButton(`Restore "${upFirst(e.originalName)}"`, restore));
  if (["ruins", "battle", "wreck", "disaster"].includes(e.kind)) row.appendChild(namingButton("Remove", remove));
  row.appendChild(namingButton("Cancel", closeNaming));
  namingDialog.appendChild(title);
  namingDialog.appendChild(input);
  namingDialog.appendChild(row);
  document.body.appendChild(namingDialog);
  focusNamingInput(input);
}

function openNamingDialog({ x, y }) {
  const key = `custom:${y * W + x}`;
  const existing = state.names[key];
  namingDialog = namingBox({ top: "40%", minWidth: "22rem", textAlign: "center" });
  const title = document.createElement("div");
  title.textContent = existing ? "Rename this place" : "Name this place";
  Object.assign(title.style, { fontSize: "1.05rem", marginBottom: "0.5rem" });
  const input = namingInput(existing?.name ?? "", () => commit());
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", flexDirection: "row", justifyContent: "center", marginTop: "0.6rem" });
  const commit = () => {
    const name = String(input.value ?? "").trim().slice(0, 40);
    if (!name) return remove();
    state.names[key] = { name, kind: "custom", x, y, angle: 0, date: existing?.date ?? dateNow() };
    if (!existing || existing.name !== name) tellChronicle({ type: "custom", name, renamed: existing?.name ?? null });
    save_();
  };
  const remove = () => { if (existing) delete state.names[key]; save_(); };
  const save_ = () => { save(); closeNaming(); safe("render", renderLabels, null); };
  row.appendChild(namingButton("Save", commit));
  if (existing) row.appendChild(namingButton("Remove", remove));
  row.appendChild(namingButton("Cancel", closeNaming));
  namingDialog.appendChild(title);
  namingDialog.appendChild(input);
  namingDialog.appendChild(row);
  document.body.appendChild(namingDialog);
  namingBar?.parentElement?.removeChild(namingBar); namingBar = null;
  focusNamingInput(input);
}

// ------------------------------------------------------------- Atlas view
// For screenshots: the game's interface is hidden (these labels stay, and the
// settlements are inked onto the map in place of their banners), and the map
// gets a parchment wash beneath the labels, a browned edge, a graduated
// border, a title cartouche and a compass rose. Ctrl+P, the chronicle's Atlas
// button, Esc, or the note in the bottom corner leaves it.
let atlas = null, atlasHidden = [], atlasTimer = null, labelsBefore = true;

function atlasTitle() {
  const t = safe("title", () => globalThis.tgChronicle?.title?.(), null);
  if (t) return t;
  return safe("civ", () => compose(GameInfo.Civilizations.lookup(Players.get(me()).civilizationType)?.FullName ?? ""), "") ||
    safe("civ", () => compose(GameInfo.Civilizations.lookup(Players.get(me()).civilizationType)?.Name ?? ""), "");
}

// Hide everything on the page except the path down to the settlement banners
// (and their neighbours) and this mod's layers; with inked settlements, the
// banners as well.
function hideInterface() {
  atlasHidden = atlasHidden.filter(([n]) => n.isConnected !== false);   // forget banners the game has thrown away
  const keep = new Set([layer, atlas, atlasUnder]);
  const banner = safe("banners", () => document.querySelector("city-banner, .city-banner, [class*='city-banner']"), null);
  let node = banner?.parentElement ?? layer?.parentElement ?? null;
  while (node && node !== document.body) { keep.add(node); node = node.parentElement; }
  const walk = (parent) => {
    for (const child of [...parent.children]) {
      if (keep.has(child)) { if (child !== layer && child !== atlas && child !== atlasUnder && child !== banner?.parentElement) walk(child); continue; }
      if (atlasHidden.some(([n]) => n === child)) continue;
      atlasHidden.push([child, child.style.visibility]);
      child.style.visibility = "hidden";
    }
  };
  walk(document.body);
  // The settlement banners too, when settlements are inked on the map instead
  // (again whenever the game rebuilds them).
  if (SETTINGS.atlasSettlements) {
    for (const root of bannerRoots()) {
      if (atlasHidden.some(([n]) => n === root)) continue;
      atlasHidden.push([root, root.style.visibility]);
      root.style.visibility = "hidden";
    }
  }
}

// ------------------------------------------------------------ Atlas styles
// Each age gets its own kind of map:
//  - Antiquity: a papyrus map, the fibres showing through, brown-black ink,
//    inscription capitals, a Greek-key border and a sun-star marking the north
//    ("Septentrio").
//  - Exploration: a sea chart on parchment, the portolan web of rhumb lines
//    across it, a chequered border and a coloured compass rose.
//  - Modern: a clean printed atlas: pale paper, a fine graticule, black and
//    blue type, a ruled border with degree marks and a plain north arrow.
const ATLAS_THEMES = {
  AGE_ANTIQUITY: {
    wash: "rgba(206,170,108,0.56)",
    blotches: 30, blotchDark: "rgba(132,90,40,0.18)", blotchLight: "rgba(236,214,166,0.2)",
    tides: 3, foxing: 60, fibres: true, rhumbs: false, graticule: false,
    vignette: ["rgba(80,48,16,0)", "rgba(90,56,20,0.38)", "rgba(66,38,12,0.7)", "rgba(34,18,4,0.92)"],
    scorch: 0.13, grain: 0.08,
    border: "meander", ink: { land: "#2b1909", water: "#2c4442", battle: "#7a2812", wonder: "#5a360a", custom: "#24140a" },
    borderInk: "rgba(46,28,10,0.92)", borderPale: "rgba(226,200,150,0.94)",
    halo: "0 0 0.12rem rgba(238,218,172,1), 0 0 0.3rem rgba(230,206,156,0.95), 0 0 0.7rem rgba(220,190,136,0.7)",
    minorHalo: "0 0 0.1rem rgba(238,218,172,0.8), 0 0 0.3rem rgba(226,200,150,0.5)",
    majorFont: "TitleFont, serif", minorFont: "TitleFont, serif", majorSpacing: 0.28, waterCaps: true, allCaps: true,
    minorOpacity: "0.4",
    cart: { bg: "rgba(224,196,146,0.97)", ink: "#2b1909", border: "0.2rem solid rgba(46,28,10,0.95)",
      shadow: "0 0 0 0.25rem rgba(224,196,146,0.97), 0 0 0 0.38rem rgba(46,28,10,0.9), 0 0.3rem 1rem rgba(30,18,6,0.55)",
      font: "TitleFont, serif", sub: (d) => `ORBIS TERRARUM · ${d}`.toUpperCase() },
    rose: "sun", exitColor: "#f0e2c6",
    engrave: { sepia: 0.75, contrast: 1.22, brightness: 1.1, saturate: 0.85 },
  },
  AGE_EXPLORATION: {
    wash: "rgba(222,196,146,0.5)",
    blotches: 26, blotchDark: "rgba(150,108,52,0.16)", blotchLight: "rgba(244,228,190,0.22)",
    tides: 5, foxing: 90, fibres: false, rhumbs: true, graticule: false,
    vignette: ["rgba(90,58,22,0)", "rgba(96,62,24,0.32)", "rgba(70,42,14,0.62)", "rgba(38,22,6,0.9)"],
    scorch: 0.1, grain: 0.07,
    border: "chequer", ink: { land: "#3a240f", water: "#1f4356", battle: "#6e2a17", wonder: "#5c3a0a", custom: "#2c1906" },
    borderInk: "rgba(44,28,10,0.92)", borderPale: "rgba(238,224,190,0.92)",
    halo: "0 0 0.12rem rgba(246,234,204,1), 0 0 0.3rem rgba(240,224,188,0.95), 0 0 0.7rem rgba(232,212,170,0.7)",
    minorHalo: "0 0 0.1rem rgba(246,234,204,0.8), 0 0 0.3rem rgba(236,218,180,0.5)",
    majorFont: "TitleFont, serif", minorFont: null, majorSpacing: 0.2, waterCaps: false, allCaps: false,
    minorOpacity: "0.42",
    cart: { bg: "rgba(236,222,190,0.96)", ink: "#3a2812", border: "0.15rem double rgba(70,46,20,0.95)",
      shadow: "0 0 0 0.3rem rgba(236,222,190,0.96), 0 0 0 0.4rem rgba(70,46,20,0.9), 0 0.3rem 1rem rgba(30,18,6,0.5)",
      font: "TitleFont, serif", sub: (d) => `As it stood in ${d}` },
    rose: "compass", exitColor: "#f0e2c6",
    engrave: { sepia: 0.55, contrast: 1.18, brightness: 1.12, saturate: 0.95 },
  },
  AGE_MODERN: {
    wash: "rgba(240,238,230,0.38)",
    blotches: 0, blotchDark: "", blotchLight: "",
    tides: 0, foxing: 0, fibres: false, rhumbs: false, graticule: true,
    vignette: ["rgba(60,60,60,0)", "rgba(60,60,60,0)", "rgba(50,50,50,0.12)", "rgba(40,40,40,0.3)"],
    scorch: 0, grain: 0.03,
    border: "ruled", ink: { land: "#1c1c1c", water: "#1d5a88", battle: "#8c1c1c", wonder: "#5e4500", custom: "#111111" },
    borderInk: "rgba(28,28,28,0.95)", borderPale: "rgba(250,248,242,0.97)",
    halo: "0 0 0.1rem rgba(252,250,244,1), 0 0 0.28rem rgba(248,246,238,0.95), 0 0 0.6rem rgba(244,240,228,0.7)",
    minorHalo: "0 0 0.1rem rgba(252,250,244,0.8), 0 0 0.3rem rgba(244,240,228,0.5)",
    majorFont: "BodyFont, serif", minorFont: null, majorSpacing: 0.3, waterCaps: false, allCaps: false,
    minorOpacity: "0.45",
    cart: { bg: "rgba(250,248,242,0.97)", ink: "#1c1c1c", border: "0.1rem solid rgba(28,28,28,0.95)",
      shadow: "0 0 0 0.25rem rgba(250,248,242,0.97), 0 0 0 0.32rem rgba(28,28,28,0.9), 0 0.2rem 0.8rem rgba(0,0,0,0.25)",
      font: "BodyFont, serif", sub: (d) => `Political map · ${d}` },
    rose: "arrow", exitColor: "#2a2a2a",
    engrave: { grayscale: 0.4, contrast: 1.18, brightness: 1.1 },
  },
};
function atlasTheme() {
  return ATLAS_THEMES[ageType()] ?? ATLAS_THEMES.AGE_EXPLORATION;
}

// The paper sits beneath the labels and settlement banners, fading the
// terrain, units and small detail while the names stay crisp. Stains and marks
// come from a fixed seed, so the sheet looks the same each time in this game.
let atlasUnder = null;

function atlasSize() {
  const w = safe("size", () => window.innerWidth, 0) || 1920;
  const h = safe("size", () => window.innerHeight, 0) || 1080;
  return { w, h };
}
function atlasRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function fullCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  Object.assign(c.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none" });
  return c;
}

function paperCanvas() {
  const t = atlasTheme();
  const { w: W0, h: H0 } = atlasSize();
  const w = Math.round(W0 / 2), h = Math.round(H0 / 2);
  const c = fullCanvas(w, h), g = c.getContext("2d");
  const rnd = atlasRandom(safe("seed", () => { let s = 0; for (const ch of String(gameId())) s = (s * 31 + ch.charCodeAt(0)) | 0; return s; }, 0) ^ 0x51ab);
  // The chart lines (rhumb lines, graticule, papyrus joins), inked as strongly
  // as atlasLineStrength asks: stronger lines are darker and a little bolder.
  const strength = Math.max(0.2, Number(SETTINGS.atlasLineStrength) || 1);
  const lineAlpha = (a) => Math.min(0.85, a * strength).toFixed(3);
  const lineWidthBoost = 1 + Math.max(0, strength - 1) * 0.3;
  // With the engraving filter toning the map already, the wash is lighter, so
  // the map doesn't sink into brown.
  const washScale = engraveFilter() ? Math.max(0.35, 1 - 0.4 * engraveStrength()) : 1;
  g.fillStyle = t.wash.replace(/,\s*([\d.]+)\)\s*$/, (m, a) => `,${(Number(a) * washScale).toFixed(3)})`);
  g.fillRect(0, 0, w, h);
  // Papyrus: strips laid across and along, their fibres faintly visible.
  if (t.fibres) {
    for (let i = 0; i < 420; i++) {
      const across = i % 2 === 0;
      g.strokeStyle = rnd() < 0.5 ? "rgba(120,82,34,0.07)" : "rgba(246,226,180,0.08)";
      g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath();
      if (across) { const y = rnd() * h; g.moveTo(0, y); g.lineTo(w, y + (rnd() - 0.5) * 6); }
      else { const x = rnd() * w; g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 6, h); }
      g.stroke();
    }
    // The joins between strips.
    g.strokeStyle = `rgba(110,72,28,${lineAlpha(0.12)})`; g.lineWidth = 2;
    for (let x = w / 7; x < w; x += w / 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 8, h); g.stroke(); }
  }
  for (let i = 0; i < t.blotches; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.08 + rnd() * 0.28) * Math.max(w, h);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rnd() < 0.4 ? t.blotchLight : t.blotchDark);
    grad.addColorStop(1, "rgba(150,108,52,0)");
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineWidth = 1.2;
  for (let i = 0; i < t.tides; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.03 + rnd() * 0.07) * w;
    g.strokeStyle = `rgba(120,80,34,${(0.1 + rnd() * 0.12).toFixed(2)})`;
    g.beginPath(); g.arc(x, y, r, rnd() * 6, rnd() * 6 + 3.5); g.stroke();
  }
  for (let i = 0; i < t.foxing; i++) {
    const x = rnd() * w, y = rnd() * h, r = 0.6 + rnd() * 2.6;
    g.fillStyle = `rgba(120,76,30,${(0.12 + rnd() * 0.25).toFixed(2)})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Sea chart: the portolan web. Sixteen points on a hidden circle, each
  // joined to every other; main winds in black, half winds green, quarter
  // winds red, as the chart-makers coloured them.
  if (t.rhumbs) {
    const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.46;
    const pts = [];
    for (let i = 0; i < 16; i++) pts.push([cx + R * Math.cos(i * Math.PI / 8), cy + R * Math.sin(i * Math.PI / 8)]);
    pts.push([cx, cy]);
    // Every other point only, so the web stays light.
    for (let i = 15; i >= 0; i -= 2) pts.splice(i, 1);
    const colour = (k) => k % 4 === 0 ? `rgba(40,28,14,${lineAlpha(0.16)})` : k % 2 === 0 ? `rgba(40,96,52,${lineAlpha(0.14)})` : `rgba(150,40,30,${lineAlpha(0.13)})`;
    g.lineWidth = 0.7 * lineWidthBoost;
    for (const [px, py] of pts) {
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, len = Math.hypot(w, h);
        g.strokeStyle = colour(k);
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
      }
    }
    g.strokeStyle = `rgba(40,28,14,${lineAlpha(0.18)})`; g.lineWidth = 0.8 * lineWidthBoost;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  }
  // Printed atlas: a fine graticule.
  if (t.graticule) {
    const step = h / 8;
    g.strokeStyle = `rgba(40,90,130,${lineAlpha(0.16)})`; g.lineWidth = 0.7 * lineWidthBoost;
    for (let k = -12; k <= 12; k++) { const x = w / 2 + k * step; if (x < 0 || x > w) continue; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let k = -12; k <= 12; k++) { const y = h / 2 + k * step; if (y < 0 || y > h) continue; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }
  return c;
}

// The Greek key, drawn along a band from (0,0) to (len,0), b tall.
function meanderBand(g, len, b) {
  const c = b / 5;
  g.beginPath();
  g.moveTo(0, 4.5 * c); g.lineTo(len, 4.5 * c);
  g.moveTo(0, 0.5 * c); g.lineTo(len, 0.5 * c);
  for (let x = 0; x + 5 * c <= len; x += 5 * c) {
    g.moveTo(x + 0.5 * c, 4.5 * c); g.lineTo(x + 0.5 * c, 1.5 * c); g.lineTo(x + 4 * c, 1.5 * c);
    g.lineTo(x + 4 * c, 3.5 * c); g.lineTo(x + 2 * c, 3.5 * c); g.lineTo(x + 2 * c, 2.5 * c); g.lineTo(x + 3 * c, 2.5 * c);
  }
  g.stroke();
}

// The top sheet: aged edges, a faint grain over everything (so the labels
// look printed on the paper) and the border of the age.
function edgeCanvas() {
  const t = atlasTheme();
  const { w, h } = atlasSize();
  const c = fullCanvas(w, h), g = c.getContext("2d");
  const rem = h / 60;
  const rnd = atlasRandom(0x7e11);
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  v.addColorStop(0, t.vignette[0]); v.addColorStop(0.6, t.vignette[1]);
  v.addColorStop(0.85, t.vignette[2]); v.addColorStop(1, t.vignette[3]);
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  if (t.scorch) {
    for (let i = 0; i < 360; i++) {
      const side = i % 4, f = rnd();
      const x = side === 0 ? f * w : side === 1 ? w - rnd() * 1.2 * rem : side === 2 ? f * w : rnd() * 1.2 * rem;
      const y = side === 0 ? rnd() * 1.2 * rem : side === 1 ? f * h : side === 2 ? h - rnd() * 1.2 * rem : f * h;
      const r = (2 + rnd() * 3) * rem;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(46,26,8,${t.scorch})`); grad.addColorStop(1, "rgba(46,26,8,0)");
      g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(90,60,26,${t.grain})` : `rgba(250,240,214,${t.grain})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const ink = t.borderInk, pale = t.borderPale;
  if (t.border === "chequer") {
    const o = 1.0 * rem, band = 0.55 * rem, gap = 0.25 * rem;
    g.fillStyle = pale;
    g.fillRect(o, o, w - 2 * o, band); g.fillRect(o, h - o - band, w - 2 * o, band);
    g.fillRect(o, o, band, h - 2 * o); g.fillRect(w - o - band, o, band, h - 2 * o);
    g.fillStyle = ink;
    const step = 2.4 * rem;
    for (let x = o + band, k = 0; x < w - o - band; x += step, k++) {
      if (k % 2) continue;
      const len = Math.min(step, w - o - band - x);
      g.fillRect(x, o, len, band); g.fillRect(x, h - o - band, len, band);
    }
    for (let y = o + band, k = 0; y < h - o - band; y += step, k++) {
      if (k % 2) continue;
      const len = Math.min(step, h - o - band - y);
      g.fillRect(o, y, band, len); g.fillRect(w - o - band, y, band, len);
    }
    g.strokeStyle = ink; g.lineWidth = Math.max(1.5, 0.14 * rem);
    g.strokeRect(o, o, w - 2 * o, h - 2 * o);
    g.strokeRect(o + band, o + band, w - 2 * (o + band), h - 2 * (o + band));
    g.lineWidth = Math.max(1, 0.06 * rem);
    g.strokeRect(o + band + gap, o + band + gap, w - 2 * (o + band + gap), h - 2 * (o + band + gap));
  } else if (t.border === "meander") {
    const o = 0.9 * rem, band = 1.3 * rem;
    g.fillStyle = pale;
    g.fillRect(o, o, w - 2 * o, band); g.fillRect(o, h - o - band, w - 2 * o, band);
    g.fillRect(o, o, band, h - 2 * o); g.fillRect(w - o - band, o, band, h - 2 * o);
    g.strokeStyle = ink; g.lineWidth = Math.max(1.2, 0.1 * rem); g.lineCap = "square";
    const sides = [
      [o + band, o, w - 2 * (o + band), 0],                   // top, left to right
      [w - o, o + band, h - 2 * (o + band), Math.PI / 2],     // right, downward
      [w - o - band, h - o, w - 2 * (o + band), Math.PI],     // bottom, right to left
      [o, h - o - band, h - 2 * (o + band), -Math.PI / 2],    // left, upward
    ];
    for (const [x, y, len, a] of sides) { g.save(); g.translate(x, y); g.rotate(a); meanderBand(g, len, band); g.restore(); }
    // Corner squares.
    g.fillStyle = ink;
    for (const [x, y] of [[o, o], [w - o - band, o], [o, h - o - band], [w - o - band, h - o - band]]) g.fillRect(x + band * 0.2, y + band * 0.2, band * 0.6, band * 0.6);
    g.lineWidth = Math.max(1.5, 0.14 * rem);
    g.strokeRect(o, o, w - 2 * o, h - 2 * o);
    g.strokeRect(o + band, o + band, w - 2 * (o + band), h - 2 * (o + band));
  } else {
    // Ruled border with degree marks.
    const o = 1.0 * rem, band = 1.1 * rem;
    g.fillStyle = pale;
    g.fillRect(o, o, w - 2 * o, band); g.fillRect(o, h - o - band, w - 2 * o, band);
    g.fillRect(o, o, band, h - 2 * o); g.fillRect(w - o - band, o, band, h - 2 * o);
    g.strokeStyle = ink; g.fillStyle = ink;
    g.lineWidth = Math.max(2, 0.16 * rem); g.strokeRect(o, o, w - 2 * o, h - 2 * o);
    g.lineWidth = Math.max(1, 0.06 * rem); g.strokeRect(o + band, o + band, w - 2 * (o + band), h - 2 * (o + band));
    const step = h / 8, minor = step / 5;
    g.font = `${Math.round(0.62 * rem)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const inner = o + band;
    // Meridians and parallels are spaced from the centre of the sheet, 15
    // degrees apart, with four small marks between.
    for (let k = -60; k <= 60; k++) {
      const x = w / 2 + k * minor;
      if (x < inner || x > w - inner) continue;
      const major = k % 5 === 0, tl = major ? 0.45 * rem : 0.2 * rem;
      g.beginPath(); g.moveTo(x, inner); g.lineTo(x, inner - tl); g.moveTo(x, h - inner); g.lineTo(x, h - inner + tl); g.stroke();
      if (major) {
        const d = (k / 5) * 15, s = `${Math.abs(d)}°${d < 0 ? "W" : d > 0 ? "E" : ""}`;
        g.fillText(s, x, o + band * 0.38); g.fillText(s, x, h - o - band * 0.38);
      }
    }
    for (let k = -60; k <= 60; k++) {
      const y = h / 2 + k * minor;
      if (y < inner || y > h - inner) continue;
      const major = k % 5 === 0, tl = major ? 0.45 * rem : 0.2 * rem;
      g.beginPath(); g.moveTo(inner, y); g.lineTo(inner - tl, y); g.moveTo(w - inner, y); g.lineTo(w - inner + tl, y); g.stroke();
      if (major) {
        const d = -(k / 5) * 15, s = `${Math.abs(d)}°${d < 0 ? "S" : d > 0 ? "N" : ""}`;
        g.save(); g.translate(o + band * 0.38, y); g.rotate(-Math.PI / 2); g.fillText(s, 0, 0); g.restore();
        g.save(); g.translate(w - o - band * 0.38, y); g.rotate(Math.PI / 2); g.fillText(s, 0, 0); g.restore();
      }
    }
  }
  return c;
}

// The north marker of the age.
function compassRose(px) {
  const t = atlasTheme();
  const c = document.createElement("canvas");
  c.width = px; c.height = px;
  Object.assign(c.style, { position: "absolute", right: "3.5rem", bottom: "3.5rem", width: "8rem", height: "8rem", opacity: "0.92" });
  const g = c.getContext("2d"), r = px / 2;
  g.translate(r, r);
  if (t.rose === "sun") {
    // A sun-star with the north wind named, as Roman maps oriented by winds.
    g.strokeStyle = "rgba(43,25,9,0.95)"; g.lineWidth = px / 120;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, long = i % 2 === 0 ? 0.62 : 0.42;
      g.save(); g.rotate(a);
      g.beginPath(); g.moveTo(-r * 0.05, -r * 0.2); g.lineTo(0, -r * long); g.lineTo(r * 0.05, -r * 0.2); g.closePath();
      g.fillStyle = i % 2 === 0 ? "rgba(140,62,26,0.95)" : "rgba(43,25,9,0.9)"; g.fill(); g.stroke();
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, r * 0.2, 0, Math.PI * 2); g.fillStyle = "rgba(226,196,140,0.98)"; g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.1, 0, Math.PI * 2); g.fillStyle = "rgba(140,62,26,0.95)"; g.fill();
    g.fillStyle = "rgba(43,25,9,0.95)";
    g.font = `bold ${Math.round(px * 0.085)}px serif`; g.textAlign = "center"; g.textBaseline = "bottom";
    g.fillText("SEPTENTRIO", 0, -r * 0.68);
    g.textBaseline = "top"; g.fillText("MERIDIES", 0, r * 0.68);
    return c;
  }
  if (t.rose === "arrow") {
    // A plain north arrow.
    g.strokeStyle = "rgba(28,28,28,0.95)"; g.lineWidth = px / 110;
    g.beginPath(); g.moveTo(0, -r * 0.62); g.lineTo(r * 0.16, r * 0.3); g.lineTo(0, r * 0.14); g.closePath();
    g.fillStyle = "rgba(250,248,242,0.95)"; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -r * 0.62); g.lineTo(-r * 0.16, r * 0.3); g.lineTo(0, r * 0.14); g.closePath();
    g.fillStyle = "rgba(28,28,28,0.95)"; g.fill(); g.stroke();
    g.fillStyle = "rgba(28,28,28,0.95)";
    g.font = `bold ${Math.round(px * 0.16)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "bottom";
    g.fillText("N", 0, -r * 0.66);
    return c;
  }
  // The mariner's compass rose: thirty-two points, the north marked with a
  // fleur-de-lis-like spear and the east with a cross, coloured as on charts.
  g.strokeStyle = "rgba(50,32,14,0.9)"; g.lineWidth = px / 130;
  g.beginPath(); g.arc(0, 0, r * 0.66, 0, Math.PI * 2); g.fillStyle = "rgba(240,226,196,0.6)"; g.fill(); g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.6, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    g.beginPath(); g.moveTo(Math.sin(a) * r * 0.6, -Math.cos(a) * r * 0.6); g.lineTo(Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66); g.stroke();
  }
  const point = (angle, len, wide, dark, light) => {
    g.save(); g.rotate(angle);
    g.beginPath(); g.moveTo(0, -len); g.lineTo(wide, 0); g.lineTo(0, 0); g.closePath();
    g.fillStyle = dark; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -len); g.lineTo(-wide, 0); g.lineTo(0, 0); g.closePath();
    g.fillStyle = light; g.fill(); g.stroke();
    g.restore();
  };
  for (let i = 0; i < 8; i++) point(Math.PI / 8 + i * Math.PI / 4, r * 0.4, r * 0.05, "rgba(150,40,30,0.95)", "rgba(240,226,196,0.95)");
  for (let i = 0; i < 4; i++) point(Math.PI / 4 + i * Math.PI / 2, r * 0.55, r * 0.08, "rgba(40,96,52,0.95)", "rgba(240,226,196,0.95)");
  for (let i = 0; i < 4; i++) point(i * Math.PI / 2, r * 0.84, r * 0.12, "rgba(60,38,16,0.95)", "rgba(214,176,92,0.95)");
  g.beginPath(); g.arc(0, 0, r * 0.06, 0, Math.PI * 2); g.fillStyle = "rgba(150,40,30,0.95)"; g.fill(); g.stroke();
  // Fleur at north: three petals.
  g.save(); g.translate(0, -r * 0.88); g.fillStyle = "rgba(150,40,30,0.95)";
  g.beginPath(); g.moveTo(0, -r * 0.1); g.quadraticCurveTo(r * 0.05, -r * 0.02, 0, r * 0.03); g.quadraticCurveTo(-r * 0.05, -r * 0.02, 0, -r * 0.1); g.fill(); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * r * 0.1, -r * 0.06, s * r * 0.07, r * 0.02); g.quadraticCurveTo(s * r * 0.03, 0, 0, r * 0.03); g.fill(); g.stroke(); }
  g.restore();
  // Cross at east.
  g.save(); g.translate(r * 0.92, 0); g.lineWidth = px / 80;
  g.beginPath(); g.moveTo(-r * 0.04, 0); g.lineTo(r * 0.04, 0); g.moveTo(0, -r * 0.04); g.lineTo(0, r * 0.04); g.stroke();
  g.restore();
  return c;
}

// ------------------------------------------------------- Atlas flourishes
// In atlas view the open ocean gets what old maps put there: a sea serpent, a
// spouting whale, a ship under sail, drawn in the age's ink and anchored to
// far-out ocean you've discovered, each left out wherever a name needs the
// room. The older maps have wind-heads blowing from two corners, and every
// map a scale bar along the foot. All are drawn here; nothing is copied.
const FLOURISH_SETS = {
  AGE_ANTIQUITY: ["serpent", "galley", "dolphins", "serpent", "galley", "dolphins"],
  AGE_EXPLORATION: ["serpent", "galleon", "whale", "galleon", "serpent", "whale"],
  AGE_MODERN: ["steamer", "whale", "steamer"],
};
const FLOURISH_SIZE = { serpent: [7, 3.6], whale: [6.4, 3.6], galleon: [5.2, 4.4], galley: [6.4, 4.4], dolphins: [5.2, 3], steamer: [6, 3.2] };
let flourishCache = null;
// Far-out ocean tiles you've discovered, spread well apart, from a fixed seed.
function flourishSpots() {
  const want = Math.max(0, Number(SETTINGS.atlasFlourishes) || 0);
  if (!want || !W) return [];
  const set = FLOURISH_SETS[ageType()] ?? FLOURISH_SETS.AGE_EXPLORATION;
  const sig = `${ageType()}|${want}`;
  if (flourishCache?.sig === sig) return flourishCache.spots;
  // Distance from land, two rings out.
  const far = (i) => {
    if (!water[i] || !deep[i]) return false;
    let ring = [i];
    const seen = new Set(ring);
    for (let r = 0; r < 3; r++) {
      const next = [];
      for (const t of ring) for (const n of neighbours(t)) {
        if (seen.has(n)) continue;
        seen.add(n);
        if (!water[n]) return false;
        next.push(n);
      }
      ring = next;
    }
    return true;
  };
  const rnd = atlasRandom(safe("seed", () => { let s = 0; for (const ch of String(gameId())) s = (s * 31 + ch.charCodeAt(0)) | 0; return s; }, 0) ^ 0x5eaf);
  const order = [];
  for (let i = 0; i < N; i++) if (water[i] && deep[i]) order.push(i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const spots = [];
  for (const i of order) {
    if (spots.length >= want) break;
    const x = i % W, y = Math.floor(i / W);
    if (!revealed(x, y) || !far(i)) continue;
    if (spots.some((s) => hexDist(s.t, i) < 12)) continue;
    spots.push({ t: i, x, y, icon: set[spots.length % set.length], flip: rnd() < 0.5 });
  }
  flourishCache = { sig, spots };
  return spots;
}
function flourishBox(e, x, y) {
  const [w, h] = FLOURISH_SIZE[e.icon] ?? [6, 3.5];
  return { cx: (x + 0.5 * (y & 1)) * TILE_REM, cy: (SETTINGS.rowsRunNorth ? -y : y) * ROW_REM, w, h };
}
function makeFlourish(entry, handle) {
  const outer = document.createElement("div");
  Object.assign(outer.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none" });
  outer.setAttribute("data-bind-style-transform2d", `{{FixedWorldAnchors.offsetTransforms[${handle}].value}}`);
  outer.setAttribute("data-bind-style-opacity", `{{FixedWorldAnchors.visibleValues[${handle}]}}`);
  const [w, h] = FLOURISH_SIZE[entry.icon] ?? [6, 3.5];
  const c = safe("flourish", () => flourishCanvas(entry.icon, entry.flip), null);
  if (c) {
    Object.assign(c.style, { position: "absolute", left: `${(-w / 2).toFixed(2)}rem`, top: `${(-h / 2).toFixed(2)}rem`,
      width: `${w}rem`, height: `${h}rem`, opacity: "0.88" });
    outer.appendChild(c);
  }
  return outer;
}
// The age's inks for the drawings: the outline, a fill for bodies and sails,
// and a wash for the water.
function flourishInk() {
  const t = atlasTheme();
  const ink = t.ink.land, water = t.ink.water;
  const age = ageType();
  return {
    line: ink, water,
    body: age === "AGE_MODERN" ? "rgba(250,248,242,0.9)" : age === "AGE_ANTIQUITY" ? "rgba(214,182,124,0.92)" : "rgba(196,206,170,0.92)",
    sail: age === "AGE_MODERN" ? "rgba(250,248,242,0.95)" : "rgba(242,230,200,0.95)",
    hull: age === "AGE_MODERN" ? "rgba(40,40,40,0.9)" : "rgba(110,72,36,0.9)",
    accent: age === "AGE_ANTIQUITY" ? "rgba(140,62,26,0.9)" : age === "AGE_MODERN" ? "rgba(150,30,30,0.9)" : "rgba(150,40,30,0.9)",
  };
}
// A few strokes of sea under a drawing, from x0 to x1 at height y.
function waves(g, x0, x1, y, ink, scale = 1) {
  g.save();
  g.strokeStyle = ink; g.lineWidth = 2 * scale; g.lineCap = "round";
  for (let row = 0; row < 2; row++) {
    const yy = y + row * 9 * scale, off = row * 9 * scale;
    for (let x = x0 + off; x < x1 - 10 * scale; x += 22 * scale) {
      g.beginPath();
      g.moveTo(x, yy);
      g.quadraticCurveTo(x + 5.5 * scale, yy - 6 * scale, x + 11 * scale, yy);
      g.quadraticCurveTo(x + 15 * scale, yy - 3 * scale, x + 18 * scale, yy);
      g.stroke();
    }
  }
  g.restore();
}
// A point on a cubic Bezier curve.
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
};
// A thick inked stroke along a curve: the outline, then the fill inside it.
function tube(g, segs, width, ink, fill) {
  const path = () => { g.beginPath(); g.moveTo(...segs[0][0]); for (const [, c1, c2, p] of segs) g.bezierCurveTo(...c1, ...c2, ...p); };
  g.save(); g.lineCap = "round"; g.lineJoin = "round";
  path(); g.strokeStyle = ink; g.lineWidth = width + 5; g.stroke();
  path(); g.strokeStyle = fill; g.lineWidth = width; g.stroke();
  // Scales: little arcs along the body.
  g.strokeStyle = ink; g.lineWidth = 1.4;
  for (const [p0, c1, c2, p3] of segs) {
    for (let t = 0.08; t < 0.95; t += 0.11) {
      const [x, y] = bez(p0, c1, c2, p3, t), [x2, y2] = bez(p0, c1, c2, p3, t + 0.02);
      const a = Math.atan2(y2 - y, x2 - x);
      g.beginPath(); g.arc(x, y, width * 0.32, a + Math.PI * 0.6, a + Math.PI * 1.4); g.stroke();
    }
  }
  g.restore();
}

function flourishCanvas(icon, flip) {
  const [wr, hr] = FLOURISH_SIZE[icon] ?? [6, 3.5];
  const W0 = 240, H0 = Math.round(240 * hr / wr);
  const c = document.createElement("canvas");
  c.width = W0; c.height = H0;
  const g = c.getContext("2d");
  const k = flourishInk();
  if (flip) { g.translate(W0, 0); g.scale(-1, 1); }
  g.lineJoin = "round"; g.lineCap = "round";
  (FLOURISH_DRAW[icon] ?? FLOURISH_DRAW.whale)(g, W0, H0, k);
  return c;
}
const FLOURISH_DRAW = {
  // A sea serpent: coils rising from the waves, a finned neck and open jaws.
  serpent(g, w, h, k) {
    const sea = h * 0.78;
    tube(g, [[[18, sea], [18, sea - 30], [52, sea - 34], [58, sea]]], 11, k.line, k.body);
    tube(g, [[[78, sea], [80, sea - 48], [128, sea - 52], [130, sea]]], 13, k.line, k.body);
    const neck = [[150, sea], [150, sea - 40], [176, sea - 74], [196, sea - 70]];
    tube(g, [neck], 14, k.line, k.body);
    // Crest along the neck.
    g.fillStyle = k.accent; g.strokeStyle = k.line; g.lineWidth = 1.5;
    for (let t = 0.15; t < 0.85; t += 0.14) {
      const [x, y] = bez(...neck, t), [x2, y2] = bez(...neck, t + 0.05);
      const a = Math.atan2(y2 - y, x2 - x) - Math.PI / 2;
      g.beginPath(); g.moveTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.lineTo(x + Math.cos(a) * 19 + (x2 - x) * 0.5, y + Math.sin(a) * 19 + (y2 - y) * 0.5);
      g.lineTo(x2 + Math.cos(a) * 7, y2 + Math.sin(a) * 7); g.closePath(); g.fill(); g.stroke();
    }
    // Head with open jaws, a tongue and an eye.
    const hx = 198, hy = sea - 70;
    g.fillStyle = k.body; g.strokeStyle = k.line; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(hx - 10, hy - 9); g.quadraticCurveTo(hx + 14, hy - 20, hx + 34, hy - 8); g.lineTo(hx + 12, hy - 1); g.lineTo(hx + 30, hy + 8);
    g.quadraticCurveTo(hx + 10, hy + 16, hx - 10, hy + 9); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = k.accent; g.lineWidth = 2;
    g.beginPath(); g.moveTo(hx + 12, hy); g.quadraticCurveTo(hx + 26, hy + 1, hx + 36, hy - 4); g.moveTo(hx + 30, hy - 2.5); g.lineTo(hx + 38, hy + 2); g.stroke();
    g.fillStyle = k.line; g.beginPath(); g.arc(hx + 6, hy - 9, 2.6, 0, Math.PI * 2); g.fill();
    // Teeth.
    g.strokeStyle = k.line; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { const x = hx + 15 + i * 4.5; g.beginPath(); g.moveTo(x, hy - 3.5 + i * 0.6); g.lineTo(x + 1.5, hy + 0.5); g.stroke(); }
    // The tail's fin.
    g.fillStyle = k.body; g.lineWidth = 2;
    g.beginPath(); g.moveTo(18, sea - 6); g.quadraticCurveTo(2, sea - 22, 4, sea - 34); g.quadraticCurveTo(12, sea - 20, 22, sea - 16); g.closePath(); g.fill(); g.stroke();
    waves(g, 4, w - 6, sea + 4, k.water);
  },
  // A whale, spouting.
  whale(g, w, h, k) {
    const sea = h * 0.8;
    g.fillStyle = k.body; g.strokeStyle = k.line; g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(52, sea - 4);
    g.bezierCurveTo(62, sea - 58, 168, sea - 70, 208, sea - 22);
    g.quadraticCurveTo(214, sea - 8, 200, sea - 2);
    g.bezierCurveTo(150, sea + 6, 96, sea + 4, 52, sea - 4);
    g.closePath(); g.fill(); g.stroke();
    // Flukes.
    g.beginPath(); g.moveTo(54, sea - 8); g.quadraticCurveTo(36, sea - 24, 18, sea - 46); g.quadraticCurveTo(34, sea - 36, 40, sea - 30);
    g.quadraticCurveTo(38, sea - 46, 46, sea - 60); g.quadraticCurveTo(52, sea - 32, 62, sea - 16); g.closePath(); g.fill(); g.stroke();
    // Mouth, eye, the shading of the belly.
    g.lineWidth = 2; g.beginPath(); g.moveTo(206, sea - 14); g.quadraticCurveTo(186, sea - 6, 166, sea - 12); g.stroke();
    g.fillStyle = k.line; g.beginPath(); g.arc(178, sea - 24, 2.8, 0, Math.PI * 2); g.fill();
    g.lineWidth = 1.2;
    for (let x = 80; x < 190; x += 7) { g.beginPath(); g.moveTo(x, sea - 4 - (x > 150 ? (x - 150) * 0.12 : 0)); g.lineTo(x + 4, sea - 12 - (x > 150 ? (x - 150) * 0.12 : 0)); g.stroke(); }
    // The spout: two jets curling outward, and spray.
    g.strokeStyle = k.water; g.lineWidth = 2.4;
    const bx = 160, by = sea - 56;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + s * 2, by - 22, bx + s * 20, by - 34, bx + s * 30, by - 20); g.stroke(); }
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - 30); g.stroke();
    g.fillStyle = k.water;
    for (const [dx, dy] of [[-32, -14], [-26, -8], [32, -14], [27, -7], [-6, -36], [6, -38]]) { g.beginPath(); g.arc(bx + dx, by + dy, 1.8, 0, Math.PI * 2); g.fill(); }
    waves(g, 6, w - 4, sea + 6, k.water);
  },
  // A galleon under full sail, pennants flying.
  galleon(g, w, h, k) {
    const sea = h * 0.82;
    // Hull, high at the stern.
    g.fillStyle = k.hull; g.strokeStyle = k.line; g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(34, sea - 52); g.lineTo(62, sea - 50); g.lineTo(66, sea - 36);
    g.quadraticCurveTo(120, sea - 28, 182, sea - 38); g.lineTo(204, sea - 44);
    g.quadraticCurveTo(196, sea - 14, 176, sea - 2); g.quadraticCurveTo(110, sea + 6, 56, sea - 4);
    g.quadraticCurveTo(38, sea - 22, 34, sea - 52); g.closePath(); g.fill(); g.stroke();
    // Wale and gun ports.
    g.strokeStyle = k.sail; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(52, sea - 22); g.quadraticCurveTo(120, sea - 12, 192, sea - 26); g.stroke();
    g.fillStyle = k.sail;
    for (let x = 80; x < 180; x += 16) g.fillRect(x, sea - 20 + (x - 80) * -0.05, 5, 4);
    // Bowsprit and masts.
    g.strokeStyle = k.line; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(200, sea - 42); g.lineTo(234, sea - 62); g.stroke();
    const masts = [[78, 0.62], [124, 0.92], [168, 0.72]];
    for (const [mx, hgt] of masts) { g.beginPath(); g.moveTo(mx, sea - 34); g.lineTo(mx, sea - 34 - hgt * 120); g.stroke(); }
    // Sails, billowing, two to a mast.
    const sail = (mx, top, sw, sh) => {
      g.fillStyle = k.sail; g.strokeStyle = k.line; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(mx - sw, top); g.quadraticCurveTo(mx, top + 5, mx + sw, top);
      g.quadraticCurveTo(mx + sw + 7, top + sh / 2, mx + sw + 2, top + sh); g.quadraticCurveTo(mx, top + sh + 9, mx - sw - 2, top + sh);
      g.quadraticCurveTo(mx - sw + 4, top + sh / 2, mx - sw, top); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(mx - sw * 0.5, top + 4); g.quadraticCurveTo(mx - sw * 0.2, top + sh / 2, mx - sw * 0.55, top + sh); g.stroke();
    };
    for (const [mx, hgt] of masts) {
      const top = sea - 34 - hgt * 120;
      sail(mx, top + 12, 18 * (0.8 + hgt * 0.3), hgt * 40);
      sail(mx, top + 16 + hgt * 46, 22 * (0.8 + hgt * 0.3), hgt * 42);
    }
    // Jib.
    g.fillStyle = k.sail; g.beginPath(); g.moveTo(170, sea - 120); g.quadraticCurveTo(206, sea - 90, 228, sea - 60); g.lineTo(186, sea - 52); g.closePath(); g.fill(); g.stroke();
    // Pennants.
    g.fillStyle = k.accent;
    for (const [mx, hgt] of masts) {
      const top = sea - 34 - hgt * 120;
      g.beginPath(); g.moveTo(mx, top); g.quadraticCurveTo(mx - 12, top - 6, mx - 26, top - 2); g.lineTo(mx, top + 6); g.closePath(); g.fill(); g.stroke();
    }
    waves(g, 4, w - 4, sea + 6, k.water);
  },
  // An oared galley with a square sail and an eye on the bow.
  galley(g, w, h, k) {
    const sea = h * 0.78;
    g.strokeStyle = k.line; g.lineWidth = 2.4;
    // Oars.
    g.lineWidth = 1.6;
    for (let x = 64; x <= 178; x += 12) { g.beginPath(); g.moveTo(x, sea - 14); g.lineTo(x - 12, sea + 12); g.stroke(); }
    // Hull, the stern curling up, a ram at the bow.
    g.fillStyle = k.hull; g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(40, sea - 22); g.quadraticCurveTo(20, sea - 30, 22, sea - 54); g.quadraticCurveTo(30, sea - 60, 34, sea - 50); g.quadraticCurveTo(32, sea - 34, 50, sea - 26);
    g.lineTo(196, sea - 26); g.lineTo(206, sea - 34); g.lineTo(210, sea - 22); g.lineTo(226, sea - 10); g.lineTo(204, sea - 8);
    g.quadraticCurveTo(120, sea - 2, 48, sea - 8); g.closePath(); g.fill(); g.stroke();
    // Eye.
    g.fillStyle = k.sail; g.beginPath(); g.ellipse?.(196, sea - 17, 5, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = k.line; g.beginPath(); g.arc(197, sea - 17, 1.6, 0, Math.PI * 2); g.fill();
    // A row of shields along the side.
    g.strokeStyle = k.sail; g.lineWidth = 1.4;
    for (let x = 62; x < 190; x += 12) { g.beginPath(); g.arc(x, sea - 20, 3.6, 0, Math.PI * 2); g.stroke(); }
    // Mast, yard and sail, striped.
    g.strokeStyle = k.line; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(122, sea - 26); g.lineTo(122, sea - 112); g.moveTo(86, sea - 104); g.lineTo(158, sea - 104); g.stroke();
    g.fillStyle = k.sail; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(88, sea - 104); g.lineTo(156, sea - 104); g.quadraticCurveTo(164, sea - 74, 152, sea - 46);
    g.quadraticCurveTo(122, sea - 38, 92, sea - 46); g.quadraticCurveTo(80, sea - 74, 88, sea - 104); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = k.accent; g.lineWidth = 4;
    for (const x of [104, 140]) { g.beginPath(); g.moveTo(x, sea - 102); g.quadraticCurveTo(x + (x < 122 ? -6 : 6), sea - 74, x, sea - 46); g.stroke(); }
    waves(g, 6, w - 4, sea + 8, k.water);
  },
  // Two dolphins leaping, arched over the waves.
  dolphins(g, w, h, k) {
    const sea = h * 0.8;
    const dolphin = (x0, x1, top) => {
      g.fillStyle = k.body; g.strokeStyle = k.line; g.lineWidth = 2.2;
      const mx = (x0 + x1) / 2;
      // Body: from the tail up over the arch and down to the head, the beak
      // pointing at the water.
      g.beginPath();
      g.moveTo(x0, sea - 8);
      g.quadraticCurveTo(mx - 6, top - 16, x1 - 4, sea - 30);
      g.quadraticCurveTo(x1 + 2, sea - 24, x1 + 10, sea - 14);
      g.lineTo(x1 - 2, sea - 18);
      g.quadraticCurveTo(mx - 2, top + 14, x0 + 8, sea - 2);
      g.closePath(); g.fill(); g.stroke();
      // Dorsal fin at the top of the arch.
      const fx = 0.25 * x0 + 0.5 * (mx - 6) + 0.25 * (x1 - 4), fy = 0.25 * (sea - 8) + 0.5 * (top - 16) + 0.25 * (sea - 30) + 2;
      g.beginPath(); g.moveTo(fx - 9, fy + 2); g.quadraticCurveTo(fx - 8, fy - 14, fx - 16, fy - 18); g.quadraticCurveTo(fx + 4, fy - 10, fx + 8, fy + 3); g.closePath(); g.fill(); g.stroke();
      // Flipper and tail flukes.
      g.beginPath(); g.moveTo(x1 - 22, sea - 22); g.lineTo(x1 - 30, sea - 8); g.lineTo(x1 - 16, sea - 18); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x0 + 4, sea - 6); g.lineTo(x0 - 12, sea - 16); g.lineTo(x0 - 4, sea - 4); g.lineTo(x0 - 14, sea + 4); g.lineTo(x0 + 8, sea - 1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = k.line; g.beginPath(); g.arc(x1 - 6, sea - 24, 1.8, 0, Math.PI * 2); g.fill();
    };
    dolphin(28, 112, sea - 66);
    dolphin(126, 214, sea - 80);
    waves(g, 6, w - 4, sea + 6, k.water);
  },
  // A steamer, smoke trailing.
  steamer(g, w, h, k) {
    const sea = h * 0.8;
    g.strokeStyle = k.line; g.lineWidth = 2;
    // Smoke.
    g.fillStyle = "rgba(120,120,120,0.35)";
    for (const [x, y, r] of [[112, sea - 84, 9], [98, sea - 92, 11], [80, sea - 98, 13], [58, sea - 100, 14], [36, sea - 98, 12]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    // Hull.
    g.fillStyle = k.hull;
    g.beginPath(); g.moveTo(24, sea - 30); g.lineTo(214, sea - 30); g.lineTo(226, sea - 40); g.lineTo(210, sea - 2); g.lineTo(40, sea - 2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = k.accent; g.fillRect(36, sea - 10, 172, 5);
    // Superstructure, funnel, masts.
    g.fillStyle = k.sail;
    g.beginPath(); g.rect(84, sea - 46, 70, 16); g.fill(); g.stroke();
    g.beginPath(); g.rect(100, sea - 58, 34, 12); g.fill(); g.stroke();
    g.fillStyle = k.line; g.beginPath(); g.rect(110, sea - 82, 12, 24); g.fill();
    g.fillStyle = k.accent; g.fillRect(110, sea - 82, 12, 5);
    g.beginPath(); g.moveTo(60, sea - 30); g.lineTo(60, sea - 92); g.moveTo(180, sea - 30); g.lineTo(180, sea - 86);
    g.moveTo(60, sea - 88); g.lineTo(180, sea - 82); g.lineWidth = 1.2; g.stroke();
    g.fillStyle = k.sail; for (let x = 90; x < 150; x += 9) { g.beginPath(); g.arc(x, sea - 38, 2, 0, Math.PI * 2); g.fill(); }
    waves(g, 4, w - 4, sea + 6, k.water);
  },
};

// A wind-head among clouds, cheeks puffed, blowing to the right (turned and
// flipped for each corner).
function windHead(px, label, flip, tilt) {
  const t = atlasTheme(), k = flourishInk();
  const c = document.createElement("canvas");
  c.width = px; c.height = Math.round(px * 0.72);
  const g = c.getContext("2d");
  const s = px / 220;
  g.save();
  if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.translate(70 * s, 74 * s); g.rotate(tilt); g.scale(s, s);
  g.lineJoin = "round"; g.lineCap = "round";
  // Clouds behind.
  g.fillStyle = t.borderPale; g.strokeStyle = k.line; g.lineWidth = 2.2;
  for (const [x, y, r] of [[-34, -22, 20], [-44, 6, 22], [-26, 32, 20], [4, 40, 18], [-6, -40, 18], [22, -36, 14]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke(); }
  // Face.
  g.fillStyle = k.body; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill(); g.stroke();
  // Hair: curls over the brow.
  g.lineWidth = 1.8;
  for (let a = -2.6; a < -0.5; a += 0.32) { g.beginPath(); g.arc(Math.cos(a) * 28, Math.sin(a) * 28, 6, a - 1.2, a + 2); g.stroke(); }
  // Closed eyes, brow, puffed cheek, pursed lips.
  g.lineWidth = 2;
  g.beginPath(); g.arc(4, -6, 5, 0.2, Math.PI - 0.2); g.stroke();
  g.beginPath(); g.arc(18, -6, 4, 0.2, Math.PI - 0.2); g.stroke();
  g.beginPath(); g.moveTo(-2, -14); g.quadraticCurveTo(8, -18, 14, -14); g.stroke();
  g.beginPath(); g.arc(14, 10, 10, -0.6, 2.2); g.stroke();
  g.fillStyle = k.accent; g.beginPath(); g.arc(30, 8, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
  // The wind: streams curling away from the lips.
  g.strokeStyle = k.water; g.lineWidth = 2.2;
  for (const [dy, len] of [[-10, 96], [0, 120], [10, 104], [20, 80]]) {
    g.beginPath(); g.moveTo(36, 8 + dy * 0.3);
    g.bezierCurveTo(36 + len * 0.3, 8 + dy - 10, 36 + len * 0.6, 8 + dy * 1.6 + 10, 36 + len, 8 + dy * 2);
    g.stroke();
  }
  g.restore();
  if (label) {
    g.fillStyle = k.line; g.font = `bold ${Math.round(px * 0.06)}px serif`; g.textAlign = "center"; g.textBaseline = "top";
    g.fillText(label, 70 * s * (flip ? -1 : 1) + (flip ? c.width : 0), c.height - px * 0.09);
  }
  return c;
}
const WIND_LABELS = { AGE_ANTIQUITY: ["AQVILO", "AFRICVS"], AGE_EXPLORATION: [null, null] };
// A scale bar, alternately inked and blank, in the age's measure. (Only for
// show: the map's scale changes with the zoom.)
const SCALE_WORDS = { AGE_ANTIQUITY: "STADIA", AGE_EXPLORATION: "Leagues", AGE_MODERN: "Miles" };
function scaleBar(px) {
  const t = atlasTheme(), k = flourishInk();
  const c = document.createElement("canvas");
  c.width = px; c.height = Math.round(px * 0.16);
  const g = c.getContext("2d");
  const x0 = px * 0.06, x1 = px * 0.94, y = c.height * 0.38, bh = c.height * 0.16, n = 5;
  const step = (x1 - x0) / n;
  g.strokeStyle = k.line; g.lineWidth = Math.max(1, px / 260);
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? t.borderPale : k.line;
    g.fillRect(x0 + i * step, y, step, bh); g.strokeRect(x0 + i * step, y, step, bh);
  }
  // The first part divided finer, as on old scales.
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x0 + step * i / 4, y); g.lineTo(x0 + step * i / 4, y + bh); g.stroke(); }
  g.fillStyle = k.line; g.textAlign = "center"; g.textBaseline = "top";
  g.font = `${Math.round(c.height * 0.2)}px serif`;
  for (let i = 0; i <= n; i++) g.fillText(String(i * 20), x0 + i * step, y + bh + c.height * 0.06);
  g.font = `bold ${Math.round(c.height * 0.22)}px serif`; g.textBaseline = "bottom";
  g.fillText(SCALE_WORDS[ageType()] ?? "Leagues", px / 2, y - c.height * 0.06);
  return c;
}
// The corner pieces, added to the atlas frame.
function addFrameFlourishes(root) {
  if (!SETTINGS.atlasFlourishes) return;
  const age = ageType();
  const labels = WIND_LABELS[age];
  if (labels) {
    safe("wind", () => {
      const a = windHead(240, labels[0], true, 0.45);
      Object.assign(a.style, { position: "absolute", right: "3.2rem", top: "3rem", width: "9rem", height: "6.5rem", opacity: "0.92" });
      root.appendChild(a);
      const b = windHead(240, labels[1], false, -0.45);
      Object.assign(b.style, { position: "absolute", left: "3rem", bottom: "4.6rem", width: "9rem", height: "6.5rem", opacity: "0.92" });
      root.appendChild(b);
    }, null);
  }
  safe("scale", () => {
    const s = scaleBar(520);
    Object.assign(s.style, { position: "absolute", left: "50%", bottom: "2.4rem", width: "16rem", height: "2.56rem", transform: "translateX(-50%)", opacity: "0.9" });
    root.appendChild(s);
  }, null);
}

// The engraving filter for the age, at the strength SETTINGS.atlasEngrave
// asks (0 = none, 1 = the age's own, 2 = twice as strong).
function engraveStrength() {
  const v = SETTINGS.atlasEngrave;
  return v === true ? 1 : Math.max(0, Math.min(3, Number(v) || 0));
}
function engraveFilter() {
  const k = engraveStrength(), e = atlasTheme().engrave;
  if (!k || !e) return null;
  const part = [];
  if (e.sepia) part.push(`sepia(${Math.min(1, e.sepia * k).toFixed(2)})`);
  if (e.grayscale) part.push(`grayscale(${Math.min(1, e.grayscale * k).toFixed(2)})`);
  for (const f of ["contrast", "brightness", "saturate"]) if (e[f]) part.push(`${f}(${Math.max(0, 1 + (e[f] - 1) * k).toFixed(2)})`);
  return part.join(" ");
}
function buildAtlasUnder() {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "fixed", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none" });
  // The engraving look: the map behind the paper is filtered (more contrast,
  // toned like the age's paper), so its dark lines and shadows stand out under
  // the wash. The game's UI engine supports backdrop filters, but whether the
  // 3D map counts as what's behind depends on how the game is set up; if it
  // doesn't, this changes nothing and the plain wash shows as before.
  const engrave = engraveFilter();
  if (engrave) {
    safe("engrave", () => {
      if (d.style.setProperty) d.style.setProperty("backdrop-filter", engrave);
      d.style.backdropFilter = engrave;
    }, null);
    log("Atlas view: engraving filter applied to the map behind the paper (it shows only if the game allows it)");
  }
  const ok = safe("paper", () => { d.appendChild(paperCanvas()); return true; }, false);
  if (!ok) d.style.backgroundColor = atlasTheme().wash;
  return d;
}

function buildAtlas() {
  const t = atlasTheme();
  const div = (style, text) => { const d = document.createElement("div"); Object.assign(d.style, style); if (text) d.textContent = glyphSafe(text, style?.fontFamily); return d; };
  const root = div({ position: "fixed", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "99999" });
  const drawn = safe("edges", () => { root.appendChild(edgeCanvas()); return true; }, false);
  if (!drawn) {
    // Plain version if the canvas can't be drawn.
    root.appendChild(div({ position: "absolute", left: "0", top: "0", width: "100%", height: "100%",
      backgroundImage: `radial-gradient(ellipse at center, ${t.vignette[0]} 50%, ${t.vignette[2]} 82%, ${t.vignette[3]} 100%)` }));
    root.appendChild(div({ position: "absolute", left: "1rem", top: "1rem", right: "1rem", bottom: "1rem",
      border: `0.3rem solid ${t.borderInk}` }));
    root.appendChild(div({ position: "absolute", left: "1.7rem", top: "1.7rem", right: "1.7rem", bottom: "1.7rem",
      border: `0.08rem solid ${t.borderInk}` }));
  }
  // Title cartouche.
  const k = t.cart;
  const cart = div({ position: "absolute", left: "3.4rem", top: "3.4rem", padding: "0.9rem 1.6rem",
    backgroundColor: k.bg, border: k.border, boxShadow: k.shadow, color: k.ink, textAlign: "center" });
  cart.appendChild(div({ fontFamily: k.font, fontSize: "1.5rem", letterSpacing: "0.25em" }, atlasTitle().toUpperCase()));
  cart.appendChild(div({ width: "100%", height: "0.08rem", backgroundColor: k.ink, opacity: "0.6", marginTop: "0.4rem", marginBottom: "0.4rem" }));
  cart.appendChild(div({ fontFamily: "BodyFont, serif", fontSize: "0.95rem", letterSpacing: "0.12em" }, k.sub(dateNow())));
  root.appendChild(cart);
  safe("compass", () => root.appendChild(compassRose(256)), null);
  safe("flourishes", () => addFrameFlourishes(root), null);
  // The way out, faint enough to crop.
  const exit = div({ position: "absolute", left: "3.4rem", bottom: "2.6rem", fontFamily: "BodyFont, serif",
    fontSize: "0.75rem", color: t.exitColor, opacity: "0.45", pointerEvents: "auto", cursor: "pointer" },
    "Atlas view · Esc or click here to return");
  exit.addEventListener("click", () => toggleAtlas(false));
  root.appendChild(exit);
  return root;
}

function toggleAtlas(force) {
  const on = force ?? !atlas;
  if (on && !atlas) {
    flourishCache = null;   // newly discovered ocean may have room for more
    atlas = buildAtlas();
    labelsBefore = SETTINGS.showLabels;
    if (!SETTINGS.showLabels) toggleLabels();
    document.body.appendChild(atlas);
    // The parchment goes beneath the banners and labels, so it fades the map
    // but not the names.
    atlasUnder = buildAtlasUnder();
    safe("atlas paper", () => {
      const host = bannerHost();
      const before = host && host.parentElement === document.body ? host
        : layer?.parentElement === document.body ? layer : document.body.firstChild;
      document.body.insertBefore(atlasUnder, before);
    }, null);
    restyleLabels();
    atlasHidden = [];
    safe("atlas hide", hideInterface, null);
    // The game may add new screens (and rebuild banners) while it's open;
    // hide those too, promptly.
    atlasTimer = setInterval(() => safe("atlas hide", hideInterface, null), 600);
    log("Atlas view on");
  } else if (!on && atlas) {
    clearInterval(atlasTimer); atlasTimer = null;
    for (const [node, vis] of atlasHidden) node.style.visibility = vis || "";
    atlasHidden = [];
    atlas.parentElement?.removeChild(atlas);
    atlas = null;
    atlasUnder?.parentElement?.removeChild(atlasUnder);
    atlasUnder = null;
    restyleLabels();
    if (SETTINGS.showLabels !== labelsBefore) toggleLabels();
    log("Atlas view off");
  }
  return !!atlas;
}

// ---------------------------------------------------------------- Startup
let ready = false, busy = false, estReported = false;
// reason "unit" (a unit left the map): only battles can have changed, so skip
// the rest. Anything else (a new turn, a settlement) does the full pass.
function update(reason) {
  if (!ready || busy) return;
  busy = true;
  try {
    if (reason === "unit") {
      if (safe("battles", updateBattles, false)) { save(); renderLabels(); safe("map models", placeModels, null); }
      busy = false;
      return;
    }
    const a = updateRegions() | safe("colonial titles", updateColonialTitles, false) | safe("canals", updateCanals, false);
    const b = safe("roads", updateRoads, false) | safe("routes", updateRoutes, false) | safe("railways", updateRailways, false);
    const c = safe("battles", updateBattles, false);
    const d = safe("settlements", updateSettlements, false);
    const e = safe("wonders", updateWonders, false);
    const f = safe("trade", updateTrade, false);
    const g = safe("quarters", updateQuarters, false) | safe("frontiers", updateFrontiers, false) | safe("harbours", updateHarbours, false);
    const h = safe("disasters", scanNotifications, false) | safe("tidy disasters", tidyDisasters, false);
    const lost = safe("traces", updateTraces, false) | safe("natural wonders", updateNaturalWonders, false) | safe("contested", updateContested, false) | safe("graveyards", updateGraveyards, false);
    safe("yields", snapYields, null);   // after the scan: the next disaster's gain is measured from here
    if (a || b || c || d || e || f || g || h || lost) save();
    renderLabels();
    safe("map models", placeModels, null);
    noticesArmed = true;   // what the first pass after loading names isn't news
    if (!estReported && state.towns) {
      estReported = true;
      const mine = Object.entries(state.towns).filter(([, town]) => town.o === me());
      const dated = mine.filter(([t, town]) => foundedDate(t, town)).length;
      log(`Founding dates known for ${dated} of your ${mine.length} settlements`);
    }
  } catch (e) { log("update failed", e?.message ?? e); }
  busy = false;
}

engine.whenReady.then(() => {
  // A settlement's history card left on screen by an earlier load goes.
  safe("old cards", () => { for (const el of Array.from(document.querySelectorAll("[data-tg-history]"))) el.parentElement?.removeChild(el); }, null);
  // Shown in the Book of Ages panel (Tools, then Settings). The values in
  // SETTINGS at the top of this script are the defaults.
  const redraw = () => { if (ready) { wantCache = null; safe("restyle", restyleLabels, null); } };
  const flag = (key, label, after = redraw, extra = {}) => ({ key, label, type: "bool", get: () => SETTINGS[key], set: (v) => { SETTINGS[key] = v; after(); }, ...extra });
  const noticesChanged = () => safe("notices", renderNotices, null);
  safe("settings", () => offerSettings("regions", "Named Regions", [
    flag("notices", "Notices beside the game's notifications", noticesChanged),
    flag("noticeNames", "...for new names on the map", noticesChanged),
    flag("noticeWar", "...for battles and ships lost", noticesChanged),
    flag("noticeRoads", "...for roads and trade routes", noticesChanged),
    flag("noticeDisasters", "...for disasters and ruins", noticesChanged),
    flag("noticeQuarters", "...for famous quarters", noticesChanged),
    { key: "zoomFade", label: "Small labels fade as you zoom out", type: "choice",
      choices: [["gradual", "gradually"], ["far", "only far out"], ["off", "never"]], get: () => SETTINGS.zoomFade,
      set: (v) => { SETTINGS.zoomFade = v; safe("fade", () => applyFade(true), null); },
      note: "It learns how far your camera zooms, so nothing fades until you've zoomed most of the way in and out once." },
    flag("modelWrecks", "Wreckage on old wrecks in shallow water", () => safe("map models", placeModels, null)),
    flag("modelRuins", "Ruins where a settlement was razed", () => safe("map models", placeModels, null)),
    flag("modelBattles", "A cairn or an army's tents on old battlefields", () => safe("map models", placeModels, null)),
    { key: "battleModelsFrom", label: "...shown", type: "choice", choices: [["next", "once their age has passed"], ["now", "straight away"]],
      get: () => SETTINGS.battleModelsFrom, set: (v) => { SETTINGS.battleModelsFrom = v; safe("map models", placeModels, null); } },
    flag("battleFire", "A battlefield burns for a moment when the battle is named", () => {}),
    flag("graveyards", "Seas where many ships went down get a sailors' nickname", () => { safe("graveyards", updateGraveyards, null); save(); renderLabels(); }),
    flag("contested", "Ground that keeps changing hands named the Contested Lands", () => { safe("contested", updateContested, null); save(); renderLabels(); }),
    flag("passes", "Mountain passes are named"),
    flag("isthmuses", "Isthmuses are named, and become canals when a settlement joins the two seas", () => { save(); renderLabels(); }),
    flag("frontiers", "Long-held borders are named (\"the French March\")", () => { save(); renderLabels(); }),
    flag("harbours", "The anchorages of great ports are named", () => { save(); renderLabels(); }),
    flag("railways", "In the Modern Age, roads laid with rails become named railways", () => {}),
    flag("naturalWonders", "Natural wonders labelled", () => { safe("natural wonders", updateNaturalWonders, null); save(); renderLabels(); }),
    flag("traces", "Traces of forgotten peoples in named mountains, forests, hills, deserts and coasts", () => { safe("traces", updateTraces, null); renderLabels(); safe("map models", placeModels, null); }),
    flag("showFounded", "\"Est.\" founding dates under your settlements"),
    flag("historyOnBanner", "Clicking a settlement's name also shows its history and arms"),
    flag("foundedForAll", "...and under other civs' settlements"),
    flag("showConquered", "\"Conquered\", \"Ceded\" lines under settlements that changed hands"),
    flag("ageStyles", "Lettering changes with the age"),
    flag("quarters", "Famous quarters are named", () => {}),
    flag("quartersForAll", "...in other civs' settlements too", () => {}),
    flag("disasters", "Floods, eruptions and storms are named", () => {}),
    flag("markers", "Historical marker cards on old battlefields, wrecks and ruins", () => {}),
    flag("atlasSettlements", "In atlas view, settlements are inked on the map"),
    { key: "atlasFlourishes", label: "In atlas view, sea creatures and ships (at most)", type: "number", min: 0, max: 12, step: 1,
      get: () => SETTINGS.atlasFlourishes, set: (v) => { SETTINGS.atlasFlourishes = v; redraw(); } },
    { key: "atlasEngrave", label: "In atlas view, engraving look", type: "choice", choices: [[0, "off"], [1, "gentle"], [2, "strong"]],
      get: () => SETTINGS.atlasEngrave, set: (v) => { SETTINGS.atlasEngrave = v; } },
    { key: "debug", label: "Write diagnostic lines to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]), null);
  offerHotkeys("regions", () => [
    { keys: keyLabel(SETTINGS.hotkey), what: "Show or hide the map labels" },
    { keys: keyLabel(SETTINGS.battleHotkey), what: "Show or hide just the battlefields and wrecks" },
    { keys: keyLabel(SETTINGS.atlasHotkey), what: "Atlas view, for screenshots (Esc leaves it)" },
    { keys: keyLabel(SETTINGS.nameHotkey), what: "Name a place yourself, then click a tile" },
  ]);
  safe("zoom range", loadZoomRange, null);
  setInterval(() => safe("zoom fade", zoomTick, null), 350);
  loadBattleToggle();
  setTimeout(() => {
    load();
    if (!readMap()) return;
    findRegions();
    if (safe("sea roads", fixSeaRoads, false) | safe("directions", fixDirections, false) | safe("ruins language", fixRuinsLang, false) | safe("contested names", fixContested, false) | safe("colonial lands", fixColonialContinents, false)) save();
    ready = true;
    update();
  }, 4000);
  engine.on("TurnBegin", () => update("turn"));
  // Historical markers, as your units arrive.
  safe("markers", () => engine.on("UnitMoveComplete", (d) => safe("marker", () => onUnitArrived(d), null)), null);
  // Disasters, as the game reports them (see recordDisaster).
  safe("disaster events", () => {
    engine.on("RandomEventOccurred", onRandomEvent);
    engine.on("NotificationAdded", (d) => {
      if (!ready || busy) return;
      if (safe("disaster", () => checkNotification(d?.id ?? d?.ID ?? d), false)) { save(); renderLabels(); }
    });
  }, null);
  safe("naming clicks", () => { window.addEventListener("mousedown", onNamingClick, true); document.addEventListener("mousedown", onNamingClick, true); }, null);
  safe("naming keys", () => { window.addEventListener("engine-input", blockGameInput, true); document.addEventListener("engine-input", blockGameInput, true); }, null);
  // The game rebuilds banners (when zooming, for instance): put the line back promptly.
  setInterval(() => { if (ready) { safe("banners", decorateBanners, null); safe("notices", placeNotices, null); } }, 1000);
  // A burst of settlements (the AI's turn) is one update, not one each.
  let addTimer = null, removeTimer = null;
  engine.on("CityAddedToMap", () => {
    if (addTimer) return;
    addTimer = setTimeout(() => { addTimer = null; update("city"); }, 8000);
  });
  engine.on("CityRemovedFromMap", () => {
    if (removeTimer) return;
    removeTimer = setTimeout(() => { removeTimer = null; update("city"); }, 3000);
  });
  // Catch units lost during your own turn too, with their last positions.
  let pending = false;
  engine.on("UnitRemovedFromMap", () => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; update("unit"); }, 1500);
  });
  if (SETTINGS.hotkey || SETTINGS.battleHotkey || SETTINGS.atlasHotkey || SETTINGS.nameHotkey) {
    // Listen at the window: the game may not deliver key presses to the page.
    // Key presses while typing in a text box (this mod's, the game's, another
    // mod's) are left alone.
    const typingIn = (e) => [e.target, document.activeElement].some((el) => !!el && (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" || el.isContentEditable === true || el.getAttribute?.("consume-keyboard-input") === "true"));
    const hit = (e, code) => !!code && (e.code === code || (e.key || "").toLowerCase() === code.slice(-1).toLowerCase());
    const onKey = (e) => {
      if (e.__tgLabels) return;
      e.__tgLabels = true;
      if (atlas && (e.key === "Escape" || e.code === "Escape")) { toggleAtlas(false); return; }
      if ((namingBar || namingDialog) && (e.key === "Escape" || e.code === "Escape")) { closeNaming(); return; }
      if (!e.ctrlKey || typingIn(e)) return;
      if (hit(e, SETTINGS.hotkey)) toggleLabels();
      else if (hit(e, SETTINGS.battleHotkey)) toggleBattles();
      else if (hit(e, SETTINGS.atlasHotkey)) toggleAtlas();
      else if (hit(e, SETTINGS.nameHotkey) && !namingBar && !namingDialog) startNaming();
    };
    safe("hotkey", () => { window.addEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true); }, null);
  }
  // For the Book of Ages export and the replay page.
  globalThis.tgRegions = {
    // Roads and sea routes carry their ends, and a road the tiles it runs
    // over, so a replay can draw it.
    labels: () => Object.entries(state.names).map(([key, v]) => {
      const { name, kind, x, y, angle, date, retiredK } = v;
      const out = { name, kind, x, y, angle, date, ...(retiredK ? { retiredK } : {}), ...(Number.isFinite(v.k) ? { k: v.k } : {}), ...(v.styled ? { styled: v.styled, styledK: v.styledK ?? null } : {}),
        ...(v.colonialOf !== undefined ? { colonialOf: v.colonialOf } : {}),
        ...(kind === "trade" ? { from: v.from, to: v.to, active: !!v.active, ...(Number.isFinite(v.runK) ? { runK: v.runK } : {}) } : {}),
        ...(kind === "harbour" ? { city: v.city } : {}), ...(kind === "frontier" ? { rival: v.rival } : {}),
        ...(kind === "quarter" ? { city: v.city ?? null, yield: v.yield ?? null } : {}) };
      if (kind === "battle" && v.place) { out.place = v.place; if (v.land) { out.land = true; out.lk = v.lk; } }
      // How many fell there (the Book of Ages honours count the fighting about a town).
      if (kind === "battle") { const site = (state.sites ?? []).find((st) => st.key === key); if (Number.isFinite(site?.fallen)) out.fell = site.fallen; }
      if (kind === "road" || kind === "searoute") {
        const ends = safe("road ends", () => roadEnds(v), null);
        if (ends) out.ends = ends;
        const path = routes.get(key);
        if (kind === "road" && path?.length > 1) out.path = path;
      }
      return out;
    }),
    update, toggleLabels, toggleBattles, toggleAtlas, namePlace: startNaming,
    battlesShown: () => SETTINGS.showBattles,
    labelsShown: () => SETTINGS.showLabels,
    // A one-line health check, shown in the Book of Ages panel.
    status: () => {
      const towns = Object.entries(state.towns ?? {});
      const mine = towns.filter(([, t]) => t.o === me());
      const dated = mine.filter(([t, town]) => foundedDate(t, town)).length;
      const estShown = [...shown.keys()].filter((k) => k.startsWith("est:")).length;
      const onBanner = [...estTags.values()].filter((t) => t.parentElement).length;
      return `Named Regions: ${ready ? "running" : "starting"} (${loadInfo}), ${Object.keys(state.names).length} names, ` +
        `${anchorsOk ? `${shown.size} labels on the map` : "labels can't be pinned"}; ` +
        `settlements tracked ${state.towns ? towns.length : "not yet"}, yours ${mine.length} (you are player ${me()}), ` +
        `dated ${dated}, Est. on banners ${onBanner}, on the map ${estShown}; ` +
        `label layer in ${layer?.parentElement ? (layer.parentElement === document.body ? "page body" : (layer.parentElement.tagName || "a container").toLowerCase()) : "nothing"}.`;
    },
  };
  log("loaded (version 2026-11-27 12:00)");
});

})();
