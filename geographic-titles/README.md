# Geographic Settlement Titles (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix). A newer game update may need these mods updating too.

Single-player mod. New settlements **you** found get a title from their
surroundings, in their civ's language:

| Geography | English | Spanish | Russian | Malay | Korean |
|---|---|---|---|---|---|
| Near a rival (frontier) | Fort ___ | Presidio ___ | ___ Ostrog | Kota ___ | ___-seong |
| Coast | Port ___ | Puerto ___ | Port ___ | Bandar ___ | ___-po |
| River | ___ Ford, ___ Crossing | ___ del Río | Ust-___ | Kuala ___ | ___-jin |
| Hills or mountains | Mount ___ | ___ de la Sierra | Gorny ___ | Gunung ___ | ___-san |
| Forest | ___ Woods | ___ del Monte | Lesnoy ___ | Alas ___ | — |

Only one title per settlement; the first match in that order wins. Capitals
are never titled, and a settlement that changes hands (captured, or given up
in a treaty) isn't titled: it keeps the name its founder gave it, though one
you take is offered a new name (below).

## Settlements you take

When you capture a settlement, or one is given to you, a card offers it a
name in your own civ's manner. Take it, ask for another, or keep the old one:

1. **Its name in your language**, where it has one: London is Londinium to
   Rome, Qusqu is Cuzco to Spain, Byzantion is İstanbul to the Ottomans,
   Djanet is Tanis to Greece. About 230 places are listed (`EXONYMS_SRC` in
   the script), mostly from the game's own city lists; add your own lines.
2. **Otherwise its old name, written your way**: Kashamarka becomes Cajamarca
   for Spain, Casamarca for Rome; Schwerin is Shverin for Russia; Berlin is
   Berurin for Meiji Japan; Sparta is İsparta for the Ottomans. Latin, Greek,
   Spanish, French, German, English, Russian, Turkish and Japanese have rules
   for this (`RESPELL`); other languages skip this step.
3. **Otherwise a name from your civ's list that sounds like it**
   (Napoli and Neapolis).
4. **Otherwise any unused name from your civ's list.**

"Another name" on the card offers names from your civ's list instead. No card
appears for a settlement you founded yourself and have taken back, one
already in your language, or one already on your civ's list. The card comes
about 8 seconds after the capture, once Book of Ages has recorded it under
its old name, and the chronicle then records the new name ("Qusqu took a new
name: Cuzco"). A taken settlement you rename isn't treated as a homeland name
by Colonial Names. `OFFER_TAKEN = false` (or the setting in the game) turns
the card off.

## Towns that become cities

When one of your towns is made a city, a card offers it three names from your
civ's own list of settlement names, in the game's order (so the best known come
first: as Japan with Tokyo taken, Kyoto, Osaka, Nagoya), leaving out any name
already used in the game. "Other names" shows the next three; or it keeps the
name it grew up with ("Golden Hills"). Civic Heraldry, if installed, waits for
the choice, so the new city's arms are granted for its new name (Kyoto's own).
How often it's offered is a setting (100% by default; 0% never).

## Named for the land

Some of your new settlements are named for the land around them instead of
taking the next name on your civ's list, in your civ's own language. The mod
looks at the tiles within two of the settlement, and if one kind of land
clearly stands out:

| Land | English | French | Spanish | Turkish | Japanese |
|---|---|---|---|---|---|
| Hills | Golden Hills, Greenhill | Côte-d'Or, Beaupuy | Lomas Doradas | Altıntepe | Midorigaoka |
| Mountains close by | Highmoor, Ravenscar | Roche-Noire, Montroc | Peñarroja | Karakaya | Kuroiwa |
| Open farmland | Goldenfields, Broadfield | Champs-Dorés, Beauchamp | Campos Dorados | Altınova | Mizuho |
| Woods all round | Greenwood, Oakwood | Boisvert, La Chênaie | Robledo | Çamlıca | Ōmori |
| Marsh | Fenwick, Marshfield | Les Marais, La Palud | Las Marismas | Sazlık | Ashihara |
| Mostly water | Seaton, Whitesands | Sables-d'Or | Playa Blanca | Altınkum | Shirahama |
| Desert | Red Rock, Dry Creek | Terres-Rouges | Arenales | Kızılkum | Sunahara |
| Tundra | Whitefell, Coldharbour | Val-Blanc, Froidmont | Valle Nevado | Karlıova | Yukiguni |

There are 26 languages in all (every civ with titles, plus Bulgarian, Hawaiian
and Maya, which have landscape names but no titles), about 500 names; a few
languages leave out a kind of land rather than guess at it. A name is never
used twice, a settlement named for its land isn't titled as well, and if the
roll for a landscape name misses, the settlement can still get a title as
before. Colonial settlements keep their colonial names, other civs'
settlements keep theirs, and colonies are never named after a landscape-named
town. It works alone, or alongside Colonial Settlement Names, in
which case the colonial name gets the title ("Puerto Nueva Sevilla"), and
colonies are named after a town's name before its title ("Nouvelle Roubaix",
not "Nouvelle Port-Roubaix"). A town titled before this was remembered is
left out of the colonial names instead.

**Named for a battle:** with Named Regions, a settlement you found within 2
tiles of a battlefield that was named for the land (see Named Regions'
battlefields) may take that land's name: founded beside "the Battle of the
Mississippi", it becomes Mississippi. This is tried before a landscape name,
6 times in 10 (`BATTLE_TOWN_CHANCE`), only for rivers, hills, forests,
mountains, mountain passes, deserts, capes and islands, and never with a name already in use.
With Book of Ages, its founding is recorded "on the field of the Battle
of the Mississippi", and the town's history card says which battle it was
named for.

## Honoured names

With Book of Ages, a settlement of yours that holds out through a siege, or
raises two wonders, is honoured by the crown (see Book of Ages's
**Honours**). Where your language has a form for it, the honour comes with a
name, offered on the honour's card; take it or keep the old one:

| Honour | English | Spanish | French | German | Latin |
|---|---|---|---|---|---|
| Two wonders (royal) | Royal ___ | ___ Real | ___-le-Roi | Königs ___ | ___ Augusta |
| A siege held (heroic) | — | Heroica ___ | — | — | ___ Invicta |

("Heroica" is how Mexico's cities that withstood sieges are styled: Heroica
Veracruz, Heroica Puebla.) Languages without a form get the honour, and its
citation, without a new name. Colonies are named after a town's name before
its honour ("New Leamington", not "New Royal Leamington"). The forms are
`HONOUR_FORMS` in the script.

## Other civs' settlements

Settlements other civs found are titled too, in their own language ("Port-Brest",
"Puerto Cádiz"). The mod first asks the game to rename one and checks whether it
took. If the game allows it, they're renamed properly, like yours. If not, the
title is shown on the settlement's banner instead: the map, Named Regions and
Book of Ages all use the title, while the game's own tooltips and screens
keep the plain name. Banner titles are remembered per game, so a settlement
keeps its title (or lack of one) every time you load. Only settlements founded
while the mod is running are titled. `OTHER_CIVS = false` turns this off.

## Banners

Any settlement name with a letter the banner's font can't draw (Vietnamese
names such as "Hải Phòng", the game's own included) is shown on the banner
with the nearest letter the font has ("Hai Phòng"), instead of a blank box.
The name itself isn't changed.

## Install

Same as Colonial Names: extract so you have
`Mods\geographic-titles\geographic-titles.modinfo`, then tick
"Geographic Settlement Titles" under Additional Content → Mods.

Log lines start with `[GeoTitles]` in `UI.log`.

## Settings (top of `ui/geographic-titles.js`)

With Book of Ages, the chances, the title types, other civs and the
fallback can be changed in the game (Tools, then Settings); the values here are
the defaults.

- `TITLE_CHANCE`: chance a qualifying settlement gets a title. 0.6 by default
  so the map isn't wall-to-wall "Port ___"; set 1 for always.
- `ENABLED`: switch individual title types off, e.g. `forest: false`.
- `PRIORITY`: change which geography wins when several apply.
- `GROUPS`: the titles themselves, by language. An entry can be a list
  (`river: ["{city} Ford", "{city} Crossing"]`), and one is picked at random
  for each settlement.
- `FRONTIER_DISTANCE`: how close a rival settlement must be for "Fort".
- `OFFER_TAKEN`: offer a new name for settlements you take (see above).
- `CITY_NAME_CHANCE`: how often a town that becomes a city is offered names from your civ's list (see above).
- `FALLBACK_GROUP`: civs with no language group (Egypt, the Maya, Songhai,
  Buganda…) get no titles. Set this to `"english"` to give them English ones.
- `BATTLE_TOWN_CHANCE`, `BATTLE_TOWN_RADIUS`, `BATTLE_TOWN_LANDS`: how often,
  how near and which kinds of land a battlefield can name a new settlement
  after (0 turns it off).
- `LANDSCAPE_CHANCE`: chance a settlement with a standout landscape is named
  for it (0.35; 0 turns landscape names off). `LANDSCAPE_RADIUS`: how far
  round it looks (2 tiles). The names are in `LANDSCAPE`, by language and
  kind of land; add your own to any list.

## To verify on first run

Like Colonial Names, a few engine calls are best guesses and marked `VERIFY`
in the script: the rename argument key, and the map checks for coast, river,
terrain and distance. Each is wrapped so a wrong guess logs a "failed" line
and skips that check instead of crashing.
