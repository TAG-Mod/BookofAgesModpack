# Colonial Settlement Names (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix). A newer game update may need these mods updating too.

Single-player mod: settlements **you** found in Distant Lands get colonial-style
names ("Nueva Sevilla", "Port-Royal", "New Edinburgh") instead of the next name
from your civ's list. Capitals are left alone, and so is a settlement you
capture or are given: it keeps the name its founder gave it, and you can
rename it yourself whenever you like (Geographic Titles offers a name in your
own civ's manner when you take one).

## The Colonial Charter

In the Age of Exploration, when your first settlement in the Distant Lands is
founded, the game asks how your colonies will be governed. The choice gives
your Distant Lands settlements a permanent bonus and decides how later
colonies are named:

| Charter | Bonus (Distant Lands settlements) | Later colonies are named… |
|---|---|---|
| Crown Colony | +2 Production, +1 Happiness | Official names from the curated list ("Nueva Sevilla", "Roanoke") |
| Chartered Company | +4 Gold | As company trading posts after homeland towns ("London Factory", "Comptoir de Lyon", "Faktoriya Tula") |
| Free Settlement | +2 Food, +2 Happiness | After the homeland towns settlers left ("New London", "Nueva Toledo") |

Homeland towns go by the names they were founded with: with Geographic
Titles, "Port-Roubaix" gives "Nouvelle Roubaix".

If you pick Company or Free, your first colony is renamed to match. With
Book of Ages installed, the choice becomes part of your history ("The new
lands were granted to a chartered company, and Jamestown was renamed Fort
London") and the next morning's paper.

The event is built the way the game's own events are (from the base game's
`narrative-stories.xml`, `legacies-gameeffects.xml` and
`narrative-crises-stories-gameeffects.xml`). If the event ever fails to load,
the mod shows its own charter document instead (names only, no bonuses), so
the choice is never lost. The document works with the keyboard (arrow keys or
1-3 to pick, Enter to choose, Esc to decide later) and a controller (bumpers,
A, B).

## The future of the colonies (Modern Age)

In the Modern Age, once you hold a settlement in the Distant Lands, a second
charter asks how the colonies will stand with the realm from now on:

| Charter | Bonus (Distant Lands settlements) | Colonies founded in this age are named… |
|---|---|---|
| Dominion | +2 Culture, +2 Happiness | After homeland towns, as settlers name them ("New London") |
| Integration | +3 Production, +1 Happiness | Official names from the curated list |
| Commonwealth | +3 Gold, +2 Science | Official names from the curated list |

It's built the same way as the first charter (`data/charters-modern.xml` and
`data/charters-modern-gameeffects.xml`), with the same fallback document if
the event doesn't load. With Book of Ages it's recorded ("New England
became a self-governing dominion..."). With Named Regions, your colonies'
lands carry the title on the map: a Crown Colony's are raised to a viceroyalty
("the Viceroyalty of New England", *Virreinato de Nueva España*), a Dominion
or a Commonwealth takes that title in the Modern Age, and Integration drops it.
`MODERN_FORCE = "dominion"` (or `"integration"`, `"commonwealth"`) chooses
without either. UI.log says "The Modern charter is the game's own event" when
the event is loaded.

## The seat of the colonies

Your largest colonial city (a city, never a town) is the seat of your
colonies' government, styled by your charter:

| Charter | Seat |
|---|---|
| Crown Colony | Seat of the Viceroy |
| Chartered Company, Dominion | Seat of the Governor-General |
| Free Settlement | Seat of the Colonial Assembly |
| Integration | Seat of the Prefect |
| Commonwealth | Seat of the High Commissioner |
| none yet | Seat of the Governor |

The seat moves only when another colonial city grows a quarter larger than
it, or when it's lost or becomes a town. With Named Regions it shows beneath
the city's "Est." line and is flagged in atlas view; with Book of Ages
it's recorded each time it's set or moves. `SEAT_TITLE` in the script holds
the styles.

**Saves:** because the charter adds gameplay, the mod applies to games
started (or saved) with it, and those saves need it enabled to load.

## Other civs' colonies

Other civs' settlements in their Distant Lands get colonial names from their own
lists too ("Nouvelle-Orléans", "Nueva Sevilla"), but only if the game lets the
mod rename them properly. A colonial name shown only on a banner would clash
with the plain name everywhere else, so if the game refuses, other civs keep
their own names (Geographic Titles may still add a title on the banner). The
charter's naming is yours alone (AI civs may get the charter event and its
bonuses too, but their colonies aren't named by it). `OTHER_CIVS = false` in
the script turns this off.

## Install

Extract so you have `Mods\colonial-names\colonial-names.modinfo`, where the
Mods folder is:

    %LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII\Mods\

Tick "Colonial Settlement Names" under Additional Content → Mods, then start
a new game (or continue one that was saved with it).

## First run: verify these

Logs are in `%LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII\Logs\`.
Search `UI.log` for `[ColonialNames]`.

1. **Rename argument key** (`rename()` in `ui/colonial-names.js`). Search the
   game's `Base\modules\base-standard\ui\` folder for `NAME_CITY` and match the
   args object the built-in rename dialog sends (currently `{ Name: name }`).
2. **Distant Lands check** (`isDistantLands()`). Search the game UI code for
   `DistantLands`, keep the call that works and delete the rest.
3. **The charter event** should appear soon after your first Distant Lands
   settlement in the Exploration Age. If it doesn't, check `Database.log` and
   `Modding.log` for lines mentioning `TG_CHARTER`, and send them over. UI.log
   says "The charter is the game's own event" when the event is loaded;
   "Charter document shown" means it wasn't, and the fallback was used.
   `CHARTER_FORCE = "crown"` (or `"company"`, `"free"`) chooses without either.

## Customising

- `CURATED`: hand-written names per civ, used in order.
- `PATTERN`: fallback templates, `{city}` = a homeland settlement.
- `POST` / `CIV_LANG`: the trading-post forms used for company names (`FORT`: the old fort forms, still recognised).
- Bonuses: the `Amount` lines in `data/charters-gameeffects.xml` (and
  `data/charters-modern-gameeffects.xml` for the Modern Age), with the
  matching text in `text/en_us/charters-text.xml` (keep the two in step).
- `CHARTERS`, `MODERN_CHARTERS`: the wording of each charter in the fallback
  documents; `MODERN_NAMING`: how each Modern charter names colonies.

Set `DEBUG = false` once it's working. With Book of Ages, other civs'
colonies and the diagnostic lines can also be switched in the game (Tools,
then Settings).
