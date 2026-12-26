import { useEffect, useRef, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import type { Photo } from './domain';
import type { PreviewLoader } from './thumbnails';
import { ImageSkeleton, SkeletonImage } from './SkeletonImage';

export function EntryThumbnail({ id, loader }: { id: string; loader: PreviewLoader }) {
  const ref = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Photo | null>();
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    let mounted = true;
    setPhoto(undefined); setRequested(false);
    if (!('IntersectionObserver' in window)) { setPhoto(null); return; }
    const observer = new IntersectionObserver(items => {
      if (!items.some(item => item.isIntersecting)) return;
      observer.disconnect(); setRequested(true);
      void loader.load(id).then(p => { if (mounted) setPhoto(p); })
        .catch(() => { if (mounted) setPhoto(null); });
    }, { rootMargin: '100px 0px', threshold: 0.01 });
    observer.observe(ref.current!);
    return () => { mounted = false; observer.disconnect(); };
  }, [id, loader]);
  return <div ref={ref} className="entry-thumbnail" aria-hidden="true" data-preview-entry={id}>
    {photo?.url ? <SkeletonImage src={photo.url} alt="" width={104} height={112}
      loading="lazy" referrerPolicy="no-referrer" /> : photo === undefined
        ? <ImageSkeleton animated={requested} /> : <ImageIcon size={28} strokeWidth={1.2} />}
  </div>;
}
