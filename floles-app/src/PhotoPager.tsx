import { useRef, type PointerEvent } from "react";
import type { Photo } from "./domain";
import { SkeletonImage } from "./SkeletonImage";
import { loopIndex, swipeStep } from "./swipe";

type Drag = { id: number; x: number; y: number; at: number; horizontal: boolean; dx: number };

export function PhotoPager({
  photos, cursor, onChange, onExpand, title, onError,
}: {
  photos: Photo[];
  cursor: number;
  onChange: (cursor: number) => void;
  onExpand?: () => void;
  title: string;
  onError: () => void;
}) {
  const track = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const multiple = photos.length > 1;
  const index = loopIndex(cursor, photos.length);

  // The new center slide keeps its DOM node. Animate only the remaining distance.
  function settle(step: number, dx = 0) {
    const node = track.current!;
    const start = dx + step * node.clientWidth;
    node.getAnimations().forEach(animation => animation.cancel());
    node.style.transform = "";
    if (start && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.animate(
        [{ transform: `translateX(${start}px)` }, { transform: "translateX(0)" }],
        { duration: 230, easing: "cubic-bezier(.22,.75,.22,1)" },
      );
    }
    if (step) onChange(cursor + step);
  }

  function cancel() {
    if (!drag.current) return;
    const { dx } = drag.current;
    drag.current = null;
    suppressClick.current = true;
    settle(0, dx);
  }

  function down(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary) { cancel(); return; }
    if (event.button !== 0) return;
    suppressClick.current = false;
    drag.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      at: event.timeStamp, horizontal: false, dx: 0,
    };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const g = drag.current;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x, dy = event.clientY - g.y;
    if (!g.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      suppressClick.current = true;
      if (!multiple || Math.abs(dx) <= Math.abs(dy) * 1.3) {
        drag.current = null;
        return;
      }
      g.horizontal = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      track.current!.getAnimations().forEach(animation => animation.cancel());
    }
    const width = event.currentTarget.clientWidth;
    g.dx = Math.max(-width, Math.min(width, dx));
    track.current!.style.transform = `translateX(${g.dx}px)`;
  }

  function up(event: PointerEvent<HTMLElement>) {
    const g = drag.current;
    if (!g || g.id !== event.pointerId) return;
    drag.current = null;
    const elapsed = event.timeStamp - g.at;
    if (!g.horizontal) {
      // A quick tap after a flick may not generate a click on mobile.
      if (event.pointerType === "touch" && elapsed < 400) onExpand?.();
      return;
    }
    const width = event.currentTarget.clientWidth;
    const dx = event.clientX - g.x;
    const step = swipeStep(dx, event.clientY - g.y, width, elapsed);
    settle(step, Math.max(-width, Math.min(width, dx)));
  }

  const handlers = {
    onPointerDown: down, onPointerMove: move, onPointerUp: up,
    onPointerCancel: cancel, onLostPointerCapture: cancel,
    onKeyDown(event: React.KeyboardEvent) {
      if (!multiple || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      settle(event.key === "ArrowRight" ? 1 : -1);
    },
  };
  const slides = (
    <span ref={track} className="photo-track">
      {(multiple ? [-1, 0, 1] : [0]).map(offset => {
        const i = loopIndex(cursor + offset, photos.length);
        return (
          <span key={cursor + offset} className="photo-slide" data-offset={offset}
            aria-hidden={offset !== 0}>
            <SkeletonImage draggable={false} src={photos[i].url}
              alt={`Erinnerung „${title}“, Bild ${i + 1} von ${photos.length}`}
              onError={offset === 0 ? onError : undefined} />
          </span>
        );
      })}
    </span>
  );
  return onExpand ? (
    <button className="photo-button" {...handlers}
      aria-label={`Bild ${index + 1} vergrößern`}
      onClick={event => { if (!suppressClick.current || !event.detail) onExpand(); }}>
      {slides}
    </button>
  ) : (
    <div className="lightbox-photo" {...handlers} tabIndex={multiple ? 0 : -1}>
      {slides}
    </div>
  );
}
