export function swipeStep(dx: number, dy: number, width: number, elapsed: number) {
  const horizontal = Math.abs(dx) > Math.abs(dy) * 1.3;
  const distance = Math.abs(dx) >= Math.max(50, Math.min(110, width * .2));
  const flick = Math.abs(dx) >= 35 && Math.abs(dx) / Math.max(1, elapsed) >= .5;
  if (!horizontal || (!distance && !flick)) return 0;
  return dx < 0 ? 1 : -1;
}
export function swipeDestination(index: number, count: number, dx: number, dy: number, width: number, elapsed: number) {
  return Math.max(0, Math.min(count - 1, index + swipeStep(dx, dy, width, elapsed)));
}
export function loopIndex(cursor: number, count: number) {
  return count ? ((cursor % count) + count) % count : 0;
}
export function barPosition(x: number, left: number, width: number, count: number) {
  return Math.max(0, Math.min(count - 1, (x - left) / (width / count) - .5));
}
