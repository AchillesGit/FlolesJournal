import { expect, test } from 'vitest';
import { swipeDestination, barPosition, loopIndex } from '../src/swipe';
test('horizontal swipes and short flicks move to exactly one adjacent section', () => {
 expect(swipeDestination(0,3,-90,8,390,400)).toBe(1);
 expect(swipeDestination(1,3,100,10,390,400)).toBe(0);
 expect(swipeDestination(0,3,-38,3,390,65)).toBe(1);
 expect(swipeDestination(0,3,-1000,3,390,500)).toBe(1);
});
test('short, vertical and boundary gestures stay on the current section', () => {
 expect(swipeDestination(0,3,-20,1,390,50)).toBe(0);
 expect(swipeDestination(1,3,-90,150,390,100)).toBe(1);
 expect(swipeDestination(1,3,-40,2,390,600)).toBe(1);
 expect(swipeDestination(0,3,120,0,390,100)).toBe(0);
 expect(swipeDestination(2,3,-120,0,390,100)).toBe(2);
});
test('bar scrubbing follows the finger and clamps at both ends', () => {
 expect(barPosition(-40,0,390,3)).toBe(0);
 expect(barPosition(195,0,390,3)).toBe(1);
 expect(barPosition(260,0,390,3)).toBe(1.5);
 expect(barPosition(600,0,390,3)).toBe(2);
 expect(barPosition(295,100,390,3)).toBe(1);
});
test('gallery cursors wrap in either direction, including one or two photos', () => {
  expect(loopIndex(-1, 3)).toBe(2);
  expect(loopIndex(3, 3)).toBe(0);
  expect(loopIndex(-7, 3)).toBe(2);
  expect(loopIndex(-1, 2)).toBe(1);
  expect(loopIndex(2, 1)).toBe(0);
  expect(loopIndex(0, 0)).toBe(0);
});
