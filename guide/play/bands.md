---
description: Split minions into bands that share a turn, arrange them on the map and follow them in the combat tracker.
---

# Bands

A band is a group of minions of the same kind that share one initiative and act in one turn. Thirty goblins take six places in the tracker instead of thirty.

<figure class="film">
<video src="../../assets/video/bands.mp4" poster="../../assets/images/bands-poster.webp" width="1280" height="506" muted loop playsinline preload="metadata" aria-label="Eleven goblins are split into two bands. A goblin is dragged from the map into the first band, then the bands join the combat tracker."></video>
</figure>

## Turn them on

Bands are optional. While you prepare a combat with at least two minions, the combat tracker offers them:

<figure markdown="span">
  ![The invitation in the combat tracker: 11 minions in this scene. Split them into bands?](../assets/images/tracker-invite.webp){ width="300" height="175" loading=lazy }
</figure>

**Yes** turns the bands on for the whole world and opens the window. **No** hides the offer in this scene. You can also turn on **Bands and shared turns** in the [settings](../setup/settings.md).

## Make the bands

<div class="steps" markdown>

1. Place the minions. To use only some of them, select their tokens.
2. In the combat tracker, click **Split into bands**.
3. Check the proposal. Minions that stand together are in the same band.
4. Click **Add to the combat**. If there is no combat, Minion! creates it.
5. Roll initiative as usual.

</div>

<figure markdown="span">
  ![The bands window beside the map, with two bands of goblins and one goblin alone](../assets/images/bands-window.webp){ width="1202" height="570" loading=lazy }
  <figcaption>The number and the colour are the same in the window, on the tokens and in the tracker.</figcaption>
</figure>

**In a hurry?** With the bands on, add the minions to a combat before anyone rolls initiative. Minion! makes the bands by itself.

## Change the proposal

| To do this | Do this |
|---|---|
| Move a minion | Drag its portrait, or its token on the map, onto a minion of another band: they swap |
| Move several | Select them, then press the number of the band, or ++0++ for **Alone** |
| Choose the captain | Select one portrait and click **Make captain** |
| Rename, recolour or change how a band rolls | Click the gear of the band |
| Start again | Click the round arrow |

While the window is open, tokens don't move on the map. Press ++esc++ to clear the selection.

### Bands of the size you want

Minion! proposes up to 5, 8 or 10 minions in a band, by challenge rating. With the setting **Band size** you can choose:

- **As proposed**: minions swap places, the sizes stay.
- **Free, up to the proposed size**: smaller bands, and an **Add band** button.
- **Free, no limit**: any size.

!!! warning "Big bands hit hard"
    Many minions acting in the same turn can make a fight deadly. The numbers proposed are how many minions *Flee, Mortals!* counts as one ordinary monster when you build an encounter. The book doesn't set a maximum.

### Where the window opens

The first button in the title bar moves the window: right, bottom, left or top. The second makes it small, with only the numbers, to work on the map.

<div class="shots" markdown>
<figure markdown="span">
  ![The bands window along the bottom of the map](../assets/images/bands-horizontal.webp){ width="1150" height="691" loading=lazy }
  <figcaption>At the bottom</figcaption>
</figure>
<figure markdown="span">
  ![The small bands window with only numbers and counts](../assets/images/bands-mini.webp){ width="1172" height="620" loading=lazy }
  <figcaption>Small</figcaption>
</figure>
</div>

## Follow them in the fight

<figure markdown="span">
  ![Two bands in the combat tracker. Two goblins of band 2 are down: three dots out of five are lit](../assets/images/tracker.webp){ width="1085" height="560" loading=lazy }
  <figcaption>Two goblins of band 2 are down. They turn grey on the map, and the row says 3/5.</figcaption>
</figure>

- Move the mouse over a row: its minions light up on the map.
- Click the number of a band to bring its minions into view.
- Right-click a row to change the bands or roll its initiative again.

**Only the GM sees the bands.** Players see the plain groups of dnd5e, with no colour, number or count.

## Bring in more minions

When new minions reach the scene, the button becomes **Add minions to the bands**. It works in the middle of a fight too.

The same window lists the bands **already in the combat**. You can change their colour at any time, their captain and initiative only until they roll.

## Marks on the tokens

Choose how the bands look on your map in the settings, under **Mark on the tokens**:

<div class="shots" markdown>
<figure markdown="span">
  ![A goblin on an orange base with the number 2](../assets/images/mark-base.webp){ width="220" height="220" loading=lazy }
  <figcaption>Base</figcaption>
</figure>
<figure markdown="span">
  ![A goblin inside an orange ring with the number 2](../assets/images/mark-border.webp){ width="220" height="220" loading=lazy }
  <figcaption>Border</figcaption>
</figure>
<figure markdown="span">
  ![A goblin on an orange square with the number 2](../assets/images/mark-square.webp){ width="220" height="220" loading=lazy }
  <figcaption>Coloured square</figcaption>
</figure>
<figure markdown="span">
  ![A goblin above an orange arc with the number 2](../assets/images/mark-arc.webp){ width="220" height="220" loading=lazy }
  <figcaption>Arc</figcaption>
</figure>
</div>

With darkvision, Foundry takes the colour away from what is under the tokens. The base then becomes a ring over the token, so you still see it.
