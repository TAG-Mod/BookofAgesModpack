# Named Regions (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix). A newer game update may need these mods updating too.

As you discover them, the world's natural regions get names in your civ's
language and are labelled on the map in plain atlas-style text (no banners):

| Kind | Rome | Spain | Ottomans | Great Britain |
|---|---|---|---|---|
| Mountain range | Montes Albi | Sierra de Toledo | Toledo Dağları | the Leeds Mountains |
| Sea | Mare Nostrum | Mar de Cádiz | Cádiz Denizi | the Sea of Dover |
| Ocean | Oceanus Magnus | Océano Grande | Büyük Okyanus | the Great Ocean |
| Lake | Lacus Albus | Lago de Sevilla | Sevilla Gölü | Lake York |
| Road | Via Ostiensis | Camino de Burgos | Burgos Yolu | the Bristol Road |

Also bays (inlets joined to the sea by a narrow mouth: *Preslav Bay*,
*Bahía de Cádiz*, *Sinus Aureus*), hills (5+ tiles: "the Preslav Hills",
*Lomas de Cádiz*), forests (8+ tiles), deserts, continents ("the British Isles")
and islands.

**What counts as a mountain range:** 3 or more mountain tiles, joined across
single-tile gaps such as passes, so a long chain is one range with one label at
the middle of the part you've discovered. A mountain with no other mountain
within 2 tiles is a lone peak, and gets a peak name of its own: "Mount
Preslav", *Pico de Cádiz*, *Luoyang Feng*, *Mons Sacer*.
Outlines are worked out once at the start of the game, so clearing a forest or
building districts on hills later doesn't move or remove a name.

**Real names come first.** Each civ has lists of real names from its own part
of the world, in that civ's own forms, used best-known first: Britain gets the
Pennines, the Pentlands, Ben Nevis, the Thames, Sherwood Forest, the North Sea,
Skye and Loch Lomond; China gets Kunlun Shan, Tai Shan, the Huang He, Bo Hai
and Hainan; Spain gets Sierra Nevada, Mulhacén, the Tajo and Mallorca; Rome
gets Alpes, Vesuvius, Tiberis and Mare Tyrrhenum; and so on for every civ.
Covered: ranges, hills, peaks, forests, rivers, seas, islands, lakes, bays and
deserts (the `REAL` table in the script). Britain's lists continue into
Commonwealth names (the Blue Mountains, Mount Kosciuszko, the Murray, Tasmania,
the Simpson Desert). When a civ's real names run out, generic period-sounding
names in its language come next ("the Grey Mountains", "the Greenwood",
"Shipwreck Bay", *Sierra Bermeja*, *Forêt Profonde*, *Qing He*; the `GENERIC`
table), and only then the nearby-settlement forms below.

**Directions fit the map.** A name with a direction in it ("the North Sea",
"the Western Ocean", *Nan Hai*, *Donghae*, *al-Bahr al-Gharbi*, *Mare
Australe*) is only given where it's true: north and south by where the
feature lies on the map, east and west from the naming civ's capital. Names
without a direction go anywhere. Names given wrongly by earlier versions are
corrected when you load the game.

**Rivers** are named too, with the label repeated along their length.

**Islands** are only named once someone founds a settlement on them, so an
island doesn't take a name before anyone lives there.

**Continents** are named once settled, after the civ with the most
settlements on them, using that civ's homeland name: "the British Isles",
"the Italian Peninsula", "Hellas", "Tawantinsuyu", "Nippon". If those are
taken, the civ's own name is used. Never a city's name.

A continent that civ holds as a colony (its capital is elsewhere, and most of
its settlements there are in its Distant Lands) takes a colonial name instead:
"New England", *la Nouvelle-France*, *Nueva España*, *Russkaya Amerika*,
*Vínland*, Magna Graecia, Outremer, Punt; when those run out, "New ___" after
the civ in its own tongue (*Neu-Preußen*, *Nova Roma*). Continents an earlier
version gave a homeland name to across the sea ("Albion" for Britain's first
land overseas) are put right once, when the game loads. With Colonial
Settlement Names, your colonies' lands carry your charter's title on the map
(not in the chronicle): a Crown Colony's are raised to a viceroyalty ("the
Viceroyalty of New England", *Virreinato de Nueva España*), and in the Modern
Age a Dominion or a Commonwealth takes that title ("the Dominion of New
England") while lands integrated into the realm drop it.

**Mountain passes:** a tile that crosses a range, with mountains on opposite
sides and open land beyond on both, is a pass: up to one for every 8 mountains
of a range of 6 or more, at most 3, kept well apart. Real passes come first
(the Khyber Pass, Roncesvalles, Thermopylai, the Brennerpass, Jiayu Guan,
Hakone Tōge, the Cumberland Gap), then in English generic ones ("the High
Pass", "the Eagle's Gap"), then a nearby settlement's ("the Preslav Pass",
*Col de Brest*, *Puerto de Cádiz*). A battle fought on or beside a pass takes
its name first ("the Battle of the Khyber Pass"), and with Geographic
Settlement Titles a town founded there may be named for it. `passes: false`
turns them off; the lists are `REAL_PASSES`, `GENERIC_PASSES` and
`PASS_FORMS`.

**Isthmuses and canals:** a narrow neck of land between two seas that don't
otherwise meet nearby (by water, the way round is more than 12 tiles) is an
isthmus, so long as there's real land beyond each end of the neck: not the tip
of a cape or the wall of a fjord. Lakes and ponds don't count as seas. Real
isthmuses come first (Isthmus Corinthius, the Isthmus of Panama, Istmo de
Tehuantepec, Perekopsky peresheyek, Kho Khot Kra), then in English generic ones
("the Neck", "the Portage", "the Carrying Place"), then a nearby settlement's
("the Isthmus of Leeds", *Isthme de Brest*, *Isthmus Ostiensis*).

The game lets ships pass through a settlement, so once a settlement stands on
or beside an isthmus touching both seas, the two are joined and the isthmus
becomes a canal. The canal is named by whoever holds that settlement: real
canals from that civ's history first (Fossa Neronis and Fossa Drusiana for
Rome, the Crinan and Caledonian Canals for Britain, Canal du Midi, the
Kaiser-Wilhelm-Kanal, Diolkos, the Canal of the Pharaohs, Ling Qu), then after
the settlement ("the Leeds Canal", *Canal de Cádiz*, *Kieler Kanal*, *Fossa
Ostiensis*). The label then shows the canal. With Book of Ages, the opening
of one of yours is recorded ("Fossa Neronis was opened at Anuradhapura, joining
Mare Nostrum and Mare Internum") and makes the morning paper; the isthmus keeps
its own name in the chronicle. A canal already standing when you first load a
game with this version is shown on the map but not reported as news.
`isthmuses: false` turns both off; the lists are `REAL_ISTHMUSES`,
`GENERIC_ISTHMUSES`, `ISTHMUS_FORMS`, `REAL_CANALS` and `CANAL_FORMS`.

Otherwise, places are named after a settlement within about 12 tiles (Latin uses
classical-style names instead, and Roman roads take the -ensis form of their
destination). Each settlement lends its name to only one region of each kind,
so there's one "Preslav Mountains", never a "Preslav Mountains II". If no
unused settlement is close enough yet, the region waits and is named as your
empire spreads. A region is named once you've discovered about a third of it,
and keeps that name for the rest of the game.

**Whose language:** a region is named by the civ whose land it lies in, so
mountains in Britain's territory become "the Pennines" even when you're China,
with British real names first. Unclaimed wilderness takes the language of the
civ with the nearest settlement, and if there's none nearby, yours as its
discoverer. Battles take the language of whoever holds the ground. Continents
still follow the civ with the most settlements on them, and roads are always
yours.

**Roads** are named only between your own settlements, when the game reports
both as connected to your capital by land and they are more than 4 tiles
apart. Each settlement links to its nearest connected neighbour closer to the
capital, so the names form a network radiating out from the capital. Each
settlement gets one road, named when it's first connected; towns founded in
between later don't rename it. Roads from districts and improvements are
ignored. The label sits on the road itself, at the middle of
its route and angled along it, and follows it if the road is rebuilt. Settlements on different
landmasses (an island capital and the mainland, say) are linked by a sea
passage instead, labelled on the water: "The Boston Passage", *Carrera de
Sevilla*, *Cursus Ostiensis*, *Bergen Hailu*. The Book of Ages export carries each
road's tiles and each route's two ends, so the Book of Ages Reader draws them on
its map.

**Frontiers:** a border between you and another civilisation that holds for
25 turns (`frontierTurns`) along at least 6 of your tiles (`frontierMin`) gets
a name, as the marches of old did: "the French March" (then "the French
Marches", "the French Frontier"), *Marca de Brest*, *Marche de Calais*, *Mark
Ulm*, *Limes Ostiensis*, labelled on your side of the line. One for each
neighbour, kept for good once given; a border broken before it has held long
enough starts counting again, and each age starts afresh. The land about your
settlements is looked at every 5 turns. With Book of Ages it's recorded.
`frontiers: false` turns this off; the forms are `FRONTIER_FORMS`.

**Harbours:** when a coastal city of yours grows into a great port
(population 10 in Antiquity, 15 in the Age of Exploration, 22 in the Modern
Age), its anchorage is named, as roadsteads were: "Bristol Roads" ("the Pool
of London" for your capital), *Rade de Brest*, *Rada de Cádiz*, *Kieler
Reede*, *Portus Ostiensis*, *Yokohama-kō*. One for every five of your
settlements at most, the largest ports first, labelled on the open water off
the city. `harbours: false` turns this off; the forms are `HARBOUR_FORMS`.

**The seat of your colonies:** with Colonial Settlement Names, the city that
seats your colonial government shows it beneath its "Est." line ("Seat of the
Viceroy"), and a flag marks it in atlas view.

**Railways (Modern Age):** a named road laid with rails along most of its
length (70%, `railShare`) becomes a railway, and its label shows the
railway's name from then on. The first line out of the capital in each
direction is a trunk line, named as the great companies were: "the Great
Western Railway", *Chemin de fer du Nord*, *Südbahn*, *Ferrocarril del Este*;
the rest are named for the towns they join: "the Leeds and York Railway", "the
Boston and Albany Railroad" for America, *Leipzig-Dresdner Eisenbahn*,
*Chemin de fer de Lyon à Dijon*, *Ōsaka-Kyōto Tetsudō*. With Book of Ages
the opening is recorded and makes the paper; the road keeps its own name in
the history before it. `railways: false` turns this off; the names are
`RAIL_TRUNK` and `RAIL_FORMS`.

**Battlefields:** where heavy fighting happens in one place during one of
your wars (6 units lost, or a lot of fighting: a lost unit counts 3 and a
wound 1, 20 in total), the spot is named after the nearest settlement,
"Battle of Varna", *Batalla de Cádiz*, *Pugna Ostiensis*, and labelled with
its year underneath. Fighting out in the country, with no settlement within
a tile, takes its name from the named land it's on or beside (a river, hills,
a forest, a strait, a mountain range, a bay, a desert, a lake): "the Battle of
the Mississippi", *Bataille de la Seine*. With Geographic Settlement Titles, a
town later founded beside such a field may be named after it. Fighting within 4 tiles of a battlefield that already has
a name adds to that battle instead of starting a new one, so a long front
gives a few famous battles rather than many small ones. A unit counts as lost
when it disappears near the enemy while its civ is at war; units folded into a
commander's army and civilians aren't counted. With Book of Ages, the
battle is recorded as part of its war: "Pugna Korinthensis was fought in the
Korinthos War; 6 units fell." Thresholds are in `BATTLE` in the script.
Battlefields named under the old, lower bar that don't meet the new one lose
their map label (the chronicle keeps its entry).

**Straits and capes:** a narrow sea between two landmasses is a strait, and
the headlands that push furthest out to sea are capes (kept well apart, so
only the prominent ones). As with settlements, there are homeland and colonial
names: at home Britain names the Strait of Dover, Land's End and the Lizard;
in its Distant Lands, Bass Strait, Cape York and the Cape of Good Hope. Spain
has Estrecho de Gibraltar and Cabo de Finisterre at home, Estrecho de
Magallanes and Cabo de Hornos abroad; France the Pas de Calais and Pointe du
Raz, then Détroit de Belle-Isle and Cap-Vert; and so on. When the real names
run out, explorers' names follow abroad ("Cape Tribulation", "Cape
Disappointment").

**Famous quarters:** an urban tile whose buildings yield far more than the
rest of the realm (good adjacency, usually) earns a name, lettered on the map,
from its own civ's history and its chief yield: Rome's Argiletum (learning),
Emporium (trade) or Navalia (industry); the French Empire's Quartier latin,
Montmartre, la Bourse, l'Arsenal or les Halles; the Han's Taixue or East
Market; Great Britain's Bloomsbury, the City or Whitehall; and so on for most
civs. A kind a civ has no name for falls back to names in its language, then
to English ones ("the Latin Quarter", "the Arsenal"). A tile qualifies when
its yields are at least 1.6 times the realm's typical built-up tile (and 8,
14 or 22 in all, by age), with at most one named quarter per two of your
settlements. Once named, a quarter keeps its name. `quarters: false` turns
this off, `quartersForAll: true` names other civs' quarters too, and the
names are `QUARTER_CIV` and `QUARTER_NAMES` in the script.

**Name a place yourself:** **Ctrl+N** (or the chronicle's "Name a place"
button), then click any tile and type a name (a ford, a valley, where your
general fell). It's labelled like the rest of the atlas and recorded in the
chronicle. Click a place you've named to rename it or remove the name.

**Rename the mod's own names:** click a tile that lies in a named ocean, sea,
bay, range or other region (or on or next to a named quarter, road, passage,
battle, wreck, disaster, cape or wonder), and you're offered "Rename …" for
each, the label on the tile you clicked first, or "Name just this spot
instead". Your name sticks: the automatic direction fixes never touch
it, it survives reloads, and the box offers a Restore button to bring back
the original. The chronicle notes the change ("The Western Ocean was renamed
the Western Approaches").

**Wonders:** every completed wonder on land you've explored is labelled in
gold with the year it was finished ("TOWER OF LONDON · 1078"). Wonders already
standing when the mod started have no year unless Book of Ages recorded
them. They show and hide with the other labels (Ctrl+L).

**Natural wonders** are labelled too, with the game's own name for them
("Iguazú Falls"), once you've seen any of their tiles. A lone mountain that is
a natural wonder isn't given a peak name of its own as well. They can be
turned off in Settings.

**Trade routes:** routes your merchants run are named for the goods at the
far end, as the Silk Road and the Amber Road were ("the Silk Road", "the
Incense Route", "the Spice Run" by sea), or for the far settlement ("the
Athenai Trade"). The label sits faintly midway while the route runs. The game's
trade-route call isn't documented: the first time it runs, the mod writes what
it found to UI.log ("Trade calls on the player", "A trade route's fields"); if
routes never get names, send me those lines.

**Monuments (atlas view):** small inked marks where history happened: a star
at the seat of your realm, an anchor at your first colony, crossed swords where
a settlement was taken or lost, a cross where a civilisation fell, each with
its date. They only appear in atlas view, and need Book of Ages.

**Shipwrecks:** a warship sunk in one of your wars, on water you've explored,
leaves a label with its year: "Wreck of HMS Bellerophon", "Wreck of La
Couronne", *Pecio del Santísima Trinidad*. Ships are named from long lists for
each civ, by age: real names from each navy's history where it has one (the
Golden Hind and Victory, Constitution and Monitor, Bucentaure and Redoutable,
Mikasa and Yamato, Dingyuan, Ormrinn Langi...), otherwise names drawn from
that people's gods, heroes, rivers and places. In the Modern Age the British,
American, German and Siamese navies add HMS, USS, SMS and HTMS. Several ships
lost near an existing wreck share its label, so a contested sea lane keeps one wreck rather than one per fight. With Book of Ages each loss is
recorded: "HMS Dreadnought was lost off Dover in the Brest War", "the French
ship La Couronne was sunk in the North Sea". Wrecks show and hide with the
battlefields (Ctrl+B). The lists are `SHIP_NAMES` in the script.

**Ruins:** when a settlement anywhere you've explored is razed, its site
keeps a label, "Ruins of Carthage", *Ruinas de Cartago*, *Ruinae
Carthagensis*, until someone builds a new settlement there. It's named in the
language of the civ that last held it (an independent people's, in that of
whoever's nearest), and a new settlement on the site doesn't inherit the old
one's "Conquered" date. With Book of
Ages, it's recorded: "Carthago was destroyed; Ruinae Carthagensis mark
where it stood." The city-states the game clears away when a new age begins
leave no ruins (they weren't destroyed), and ruins an earlier version gave
them are removed when the game loads, from the map and the chronicle.

**Loading an earlier save:** these names and labels are kept beside the
game, not in its save, so when you load an earlier save, what came after it
is taken back: the ruins, battles, wrecks, disasters, wonders, trade, roads
and changes of hands later than the save are forgotten, and a label that
gave way to one of them comes back. The first look at the settlements after
any load only catches up with the game: a settlement founded after the save
isn't counted as destroyed, and one razed after it stands again with its old
founding date. Something is taken back only if it's from the same age and
later by both turn and year, so a misread turn can't lose anything real.
Ruins, a battlefield, a wreck or a disaster that's still wrong can be taken
off the map: Ctrl+N on it (or "Name this spot"), then **Remove**.

**Disasters:** a flood, volcanic eruption, dust storm, blizzard or great
storm on land or sea you've explored is named as the great ones were, after
the river, peaks, sea or desert where it struck when that has a name,
otherwise the nearest settlement or the year: "the Great Flood of the
Mississippi", *la Grande Crue de la Seine*, *la Gran Riada del Ebro*,
*Diluvium Magnum*, "the Great Storm of 1703". The name is in the language of
whoever holds the land, a second flood in the same place is "the Second
Great Flood of...", and the label carries the year beneath, like a
battlefield. (Late in the game the calendar shows months, but a turn can span
years, so names and dates keep the year alone; names saved with a month by an
earlier version are put right when the game loads.) With Book of Ages, one that strikes your land is recorded.
An eruption is named after its volcano, as the game names it ("the Eruption
of Yeak Laom"), and placed on it. Floods and eruptions enrich the land, and
the mod measures by how much (the extra yields on the tiles about it): when
the same volcano erupts again, or the same stretch of river floods again
(within two tiles), the new one ("the Second Eruption of Yeak Laom") takes
the label only if it left the land richer than the one there; otherwise it's
recorded but stays off the map. `disasters: false` turns this off; the names
are `DISASTER_FORMS`.

**How long event labels last:** battles, wrecks, ruins and disasters stay
on the map for good, as a record, unless something more significant happens
on the same tile or next to it. Each weighs something: ruins 8, a battle 3
plus one for every two units lost (up to 9), a disaster 3 (more if it left
the land richer), a wreck 2 (more if several ships went down there). Every age that has passed since adds a
point of legacy. A new event takes the spot only if it outweighs every label
there by a clear point: a great battle (10 or more units lost) displaces an
ordinary one from the age before, but an ancient battle two ages back takes a
greater one still, and no flood or storm moves a battlefield. The label that
gives way leaves the map but stays in the chronicle (the Book of Ages Reader
shows it up to the turn it gave way); an event that can't displace what's
there is recorded but not labelled. Fighting at an old battlefield years
later is a new battle ("the Second Battle of..."), not more of the old one.
Wonders and famous quarters are buildings and are never displaced. Past 200
battles, 300 wrecks, 150 ruins or 80 disasters, the ones already off the map
are forgotten first, then the oldest.

**Founding dates:** settlement banners carry a small "Est. 1240 BCE" line
just beneath them. Dates are recorded as settlements are founded, by any civ.
Your settlements founded before the mod was running take their date from
Book of Ages (its records, or the first turn they appear on its map);
other civs' older settlements have no line rather than a guessed one.
`estBelowBanner` sets the gap under the banner; `foundedForAll: false` keeps
the line to your own settlements, `showFounded: false` turns it off.

**Settlement histories:** click a settlement's "Est." line (or press
**Ctrl+N** on it and choose "History of …") for its story: with Book of
Ages, the chronicle's account of one of yours (its founding, new names,
changes of hands, wonders, roads, trade and charters); otherwise when it was
founded and last changed hands. Under that come the battle it was named for,
battles fought within 2 tiles, its named quarters, and settlements named after
it ("New York" under York). **Esc** or Close puts it away.

**Historical markers:** when one of your units ends its move on an old
battlefield, wreck, ruin or trace of a forgotten people (from an earlier age, or 40 turns ago or more), a
card tells what happened there, in the chronicle's words where Book of
Ages has them: "An old battlefield, 1290 CE. The Battle of Varna ... Your
Knight walks the old field." Each place tells its story once per game.
`markers: false` turns them off; `MARKER` in the script sets which kinds and
how old.

**Changed hands:** beneath the "Est." line, a settlement that has changed hands shows
the latest time it did: "Conquered 1890 CE" if taken in war ("Reconquered"
if taken back by a civ that held it before), or "Liberated",
"Ceded" or "Annexed" if it passed in peace. A newer change replaces the
line, so there's only ever one. Changes seen while the mod is running are
recorded as they happen; earlier ones come from the Book of Ages record
(your own settlements, and towns your rivals took). `showConquered: false`
turns it off.

**Lettering changes with the age**, as maps did: carved, widely spaced
capitals in Antiquity; inked, sepia cartography in Exploration; a crisp
printed atlas in the Modern Age. Water, roads, battles and ruins keep their
own colours. `ageStyles: false` keeps one style throughout.

**Atlas view (Ctrl+P, or the chronicle's Atlas button)** is for screenshots:
the game's interface is hidden, leaving the map and these labels, drawn as a
map of the age you're in:

- **Antiquity:** papyrus, its fibres showing, brown-black ink in inscription
  capitals, a Greek-key border and a sun-star naming the north wind
  ("Septentrio").
- **Exploration:** a sea chart on stained parchment with the web of rhumb
  lines, a chequered border and a coloured mariner's compass rose.
- **Modern:** a lightly washed printed atlas: a fine graticule, black and blue
  type, a ruled border marked in degrees and a plain north arrow.

The game's settlement banners are replaced by marks inked on the map, as
old maps showed them: a double ring for a capital, a ringed dot for a city, a
small circle for a town, with the name lettered beneath (capitals and cities
in capitals) and the founding year under that. `atlasSettlements: false`
keeps the banners instead. The chart lines on the paper (rhumb lines,
graticule) are inked strongly; `atlasLineStrength` sets how strongly (1 is
faint, 2.5 the default).

**Cartographer's flourishes:** the open ocean gets what old maps put there,
drawn for this mod: a sea serpent, an oared galley and leaping dolphins on
the papyrus; a serpent, a galleon under full sail and a spouting whale on the
sea chart; a steamer and a whale on the printed atlas. Each sits on deep
ocean you've discovered, well out from land and well apart, and is left out
wherever a name needs the room. Wind-heads blow from two corners of the older
maps (named Aquilo and Africus on the papyrus), and a scale bar in stadia,
leagues or miles runs along the foot (for show: the map's scale changes as you
zoom). `atlasFlourishes` sets how many drawings at most (6), or 0 for none.

**Engraving look:** the map under the paper is toned (sepia, or grey in the
Modern Age) and its contrast raised a little, so outlines and shadows read
like an engraving; the paper's wash is lighter while it's on. `atlasEngrave`
sets the strength: 0 off, 1 gentle (the default), 2 strong. It relies on the
game letting its interface filter the 3D map behind it.

The paper lies under the labels, so the terrain and units fade while the
names stay crisp. Oceans, seas, continents, ranges and your own
places are larger and full strength; roads, passages, rivers, capes, battles,
wrecks, ruins and "Est." dates are small and faint. A cartouche carries your
realm's title and the date. Esc, Ctrl+P again,
or the faint note in the bottom-left corner brings the interface back.

**Long features repeat their name**, as on an atlas: a mountain chain carries
its name about every 10 tiles and an ocean about every 18, each label angled
along its own stretch (up to 4 per feature). Change `repeatEvery` near the top
of the script to adjust.

**Labels keep clear of each other.** Each label's size on screen is worked
out from its text, font and angle (and a battle's year line), and labels are
placed most important first: a label never sits on a settlement banner, road
labels slide along their road to a clear stretch, and anything still crowded
is stacked a label's height above or below. Sizes assume a middling zoom, so
zoomed right out labels can still touch.

**Notices:** new names on the map, battles and ships lost, roads and trade
routes, disasters and ruins, and famous quarters are announced at the right of
the screen, just left of the game's own notifications and in the same round
buttons: one for each kind, with a count, and the game's tooltip listing the
latest. Click one to look at the newest (it then leaves the list, as the
game's stacked notifications do); right-click to dismiss them all. They hide
whenever the game's notifications are hidden, and last until dismissed (for
the session). What's named when a game first loads isn't announced. The
game's own notifications can only come from the game itself, so these are this
mod's own, placed beside them. Each kind can be turned off in the chronicle's
Settings.

**Models on the map:** some named places get one of the game's own models,
as a bit of flair: wreckage on old wrecks; where a settlement was razed,
smoking wreckage for the rest of that age, then ruins; and on old battlefields
a cairn (Antiquity and Modern Age battles, as memorials) or an army's tents
(the Age of Exploration), or on about half of them the wreckage left on the
field instead. Only on a tile you've
discovered with nothing on it (no settlement, district, improvement, resource,
river, mountain, volcano or natural wonder; ruins may stand beside a river, as
their settlement did, but not in a navigable one), and gone if anything is built there.
Wrecks and battlefields get theirs once their age has passed (battlefields can
have theirs straight away, in Settings); wreckage only shows well in shallow
water, so only wrecks on coast and lake tiles get it. They go with the
battlefield labels (Ctrl+B). When a battle is named where you can see the
field, it burns for a moment. Models are only drawn: they aren't part of the
game or its save, and are put back each time the game loads. At most 80 are
shown. Each kind can be turned off in the chronicle's Settings.

**Traces of the lost:** here and there in a named mountain range, forest,
hills or desert, or on the shore of a named sea, bay or strait, stands a trace
of a people the histories forgot: a hidden fortress beside the mountains,
tents, a dead campfire or a sacred tree in the woods, an ancient temple, a
barrow or a nomads' camp in the hills, a stele in the desert, the ruins of a
trading post on the coast; and from the Exploration Age, a ruined monastery in
the hills or beside the mountains, or a trading company's empty post on the
coast. Each
has a name out of legend in the language of its region's name, yours or the
local civ's ("the Hollow Keep", "le Temple
des Monts d'Arrée", "Tumulus Regum"), on the map once you've seen the spot. Only
about half the named regions have one (coasts fewer: about one named sea,
bay or strait in seven, or in three near an independent power, as islands
make for many; three in four of the other regions with an
independent power's village or encampment within 5 tiles, whose traces lean
towards spots 2 to 5 tiles from it, as if its people lived among the remnants
of an older one), never within three tiles of a settlement nor on a river, and
the same ones every time the game loads. Like a
battlefield's model, a trace may stand inside borders, and is gone for good
once its tile is worked or built on (an improvement, a district, a settlement). They share the 100-model
limit (after wrecks, ruins and battlefields) and can be turned off in Settings. With Book of
Ages, the first sight of one is recorded ("Our people came upon le Temple
ancien in les Collines du Perche, an ancient temple of great stones, its gods
long forgotten") and so is its loss; a new one also gets a notice (with the
new names), and a historical marker card when one of your units first reaches it.
The Book of Ages Reader marks them on its map with a small ring. A trading post's
ruins use the potkop's or a village's model; some improvements (the Emporium,
the hillfort, the Coastal Edifice, the shipwreck) have no model the game will
load, so none are used. If a model won't load, a similar one stands in
(UI.log says which).

**Caves:** on a tropical mountain or a volcano (in a named range or a lone
peak), a cave's model may stand on the mountain itself, sunk into its side so
that it reads as a cave mouth in the rock: "the Painted Cave", "la Cueva del
Oráculo", "the Cave of the Pennines". Caves follow the rules of the other
traces (same odds, never on a resource, gone once the tile is built on) and
have their own marker card.

**Contested Lands:** where settlements within 4 tiles of each other have
changed hands three times or more between them (a capture, a liberation, a
sacking), the ground is named for it in the local tongue: "the Contested
Lands", "the Contested Marches", "las Tierras Disputadas de Tyre". Changes of
hands from before this version are counted once from the Book of Ages record
of captures, so older wars count too.

**Ship graveyards:** a named sea, bay, strait or lake where four or more ships
have gone down gets a second name for it: "the Ships' Graveyard", "the Drowned
Fleet", "le Cimetière des Navires". Each wreck keeps its own label.

**Old roads:** when a settlement is razed, a named road that led to it outlives
it as "the Old Road to Tyre" (in the road's own language). The label fades in
the next age and is gone in the one after, as the road falls out of use.

**Veterans:** a military unit of yours that has come through three named
battles (standing within 2 tiles of each, and surviving it) earns a name among
the troops, in your tongue, after the first of them: "la Vieja Guardia de
Barcelona", "the Lions of Marathon". With Book of Ages, the naming is
recorded, the veterans are named in the account of each battle they fight in
after, and their fall is recorded too.

**Natural-wonder legends:** when one of your units first reaches a natural
wonder (on it or next to it), a marker card tells a traveller's tale about it,
written for this mod: some by the wonder's name, others by its kind (falls,
mountain, reef, forest and so on).

**Zoom fade:** as you zoom out, the small labels fade away: roads, capes,
quarters, wrecks and "Est." dates first, then battles, peaks, lakes and
islands, leaving seas, oceans, continents and ranges, as on an atlas. How far
out the camera is, is measured from the labels themselves (how far apart two
labelled tiles are on screen), against the nearest and furthest you've zoomed
so far, which is remembered between sessions. So nothing fades until you've
zoomed most of the way in and out once. "Gradually" (the default) fades them
over the outer half of the zoom; "only far out" leaves them until you're nearly
all the way out; atlas view always shows everything.

**Ctrl+L** shows or hides the labels. They sit with the game's settlement
banners, so menus and screens draw over them. **Ctrl+B** shows or hides just
the battlefield labels, for when a long war clutters the map; the choice is
remembered, and battles are still named and recorded while hidden. **Ctrl+N**
names a place yourself (see above). With Book of Ages, its Labels and
Battles buttons do the same as Ctrl+L and Ctrl+B. None of these keys do
anything while you're typing in a text box.

**With Book of Ages:** each naming becomes a chronicle entry ("Our sailors
charted Mare Nostrum and Lacus Albus"; "Via Ostiensis was laid between Roma
and Ostia"), and the names appear on the chronicle's map and the replay page,
from the turn they were given.

**Letters the game's font can't draw:** the game's fonts have ordinary
accented letters (é, ô, Đ, ā) but not every letter some languages use, such
as Vietnamese letters with two marks (ể, ậ) or the Hawaiian ʻokina. Each such
letter is checked against the font it will be drawn in, and one the font
lacks is shown as the nearest letter it has: "Biển Đông" as "Biên Đông". The
names themselves keep their proper spelling (the Book of Ages Reader, in your
browser, shows them in full).

## Install

Extract so you have `Mods\named-regions\named-regions.modinfo`, then tick
"Named Regions" under Additional Content → Mods. It doesn't affect saves.

## To verify on first run

Log lines start with `[Regions]` in `UI.log`. You should see
`Regions found: {...}` a few seconds into a game, then `Named …` lines as you
explore.

- **Labels on the map** use the same world-anchor call as the game's
  settlement banners. If the log says "Can't pin labels to the map", that call
  is different in your version: the names still go to the chronicle and the
  replay page. Search the game's `Base\modules\base-standard\ui` folder for
  `WorldAnchor` and send me what the city banners use.
- **Name a place** finds the clicked tile with the game's `Camera.pickPlotFromPoint`
  (or its plot cursor). If it says it couldn't tell which tile, that call is
  different in your version. The text box marks itself with
  `consume-keyboard-input`, as the game's own text boxes do, so typing doesn't
  trigger shortcuts. If letters still open screens, that mechanism has changed.
- **Distant Lands** for colonial strait and cape names use the same check as
  Colonial Names; without it, every strait and cape gets its homeland name.
- **Road labels** follow road tiles using the game's route-type call. If the
  log says "No road-tile call found", they sit midway between the two towns
  instead.
- **Roads** need the game's "connected to capital by land" check. If the log
  says "No road-connection call found", roads aren't named.
- **Disasters**: the game is asked three ways (the random-event engine event,
  each notification as it arrives, and your notifications each turn). If
  floods never get a name, the log line "Disaster:" never appears and the
  notification types need checking in `checkNotification()`.
- **Label angles** assume map row 0 is the south edge (`rowsRunNorth`). If
  tilted labels lean the wrong way, set it to `false`.

## Settings (top of `ui/named-regions.js`)

The everyday ones (notices, the zoom fade, "Est." lines, atlas options) can be
changed in the game, in the Book of Ages Settings; the values here are the
defaults.

- `notices`, `noticeNames`, `noticeWar`, `noticeRoads`, `noticeDisasters`,
  `noticeQuarters`: the notices, and which kinds.
- `zoomFade`: `"gradual"`, `"far"` or `"off"`.

- `minRoadLength`: tiles apart before a road is named (default 5, i.e. over 4).
- `seaSize`, `oceanSize`: roughly how many tiles make one sea or ocean. Raise
  them for fewer, larger seas.
- `revealShare`, `revealCap`: how much of a region you must see before it's named.
- `disasters`: name and label floods, eruptions and storms.
- `contested`, `graveyards`, `naturalWonders`: name Contested Lands, ship
  graveyards and natural wonders.
- `frontiers` (and `frontierTurns`, `frontierMin`), `harbours`: named
  borders and anchorages.
- `passes` (and `passMinRange`, `passEvery`, `passMax`, `passSpacing`):
  mountain passes, and how many.
- `railways`, `railShare`: Modern Age railways, and how much of a road must
  carry rails first.
- `isthmuses` (and `isthmusDetour`, `maxIsthmus`, `isthmusSide`): isthmuses
  and canals; how far round the two seas must be by water, the most tiles of
  neck, and the least land beyond each end.
- `markers`: show a historical marker card when your unit reaches an old
  battlefield, wreck or ruin.
- `atlasFlourishes`: sea creatures and ships in atlas view, at most this many
  (0 for none, which also leaves off the wind-heads and scale bar).
- Language tables (`GROUPS`) and which civ uses which (`CIV_GROUP`) are near the
  top; civs not listed use English.

Names are saved per game (about 17 KB even for a huge, fully explored map);
only the 10 most recently played games are kept (loading the same game again doesn't count as another). Names carry on through each new age (see the Book of Ages README for how
records split by an earlier version are joined back up). The work each turn takes a few
milliseconds.
