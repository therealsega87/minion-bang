---
description: Who rolls initiative for a band, how the turn moves through it, and how its minions can share a saving throw.
---

# Band initiative, turns and saves

A band rolls once, acts once and, if you want, saves once.

## Initiative

The **captain** rolls for the whole band. It's the minion with the small captain icon in the window and in the tracker, the first one unless you choose another. If it falls, the next one standing takes over and the initiative stays.

You can change how bands roll in the settings, under **Initiative**, or for a single band with its gear:

| Choice | The band's initiative |
|---|---|
| **The captain rolls** (default) | The captain's roll |
| **Average of the members** | Everyone rolls: the average, rounded up |
| **Highest roll** | Everyone rolls: the best |
| **Lowest roll** | Everyone rolls: the worst |
| **Median of the members** | Everyone rolls: the middle one, rounded up |

When everyone rolls, the GM also gets a card with the sum.

To roll again for one band, right-click its row and choose **Roll the initiative again**.

You can also type a number in the initiative field of any member: the whole band takes it, and later rolls don't change it. It stays until you roll again from the menu, reset the initiative, or empty the field.

## Turns

When the GM passes the turn, Minion! moves it through every minion of the band, so effects that start or end on a turn work for each of them. Then the turn stops on the next creature.

**Previous turn** goes back to the first minion of the band, without the effects at the start and end of the turns.

A band that is all down turns grey. Foundry skips its turn only if you turned on **Skip Defeated** in the options of the combat tracker.

## One saving throw for many

A fireball on eight goblins means eight saving throws. With **Group saving throws** in the settings, a band can share them:

| Choice | What happens |
|---|---|
| **Every minion rolls** (default) | Eight goblins, eight rolls |
| **One roll for up to 5 minions** | The optional rule of *Flee, Mortals!*: eight goblins, two rolls |
| **One roll for the whole band** | Everyone saves or everyone fails |

It works in combat, for minions of the same band and [kind](../start/mark-minions.md#same-kind-of-minion) hit by the same effect. A minion in another situation rolls on its own: advantage, cover, a bonus.

Saving throws repeated at the end of a turn stay separate.

!!! note "Midi-QOL must check the saves"
    Turn on **Auto check Saves** in Midi-QOL's workflow settings. If it's off, Minion! tells you.
