---
description: What Minion! does when the GM applies damage from the chat, and what it asks when nobody targeted the minion.
---

# Damage applied by hand

The minion rules work even if Midi-QOL doesn't apply the damage for you. Use the damage tray of the chat card, or **Apply damage** in the right-click menu of the message.

## The minion was a target

Minion! already knows who hit. The minion falls and the overkill starts, with no question.

## Nobody targeted it

During a combat, Minion! asks the GM who hit:

<figure markdown="span">
  ![The Who hit window, with the attacker, the damage and the kind of hit](../assets/images/who-hit.webp){ width="460" height="270" loading=lazy }
</figure>

<div class="steps" markdown>

1. **Who hit**: the attacker of the card, or the character whose turn it is, is already chosen. With nobody, there is no overkill.
2. For each minion, check the damage and the kind of hit.
3. Click **Apply the minion rules**. **Leave the damage as it was** gives ordinary damage.

</div>

Minion! doesn't ask when the card has no attack and no saving throw, like *magic missile*.

**To avoid the question**, target the minions before you attack.

## Change what it does

In the settings, click **Change** next to **Damage without an attack**.

| Option | Default |
|---|---|
| **Damage applied from a chat card** | On |
| **Hit points edited by hand (sheet, token bar)** | Off |
| **What Minion! does** | Asks the GM. It can also decide from the card, or do nothing |
| **When** | Only in combat |
| **If the GM closes the window** | The damage stays as it was |
| **Hit preselected when the card doesn't say** | Weapon attack |
