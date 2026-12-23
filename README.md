<p align="center">
  <a href="https://github.com/therealsega87/minion-bang/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/therealsega87/minion-bang/total?style=flat-square&label=downloads"></a>
  <a href="https://github.com/therealsega87/minion-bang/releases/latest"><img alt="Downloads of the latest version" src="https://img.shields.io/github/downloads/therealsega87/minion-bang/latest/module.zip?style=flat-square&label=latest%20version"></a>
  <a href="https://forge-vtt.com/bazaar"><img alt="Forge installs" src="https://img.shields.io/badge/dynamic/json?label=Forge%20installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fminion-bang&style=flat-square&colorB=4aa94a"></a>
  <a href="https://github.com/therealsega87/minion-bang/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/therealsega87/minion-bang?style=flat-square&label=release"></a>
  <img alt="Foundry VTT 13 and 14" src="https://img.shields.io/badge/Foundry%20VTT-13%20%7C%2014-orange?style=flat-square">
  <img alt="D&D 5e" src="https://img.shields.io/badge/D%26D-5e-red?style=flat-square">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square"></a>
  <br>
  <a href="https://therealsega87.github.io/minion-bang/"><img alt="Read the guide" src="https://img.shields.io/badge/guide-read%20the%20docs-ff7043?style=flat-square&logo=materialformkdocs&logoColor=white"></a>
  <a href="https://ko-fi.com/therealsega"><img alt="Support me on Ko-fi" src="https://img.shields.io/badge/Ko--fi-support%20me-FF5E5B?style=flat-square&logo=ko-fi&logoColor=white"></a>
  <a href="https://discord.com/users/688483231531532323"><img alt="Discord: therealsega87" src="https://img.shields.io/badge/Discord-therealsega87-5865F2?style=flat-square&logo=discord&logoColor=white"></a>
</p>

# 💀 Minion!

**Minions should die like minions.** Minion! drops them on the first hit, lets a big swing carry on through the crowd, and turns a horde of thirty goblins into a handful of turns.

It brings the minion rules of MCDM's *Flee, Mortals!* to D&D 5e on Foundry VTT. It runs on top of Midi-QOL, so your players attack the way they always do.

<p align="center">
  <img alt="Randal hits a goblin for 33 damage. The overkill window opens, the player swaps one goblin for another and four more fall." src="media/overkill.webp" width="100%">
</p>

📖 **[Read the guide](https://therealsega87.github.io/minion-bang/)** · 📦 **[Install](#-installation)** · 🆕 **[What changed in 2.0](CHANGELOG.md)**

> [!NOTE]
> **Coming from 1.8? There is nothing to redo.** 2.0 runs on the same versions of Foundry, dnd5e and Midi-QOL, and keeps your bands, rules and settings.

## ⚔️ One hit, one minion

- **A hit or a failed saving throw drops a minion**, however little damage it takes. Any other damage kills it only if it reaches the minion's hit point maximum.
- **The damage left over takes down more.** Randal deals 33 damage to a goblin with 7 hit points: the goblin dies, and the other 26 are enough for four more within his reach.
- **The player chooses who falls.** The nearest are already checked. Every minion in range has a letter, the same in the window and on the map, with its direction and distance.
- **Reach counts.** A melee attack goes as far as the weapon does. A ranged one carries on along a line, up to the weapon's short range.
- **The GM is never stuck.** While a player decides, wait, decide for them or stop it there. Undo the attack from Midi-QOL's damage card, and every minion it took down stands up again.

## 👥 A horde in a few turns

<p align="center">
  <img alt="Eleven goblins are split into two bands. A goblin is dragged from the map into the first band, then the bands join the combat tracker." src="media/bands.webp" width="100%">
</p>

Minions of the same kind can share one initiative and one turn. Bands are optional, and off until you turn them on.

- **Minion! proposes them.** Click **Split into bands** in the combat tracker: minions that stand together go in the same band, of up to 5, 8 or 10 by challenge rating.
- **Arrange them on the map.** Drag a token onto a band, or select it and press the band's number. Select a portrait to make it the captain.
- **See who is still standing.** The tracker shows a dot for each minion, and lights up the band on the map when you move over its row.
- **Only the GM sees the bands.** Your players find out who acts together by playing.
- **Make them as big as you like.** Keep the proposed sizes, or choose your own.
- **One saving throw for many**, if you want: up to five minions of a band, or the whole band.

Choose how the tokens of a band are marked:

| Base | Border | Square | Arc |
|:---:|:---:|:---:|:---:|
| <img alt="Two goblins on orange bases with the number 2" src="media/mark-base.webp" width="190"> | <img alt="Two goblins inside orange rings with the number 2" src="media/mark-border.webp" width="190"> | <img alt="Two goblins on orange squares with the number 2" src="media/mark-square.webp" width="190"> | <img alt="Two goblins above orange arcs with the number 2" src="media/mark-arc.webp" width="190"> |

## 🎛️ Your table, your rules

<img align="right" alt="The Minion rules window, with the choices for when a minion falls" src="media/rules.webp" width="340">

*Flee, Mortals!* is the default. The **Minion rules** window has two more profiles, and every rule can be changed on its own.

- Make minions take two hits. The token shows how many it has taken.
- Let spell attacks cause overkill, or keep the overkill inside the band.
- Let Minion! pick the targets, or have the GM choose.

**Forgot to target?** Apply the damage from the chat card: during a combat Minion! asks the GM who hit, then goes on as usual.

**It looks like Foundry.** The windows are made with Foundry's own parts, in the light and the dark theme, and follow the modules that restyle them.

<br clear="right">

## 📦 Installation

In Foundry, open **Add-on Modules**, click **Install Module** and search for **Minion!**, or paste this manifest URL:

```
https://github.com/therealsega87/minion-bang/releases/latest/download/module.json
```

After every update, everyone at the table reloads with **Ctrl+F5**. A plain reload can keep the old files in the browser cache.

## 🚀 Your first minion

1. Turn on **Minion!**, **Midi-QOL**, **socketlib** and **libWrapper** in your world.
2. Mark your minions: check **Minion** in the actor sheet's **Special Traits**, or use the Minion button in the menu of the selected tokens. Minions from the *Flee, Mortals!* module work right away.
3. Hit one hard with a weapon attack, next to a few others.
4. For the bands, prepare a combat and answer **Yes** in the combat tracker.

The [first fight walkthrough](https://therealsega87.github.io/minion-bang/start/first-fight/) takes ten minutes.

## 🧩 Requirements

| | Foundry 13 | Foundry 14, dnd5e 5.3 | Foundry 14, dnd5e 6.1 |
|---|---|---|---|
| Foundry VTT | 13.351 or later | 14.368 or later | 14.367 or later |
| dnd5e | 5.3.3 | 5.3.3 | 6.1.x |
| [Midi-QOL](https://foundryvtt.com/packages/midi-qol) | 13.0.74 or later | 14.0.21 or later | 14.7.2 or later |
| [DAE](https://foundryvtt.com/packages/dae) | 13.0.31 or later | 14.0.19 or later | 14.6.11 or later |
| [socketlib](https://foundryvtt.com/packages/socketlib) | 1.1.0 or later | 1.1.0 or later | 1.1.0 or later |
| [libWrapper](https://foundryvtt.com/packages/lib-wrapper) | 1.12 or later | 1.12 or later | 1.12 or later |

If Foundry's package browser doesn't offer the right Midi-QOL or DAE, install it from the manifest link on its page. Back up your world before you move it to dnd5e 6: it can't be undone.

- **Minion! checks these versions when the world loads.** If one doesn't match, it stays inactive, changes nothing and tells the GM what to fix.
- **You don't need the *Flee, Mortals!* module.** If it's installed, Minion! recognizes its minions.
- **Squad Combat Initiative** manages the same groups as the bands: with both on, Minion! leaves the bands to it.

The guide lists the [known limitations](https://therealsega87.github.io/minion-bang/help/limitations/).

## 🤝 Better together: Combat Stats

[Combat Stats](https://foundryvtt.com/packages/combat-stats), by [Smantella](https://github.com/Smantella), remembers who carried every fight. Since version 4.4.0 it counts minion kills apart, so a goblin horde no longer inflates your numbers: the chat shows **2 (5)** for two ordinary kills and five minions. The [guide](https://therealsega87.github.io/minion-bang/help/compatibility/#combat-stats) explains how the two work together.

## 🛠️ For module developers

Minion! calls `minion-bang.minionKill` once for every minion that dies, with its attacker, its challenge rating and the cause. `game.modules.get("minion-bang").api.isMinion(actor)` tells minions apart from other creatures. The [developer pages](https://therealsega87.github.io/minion-bang/more/developers/) describe the event, the API and the flags.

## 🐛 Bugs and ideas

Turn on **Detailed logs**, make the problem happen again, then save a report with **Check Minion!** in the module settings. Open an [issue on GitHub](https://github.com/therealsega87/minion-bang/issues) with the report attached, or write to me on [Discord](https://discord.com/users/688483231531532323): **therealsega87**.

## ☕ Support

Minion! is free. If it saves you time at the table, you can [buy me a coffee on Ko-fi](https://ko-fi.com/therealsega).

## 📄 Credits and license

*Flee, Mortals!* is published by MCDM Productions. This module contains no content from the book: it automates the rules and works with minions you create or import yourself.

The previews use token art by [Forgotten Adventures](https://www.forgotten-adventures.net/) included with the dnd5e system.

Released under the [MIT License](LICENSE).
