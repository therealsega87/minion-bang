# Installation

## Requirements

| | Foundry 13 | Foundry 14, dnd5e 5.3 | Foundry 14, dnd5e 6.1 |
|---|---|---|---|
| Foundry VTT | 13.351 or later | 14.368 or later | 14.367 or later |
| dnd5e | 5.3.3 | 5.3.3 | 6.1.x |
| [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 13.0.74 or later | 14.0.21 or later | 14.7.2 or later |
| [DAE](https://foundryvtt.com/packages/dae) | 13.0.31 or later | 14.0.19 or later | 14.6.11 or later |
| [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later | 1.1.0 or later | 1.1.0 or later |
| [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later | 1.12 or later | 1.12 or later |

Midi-QOL depends on DAE and libWrapper. Foundry offers to install them along with it.

!!! warning "The right Midi-QOL for your dnd5e"
    Midi-QOL and DAE have a separate release for each column of the table. If Foundry's package browser doesn't offer the one you need, install it from the manifest link on its page. When a version doesn't match, Minion! stays inactive and [tells you which one](../reference/compatibility.md#the-version-check).

Minion! reads the damage Midi-QOL calculates, so Midi-QOL is required. [Compatibility](../reference/compatibility.md) covers the other modules.

## Install

1. In Foundry, open **Add-on Modules** and click **Install Module**.
2. Search for **Minion!**, or paste this manifest URL at the bottom of the window:

    ```
    https://github.com/therealsega87/minion-bang/releases/latest/download/module.json
    ```

3. Click **Install**.
4. Open your world and enable **Minion!**, **Midi-QOL**, **DAE**, **socketlib** and **libWrapper** in **Manage Modules**.

## Optional modules

- ***Flee, Mortals!*** (MCDM): Minion! recognizes its minions with no setup.
- **Combat Stats**: from version 4.4.0 it counts minion kills apart from ordinary kills, overkill included. See [Combat Stats](../reference/combat-stats.md).

!!! warning "Squad Combat Initiative"
    Squad Combat Initiative manages the same combatant groups that Minion! uses for [shared turns and bands](../bands/index.md), so the two can't run together. Turn it off before you turn bands on. While both are active, Minion! keeps its groups off and warns the GM. The Minion trait and overkill work either way.

## Next

[Mark your first minions](marking-minions.md).
