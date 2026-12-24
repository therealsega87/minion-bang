# Changelog

## 2.0.1

> **Nothing to redo.** Same Foundry, dnd5e and Midi-QOL versions as 2.0.0. After updating, everyone at the table reloads with **Ctrl+F5**.

### Overkill

- **Undoing an attack closes its overkill window**, whatever way the hit minion gets back on its feet. Before, the player could still confirm, and minions fell to an attack that was no longer there.
- **Closing the GM's waiting window now means "Nobody else falls".** Before, the next overkills waited until the player answered.
- When the GM decides for a player, the window can't be closed with the X while the player's one is still open: Minion! tells you. **Nobody else falls** always works.
- If another attack takes down a minion you had chosen and others are in range, Minion! asks again. Before, that part of the overkill was lost.
- With several owners connected, the window goes to who rolled the attack. If the GM rolled it, to the player whose character it is.
- If the player disconnects while the GM is deciding, the GM no longer gets a second window.
- When there is no overkill because the attacker's token is not on the scene, or the weapon has no range, the GM is told.

### Bands

- **Two bands with the same initiative no longer mix their turns.**
- **An initiative typed by the GM in the tracker stays**, until you choose **Roll the initiative again** on the band or reset the initiative. Empty the field, and the roll of the captain counts again.
- **Two minions are the same creature when both the name of the actor and its origin are the same.** A renamed copy, such as "Goblin Boss", has bands and overkill of its own. So do two actors made by hand, even with the same name.
- Bands left without members go away, and free their number and colour.
- The crown of the captain shows only on the bands that use a captain.
- Minions added with the button of the bands window can be dragged from the map too.

### Damage

- Damage from macros that use `MidiQOL.applyTokenDamage` is read the same way every time, and never as part of an attack.
- After a fumble, the next damage no longer counts as a hit of that attack.
- With another combat on the screen, a fallen minion is marked as defeated in its own, and the opportunity attack is recognised.
- With "resistances first" off, a successful saving throw could halve the damage twice.

### When something goes wrong

- If a window can't open, the damage is applied and the GM is told. Before, the damage or the overkill could be lost in silence.
- One minion that can't be changed no longer stops the overkill, or its undo, for the others.
- The report of **Check Minion!** keeps the last warnings and errors, even after a long fight.

## 2.0.0

> **Nothing to redo.** Same Foundry, dnd5e and Midi-QOL versions as 1.8.0. Your bands, rules and settings are kept. After updating, everyone at the table reloads with **Ctrl+F5**.

A new look for the whole module, made with Foundry's own parts, and bands you arrange on the map. The windows follow the theme you use, light or dark, and modules that change it, such as Carolingian UI.

### Bands

- **A new bands window that leaves the map in view.** It opens at the side with the portraits of the minions; the map moves by itself to show all of them, and goes back when you close it. In the appearance settings, or from the window, choose the place (right, left, top, bottom) and a small version with only the numbers.
- **Drag the tokens from the map onto a band**, or select them on the map and press the number of the band. While the window is open, tokens do not move.
- **Select a portrait and make it the captain.** Restore the proposal with one click.
- **New: bands of the size you want** ([#5](https://github.com/therealsega87/minion-bang/issues/5)). The world setting **Band size** has three choices: as proposed (the default, nothing changes), free up to the proposed size, or free with no limit. When it is free, **Add band** makes a new band, and a band left empty is not made. With no limit the window warns you: many minions acting in the same turn hit much harder.
- **Minions that stand together go in the same band.** Before, the bands followed the order in which you had put the tokens on the map.
- **The number and the colour of the band on each token**, in the tracker and in the window. Choose how to see it: a base under the token, a border, a coloured square or an arc. Who has fallen turns grey. With darkvision the base becomes a ring over the token, so its colour stays.
- **Only the GM sees the bands.** The players no longer see their colours on the map, nor their number and count in the tracker: they see the plain groups of dnd5e. The colours of the dynamic rings are no longer changed, and those changed by an older version go back.
- Every number is used once in a combat: goblins 1 to 3, orcs 4. Bands made automatically have a number and a colour too. New bands are called "Goblin band 1" instead of "Goblin 1", which was also the name of a minion.
- The band colours have a new order, easier to tell apart for people with colour blindness.

### Combat tracker

- **For the GM, the rows of the bands say what matters**: number, creature, who is standing, initiative. A band that is down is greyed out. Move the mouse over a row to light up its tokens, click the number to find them, right click for more.
- **A button that tells you what to do**: "Split into bands (14 minions)", "Add 3 minions to the bands", or a small icon when there is nothing to add. A second click no longer loses what you were arranging.
- **With the bands off, the tracker suggests them** while you prepare a combat with at least 2 minions: yes, no for this scene, or never. You can turn it back on in the settings.

### Overkill

- **The overkill window says at once how many minions you can drop**, with the numbers below. It opens next to the sidebar, so the map stays in view. Every minion in range has a letter, the same on its token, with the direction and the distance.
- **"Nobody else falls"** replaces "Cancel" and the opportunity attack box. Outside the attacker's turn the window reminds that an opportunity attack gives no overkill.
- One message in the chat instead of a message and a notification.

### Settings

- **Four sections**: rules, bands, appearance, help. What needs the bands is greyed out while they are off, and the value in use is next to each button.
- The minion rules window shows which rules differ from *Flee, Mortals!*. **Preselect the nearest minions** is now there, next to who chooses.
- **Check Minion!** joins the version check, the test of the rules and the report in one window.
- **The Minion button of the token menu** is lit on the minions of *Flee, Mortals!* too, and works on all the selected tokens.
- **The explanations are behind an "i"** next to the name of each setting: hold the mouse over it to read. Warnings stay in view.
- New setting **Opacity**, for each user.

### Fixed

- With several bands applied together, a band could get the name, colour and captain of another one.
- A band stayed without initiative if you rolled while the bands were still being made.
- Bands made automatically now have a captain, like those of the window.
- libWrapper warned that Minion! was likely to conflict with other modules, such as Coven's Automation Toolkit. Minion! now changes Foundry, dnd5e and Midi-QOL through libWrapper.
- Minion! still steps aside when Squad Combat Initiative runs the groups. It checks silently and tells the GM only when the bands are turned on or a combat is being prepared.

## 1.8.0

Group saving throws, minion rules you can change, damage applied without a target, the state of each band in the tracker, and Foundry 13 again.

### Foundry 13 and dnd5e 5.3

- **Minion! runs on Foundry 13 again, and on dnd5e 5.3**, with the same features as on dnd5e 6.1. On Foundry 13 it needs dnd5e 5.3.3 and Midi-QOL 13.0.74 or later. On Foundry 14 with dnd5e 5.3.3 it needs Midi-QOL 14.0.21 or later. On dnd5e 6.1 nothing changes: Foundry 14.367 and Midi-QOL 14.7.2 or later.
- **New: a version check when the world loads.** If Foundry, dnd5e, Midi-QOL, DAE, socketlib or libWrapper is a version Minion! doesn't work with, or a module is missing or off, Minion! stays inactive and shows the GM what to fix. Bands, rules and settings are kept.
- With a newer version nobody has tried yet, it works and tells the GM once.
- **Versions** in the module settings shows the check at any time.

### Before you update

- **Update Midi-QOL and DAE first**, to the versions in the [requirements](https://github.com/therealsega87/minion-bang#-requirements). With older ones Minion! stays inactive and tells you. If you come from 1.6.1, this is the version for you: you can stay on dnd5e 5.3.
- The minion rules don't change until you change them: the default is still *Flee, Mortals!*.
- Damage the GM applies by hand from a chat card now follows the minion rules too. If the attack didn't target the minion, a window asks who hit, during a combat. You can turn this off in the module settings.
- After updating, everyone at the table reloads with **Ctrl+F5**.

### Group saving throws

- **New: one saving throw for several minions of a band.** The world setting **Group saving throws** is off by default. It has two modes: one roll for up to 5 minions, the optional rule of *Flee, Mortals!*, or one roll for the whole band.
- Only the minions the effect targets count, and only in combat, with **Shared turns and bands** on.
- Minions in different circumstances roll separately: advantage or disadvantage, cover, a bonus or penalty to the save, an automatic failure.
- Every minion keeps its own row on Midi-QOL's card, with the shared result.
- Saves repeated at the end of a turn stay individual, because each minion makes them in its own turn.
- It needs Midi-QOL's automatic saving throw check: when that is off, the GM is told.
- If a future Midi-QOL changes the step Minion! relies on, every minion rolls its own save again and the GM is told.

### Minion rules ([#12](https://github.com/therealsega87/minion-bang/issues/12))

- **New: the Minion rules window** in the module settings. Three ready-made profiles (*Flee, Mortals!*, generous, sturdy) or your own rules, for the whole world.
- For each kind of damage (attack, failed save, successful save, anything else) choose whether the minion falls, falls only if the damage reaches its hit point maximum, takes no damage or takes ordinary damage.
- Minions can take up to 5 hits before they fall. The token shows the hits taken, such as 1/2, and the count ends with the combat. A minion reached by an overkill takes one hit.
- Overkill: which attacks give it, which minions it reaches, how far, how many, whether opportunity attacks give it, and who chooses. It can also be automatic.
- Damage types that never drop a minion, and an option that makes any hit count even when the minion is immune.
- An optional chat message says why a minion fell or didn't.

### Damage without an attack ([#13](https://github.com/therealsega87/minion-bang/issues/13))

- **New:** when the GM applies damage from a chat card to a minion the attack didn't target, a window asks who hit and how. The attacker and the kind of hit are filled in from the card. Confirm, and the minion rules and the overkill apply as usual.
- If the attack did target the minion and the GM applies the damage by hand, with Midi-QOL's automatic damage off, nothing is asked: the minion rules and the overkill simply apply.
- It works from the damage tray of the card and from **Apply damage** in the right-click menu of the message.
- Several minions hit together share one window.
- It can also watch hit points edited by hand, on the sheet or on the token's bar (off by default), or decide without asking.

### Bands in the combat tracker ([#4](https://github.com/therealsega87/minion-bang/issues/4))

- **New:** each band shows how many of its minions are still standing, with a dot for each one in the band's color. Players count only the minions they can see.

## 1.7.1

Two fixes to the **Groups and bands** window. Same requirements as 1.7.0: Foundry 14.367 or later, dnd5e 6.1.x and Midi-QOL 14.7.2 or later.

- **Fix: stat block name in the window.** Tokens numbered by Foundry ("Goblin (1)") gave their number to the stat block, so the window showed "Goblin (1)" and proposed bands called "Goblin (1) 1" and "Goblin (1) 2". It now shows "Goblin", with bands "Goblin 1" and "Goblin 2". 1.7.0 fixed this for automatic bands only.
- **Fix: minion rows.** Each minion showed a tiny picture with its name on the line below. Picture and name now sit on one line, and the window is shorter.
- New previews in the README and in the guide, made with SRD goblins turned into minions.

## 1.7.0

Minion! for dnd5e 6.1. Requires Foundry 14.367 or later, dnd5e 6.1.x and Midi-QOL 14.7.2 or later.

> [!IMPORTANT]
> **Still on dnd5e 5.3?** Keep [Minion! 1.6.1](https://github.com/therealsega87/minion-bang/releases/tag/v1.6.1): 1.7 won't run there.
> **Moving your world to dnd5e 6?** Back it up first: the migration can't be undone.
> After updating, everyone at the table reloads with **Ctrl+F5**.

### What's new since 1.6.1

- **dnd5e 6.1 support.** Tested on Foundry 14.371, dnd5e 6.1.2 and Midi-QOL 14.7.2. Midi-QOL 14.7.2 is required: earlier 14.7 releases marked every identical unlinked creature as defeated when one of them dropped to 0 HP, which is exactly how minions are placed.
- **Fix: renamed tokens.** Minions are now matched to their stat block through the actor they were made from, not the token's name. Tokens renamed by hand or numbered by Foundry ("Goblin (2)") were treated as different creatures, so overkill found no other minions to drop and bands never formed. Minions from a compendium, such as those of *Flee, Mortals!*, were not affected.
- **Fix: band names.** A band made automatically is named after the stat block ("Goblin"), not after its first token.
- **Fix: initiative modes.** In the average, highest, lowest and median modes every band member rolls its own initiative again; dnd5e 6 rolled once and copied that roll to everyone. Captain mode was not affected.
- **Quieter console.** Damage that doesn't come from an attack no longer logs a warning about the missing attack: there is simply no overkill.
- **Ready for Midi-QOL 14.8**, which hands out TokenDocuments instead of canvas tokens. Minion! reads both and no longer triggers Midi-QOL's deprecation warning.

### Known

- Combat Stats hasn't been tested on dnd5e 6 yet.

## 1.7.0-dev.1

Pre-release for testing Minion! on dnd5e 6. It installs only from its manifest link and isn't meant for campaigns in progress.

- Runs on Foundry 14.369 or later, dnd5e 6.0.x and Midi-QOL 14.6.4 or later. It doesn't install on dnd5e 5.3: keep 1.6.1 there.
- Fix for dnd5e 6: in the average, highest, lowest and median modes, every band member rolls its own initiative again. dnd5e 6 rolled once for the whole band and copied that roll to every member. The captain mode was not affected.
- Combat Stats hasn't been tested on dnd5e 6 yet.

## 1.6.1

- Fix: damage applied with the button on Midi-QOL's damage card now triggers the Minion trait and the overkill. Since Midi-QOL 14.0.12 the card dropped the data Minion! needs, so the hit was treated like a manual edit.
- The damage that counts is now everything that reaches the hit points: base, other and bonus damage. It no longer depends on Midi-QOL's "Single Concentration Check" setting.
- Works with Midi-QOL's "Single Damage Calculation" setting, on or off.
- Undoing an attack with the undo button on Midi-QOL's damage card now also brings back the minions its overkill took down. The hit minion and the others lose the Dead status and the defeated mark, and the GM gets a whispered note. Healing or editing hit points by hand never brings anyone else back.
- A minion already at 0 hit points that takes damage again no longer starts an overkill.
- Fix: a minion's dynamic ring could keep the wrong colour when it died or stood up again: the band colour on a dead minion, black on a living one. When hit points change, dnd5e flashes the ring and the flash ends on the colour the ring had when it started, even if Dead was added or removed in the meantime. Minion! now redraws the ring of a minion once the flash is over, on every client.
- When Midi-QOL handles the Dead status, the undo leaves it to Midi-QOL and removes Dead only if it is still there a second later. This stops the "does not exist" error notifications.

## 1.6.0

- New hook for other modules: `minion-bang.minionKill`. Minion! calls it once for each minion that dies, on the active GM's client, with the attacker, the cause (hit, overkill or other), the minion's challenge rating and the fight's round and turn. Each death gets an id saved on the minion in `flags.minion-bang.deathId`.
- New API: `game.modules.get("minion-bang").api.isMinion(actor)` and `api.minionKillSchemaVersion`, available on every client.
- When Combat Stats sets `game.combatStats.minionKillSchemaVersion`, Minion! stops crediting the overkill kills directly: Combat Stats reads them from the hook.

## 1.5.4

- The minions downed by an overkill are passed as kills to Combat Stats only.

## 1.5.3

- Foundry VTT 13 is supported again, alongside 14. On Foundry 13 Minion! needs Midi-QOL 13.0.64 or later.
- Fix: with Combat Stats, Minion! follows the mode Combat Stats is running in, not the one saved in its settings. Combat Stats applies a new mode only after a reload: until then, the minions downed by an overkill were counted twice.

## 1.5.2

- Fix: with Combat Stats, the minions downed by an overkill now count as kills only. They no longer add their hit points to the damage dealt, so the damage dealt matches the roll.

## 1.5.1

- Fix: wrong module id in the statistics support added in 1.5.0.

## 1.5.0

The versions 1.3.x were test builds that were never published, and 1.4 was skipped: this release follows 1.2.0 and gathers everything.

### Added: shared turns and bands

- World setting **Shared turns and bands** (off by default). It uses Foundry's native combatant groups, so it is not compatible with Squad Combat Initiative: if that module is active the GM gets a warning and the groups stay off.
- **Automatic groups.** Minions of the same stat block added to a combat before initiative is rolled are grouped in blocks of the size given by the Minion Encounter Building table (5, 8 or 10 by challenge rating). A lone minion makes no group, minions without a challenge rating and creatures that are not minions are never grouped, groups made by hand are left alone, and after initiative is rolled nothing is grouped.
- **Maximum band size table**, editable from the settings (GM only), with a button to restore the rules. A band has from 2 creatures up to the maximum of its challenge rating. Changing the table affects game balance and the editor says so.
- **Initiative of the groups** (world setting): the captain's roll (default), or, with every member rolling, the average, the highest, the lowest or the median (averages round up). In the modes where every member rolls, the module rolls for the members that have not rolled yet and posts a summary card to the GMs.
- **Shared turns.** A band takes one step in the tracker: the turn stops on its first member, and when the GM passes the turn the module walks through the other members one by one, each with its own start and end of turn. "Previous turn" goes back to the first member of the band. The order is rebuilt on every client after a change to the groups.
- **"Groups and bands" window**, opened by a button in the combat tracker header (GM only):
  - one tab per minion type found among the tokens of the scene that are not in the combat yet (with selected tokens you are asked whether to use only those);
  - the proposal follows the maximum of the table, you can move creatures between bands or leave them alone, and rename the bands; the window checks everything while you work;
  - every band has a color (colors already used in the combat are skipped), a captain (the first member by default) and an initiative mode (as in the settings, or its own);
  - the color shows as a ring on the tokens of the GM's map while choosing; hovering a row highlights that token;
  - **Apply** creates the combat if there is none, or adds the new groups and creatures to the existing one, without rolling initiative and without touching what is already there. With more than one type it asks for a confirmation. It checks that every token still exists and is not in the combat, and says so if something changes while the window is open;
  - the tab **Existing bands** lists the bands already in the combat: the color can always be changed, the mode and the captain only until the band has rolled initiative (a lock marks the bands that have). A band without a captain shows "No captain" until you choose one.
- **Band color on the map**, for everyone, once the creatures are in the combat: with the Dynamic Token Ring enabled the ring color is set to the band color (the original is saved and restored when the creature leaves the band or the combat ends), otherwise a circle is drawn around the token. Creatures alone are not touched.
- **Captain.** In the captain's roll mode the group takes the captain's initiative, and only the captain rolls: when Foundry asks to roll for another member, the module rolls the captain instead, and the value is then locked. If the captain is defeated or leaves the combat, the first member standing becomes the captain and the group's value does not change.
- **Reset Initiative** now also clears the groups and releases the captain's locked roll.
- In the modes Average, Highest, Lowest and Median, when a member dies the group keeps its value.
- The diagnostics report lists the new settings, Squad Combat Initiative and the status of the groups.

### Added: other

- Overkill: if one of the extra minions cannot be downed, the others still fall, the chat still reports them and the GM is told which one failed.
- **Combat Stats** (modes "MidiQOL auto" and "MidiQOL manual"): the extra minions downed by an overkill are counted as kills, and as damage dealt, for the character who triggered the overkill. Nothing changes without Combat Stats or in its native mode.
- Italian and English texts for everything above.

## 1.2.0

### Added
- World setting "Preselect the proposed minions" (on by default). When it is off, the overkill dialog opens with no minion checked, every candidate is listed from the nearest to the farthest, and all the map rings are faint. The limit on how many minions can be chosen and the replacement of the oldest choice work as before. If Confirm is pressed with no minion chosen, the chat says so.
- The diagnostics report lists the new setting.

## 1.1.1

### Fixed
- Pressing Cancel in the overkill dialog was treated as "Confirm pressed with no minion chosen". It now counts as a cancellation, and the chat message and the notification say that the character decided not to overkill.

## 1.1.0

### Added
- When the overkill is not carried out, a public chat message and a notification for the GM say so: "[Character] decided not to overkill." This happens with Cancel, with the close button of the dialog and with the GM's "Cancel overkill".
- If Confirm is pressed without choosing any minion, the message says exactly that.
- Italian translation (`lang/it.json`). Foundry uses it when the user's language is Italian and falls back to English for anything missing.

### Notes
- Answering "Yes" to the opportunity attack question does not produce the message: no overkill is the rule there, not a decision.

## 1.0.4

### Changed
- Minions whose actor has the Ethereal status are never offered as overkill candidates, like hidden and invisible ones.

## 1.0.3

### Changed
- The overkill dialog lists minions by their token names instead of the actor names, so a renamed token no longer reveals what it is.
- Hidden tokens and tokens whose actor has the Invisible condition are never offered as overkill candidates, whoever is deciding.
- The module version is written to the browser console on every client when the world starts, which makes it easy to check which files a player is running.

## 1.0.2

### Changed
- In the overkill dialog, answering "Yes" to the opportunity attack question now greys out the list of minions at once: the boxes are disabled and unchecked, the map rings disappear and the limit line explains that opportunity attacks cause no overkill. Answering "No" again restores the previous selection and rings.

## 1.0.1

### Fixed
- The overkill dialog now limits the selection to the number of extra minions the damage can take down (for example 10 damage on a 6 HP minion allows 1). Checking a new box when the limit is reached unchecks the oldest checked one, and the map rings follow.
- The dialog shows the maximum and the current number of selected minions.
- The GM side also enforces the limit: if an answer carries more minions than allowed, only the nearest ones are defeated and a warning is logged.

### Changed
- New automated tests for the selection limit and for the whole GM flow (damage capture, Minion trait, overkill dialog, defeated minions).

## 1.0.0

First public release.

### Added
- Minion trait: a minion dies from any damage dealt by an attack or a failed saving throw. Damage from other effects (a successful save, magic missile, auras) kills it only if it reaches its hit point maximum.
- Damage is taken after resistances, vulnerabilities, immunities and saving throws, as calculated by Midi-QOL, bonus damage included.
- Healing and temporary hit points on a minion are left untouched.
- Overkill for weapon attacks made by player characters: melee within reach, ranged along a line one square wide up to the weapon's short range. Distances account for token size.
- Overkill confirmation dialog for the attacking player, with the nearest minions preselected and a preview on the map visible only to whoever decides.
- Opportunity attack question when the attack happens outside the attacker's turn or outside combat.
- GM waiting window while a player decides, with "Decide for them" and "Cancel overkill".
- Defeated minions get the Dead status and, in combat, the defeated mark, unless Midi-QOL already applies them. The killer, round and turn are stored in `flags.minion-bang.killedBy`.
- Minions are recognized from the Flee, Mortals! module role, or from a "Minion" checkbox in Special Traits, also available as a Token HUD button.
- "Enable Debug" setting and "Run Diagnostics" tool.
- English localization file.
