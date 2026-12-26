import { useEffect, useRef, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import type { Photo } from './domain';
import type { PreviewLoader } from './thumbnails';

export function EntryThumbnail({ id, loader }: { id: string; loader: PreviewLoader }) {
  const ref = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let mounted = true;
    setPhoto(null); setFailed(false);
    // Older browsers keep the placeholder rather than fetching every image.
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(items => {
      if (!items.some(item => item.isIntersecting)) return;
      observer.disconnect();
      void loader.load(id).then(p => { if (mounted) setPhoto(p); })
        .catch(() => { /* An unavailable preview must not hide a journal entry. */ });
    }, { rootMargin: '100px 0px', threshold: 0.01 });
    observer.observe(ref.current!);
    return () => { mounted = false; observer.disconnect(); };
  }, [id, loader]);
  return <div ref={ref} className="entry-thumbnail" aria-hidden="true" data-preview-entry={id}>
    {photo?.url && !failed ? <img src={photo.url} alt="" width={104} height={112}
      loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <ImageIcon size={28} strokeWidth={1.2} />}
  </div>;
}
