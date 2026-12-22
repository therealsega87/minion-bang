# Compatibility

## Required

| | Foundry 13 | Foundry 14, dnd5e 5.3 | Foundry 14, dnd5e 6.1 |
|---|---|---|---|
| Foundry VTT | 13.351 or later | 14.368 or later | 14.367 or later |
| dnd5e | 5.3.3 | 5.3.3 | 6.1.x |
| [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 13.0.74 or later | 14.0.21 or later | 14.7.2 or later |
| [DAE](https://foundryvtt.com/packages/dae) | 13.0.31 or later | 14.0.19 or later | 14.6.11 or later |
| [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later | 1.1.0 or later | 1.1.0 or later |
| [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later | 1.12 or later | 1.12 or later |

Tested with Foundry 13.351, dnd5e 5.3.3 and Midi-QOL 13.0.74; Foundry 14.371, dnd5e 5.3.3 and Midi-QOL 14.0.21; Foundry 14.371, dnd5e 6.1.2 and Midi-QOL 14.7.4.

## The version check

When the world loads, Minion! checks the versions of Foundry, dnd5e, Midi-QOL, DAE, socketlib and libWrapper.

- **Something doesn't match, or a module is missing or off:** Minion! stays enabled but does nothing, and a window shows the GM which line to fix. It comes back at every load until everything matches. Bands, rules and settings are kept.
- **A newer version nobody has tried yet:** Minion! works, and tells the GM once.

**Configure Settings → Minion! → Versions** shows the check at any time.

## Works with

| Module | What it adds |
|---|---|
| *Flee, Mortals!* (MCDM module) | Its minions are recognized with no setup. |
| Combat Stats | From 4.4.0, minion kills get their own count. Older versions get the overkill kills from Minion!. See [Combat Stats](combat-stats.md). |
| Dynamic Token Ring (built into Foundry) | Band colors show on the token ring. Without it, Minion! draws a circle. |

## Doesn't work with

| Module | What happens |
|---|---|
| Squad Combat Initiative | It manages the same groups as shared turns and bands. Turn it off before you use bands. While both are active, Minion! keeps its groups off and warns the GM. The Minion trait and overkill still work. |

## Not supported

- Overkill or the Minion trait without Midi-QOL.
- dnd5e 5.4, 6.0, and 6.2 or later. Minion! will follow new versions once they, and the modules it depends on, are out and tested.
- Scenes measured in meters haven't been tested.

## After you update another module

Minion! reads internal values of Midi-QOL and dnd5e, and of Combat Stats before 4.4.0. A new version can change them. After updating any of them, run a short test fight before the session. See [Updating](../getting-started/updating.md#before-a-session).
