# Book of Ages (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix). A newer game update may need these mods updating too.

Quietly records your empire's history as you play, and turns it into a
readable "History of the ___ Empire".

**What it records:** settlements founded (and where: coast, river, distant
lands), renamed, captured, lost or razed; wonders completed; wars and their
endings; Age transitions and the civ you became.

City-states and independent peoples, which the game calls "Villages" one and
all, go by their own names: a city-state by its settlement ("Lisbon falls to
Taunggyi"), and a settlement left to no one else, given up in a treaty or
breaking away, stands free ("Lisbon goes free"; "Lundres broke away from
the Normans to stand on its own"). Those with no settlement are "an
independent people". History written before is put right when the game
loads.

Settlements that change hands without a fight are told for what they were:
one you let go to a city-state you weren't at war with, or hand straight
back after taking it, is **liberated** ("LISBON LIBERATED"; "Fort-Bayeux was
liberated and handed back to the Normans"); one given up to a civ you
weren't fighting is **ceded** ("Port Gloucester was ceded to England as the
War to Reclaim Port-Shrewsbury ended"); and one coming to you in peace
**joins the realm** (from a city-state) or is **ceded to us** (by a civ).
Liberations don't count as losses in naming wars, and only towns taken by
force count towards "the Conqueror". Earlier ones are put right on loading.

**Named wars and treaties:** wars are named for what they're about, in the
manner of the age:

- fighting to take back a settlement the enemy took from you: "The War to
  Reclaim Ostia";
- in the Modern Age, when most of the world is at war: "The Great War", and
  after it "The Second World War"; after those two, no numbered world wars:
  "The War of the Nations", then "The Global War";
- in the Age of Exploration, against an empire of another faith: "The Holy
  War against Spain", "The Spanish Crusade";
- against the enemy's holdings over the sea: "The Spanish Colonial War", "The
  Havana Expedition";
- about one war in three fought near a named sea, range, desert or the
  Contested Lands takes the place's name, as the War of the Pacific did: "The
  War of the Sapphire Sea" (a place names two wars at most);
- now and then (about one war in ten) a name from history's odder corners,
  each once in a game: "The War of the Heavenly Horses" (Antiquity); "The War
  of the Cow", "The Bread and Cheese War", "The Mad War" (Exploration); "The
  Pastry War", "The Pig War", "The War of the Oranges" (Modern);
- otherwise a form of the age: in Antiquity by the towns where the fighting
  is, "The Massalia War", "The War of Massalia and Nemausus", "The
  Massalia–Nemausus War", "The Massalia Raids", "The Campaigns against
  Massalia", "The Sacred War" (and the Second, and Third); "The War of the
  Spanish Succession", "The War of the Lisbon Succession", "The War of the
  Dover Marches", "The Dover Feud", "The Barons' War", "The Spanish War of
  1523" (Exploration); "The English–French War", "The Paris Offensive", "The
  French Frontier War", "The War of 1871" (Modern).

When it ends, history may give the war the name it's remembered by: "The
Egyptian Conquest" if you took three or more settlements ("The Occupation of
Egypt" in the Modern Age), "The Persian Invasion" if you lost two or more,
"The Thirty Years' War" (or Hundred, or Seven...) for a long one, "The Phoney
War" (or "The Quiet War") if nothing happened at all, "The Thousand Days'
War" for a modern war of about three years, "The Little War" for a short
one of a few battles in which nothing changed hands. A world war keeps its
name. A war is named for its length only before the Modern Age, after a long
war (8 turns or more), once in each age, and never with a number in front;
the dates of the early ages run to centuries in a few turns. "The Phoney War"
and the like come once; a conquest can come again ("The Second Norman
Conquest"). Names given by earlier versions that break these rules are put
right once on loading, with the gazette.

The peace is signed at a settlement that changed hands, or one near the front
that hasn't hosted a treaty yet: "Treaty of", "Peace of", "Congress of" or, in
the Modern Age, "Armistice of" and "the Paris Accords"; a short war ends in a
"Truce of". Repeats become "The Second Massalia War". Wars still open at an
Age transition end "with the turning of the age". The names live in the
chronicle; the game's own UI doesn't show them.

**Your realm's title grows with it.** Within each age it starts as a
chiefdom or kingdom and is proclaimed an empire once it's large, conquering,
or holds colonies overseas; a change of government can make it a republic,
a holy realm, a commonwealth or a state. Titles keep the civ's own words as
the game gives them, so the French Empire is "the French Imperial Kingdom"
before it's an empire. An empire takes an epithet in the manner of the age,
the same one each time for the same civ ("the Exalted Roman Empire", "the
Sublime French Empire"). Each change is recorded ("In 450 BCE the Kingdom of
Rome was proclaimed the Exalted Roman Empire"), and the title heads the panel,
the written history and the atlas view's cartouche. Titles only rise within
an age; each new age starts afresh. If the game's government can't be read,
the plain kingdom/empire titles are used.

In the chronicle's sentences, a civ whose name is a realm or a people takes
"the": "war broke out with the French Empire", "the Ottomans are no more".

**Great moments:** a few technologies and civics stand for moments the whole
world remembers, and when your realm reaches one the chronicle tells it as
that moment, set in your own capital (or your port), whatever civ you are:

- **Antiquity:** Writing (the first annals), Currency (the first coins),
  Mathematics (the earth measured), Code of Laws (laws set in stone),
  Citizenship (the first assembly), Literacy (a great library).
- **Exploration:** Cartography (the age of discovery), Astronomy (the sun at
  the centre), Education (the first university), Gunpowder (the end of the
  knight), Sovereignty (a great charter of liberties sealed), Reformation
  (theses on the church door).
- **Modern:** Steam Engine (the industrial age), Electricity, Radio, Flight,
  Rocketry, Political Theory (the rights of man), Natural History (the origin
  of species), Nationalism, Capitalism (the stock exchange), and Democracy,
  Communism or Fascism.

If none of the peoples you've met has reached it yet, the entry says so, and
the newspaper runs it as a world first. Everything else in the trees passes
without comment. `milestones: false` turns this off; the list is `MILESTONES`
in the script.

**Famous quarters:** with Named Regions, when one of your urban tiles earns
a name for its yields, the chronicle records it ("le Quartier latin of Lutèce
grew famous for its learning").

**Reigns and epithets:** each age is a new reign, so your leader is the
first of the name in the first age, then "Augustus II", "Augustus III". The
history tells the succession ("The crown passed from Augustus Victor to
Augustus II") and the Gazette names the new ruler. Within a reign the ruler
earns an epithet from their deeds, in their own people's manner where there
is one: Rome's rulers become Magnus or Victor, France's le Grand or le
Bâtisseur, Spain's el Sabio, Han and Ming emperors the Martial or the
Cultured. Conquest, wonders, great voyages, laws and charters, learning,
splendid cities, many new settlements, or peace made all count; an epithet
only ever rises (a builder who goes on to conquer becomes the Conqueror), and
a reign that loses more than it takes may be remembered as the Unfortunate.
`rulerEpithets: false` turns this off; the words are `EPITHET_WORDS`.

**The almanac:** a few turns into each age, and every 25 turns after, an
almanac ranks the greatest cities of the known world by population. The
chronicle notes it when there's news (a new greatest city, one of yours
entering or leaving the list), and the **Almanac** view shows each one, with
how every city has risen or fallen since the last. `almanacEvery` and
`almanacSize` adjust it.

**Crises:** when the age's crisis begins (the game opens it with one of its
own story events), the chronicle names it in the manner of the age: "the
Plague of 380 BCE", "the Black Death", "the Barbarian Invasions", "the Wars
of Religion", "the Age of Revolutions". It passes into memory with the
turning of the age. `crises: false` turns this off.

**Commanders:** each new commander of yours takes the name of one of your
own civilisation's famous generals (admirals for fleets, airmen for
squadrons), in order: Scipio Africanus, then Gaius Marius, for Rome; Nelson
and Drake for Britain's fleets; Davout and Ney for Napoleon's France; Zheng
He for the Ming. Only a commander still carrying the game's default name is
renamed, so one you've named yourself keeps its name. Most civs have 10 to
25 generals and up to 17 admirals, so the lists rarely run out. When one
does, or a civ has none, it's a rank and the settlement it was raised in, in
the civ's own language where it has a form for it ("Amiral d'Ajaccio",
"Almirante de Toledo", "Nagasaki Teitoku", "Qa'id Dimashq"), otherwise in
English ("Marshal of Lyon"). The chronicle notes each appointment, a commander beaten in the
field in wartime (they return after a while, as the game has it), and their
return. `commanderNames: false` turns this off; the lists are `COMMANDERS`.

**Airfields:** the commander that stands on an Airfield and never moves
isn't named after a person but after one of your civ's own airfields and
airports, in order, as they're known at home: RAF Biggin Hill, Le Bourget,
Flugplatz Johannisthal, Nanyuan Jichang, Tokorozawa Hikōjō, College Park.
Civs of the old world that last into the modern age take the airfields of
the land they ruled (Rome: Aeroporto di Centocelle; Egypt: Matar
Heliopolis). When a list runs out, it's the settlement's name in the civ's
manner ("RAF Hull", "Base aérienne d'Orléans", "Luoyang Jichang"), otherwise
"Hull Airfield". The chronicle notes each airfield opening; one lost with
its settlement isn't counted as a commander beaten. Squadron commanders,
which fly, still take airmen's names. An airfield named after a general or
an airman by an earlier version is renamed once on loading, with what the
chronicle and the gazette said about it, unless you've renamed it yourself.
The lists are `AIRFIELDS`.

**Voyages:** every unit of yours at sea is followed from the shore it set
out from, ships and the people carried across the water (settlers,
explorers, armies) alike. When one sets out from your homeland and reaches
the distant lands (a ship coming off their coast, anyone else stepping
ashore or founding a settlement there), the crossing is drawn on the
**Map** view and the Book of Ages Reader: a thin dotted course from where it
set out to an arrowhead where it arrived, pale for ships and amber for those
who went ashore (a ship and the people it carried show as one course). The
latest 40 are kept. Sailing along your own coast, or home again, isn't a
crossing.

The great voyages also go in the chronicle, with the ship or company and
where it set out from: the first ship well out in the open ocean (four
moves out there, not just a step off the coast), the first to sight the
distant lands, the first of your people to come ashore there, and the first
ship round the world. `voyages: false` turns all this off.

**Disasters:** with Named Regions, a flood, eruption or storm that strikes
your land is recorded under the name Named Regions gives it ("the Great
Flood of the Tiber drowned the fields about Roma").

**Named alliances:** your alliances are named after your settlement nearest
the ally ("The Dover Accord", "The Compact of Varna", "The Lyon Entente"), with
entries when they're made and when they end ("The Dover Accord with France was
broken by war, after 12 turns").

**Statistics:** the Statistics view charts your settlements, territory and
population over the game, in the manner of an old statistical atlas, with your
wars shaded and the ages marked.

**Celebrations:** when your people's happiness brings a celebration, the
chronicle tells of it, with what they were celebrating (a wonder just raised,
a war won, a city taken, a new realm proclaimed) and the gift the court chose
for it, where the game says: "To mark the completion of the Alhambra, Madrid
gave itself over to celebration." It makes the paper too.

**Religion:** your first pantheon, the founding of your faith and its holy
city, its spread into other civilisations' lands, your own settlements turning
to another faith, and the faiths your rivals found (in the Rivals view).

**Legacy paths:** each turn, every major civilisation's progress along the
age's legacy paths is kept for the Book of Ages Reader's race chart, and your own
milestones on them are told as you pass them.

(Celebrations, religion and legacy paths read parts of the game the mod
hadn't used before. It writes what it finds there to UI.log, so if any of
them stays quiet in your game, that log shows why.)

**Settlement histories:** the Settlements view gives each settlement that
has been yours a short biography, followed through its renamings: when it was
founded or taken, wonders completed there, roads and trade routes, sieges, and
how it was lost if it was. A settlement founded beside a battlefield that gave it its
name (Geographic Settlement Titles) is founded "on the field of the Battle of
the Mississippi". With Named Regions, the same biography opens in the game
when you click the settlement's "Est." line.

**On this day:** on a round anniversary of one of the great moments of your
history (a war, a peace, a conquest, a wonder, a new age; 100, 200, 250, 300,
400, 500, 1000 or 2000 years, or 50 once a turn covers 5 years or less), the
morning paper carries it at the foot ("On this day. Two centuries ago: Varna was
taken from Bulgaria."), or a parchment scroll headed "On this day" says so in
ages without papers, so it isn't mistaken for news. At
most one every 5 turns, only events that mattered, each recalled once, and
only once it's at least 20 turns old (early turns cover decades, so "a century
ago" could otherwise be three turns back). `anniversaries: false`
turns it off.

**Victory:** when the game is won, by you or a rival, the chronicle records
which victory and when, prints a special edition of the paper, and ends the
history with it. It learns of it from the game's record of victories, or the
end-of-game screen. For a game won before this was added (or if it misses
one), **Tools, then Record a victory** records yours by hand. In the Book of Ages
Reader a won game gets laurels about its title, a gold star on the timeline,
the Triumph tab (the victory and the reign in numbers; every game has this
page as the Record tab), the victory card at the end of a replay or a
documentary, and "Victor of the World" on the printed atlas.

**Honours:** a settlement of yours that holds out through a siege, or raises
two wonders, is honoured by the crown, as Malta was given the George Cross.
A siege is fighting named for the settlement (Named Regions' battles), with 8
or more units lost about it in one war of 4 turns or more, that it came
through still yours. The honour is in the manner of the age: in Antiquity
the Crown of the Steadfast Walls, in the Age of Exploration an augmentation
of honour to its arms, in the Modern Age a cross named for your ruler ("the
Napoleon Cross"); two wonders make it a royal city. A card carries the
citation, signed by your ruler:

> To honour the steadfast people of Toledo, who stood firm through the War of
> the Spanish Succession while France beat upon their gates and 11 units fell
> about their walls, I award the Napoleon Cross to the city, to bear witness
> to a courage that the Sublime French Empire will not forget.

With Geographic Settlement Titles the card may offer the settlement an
honoured name ("Royal Leamington", "Heroica Veracruz") to take or decline.
The honour is recorded, leads the next morning's paper with the citation
boxed beneath the headline, and goes in the settlement's history. Each
settlement is honoured once for each. Only what happens from now on counts:
an existing game isn't combed for honours. `honours: false` turns this off;
the thresholds are `HONOUR` in the script.

**Treasure fleets:** in the Age of Exploration your treasure fleets are
followed as they sail; when one comes home (it leaves the map on your side of
the ocean), the first is told ("the first treasure fleet out of Nueva Sevilla
came safe into Cádiz, its holds full of the riches of the new lands") and
then every fifth, and makes the paper; one lost at sea in wartime is told too.
`treasure: false` turns this off.

**Railways:** with Named Regions, a road that becomes a railway in the Modern
Age is recorded ("the Great Western Railway opened between London and
Bristol") and makes the paper.

**War memorials:** a war that cost 15 or more units in its named battles
(`MEMORIAL_FELL`) is remembered, once it ends, with a memorial in your
capital: in Antiquity a triumphal arch or column named for your ruler after a
war won ("the Arch of Augustus II"), or the Tomb of the Fallen; in the Age of
Exploration the Chapel of the Fallen; in the Modern Age the Cenotaph, then the
Tomb of the Unknown Soldier (each in your language where there's a form:
*le Monument aux Morts*, *das Ehrenmal*), and after those, "the Memorial of
the Great War". It's recorded ("the Cenotaph was raised in London in memory
of the fallen of the Great War, 23 units lost"), makes the paper, goes in the
capital's history and is marked with an obelisk in atlas view.
`memorials: false` turns this off.

**Polar expeditions:** from the Age of Exploration, the first of your units
to reach the ice at the top or bottom of the map (within 2 rows of its edge,
`POLE_ROWS`) is recorded, once for each pole. If no people you know of had
been there first, it leads the paper as a world first ("WORLD FIRST: OUR
PEOPLE REACH THE SOUTHERN ICE"). `poles: false` turns this off.

**Sister cities:** a trade route of yours that runs 20 turns
(`SISTER_TURNS`) to another civilisation's city twins the two: in Antiquity
they swear guest-friendship, in the Age of Exploration they seal a pact of
friendship, in the Modern Age they're twinned ("Leeds was twinned with Lyon,
in France, after 20 turns of trade along the Silk Road"). Each city has one
sister at most. When war breaks out with that civilisation, the chronicle
says so ("the Second Great War set Leeds against its sister city Lyon").
`sisters: false` turns this off.

**Rival epithets:** other civilisations' rulers earn epithets from their
deeds within each age, in their own people's manner where there is one: the
Conqueror for three settlements taken, the Founder for five founded, the
Great for both, the Unfortunate for losing more than they take. They show in
the Rivals view beside each ruler's name, and are told there when earned
("The people of France began to call their ruler Napoleon le Conquérant, for
the cities won by the sword"). They only rise. They follow the
`rulerEpithets` setting.

**With Named Regions and Colonial Settlement Names,** named frontiers,
harbours and the seat of your colonies are recorded too.

**Retaken settlements:** a settlement taken back by a civ that held it before
is told as a reconquest ("Toledo was ours once more, retaken from China",
"CHINA RETAKES GUANGLING BAO"), for yours and your rivals' alike.

**Age in review:** a few seconds into each new age, a scroll sums up the age
just ended: its span of years, settlements founded, taken, lost and razed,
its wars, the greatest battle, wonders raised, great moments, places charted
and natural wonders found, relics found, disasters weathered and lands
fought over. **Tools, then Age in review** brings back the last one.
`ageReview: false` turns it off.

**With Named Regions,** the chronicle also records the Contested Lands as they
are named, ship graveyards, units that become veterans (and their later
battles and their fall), and caves among the traces.

**Rivals:** the Rivals view keeps a separate history of the civilisations
you've met: settlements they found, take and lose, their wars with each other
(named like yours), and their fall. At the top, where each stands now.

**Obituaries:** when a civilisation you know of loses its last settlement,
the chronicle records its end ("Persia, under Xerxes, is no more. Its last
settlement, Persepolis, fell to Greece."), and it leads the next morning's
paper.

**Discoveries:** the first time your explorers see a natural wonder, it's
recorded, along with any civilisations you know who had seen it first.

**Trade routes** named by Named Regions ("the Silk Road") are recorded when
they open.

**Newspaper front pages (Modern Age):** each turn opens with a front page
of what happened since the last, the biggest story as the headline, in a paper
named after your capital ("Le Journal de Paris", "The London Times", "The
Boston Herald"). Click it to dismiss; it goes by itself after 14 seconds. Past
front pages are kept in the **Gazette** view. Set `headlinesFrom` to `null` for
papers in every age, or `headlines: false` to turn them off.

Headlines and the line beneath them are written as a paper would, in the
present tense and without the date: the battle before a capture is named
("AFTER THE BATTLE OF TOLEDO, LINZI GANG IS OURS"), captures are counted
through a war ("THIRD CITY FALLS: LINZI GANG TAKEN"), wonders taken with a
city are counted, and a peace lists what was won and is still held
("Armistice of Guangling Bao signed after 15 turns of fighting; Kitu remains
ours."). Every kind of story has its own line ("By the terms of the Peace of
Brest, the French Empire hands over Brest; our colours rise over the city
without a shot fired."). Front pages printed before this are set again from
their lead story the first time a save loads.

The paper looks its age, on the game screen and in the Reader. In the Modern
Age it's a daily, its masthead in script. In the Age of Exploration the news
was printed in only some lands, and each people's looks and is headed as its
own did (below); the printing peoples get a gazette of the early presses: a
blackletter title, "Numb. 116. Published by Authority.", the headline in plain
capitals, a woodcut first letter and fleurons; a victory prints as an
"Extraordinary". In Antiquity (with papers in
every age) the news is cut in stone as Rome cut it, letters painted red:
capitals only, V for U and I for J, a point between words, the year in Roman
numerals ("TVSHPA·IS·OVRS", "MDXX·BCE"). Antiquity had no newspapers, so the
stone carries no paper's name: it opens as that people's public notices did,
with whoever speaks. Rome posts its *Acta Diurna Populi Romani*; Greece,
"Resolved by the Council and People of Athens"; Persia, "Thus Says the King";
the Maurya, "Thus Speaks the Beloved of the Gods" (as Ashoka's edicts begin);
Egypt, "A Decree Set Up at Memphis"; the Han, the court's *dibao*; Assyria
and Babylon, "The Annals of the King"; everyone else, "Proclaimed at ___".
(Stones cut before this still read as a proclamation.) The panel's tab reads
**Notices** in Antiquity.

The medium is the culture's own, since any civilisation can be played in
Antiquity: marble with letters painted red for Rome, Spain, France and Mexico;
Greek marble, capitals in even rows, for Greece and Bulgaria; Egypt's papyrus,
headings in red ink and the headline in a cartouche; Han bamboo slips under a
red seal, and paper under a seal for Ming, Qing, Meiji and Dai Viet; the
Maurya's polished pillar stone with its wheel (and Nepal's); copper plates on
a ring for the Chola; an illuminated manuscript in a gold border for the
Abbasids, Ottomans, Mughals and Songhai; Persia's carved rock beneath the
winged disc; clay tablets for Assyria and Babylon; a Maya stela with the
headline in glyph blocks; Aksum's dark granite; the Khmer's pink sandstone;
palm-leaf books for Siam and Majapahit; a round-topped Punic stele for
Carthage; Silla's granite; a painted hide or bark-cloth for peoples who kept
no writing (the Mississippians, Shawnee, Inca, Tonga, Hawaii, Buganda); and
parchment for everyone else (Normans, Mongolia, Iceland, Britain, America,
Prussia, Russia...). The headings follow too: Mongolia's open "By the Strength
of Eternal Heaven", the Normans' "Let All Present and to Come Know", Spain's
"Know All Who See This Letter", Ming and Qing "By the Mandate of Heaven", the
Abbasids "In the Name of God, the Merciful", the Chola "Hail! Prosperity!" as
their copper plates do. Each issue keeps the look of the civilisation you were
when it was printed; issues from before this are worked out from the
chronicle's record of who you were in each age. The looks are
`ANTIQUITY_STYLE` and `STONE_STYLES` in the script (and the matching
`.paper.stone` classes in the Reader).

The Age of Exploration does the same with that age's news. Spain prints a
*Relación de Sucesos*, France a *Gazette*, Britain "Newes from London", the
German lands a *Neue Zeitung*, America *Publick Occurrences*, all as the
printed gazette. A Norman herald cries "Oyez! Tidings from Rouen" and Iceland
writes "Here Begins the Tale of..." on a vellum page, its heading and first
letter in red; Russia copies its *Vesti-Kuranty* the same way. The Ming court
sends out its *dibao*, Joseon its *jobo*, Japan sells *kawaraban*, and a
Mongol khan's word goes out "By the Strength of Eternal Heaven", all on paper
under a red seal. The Abbasids, Ottomans and Mughals (the court's *akhbarat*)
and Songhai's *ta'rikh* are written in the illuminated hand; the Chola cut
copper plates; Majapahit and Siam write on palm leaf; the Inca's news is read
from a khipu's knotted cords "As the Khipukamayuq Read It"; the Mississippians,
Shawnee and Hawaii tell it "As the Elders Tell It"; and anyone else sends
"Tidings from ___" on vellum. Exploration issues printed before this (headed
"The ___ Gazette") are shown in their people's look too. The tab reads
**News** in Exploration. These are `EXPLORATION_HEADS` and `EXPLORATION_STYLE`
in the script. In the game the papers use the game's
own fonts; the Reader carries Pinyon Script, UnifrakturMaguntia, IM Fell
English and Castoro Titling, all under the SIL Open Font License.

Ships sunk don't crowd the page: they never lead while there's other news,
and they're gathered into a line for each side at the foot, when there's
room ("THREE OF OUR SHIPS LOST", "FOUR PRUSSIAN SHIPS SUNK"). A ship or two
lost in an otherwise quiet turn prints no paper; a naval battle's worth
(three or more) does. A fleet commander beaten at sea is major news
("SURCOUF'S FLEET BEATEN OFF TOULON"). Every loss is still recorded in the
chronicle itself, and front pages printed before this are tidied the same
way.

**Map replay:** each turn it also records the territory you have discovered
(terrain, who owns each tile, and settlements), storing only what changed.
Undiscovered areas are never recorded. Rivers are noted too, once for each
tile as it's discovered (and, the first time this version loads, for every
tile already discovered), for the Book of Ages Reader to draw.

**The whole history is kept**, however long the game: a huge map on epic
speed, played on with one more turn, keeps every entry, every gazette, every
almanac and every map turn. Each game's chronicle is stored packed, at about
a third of its plain size, and read back exactly (the first saves of each
session check it, and a record that wouldn't read back is stored plain
instead). A history that can't be read is never written over: the panel says
so and nothing is saved that session. Only if a game's packed chronicle ever
passed `maxBytes` in `MAP_SETTINGS` (900 KB, several times a long epic game)
would its oldest map turns be merged in pairs, and then only while that frees
real room (`compactGain`). Earlier versions merged the map once a game's
chronicle passed 350 KB, so in a long game begun before this version the
replay's early map may already be one turn; that can't be undone, but
nothing more is lost. Replay it in the **Map** tab of the
panel, or in the Book of Ages Reader (below).

In the Map tab each tile is coloured by its terrain: grassland, plains,
desert, tundra, snow and tropical land, forest, taiga, rainforest and wetland,
hills a shade darker, mountains, coast, ocean, lakes and ice, with a key under
the map. Territory is a light wash of the owner's colour with a border line,
so the land shows through. `territoryTint`, `borders` and `legend` in
`MAP_SETTINGS` adjust this. Maps recorded by earlier versions are brought up
to detail the first time they're loaded, back to their first turn.


**Coats of arms** (with Civic Heraldry): click any shield in the reader to see it large, with the city's name and blazon; click again (or press Escape) to put it back.

**The reader's layout** can be adjusted for the screen: drag the bar between the map and the side panel, or between the map and the timeline (double-click a bar to reset it; arrow keys move a bar that has focus). Your sizes are kept for next time.

**Settings for every mod** are in the panel under Tools, then Settings, with one tab for each mod. They open by themselves when a new game begins (turn that off in Book of Ages' own tab).

## Using it

- Click the **Book of Ages** tab on the right edge of the screen, or press
  **Ctrl+H**.
- **Log**: every entry, newest first. An entry that happened somewhere (a
  settlement founded, a battle, a wonder, a name on the map) says "show on the
  map": click it and the camera goes there, as the game's own notifications do.
  **History**: the written account, one chapter per Age. Exploring is told
  as a stretch, not a list: places named and traces of forgotten peoples found
  over a run of turns with nothing else to tell read as a sentence each ("Between
  3670 and 3460 BCE, our wanderers saw Sierra Nevada, Mulhacén and 16 other places
  rise before them"); one trace in each stretch is told in full (a kind not told
  before, when there is one), the rest counted, and after the first few in an age
  only counted. Each kind of trace has several tellings, a few of them nods to
  stories of our own time.
- **Map**: the replay. Step back and forth with the arrows, or press Play.
- **Almanac**: the greatest cities of the known world, almanac by almanac.
- **Gazette**: past front pages. **Statistics**: the growth chart.
- **Settlements**: each settlement's history. **Rivals**: the other
  civilisations' history.
- **Tools, then Settings**: the settings of every one of these mods that's
  installed, in one place: switches, choices and chances (a title's chance,
  newspapers, epithets, notices, the zoom fade...). A change applies at once
  and is kept for every game, in the same shared storage entry as the rest;
  **Restore defaults** puts a mod back as it came. The defaults are the values
  at the top of each script.
- **Tools, then Keys**, or **Ctrl+/** anywhere: every key the mods use. Esc or
  a click puts the card away. Hovering over the Book of Ages tab shows its key.
- **Name a place**: name a tile on the map yourself (with Named Regions). **Labels**, **Battles** and **Atlas** control
  Named Regions' labels and atlas view, if it's installed.
- **Export**: copies the history to the clipboard if the game allows it, and
  always writes it to `UI.log` between `===== BEGIN CHRONICLE =====` and
  `===== END CHRONICLE =====` lines. It also writes the full chronicle and map
  data as `CHRONICLE-DATA` lines, for the Book of Ages Reader. The log is at:

      %LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII\Logs\UI.log

**Book of Ages Reader:** for looking back over a game outside Civ VII. After
using Export history in the game, double-click
`reader\Open Book of Ages Reader.cmd` in this mod's folder: it copies the
export out of your latest `UI.log` (from the game's Logs folder, next to the
Mods folder) and opens the reader in your web browser with the game already
loaded. Neither the game nor a web page can write or open files on your
computer by itself (a mod's only way out of the game is UI.log), which is why
this small step is needed; it reads only the export lines and changes
nothing else. Run it before you next start Civ VII, as the game starts a new
UI.log each time. What it keeps (your latest export and your games) goes in
the mod's `reader` folder, beside the reader page. A Steam Workshop update
replaces the mod's folder, so copy `reader\games` somewhere safe before
updating the mod. You can also open
`Book of Ages Reader.html` directly and open or drop any `UI.log` on it, and
there's a sample game in it to try.

**Where the files are** (Windows; paste a path into File Explorer's address
bar):

- **UI.log**, where Export history writes your game:
  `%LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII\Logs`
- **The reader** (`Book of Ages Reader.html`) and its launcher
  (`Open Book of Ages Reader.cmd`), in this mod's `reader` folder:
  - from the Steam Workshop: `C:\Program Files (x86)\Steam\steamapps\workshop\content\1295660`,
    then the folder named with the number at the end of this mod's Workshop
    page address (`...?id=` followed by the number), then `book-of-ages\reader`.
    If Steam is installed somewhere else (another drive, say), start from
    that Steam folder instead.
  - installed by hand: `%LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII\Mods\book-of-ages\reader`
  - either way, searching File Explorer for `Book of Ages Reader` from the
    folder above it finds both.
- **Your games**, kept by the launcher: `reader\games`, beside the reader.

Without the launcher: open `Book of Ages Reader.html` and drop UI.log on it
(or use Open UI.log). The game starts a new UI.log each time it launches, so
to keep a game that way, copy UI.log somewhere safe first.

You get:

- **The map, turn by turn**, coloured by terrain, with borders, settlements,
  place names (more as you zoom in), battles, wonders, wrecks, ruins,
  disasters and great voyages. Named roads are drawn along the tiles they run
  over (straight between their towns when the game didn't say where the road
  is), sea routes dashed across the water, and lakes, mountains, ranges and
  hills each have a small icon with the name below it. What happened in the
  turn shown is marked: a road or a lake named that turn shows brightened in
  gold, and anything else gets a small ring. A map turn that stands for many
  turns at once (see `maxBytes`) marks nothing, as a ring on every event
  marks none. The **Aa** button hides names, roads and icons together.
  Mountains, woods (forest, taiga and rainforest), wetlands and rivers are
  drawn faintly on every tile that has them, so the land has some texture
  without hiding the names: rivers as a course from tile to tile, running on
  into the sea or lake at their mouth, the rest as small sprites once the
  tiles are big enough to hold them. The **▲** button turns these off. Drag
  to pan, scroll or double-click to zoom, hover over a tile (or anywhere
  along a road) for what's there. When the map takes in the whole width of
  the world, it goes round east to west as the game's does: zoomed in, pan
  off one edge and the world carries on.
- **The age ribbon** under the map: the whole game from end to end, the ages
  inscribed, your wars in red above it (others' fainter), crises below, and a
  mark for each wonder, great moment, settlement founded, won or lost. Drag
  along it, press Play, or use the arrow keys, Home and End.
- **Chronicle:** every entry, chapter by age, with filters and a search; what
  hasn't happened yet at the turn shown is faded, and the list follows the
  replay. Click an entry to go to that turn and see where it happened.
- **On the map,** settlements are drawn by what they are, in their owner's
  colour: a town as two houses, a city as three buildings round a spire, a
  capital with a gold flag over it, a city-state's as a lone tower with a
  pennant (exports from before this was recorded show every one as a city).
  Each wonder has an icon of what it is (a pyramid, a temple, a dome, a tower,
  a statue, an arch, an obelisk, a wall, a garden, a pagoda, a harbour, else a
  star), on the map and beside it in the Chronicle list. Navigable rivers are
  drawn as a broad channel through the land. Built-up tiles (a settlement's
  centre, and any tile with a finished building or wonder; not farms and
  other rural tiles) are drawn in warm stone with rooftops, so you can watch
  the towns spread (from exports made after this was added).
  Every natural wonder you've seen is named on the map, wherever it is, with
  an icon of what it is (a waterfall, a volcano, a peak, a canyon, a great
  rock, flowers, a forest, a reef, a whirlpool, a lake, else a gem) on each
  of its tiles, the whole of it outlined. Contested Lands and ship graveyards
  are named too.
- **War fronts:** while a war of yours is on, a red campaign arrow runs
  between where the two sides were closest when it broke out, growing
  thicker with each battle fought in it. Wars recorded before this was added
  aim from your nearest settlement at where their battles were. They show
  with the borders.
- **Fog of war (cloud button):** on, the map shows only the land discovered
  by the turn shown, as now. Off, it shows all the land discovered by the end
  of the game from the very start (borders and settlements still appear as
  you came to know them; land never discovered stays dark).
- **Overlays (◉):** goes round this age's battles (as heat, the hotter the
  bloodier), its disasters (by kind), and the settlements it saw destroyed,
  then off. Each age starts afresh.
- **Print the atlas (✎):** saves the map at the turn shown as a large picture
  (about 3900 pixels wide) on a parchment page: the land known by then, cut to
  fit, with a title cartouche (your empire's name, the age and the year), a
  compass rose and a key. Good for printing or as a wallpaper.
- **Click anything on the map** (a settlement, battlefield, wreck, ruin,
  wonder, road, river or region) for its story: a settlement's history, or
  what the chronicle says of the place, each line taking you to its turn.
- **Search** (top right) finds settlements, place names and chronicle entries,
  accents or not ("cadiz" finds Cádiz); pick one to go to it.
- **Then and now (⇄):** the map split down the middle, "then" on the left and
  "now" on the right; drag the divider across. Pick "then" in the bar over the
  map (the beginning, the start or end of each age, the end) or with its
  slider, any turn; "now" is the turn on the timeline, so move the timeline
  to change it.
- **Documentary** (beside Play, or press **D**): plays the game as a short
  film. The camera glides to each great event (wars, peace, conquests,
  wonders, crises, voyages, a new age) and holds on it with its headline,
  passing quickly over quiet turns; the speed setting sets how long each
  holds. **Esc** stops it. Ordinary Play is unchanged.
- **History** (the written account, with the line of rulers and their
  epithets), **Statistics** (one chart at a time: settlements, territory,
  population or the legacy paths; for you alone or every civilisation, as
  far as you knew them; wars shaded; click to go to a turn), **Wars** (each war's dates, outcome, what
  was won and lost, battles, and the wars between others; **Follow on the
  map** goes to its start and, as it plays, rings each battle and each
  settlement taken or lost, stopping when the war ends), **Settlements** (each
  settlement that has been yours, its story while yours; wonders that came with
  a captured settlement are told with its taking, not as built),
  **Rivals**, **Almanac** and **Gazette**.

A log holding several exports (from more than one game, say) lets you pick
which to read. Exports from earlier versions of the mod open too, with the
views they have data for. Nothing is uploaded; the file is read in the page.

**Your games:** the game starts a fresh UI.log each time it launches, so the
launcher keeps each game for you: every time it runs, each game exported in
UI.log is saved in the `reader\games` folder, beside the reader, one file a game
("Simón Bolívar of Spain (868ea609ea).js"). Exporting the same game again,
later on, in another age or another session, replaces its file rather than
adding another, so the folder holds one file for each game you've played,
with its latest history. A game is recognised by what its chronicle began
with (the map's size, and the leader, civilisation and date of its first
entry). The reader lists them under **Your games** on its opening page, and
in the picker at the top once a game is open. A game file can also be opened
or dropped on the reader like a UI.log, to share a game. The work is done by
`reader\reader-library.ps1`, which the launcher runs; it reads only UI.log
and writes only `latest-log.js`, `library.js` and the `games` folder in the
mod's `reader` folder. Games kept by earlier versions, in the Book of Ages
folder beside the game's Logs folder, are copied across (a newer copy there
replaces an older one here).

The chronicle is saved per game, recognised by its map (not the seed the
game reports, which can change when a save is loaded), so it carries on
through saves, reloads and Age transitions. Loading an earlier save rewinds
the chronicle to that turn: what came after it is dropped, as it didn't
happen. A new age starts the game's turn count again and renumbers its terrain;
neither resets anything. Games whose records an earlier version split at an
age transition are joined back together the first time they're loaded,
recognised by their settlements (the chronicle's history and map replay run
straight through, names given in either age are kept). Loading a save from
an earlier age rewinds to it. Restarting a game on the same map starts a fresh chronicle. Enabled mid-game, it starts from that point, noting the
settlements you already hold.

Works on its own, and with the naming mods: it waits a few seconds after a
settlement is founded so it records the final colonial/titled name.

## Install

Extract so you have `Mods\book-of-ages\book-of-ages.modinfo`, then
tick "Book of Ages" under Additional Content → Mods. It doesn't affect
saves, so you can turn it on or off any time.

## To verify on first run

Log lines start with `[Book of Ages]`. Each check below is wrapped, so a wrong
guess logs "… failed" and skips that kind of entry instead of breaking.

- **War state** (`atWar()`): if wars never appear, this call needs fixing.
- **Wonders** (`wondersIn()`): if wonders never appear, likewise.
- **Meeting civs** (`knownCiv()`): uses the game's "has met" check if there
  is one, otherwise whether you've seen one of their settlements.
- **Natural wonders** (`naturalWonderAt()`): if discoveries never appear, the
  way natural wonders are marked in the game's feature data needs checking.
- **Calendar date** (`dateNow()`): falls back to "Turn N" if not found. Late
  in the game the calendar adds a month; a turn can span years, so the
  chronicle keeps the year alone (and takes months out of history saved
  before, and out of older exports opened in the Book of Ages Reader).
- **Saving** (`storageKey()`): if the log says "No game id found", the
  chronicle only lasts for the session.
- **Clipboard** in `exportHistory()`; the UI.log copy works regardless.
- **Map replay**: `isRevealed()` (which tiles you've discovered),
  `tileOwner()`, `mapSize()` and `playerColor()`. If no discovered-tiles call
  works, the map isn't recorded at all, rather than revealing the whole map.
  If the map comes out upside down, set `flipY` in `MAP_SETTINGS` (the Book of Ages
  Reader also has a button to turn the map over).
- **In-game map drawing** needs canvas support in the game's UI. If it isn't
  there, the Map tab says so; the Book of Ages Reader works either way.
- **Commander names** (`renameUnit()`): uses the game's own rename command
  for units. If your commanders keep their default names, the log says the
  game didn't accept a rename; the names are still used in the chronicle.
- **Crises** (`watchCrises()`): looks for the game's story events on screen
  late in the age (`ageProgress()`). If crises never appear, the titles in
  `CRISIS_OPENINGS` need checking.
- **Population** (for the almanac): a settlement's `population`.
- **The panel itself** is plain HTML added to the game's UI. If it looks off
  (the game's UI engine supports only part of CSS), tweak the styles in
  `buildPanel()`.

## Size limits

**Speed:** all four mods were run together against a simulated game on a
128×80 map with 8 civilisations and 8 independent powers, for 450 turns and
for a 900-turn marathon, with a busy world (wars, captures, constant
exploring) and with storage already holding five other long games. The
mods' own work came to about 10 to 110 ms a turn (median), 240 ms at the very
most, late in the marathon; the greater part of it is packing the chronicle
to save it. The four mods also share one reading of their storage entry
rather than each parsing it again after another has written, which matters
most when storage holds several long games (it cut that case by about a
quarter). The new features added a few milliseconds a turn and about 4% to
the storage.

- **Storage:** each game's chronicle is capped at about 350 KB; past that, older
  map turns are merged together (the replay gets coarser early on, never
  wrong). Only the 6 most recently played games are kept (loading the same game again doesn't count as another), and if storage ever fills up the least recently played game is removed first. Civ VII's storage can only read back one entry, so, following the convention other mods use, all four of these mods keep their data in sections of the shared `modSettings` entry and never add entries of their own (some mods wipe the store if they find a second entry). If anything can't be saved, the panel's status line says so.
- **UI.log:** any one message is logged at most 3 times, so a broken game call
  can't flood the log. Export writes the data once (about 1 MB at most for a
  long game on a huge map) and ignores repeat presses within 15 seconds.
  The game starts a fresh UI.log each time it launches.

## Settings (top of `ui/book-of-ages.js`)

Most of these can be changed in the game instead (Tools, then Settings); the
values here are the defaults.

- `showTab`: hide the edge tab and use only the hotkey.
- `hotkey`: key used with Ctrl (`null` to disable).
- `includeOtherWars`: also record wars between other civs.
- `rulerEpithets`, `crises`, `commanderNames`, `voyages`: turn each of those
  off with `false`.
- `almanacEvery`: turns between almanacs (`0` for none); `almanacSize`: how
  many cities each ranks.
- `anniversaries`: "On this day" notes on round anniversaries.
- `ageReview`: the scroll summing up each age as the next begins.
- `honours`: settlements honoured for a siege held or two wonders (`HONOUR`
  sets the thresholds).
- `treasure`: treasure fleets coming home.
- `memorials`, `poles`, `sisters`: war memorials, polar expeditions and
  sister cities (`MEMORIAL_FELL`, `POLE_ROWS`, `SISTER_TURNS` set when).
