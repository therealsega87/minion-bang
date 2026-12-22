# Damage applied by hand

Not every table lets Midi-QOL apply the damage. Minion! also follows the rules when the GM applies it from the chat, with the damage tray of the card or with **Apply damage** in the right-click menu of the message.

## The attack had its target

If the minion was a target of the attack, Minion! already knows who hit and how. The [Minion trait](minion-trait.md) and the [overkill](overkill.md) apply with no question.

## Nobody targeted the minion

During a combat, if the attack didn't target the minion, Minion! stops the damage and asks the GM **Who hit?** The window is already filled in from the card:

- **Who hit**: the attacker on the card, or the character whose turn it is.
- For each minion, the damage and the kind of hit: **Weapon attack**, **Spell attack**, **Failed saving throw**, **Successful saving throw** or **Other damage**.

**Apply the minion rules** goes on as if the attack had its target, overkill included. **Leave the damage as it was**, or closing the window, applies ordinary damage. Minions hit together share one window.

If the card has neither an attack nor a saving throw, as with *magic missile*, Minion! doesn't ask: it's other damage.

## Hit points edited by hand

Typing hit points on the sheet or on the token's bar changes nothing by default: the GM can always set the hit points they want. You can make Minion! ask here too.

## The options

**Configure Settings → Minion! → Damage without an attack**. GM only.

| Option | Default |
|---|---|
| **Damage applied from a chat card** | on |
| **Hit points edited by hand (sheet, token bar)** | off |
| **What Minion! does** | **Asks the GM**. It can also decide from the card without asking, or do nothing. |
| **When** | **Only in combat**, or always. |
| **If the GM closes the window** | **The damage stays as it was**, or it counts as "any other damage". |
| **Hit preselected when the card doesn't say** | Weapon attack |
