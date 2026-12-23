---
description: The versions of Foundry, dnd5e and Midi-QOL that Minion! needs, how to install it and what to do after an update.
---

# Install and update

You need Midi-QOL, because Minion! works from the damage it calculates. Each version of dnd5e has its own Midi-QOL.

## Check your versions

Choose what you run:

=== "Foundry 14, dnd5e 6.1"

    | Module | Version |
    |---|---|
    | Foundry VTT | 14.367 or later |
    | dnd5e | 6.1.x |
    | [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 14.7.2 or later |
    | [DAE](https://foundryvtt.com/packages/dae) | 14.6.11 or later |
    | [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later |
    | [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later |

=== "Foundry 14, dnd5e 5.3"

    | Module | Version |
    |---|---|
    | Foundry VTT | 14.368 or later |
    | dnd5e | 5.3.3 |
    | [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 14.0.21 or later |
    | [DAE](https://foundryvtt.com/packages/dae) | 14.0.19 or later |
    | [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later |
    | [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later |

=== "Foundry 13, dnd5e 5.3"

    | Module | Version |
    |---|---|
    | Foundry VTT | 13.351 or later |
    | dnd5e | 5.3.3 |
    | [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 13.0.74 or later |
    | [DAE](https://foundryvtt.com/packages/dae) | 13.0.31 or later |
    | [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later |
    | [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later |

If Foundry's package browser doesn't offer the right Midi-QOL or DAE, install it from the manifest link on its page.

You don't need the *Flee, Mortals!* module. If it's installed, Minion! recognizes its minions.

## Install

<div class="steps" markdown>

1. In Foundry, open **Add-on Modules** and click **Install Module**.
2. Search for **Minion!**, or paste this manifest URL at the bottom of the window:

    ```
    https://github.com/therealsega87/minion-bang/releases/latest/download/module.json
    ```

3. Click **Install**.
4. Open your world and turn on **Minion!**, **Midi-QOL**, **DAE**, **socketlib** and **libWrapper** in **Manage Modules**.

</div>

If a version doesn't match, Minion! does nothing and a window tells the GM what to fix. Next, [mark your minions](mark-minions.md).

## Update

Update Midi-QOL and DAE first, then Minion!. Your bands, rules and settings are kept.

!!! warning "Everyone presses Ctrl+F5"
    After every update, everyone at the table reloads with ++ctrl+f5++. A plain reload can keep the old files in the browser: windows look like the old version, and bugs already fixed seem to come back.

Run a short fight before the session, above all after an update of Midi-QOL, dnd5e or Foundry: a hit, an overkill and, if you use them, the bands.

!!! warning "Moving a world to dnd5e 6"
    Back it up first: it can't be undone. You don't have to move it for Minion!, which runs on dnd5e 5.3 too.
