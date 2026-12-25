/** A box on the plot, in pixels. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Whether two boxes overlap, with optional horizontal and vertical clearance. */
export function boxesOverlap(a: Box, b: Box, padX = 0, padY = 0): boolean {
  return a.left < b.right + padX && b.left < a.right + padX && a.top < b.bottom + padY && b.top < a.bottom + padY;
}

/** Whether a line segment crosses a padded box (for keeping a label off lines without blocking the open space around them). */
export function segmentHitsBox(x0: number, y0: number, x1: number, y1: number, box: Box, padX = 2, padY = 3): boolean {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const left = box.left - padX;
  const right = box.right + padX;
  if (maxX < left || minX > right) return false;
  const dx = x1 - x0;
  let segMinY: number;
  let segMaxY: number;
  if (Math.abs(dx) < 1e-6) {
    segMinY = Math.min(y0, y1);
    segMaxY = Math.max(y0, y1);
  } else {
    const t0 = Math.max(0, Math.min(1, (left - x0) / dx));
    const t1 = Math.max(0, Math.min(1, (right - x0) / dx));
    const ya = y0 + (y1 - y0) * t0;
    const yb = y0 + (y1 - y0) * t1;
    segMinY = Math.min(ya, yb);
    segMaxY = Math.max(ya, yb);
  }
  return segMaxY >= box.top - padY && segMinY <= box.bottom + padY;
}
