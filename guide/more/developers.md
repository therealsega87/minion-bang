---
description: The minionKill hook, the API and the flags of Minion!, for modules and macros.
---

# For developers

Minion! calls a hook for every minion that dies, and tells minions apart from other creatures. Both work from macros too.

```js
Hooks.on("minion-bang.minionKill", event => { /* ... */ });

const api = game.modules.get("minion-bang").api;
api.isMinion(actor);   // true or false
```

## The minionKill hook

Called **once for each minion** whose hit points go from above 0 to 0, after they are saved. An attack that drops its target and three more by overkill makes four calls.

- It runs only on the client of the **active GM**.
- It never repeats a death. A minion revived and killed again gets a new `eventId`.
- It isn't called when the minion was already at 0, when someone sets the Dead status by hand, when a token is deleted, or when the world reloads.

### The event

Every field is always there. What Minion! doesn't know is `null`.

```js
{
  schemaVersion: 1,
  eventId: "…",        // this death; also saved in flags.minion-bang.deathId
  workflowId: "…",     // uuid of the attack's chat card; null if unknown
  combatId: "…",       // null outside combat
  sceneId: "…",
  round: 2,            // null outside combat
  turn: 0,             // Foundry's turn index, can be 0; null outside combat
  attacker: {          // null if unknown
    actorId: "…", actorUuid: "…", tokenUuid: "…", name: "Randal"
  },
  victim: {
    actorId: "…", actorUuid: "…", tokenUuid: "…", name: "Goblin",
    cr: 0.125,         // null if the actor has none
    minionsPerStandard: 5   // the proposed band size for that CR
  },
  itemUuid: "…",       // the weapon or spell; null if unknown
  cause: "direct"      // "direct", "overkill" or "other"
}
```

| Field | Notes |
|---|---|
| `schemaVersion` | The version of this format, also in `api.minionKillSchemaVersion`. Check it before you read the event. |
| `eventId` | Unique for each death, and saved on the minion in `flags.minion-bang.deathId`. |
| `workflowId` | The same for every victim of one attack. |
| `combatId`, `round`, `turn` | `null` when no combat has started. |
| `victim.minionsPerStandard` | From the [table of the proposed sizes](../setup/settings.md#proposed-size), with the changes of the GM. |

### The cause

| `cause` | Meaning | `attacker` |
|---|---|---|
| `direct` | Hit by an attack, a spell or an effect | Present when Midi-QOL reports it |
| `overkill` | Fell to the overkill of another minion | The character who made it |
| `other` | Hit points typed by hand, or damage Midi-QOL doesn't know | `null` |

### Example

```js
const kills = new Map();

Hooks.on("minion-bang.minionKill", event => {
  if (!event.attacker) return;
  const total = (kills.get(event.attacker.name) ?? 0) + 1;
  kills.set(event.attacker.name, total);
  console.log(`${event.attacker.name}: ${total} minion kills (${event.cause})`);
});
```

If you save the kills, save each `eventId` too, and skip those you already have.

## The API

The first three members are on every client from the `init` hook. `openBandsWindow` arrives at `ready`, for the GM only.

| Member | What it does |
|---|---|
| `api.active` | `false` when the [version check](../help/compatibility.md#the-version-check) keeps Minion! inactive |
| `api.isMinion(actor)` | `true` for the minions of *Flee, Mortals!* and for those marked in Minion! |
| `api.minionKillSchemaVersion` | The version of the event, now `1` |
| `api.openBandsWindow()` | Opens the bands window, when the bands are on |

## Flags

### Mark a minion

```js
await actor.setFlag("dnd5e", "minionBangMinion", true);
```

This name won't change.

### Who killed a minion

```js
actor.getFlag("minion-bang", "killedBy");
// { attackerTokenUuid, attackerName, combatId, round, turn }
```

`combatId`, `round` and `turn` are `null` outside combat.

### Bands

A band is a combatant group of Foundry. Its data is in the `minion-bang` scope.

| Flag | On | Content |
|---|---|---|
| `color` | group | `#rrggbb` |
| `captain` | group | The id of the captain's token |
| `mode` | group | `captain`, `average`, `highest`, `lowest` or `median`. Missing: the setting of the world |
| `lockedInitiative` | group | The initiative the band keeps: the captain's roll, or the number typed by the GM |
| `typedInitiative` | group | `true` when the GM typed the initiative |
| `byHand` | group | `true` when the GM chose the size |
| `alone` | combatant | `true` for a minion left alone in the bands window |
| `hits` | actor | The attacks that have hit the minion, when it needs more than one |

The number of a band is at the end of the name of its group: `Goblin Minion band 2`.

## If you count kills

- Read the hook. The minions of an overkill fall outside the damage Midi-QOL reports, so a module that reads only Midi-QOL misses them.
- A minion that dies is also a creature that dropped to 0. Skip those with `api.isMinion(actor)` in your ordinary count.
- Minion! passes the overkill kills to old versions of Combat Stats. A tracker that lives in `game.combatStats` and reads the hook stops that with `game.combatStats.minionKillSchemaVersion = 1`.
