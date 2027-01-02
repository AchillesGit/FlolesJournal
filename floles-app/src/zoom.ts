/** Keep gestures on the app UI from scaling the whole page. */
export function installAppZoomGuard() {
  const blockGesture = (event: Event) => { if (event.cancelable) event.preventDefault(); };
  const blockPinch = (event: TouchEvent) => { if (event.touches.length > 1) blockGesture(event); };
  const blockTrackpad = (event: WheelEvent) => { if (event.ctrlKey) blockGesture(event); };
  const options = { passive: false };
  document.addEventListener('gesturestart', blockGesture, options);
  document.addEventListener('gesturechange', blockGesture, options);
  document.addEventListener('touchmove', blockPinch, options);
  document.addEventListener('wheel', blockTrackpad, options);
  return () => {
    document.removeEventListener('gesturestart', blockGesture);
    document.removeEventListener('gesturechange', blockGesture);
    document.removeEventListener('touchmove', blockPinch);
    document.removeEventListener('wheel', blockTrackpad);
  };
}
