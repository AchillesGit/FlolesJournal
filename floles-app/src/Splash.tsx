import { useEffect, useRef, useState } from 'react';
import { DogIcon } from './dog-icon';
import { cachedOccasions } from './occasions';

const HOLD_MS = 1000, FADE_MS = 450, IMAGE_LIMIT_MS = 1200;

/** Only the installed app gets the welcome, not a browser tab. */
export const installedApp = () => matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Shows today's dog while the app is already loading underneath, then fades out. */
export function Splash() {
  const [phase, setPhase] = useState<'loading' | 'shown' | 'leaving' | 'done'>('loading');
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const image = root.current!.querySelector('img')!;
    // A slow or missing image must never hold the app back.
    void Promise.race([
      image.decode().then(() => true, () => false),
      new Promise<boolean>(resolve => setTimeout(() => resolve(false), IMAGE_LIMIT_MS)),
    ]).then(ready => { if (active) setPhase(p => p === 'loading' ? (ready ? 'shown' : 'leaving') : p); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (phase !== 'shown' && phase !== 'leaving') return;
    const timer = setTimeout(() => setPhase(phase === 'shown' ? 'leaving' : 'done'), phase === 'shown' ? HOLD_MS : FADE_MS);
    return () => clearTimeout(timer);
  }, [phase]);
  if (phase === 'done') return null;
  return <div ref={root} className={'splash is-' + phase} aria-hidden="true" onClick={() => setPhase('leaving')}>
    <DogIcon size={168} occasions={cachedOccasions()} />
  </div>;
}
