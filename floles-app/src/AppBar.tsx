import { useLayoutEffect, useRef, type ComponentType, type PointerEvent } from 'react';
import { barPosition } from './swipe';
type Item = { path: string; label: string; icon: ComponentType<{ size?: number; strokeWidth?: number }> };
export function AppBar({ items, index, onNavigate }: { items: Item[]; index: number; onNavigate: (index: number) => void }) {
  const tabs = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  function position(x: number) {
    const rect = tabs.current!.getBoundingClientRect();
    const value = barPosition(x, rect.left, rect.width, items.length);
    tabs.current!.style.setProperty('--bar-position', String(value));
    tabs.current!.dataset.focus = String(Math.round(value));
    return Math.round(value);
  }
  function reset() {
    dragging.current = null;
    tabs.current!.dataset.dragging = 'false';
    tabs.current!.style.setProperty('--bar-position', String(index));
    tabs.current!.dataset.focus = String(index);
  }
  useLayoutEffect(reset, [index]);
  useLayoutEffect(() => {
    const resize = () => {
      const slot = tabs.current!.clientWidth / items.length;
      tabs.current!.style.setProperty('--bar-step', slot+'px');
      tabs.current!.style.setProperty('--bar-pill-width', Math.min(78, slot-12)+'px');
    };
    resize(); const observer = new ResizeObserver(resize); observer.observe(tabs.current!);
    return () => observer.disconnect();
  }, [items.length]);
  function finish(event: PointerEvent<HTMLDivElement>) {
    if (dragging.current !== event.pointerId) return;
    const target = position(event.clientX);
    dragging.current = null;
    tabs.current!.dataset.dragging = 'false';
    onNavigate(target);
    tabs.current!.style.setProperty('--bar-position', String(target));
  }
  return <nav className="app-bar" aria-label="Hauptnavigation">
    <div ref={tabs} className="app-bar-tabs" onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragging.current = event.pointerId; tabs.current!.dataset.dragging = 'true'; event.currentTarget.setPointerCapture(event.pointerId); position(event.clientX);
    }} onPointerMove={event => { if (dragging.current === event.pointerId) { event.preventDefault(); position(event.clientX); } }}
      onPointerUp={finish} onPointerCancel={reset} onLostPointerCapture={event => { if (event.target === event.currentTarget && dragging.current !== null) reset(); }}
      onKeyDown={event => {
        let target = index;
        if (event.key === 'ArrowRight') target = Math.min(items.length - 1, index + 1);
        else if (event.key === 'ArrowLeft') target = Math.max(0, index - 1);
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = items.length - 1;
        else return;
        event.preventDefault(); tabs.current!.querySelectorAll('a')[target].focus(); onNavigate(target);
      }}>
      <span className="app-bar-focus" aria-hidden="true" />
      {items.map((item, i) => <a key={item.path} href={'#'+item.path} aria-current={index === i ? 'page' : undefined}
        onClick={event => { event.preventDefault(); onNavigate(i); }}>
        <item.icon size={21} strokeWidth={1.7} /><span>{item.label}</span>
      </a>)}
    </div>
  </nav>;
}
