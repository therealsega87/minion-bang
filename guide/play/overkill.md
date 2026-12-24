---
description: How overkill works in Minion! - when it happens, how many minions fall, who can be reached and who chooses.
---

# Overkill

When a character hits a minion harder than needed, the damage left over takes down more minions of the same kind.

<figure class="film">
<video src="../../assets/video/overkill.mp4" poster="../../assets/images/overkill-poster.webp" width="1280" height="490" muted loop playsinline preload="metadata" aria-label="Randal hits a goblin for 33 damage. The overkill window opens, the player swaps one goblin for another, and four more goblins fall."></video>
</figure>

## How many fall

One more for each time the damage left over covers the hit points of a minion, rounded up. Try your numbers:

<form class="tally" onsubmit="return false">
<div class="tally-fields">
<label>Damage<input type="number" name="damage" min="0" max="999" value="33" inputmode="numeric"></label>
<label>Hit points of a minion<input type="number" name="hp" min="1" max="999" value="7" inputmode="numeric"></label>
<label>Others in range<input type="number" name="near" min="0" max="40" value="6" inputmode="numeric"></label>
</div>
<p class="tally-result" aria-live="polite">The minion you hit falls, and 4 more.</p>
<p class="tally-sum">33 − 7 = 26 left over. 26 ÷ 7, rounded up, is 4.</p>
<div class="tally-row" aria-hidden="true"></div>
</form>

The resistances of the other minions don't reduce the damage left over.

## When it happens

All of these must be true:

- the attacker is a **player character** with a token on the scene;
- it's a **weapon attack**, melee or ranged;
- the damage, after resistances, is higher than the maximum hit points of the minion;
- another minion of the same kind is in range;
- the GM is looking at the same scene.

Monsters never cause overkill. Spell attacks can, if you [change the rules](../setup/minion-rules.md).

## Who is in range

- **Melee:** the minions within the reach of the weapon, measured from the attacker. Walls don't count.
- **Ranged:** the minions on a line one square wide, from the attacker through the minion you hit, as long as the short range of the weapon.

Minions already down, hidden, invisible or ethereal are never offered, and neither are the other targets of the same attack.

## Choosing who falls

The player who rolled the attack chooses. If the GM rolled it for a character, its player chooses. With no player connected, the GM does.

- The nearest to the minion you hit come first and are already checked. The arrow points from the attacker, and the distance is from the minion you hit.
- On the map, red marks those who fall. A dark letter marks those who could. Only the person choosing sees the marks.
- You can't check more than the damage allows: check one more, and the oldest choice is removed.
- **Drop** takes them down. **Nobody else falls**, or closing the window, leaves them standing. The chat says how it ended.

While a player chooses, the GM can wait, click **Decide for them**, or stop it with **Nobody else falls** or by closing the window. After **Decide for them**, the X doesn't close the GM's window while the player's one is open: choose who falls, or click **Nobody else falls**.

If another attack takes down a minion you had chosen, and others are in range, Minion! asks again.

<figure markdown="span">
  ![The small window of the GM: waiting for Anna to choose who else falls to the hit of Randal](../assets/images/gm-waiting.webp){ width="420" height="160" loading=lazy }
</figure>

## Opportunity attacks

They give no overkill. Minion! can't always tell, so outside the attacker's turn the window says: *"It isn't Randal's turn. If this is an opportunity attack, there is no overkill."* If it is one, click **Nobody else falls**.

## Undo

The undo button on Midi-QOL's damage card undoes the whole attack: the minion you hit and those who fell with it stand up. The GM gets a note in the chat. A minion killed again by something else stays down.

If the window is still open when the attack is undone, it closes, and nobody else falls. The same happens when the minion you hit gets back on its feet in any other way, healing included.
