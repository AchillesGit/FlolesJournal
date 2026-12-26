import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { swipeDestination } from './swipe';

type Gesture = { id: number; x: number; y: number; at: number; dx: number; dy: number; locked: boolean };
export function SectionPager({ index, onNavigate, children, scrollPositions }: {
  index: number; onNavigate: (index: number) => void; children: ReactNode[]; scrollPositions: number[];
}) {
  const shell = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null), suppressClickUntil = useRef(0);
  const count = children.length;
  useLayoutEffect(() => {
    gesture.current = null;
    track.current!.style.setProperty('--drag-x', '0px');
    // Each section scrolls independently inside the viewport. This keeps the
    // adjacent page visible during a swipe even far down a long journal.
    const resize = () => {
      const header = document.querySelector('.app-header')!.getBoundingClientRect();
      shell.current!.parentElement!.style.setProperty('--app-header-height', header.height+'px');
      const bar = document.querySelector('.app-bar')!.getBoundingClientRect();
      const visibleBottom = Math.min(bar.top, window.visualViewport?.height || innerHeight);
      const top = shell.current!.getBoundingClientRect().top;
      shell.current!.style.setProperty('--pane-top-inset', Math.max(0, header.bottom - top)+6+'px');
      const height = Math.max(1, Math.floor(visibleBottom - top));
      shell.current!.style.height = height + 'px';
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(document.querySelector('.app-header')!);
    observer.observe(document.querySelector('.app-bar')!);
    observer.observe(shell.current!.parentElement!);
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      observer.disconnect(); window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [index]);
  useLayoutEffect(() => {
    // The workspace outlives detail routes; its offsets survive this pager's unmount.
    const panes = Array.from(track.current!.children) as HTMLDivElement[];
    panes.forEach((pane, i) => { pane.scrollTop = scrollPositions[i] || 0; });
    return () => {
      panes.forEach((pane, i) => { scrollPositions[i] = pane.scrollTop; });
    };
  }, [scrollPositions]);
  function settle() {
    track.current!.style.transition = '';
    track.current!.style.setProperty('--drag-x', '0px');
    gesture.current = null;
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.isPrimary && event.button === 0) suppressClickUntil.current = 0;
    if (!event.isPrimary) { settle(); return; }
    if (event.button !== 0 || event.clientX < 22 || event.clientX > innerWidth - 22 ||
      (event.target as Element).closest('input,textarea,select,button,summary,form,dialog,[data-no-swipe]') ||
      document.querySelector('dialog[open]')) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY,
      at: performance.now(), dx: 0, dy: 0, locked: false };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    g.dx = event.clientX - g.x; g.dy = event.clientY - g.y;
    if (!g.locked) {
      if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) < 9) return;
      if (Math.abs(g.dy) >= Math.abs(g.dx) / 1.3) { settle(); return; }
      g.locked = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      track.current!.style.transition = 'none';
    }
    event.preventDefault();
    const edge = (index === 0 && g.dx > 0) || (index === count - 1 && g.dx < 0);
    const dx = edge ? g.dx * .15 : Math.max(-shell.current!.clientWidth, Math.min(shell.current!.clientWidth, g.dx));
    track.current!.style.setProperty('--drag-x', dx + 'px');
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    if (!g.locked) { gesture.current = null; return; }
    suppressClickUntil.current = Date.now() + 400;
    const target = swipeDestination(index, count, g.dx, g.dy, shell.current!.clientWidth, performance.now() - g.at);
    track.current!.style.transition = '';
    gesture.current = null;
    if (target !== index) onNavigate(target); else settle();
  }
  return <div ref={shell} className="section-pager" onPointerDown={start} onPointerMove={move}
    onPointerUp={end} onPointerCancel={settle} onLostPointerCapture={event => { if (event.target === event.currentTarget && gesture.current) settle(); }}
    onClickCapture={event => {
      if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
    }}>
    <div ref={track} className="section-track" style={{ '--pane-index': index } as CSSProperties}>
      {children.map((child, i) => <div key={i} className="section-pane" aria-hidden={i !== index} inert={i !== index}>{child}</div>)}
    </div>
  </div>;
}
