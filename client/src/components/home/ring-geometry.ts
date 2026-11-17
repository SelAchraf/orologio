/**
 * Geometry of the home Collections ring (D-028), shared by the animation and the radius solver
 * so the gap the solver guarantees is the gap that is drawn.
 */

export const TAU = Math.PI * 2;
/** CSS perspective of the ring, in px. */
export const PERSPECTIVE = 1600;
/** Side cards turn towards the viewer by at most this much (degrees). */
export const SIDE_TURN = 46;
/**
 * Neighbouring cards keep the gap within this arc either side of the front (60°): the front card
 * and its neighbours. Further round, cards turn edge-on and are dimmed and blurred as background;
 * keeping a gap there too would need a ring many screens wide.
 */
export const FRONT_ARC = Math.PI / 3;

/** Angle wrapped into (-π, π]. */
export function wrap(a: number) {
  const r = (((a + Math.PI) % TAU) + TAU) % TAU;
  return r - Math.PI;
}

/** Placement of a card at ring angle `a` (0 = front). `dir` is -1 in Arabic, mirroring the ring. */
export function place(a: number, radius: number, dir = 1) {
  const depth = (Math.cos(a) + 1) / 2; // 1 at the front, 0 at the back
  return {
    depth,
    x: Math.sin(a) * radius * dir,
    z: (Math.cos(a) - 1) * radius,
    turn: Math.sin(a) * SIDE_TURN * dir,
    scale: 0.62 + 0.38 * depth ** 1.4,
  };
}

/** Left and right screen x (px from the ring centre) of a card of `width` at angle `a`, after perspective. */
function screenEdges(a: number, radius: number, width: number): [number, number] {
  const { x, z, turn, scale } = place(a, radius);
  const t = (turn * Math.PI) / 180;
  let left = Infinity;
  let right = -Infinity;
  for (const u of [(-width / 2) * scale, (width / 2) * scale]) {
    const px = x + u * Math.cos(t);
    const pz = z - u * Math.sin(t);
    const screen = (px * PERSPECTIVE) / (PERSPECTIVE - pz);
    left = Math.min(left, screen);
    right = Math.max(right, screen);
  }
  return [left, right];
}

const PHASES = 48;

/** Smallest on-screen space between neighbouring cards in the front arc, over a whole step of the turn. */
export function smallestGap(count: number, radius: number, width: number) {
  const step = TAU / count;
  let worst = Infinity;
  for (let k = 0; k < PHASES; k++) {
    const phase = (k / PHASES) * step;
    const angles = Array.from({ length: count }, (_, i) => wrap(i * step - phase))
      .filter((a) => Math.abs(a) <= FRONT_ARC)
      .sort((p, q) => p - q);
    for (let i = 0; i + 1 < angles.length; i++) {
      const gap =
        screenEdges(angles[i + 1]!, radius, width)[0] - screenEdges(angles[i]!, radius, width)[1];
      worst = Math.min(worst, gap);
    }
  }
  return worst;
}

/** Smallest ring radius at which neighbouring cards in the front arc never come closer than `gap`. */
export function ringRadius(count: number, width: number, gap: number) {
  let low = width / 2;
  let high = width * 8;
  if (smallestGap(count, high, width) < gap) return high;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (smallestGap(count, mid, width) >= gap) high = mid;
    else low = mid;
  }
  return high;
}
