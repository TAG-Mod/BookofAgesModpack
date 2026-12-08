# Civic Heraldry (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix). A newer game update may need these mods updating too.

Cities bear arms. Part of the *Chronicles of the Empire* pack; works on its own.

- **Only cities.** When a settlement becomes a city (or on loading a game, every
  city already standing) it is granted a coat of arms. Towns don't bear arms; a
  city that becomes a town again (at a new age) keeps its arms in abeyance, and
  shows them again if it becomes a city once more.
- **Famous cities.** A settlement named after one of about 90 real cities takes
  that city's arms, simplified (London, Paris, Roma, Glasgow, Delft, Kostantiniyye,
  Athenai, Edo...). Latin and older names count. "New York", "Nueva Sevilla" take
  the old city's arms within a bordure.
- **Everywhere else**, arms come from what lies within two tiles: the sea, a
  river, mountains, hills, forest, desert, marsh, snow, a natural wonder, and
  resources (horses, fish, wine, sheep, gold...), in the civ's own colours and
  kept to the rule of tincture. Capitals carry a crown on a chief.
- **The heralds' full range**: lines of partition (embattled for hill towns, wavy
  for water, indented and dancetty for mountains, engrailed for woods, nebuly),
  fields of bendy, chevronny, gyronny, lozengy, checky and vair, semé fields,
  chevrons and crosses "between" charges, orles, frets, palls, flaunches and
  inescutcheons, and some seventy charges: martlets, escallops, cinquefoils,
  crosslets, stags' heads, portcullises, fountains, bees and more. Japanese mon
  draw on the mitsudomoe, cherry blossom and torii; Chinese and Vietnamese seals
  on gates and pagodas; Indian cities on domed gateways.
- **Shapes follow the civ and the age**: a scutum for Rome and a round shield for
  Greece in Antiquity, Iberian, French, German, Polish and kite shields, oval
  cartouches, Japanese mon, Chinese seals, and standards for others. In the
  Modern Age the Armorial adds mural crowns (royal for a capital).
- **On the map**: the arms sit beside each city's name on its banner; hover for
  the blazon. Click a city's "Est." line for its history (with Named Regions):
  its arms are shown there, and clicking them shows them large, with what they
  show, the blazon, why they were granted and the motto. They also appear beside the name at the top of the city's
  production panel (on the left) when you open the city. **Ctrl+J** opens the Armorial, every city's arms by civ.
- **Honours on the arms** (from Book of Ages): a city that held out through a
  war gains a canton of honour, a royal city a royal crown above its shield, and
  each wonder built there a star on a bordure. The arms as granted are kept;
  the honours are added on top.
- **Colonies** carry another coat in a canton: the capital's (Crown Colony), the
  chartered company's (Chartered Company, one coat for all its colonies), or
  their home city's (a colony named after it, "Nova Arretium").
- **Conquered cities**: when a city comes to you from another civ, you choose:
  keep the arms it bore (a famous city's too), or take one of two new grants
  from the land about it, in your colours.
- **Renamed cities and new capitals**: when one of your cities is renamed
  (beyond a Geographic Title) or becomes the capital, the heralds offer new
  arms beside the old; keep either.
- **Other designs**: in the Armorial, any of your cities can pick from three
  other designs.
- **Arms of the realm**: each age's capital adds its arms; with three ages the
  realm bears them quartered, crowned in the Modern Age. Shown at the top of
  the Armorial.
- **Commanders** bear the arms of the city that raised them (trained or bought
  there; the capital for one you start with), with a label of three points, the
  mark of a younger son. Shown beside the commander's name in its panel, in the
  Armorial, and (if the game's flags allow it) on its flag on the map.
- **Elsewhere**: a notice with the new shield when one of your cities is granted
  arms (can be turned off); beside each name in Book of Ages' Settlements list
  and in Named Regions' history card (with the arms described in plain words);
  the realm's arms on the gazette's masthead, and the arms a headline announces
  under it; the realm's arms on the Book of Ages Reader's title.
- **Mottos** in the banner tooltip (the real ones for famous cities).
- **Book of Ages Reader** shows the arms beside each grant, on each settlement,
  and the realm's arms.
- **Book of Ages** records each grant to your cities ("Glasgow was granted arms...").

Settings (in the Book of Ages panel, Tools, then Settings): banner arms on/off,
other civs on/off, crowns, and their size. Arms are drawn as inline SVG, the one
way the game's screens show them.

Display only: nothing is sent to the game, so it's safe in multiplayer. Arms are
kept per game in the shared storage (well under 1 KB a city).

`ui/arms.js` draws the arms and writes the blazons without touching the game,
so it can be tried in a web page; `ui/civic-heraldry.js` does the rest.

## First test: what to look for in UI.log

Lines start with `[Heraldry]`. `First banner badge` gives the size the arms
were drawn at and how the banner row is laid out: if it's 0x0, the arms aren't
showing on the banners. A line saying settlements don't say whether they're
towns means `city.isTown` isn't there.
