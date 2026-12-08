# Alarm Clock (Civ VII)

**Tested with:** Civilization VII 1.5.1 (November 2026 hotfix), in a browser test
harness only so far; not yet in the game itself.

A circuit-breaker for "one more turn". Works on its own, alongside the
*Chronicles of the Empire* pack or without it.

- **Ctrl+K** opens the alarm clock. Give the alarm a name (e.g. *Washing*), pick
  when it rings, and press **Set alarm** (or Enter):
  - **Turns**: after so many turns (rings at the start of that turn).
  - **Minutes**: after so many real minutes.
  - **At a time**: at a time on the clock, `14:30`, `1430` or `9pm` (tomorrow if
    that time has already gone today).
- **Or click the game's clock** in the top right (when it's switched on in the
  game's options). Hovering it makes it glow, and its tooltip says how many
  alarms are set. Click again to close.
- Pending alarms are listed below, each with **Cancel**. Set as many as you like
  (up to 20).
- **When an alarm rings** it covers the whole screen with its name. For five
  seconds nothing can be clicked and no key reaches the game; then **Dismiss**
  (or Enter/Escape) and **Snooze** wake up. Snooze is one turn or five minutes.
  Several alarms due at once ring one after another.
- **Turn alarms** belong to the game they were set in. **Clock alarms** ring in
  whatever game is open. Both survive loading a save or a new age. A clock
  alarm that came due while the game was closed rings when you're next in a
  game, saying when it was due.

Settings (in the Book of Ages panel, Tools, then Settings, if you have Book of
Ages): the lock time (1 to 30 seconds), the snooze lengths, clicking the game's clock
on/off, and logging.

Display only: nothing is sent to the game, so it's safe in multiplayer. Alarms
are kept in the same shared storage entry the other mods use (a few hundred
bytes).

## First test: what to look for

Lines in UI.log start with `[Alarm]`. Things to check:

- Clicking the clock opens the panel. The mod finds the clock by what it shows
  (a time like `10:27` or `10:27 PM` in the top-right corner) and logs
  `Found the game's clock: <...>` when it does. If that line never appears
  with the clock on, send me the UI.log.
- Ctrl+K opens the panel, and typing a name doesn't trigger game shortcuts.
- While an alarm is up, clicks on the map do nothing, and keys (Enter to end
  the turn, letters for the tech tree...) don't get through. The notice holds
  keyboard focus the same way the naming boxes in Named Regions do; if keys
  still get through, that's the part to look at.
