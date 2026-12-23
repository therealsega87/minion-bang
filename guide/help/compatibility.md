---
description: The versions Minion! works with, how it checks them, and how it gets along with Combat Stats, Squad Combat Initiative and other modules.
---

# Versions and other modules

## Versions

| | Foundry 13 | Foundry 14, dnd5e 5.3 | Foundry 14, dnd5e 6.1 |
|---|---|---|---|
| Foundry VTT | 13.351 or later | 14.368 or later | 14.367 or later |
| dnd5e | 5.3.3 | 5.3.3 | 6.1.x |
| Midi-QOL | 13.0.74 or later | 14.0.21 or later | 14.7.2 or later |
| DAE | 13.0.31 or later | 14.0.19 or later | 14.6.11 or later |
| socketlib | 1.1.0 or later | 1.1.0 or later | 1.1.0 or later |
| libWrapper | 1.12 or later | 1.12 or later | 1.12 or later |

Tested on Foundry 13.351 with dnd5e 5.3.3 and Midi-QOL 13.0.74; on Foundry 14.371 with dnd5e 5.3.3 and Midi-QOL 14.0.21; on Foundry 14.371 with dnd5e 6.1.2 and Midi-QOL 14.7.4.

Not supported: dnd5e 5.4, 6.0, 6.2 or later, and any world without Midi-QOL.

## The version check

Minion! checks the versions when the world loads.

- **Something doesn't match:** it stays on but does nothing, and shows the GM what to fix. Bands, rules and settings are kept.
- **A newer version nobody has tried yet:** it works, and tells the GM once.

Open **Check Minion!** in the settings to see the check at any time.

## Flee, Mortals!

Minion! recognizes the minions of the MCDM module with nothing to set up.

## Modules that change the look

The windows of Minion! are made with Foundry's own parts, so they follow the theme you use. Tried with Carolingian UI, its combat carousel included.

## Squad Combat Initiative

It runs the same combatant groups as the bands. With both on, Minion! leaves the bands to it. Hits and overkill work either way.

## Combat Stats

[Combat Stats](https://foundryvtt.com/packages/combat-stats), by [Smantella](https://github.com/Smantella), counts minions apart from ordinary kills from version 4.4.0:

- the chat shows **2 (5)** for two ordinary kills and five minions;
- the charts and the Excel files have a **Minion kills** column;
- each minion counts once, whether it was hit or fell to an overkill.

The setting is **Track Minion! kills**, in Combat Stats. It's on by default, and needs a reload when you change it. Only the combat it is recording counts.

With an older version, or with the setting off, Minion! passes the overkill kills to Combat Stats as ordinary kills, when it runs in a MidiQOL mode.
