---
description: Fix the most common problems with Minion!, starting from what you see, and report a bug.
---

# Troubleshooting

First, everyone presses ++ctrl+f5++. After an update, a plain reload can keep the old files, and this causes more problems than all the others together. Then find what you see:

- [Minion! is inactive](#minion-is-inactive)
- [A minion doesn't fall](#a-minion-doesnt-fall)
- [The overkill window doesn't open](#the-overkill-window-doesnt-open)
- [Some minions are missing from the overkill](#some-minions-are-missing-from-the-overkill)
- [I can't find the bands](#i-cant-find-the-bands)
- [Minions don't join a band](#minions-dont-join-a-band)
- [A token doesn't move](#a-token-doesnt-move)
- [Players don't see the bands](#players-dont-see-the-bands)
- [Minion! asks who hit](#minion-asks-who-hit)
- [Group saving throws don't work](#group-saving-throws-dont-work)
- [Combat Stats counts wrong](#combat-stats-counts-wrong)

## Minion! is inactive

A version doesn't match. The window marks in red what to update or turn on. Midi-QOL and DAE have a separate release for each version of dnd5e: [check yours](../start/install.md#check-your-versions).

## A minion doesn't fall

Check these in order:

<div class="steps" markdown>

1. **Is it a minion?** Right-click the token: the goblin button must be orange. A token already on the scene doesn't follow later changes to its actor. See [Mark your minions](../start/mark-minions.md).
2. **Did it save?** After a successful saving throw, or with damage like *magic missile*, it falls only if the damage reaches its maximum hit points.
3. **Is it immune?** An immune minion stays up.
4. **Did you type the hit points?** Changes by hand don't follow the minion rules, unless you [ask for it](../play/damage-by-hand.md#change-what-it-does).
5. **Did someone change the rules?** Look at **Minion rules** in the settings, and turn on **Explain in the chat which rule decided**.

</div>

## The overkill window doesn't open

- The attacker must be a **player character**, with its token on the scene.
- It must be a **weapon attack**, unless you changed the [rules](../setup/minion-rules.md#overkill).
- The damage must be higher than the maximum hit points of the minion.
- Another minion **of the same kind** must be in range.
- The **GM must be looking at the scene** of the attack.

Damage added later by automations such as CPR or GPS doesn't count.

## Some minions are missing from the overkill

They may be out of reach, off the line of a ranged attack, hidden, invisible, already down, or targets of the same attack. A goblin you built or renamed isn't the [same kind](../start/mark-minions.md#same-kind-of-minion) as one from a compendium.

## I can't find the bands

Only the GM sees them. Look at the top of the combat tracker:

- **With the bands off**, the offer appears while you prepare a combat with at least two minions. If you clicked **No** or **Don't ask again**, turn on **Bands and shared turns** in the settings.
- **With the bands on**, the button appears when there are minions not yet in the combat. If they are all in, look for the small icon with three goblins.
- **With Squad Combat Initiative on**, Minion! leaves the bands to it. Turn it off to use those of Minion!.

## Minions don't join a band

- Every minion needs a **challenge rating**.
- By itself, Minion! makes bands only until someone rolls initiative. After that, click **Add minions to the bands**.
- A band holds minions of the [same kind](../start/mark-minions.md#same-kind-of-minion).

## A token doesn't move

The bands window is open. Tokens stay in place so that you can drag them onto a band. Close it.

## Players don't see the bands

That's on purpose: they find out by playing. They see the plain groups of dnd5e.

## Minion! asks who hit

The attack didn't have the minion as a target. Target it before you attack, or [change what Minion! does](../play/damage-by-hand.md#change-what-it-does).

## Group saving throws don't work

They need a combat, the bands on, and **Auto check Saves** on in Midi-QOL's workflow settings. Minions in different situations always roll on their own.

## Combat Stats counts wrong

Reload with ++f5++ after you change its mode or **Track Minion! kills**. See [Combat Stats](compatibility.md#combat-stats).

## Report a bug

<div class="steps" markdown>

1. In the settings of Minion!, turn on **Detailed logs**.
2. Make the problem happen again.
3. Open **Check Minion!** and click **Save Report**.
4. Open an [issue on GitHub](https://github.com/therealsega87/minion-bang/issues) with the report. Say what you did, what you expected and what happened.
5. Turn **Detailed logs** off.

</div>

<figure markdown="span">
  ![Check Minion!: all the versions are fine and the rules pass the test](../assets/images/check.webp){ width="560" height="437" loading=lazy }
</figure>

You can also write to me on [Discord](https://discord.com/users/688483231531532323): **therealsega87**.
