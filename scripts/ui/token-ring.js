const BADGE_FILL = 0x0b0a13;
const BADGE_TEXT = 0xf3f7f7;

function createText(text, style) {
  const PreciseText = globalThis.foundry?.canvas?.containers?.PreciseText;
  if (PreciseText) return new PreciseText(text, style);
  return new PIXI.Text(text, style);
}

// A ring around a token. With a label, a small round badge with the label sits at the bottom right of the
// token, where it does not cover the neighbouring tokens.
export function drawTokenRing(token, color, { width, alpha }, label = null) {
  const graphics = new PIXI.Graphics();
  const radius = Math.max(token.w, token.h) / 2 + 6;
  graphics.lineStyle(width, color, alpha);
  graphics.drawCircle(token.w / 2, token.h / 2, radius);
  if (label !== null && label !== undefined && typeof graphics.beginFill === "function") {
    const size = Math.max(18, Math.round(Math.min(token.w, token.h) * 0.3));
    const x = token.w - size / 2;
    const y = token.h - size / 2;
    graphics.lineStyle(2, BADGE_FILL, 1);
    graphics.beginFill(color, 1);
    graphics.drawCircle(x, y, size / 2);
    graphics.endFill();
    try {
      const text = createText(String(label), {
        fontFamily: "Signika",
        fontSize: Math.round(size * 0.62),
        fontWeight: "bold",
        fill: BADGE_FILL,
        stroke: BADGE_TEXT,
        strokeThickness: 0
      });
      text.anchor?.set?.(0.5, 0.5);
      text.position?.set?.(x, y);
      graphics.addChild(text);
    } catch {
      // Without text support the badge stays as a coloured dot.
    }
  }
  token.addChild(graphics);
  return graphics;
}
