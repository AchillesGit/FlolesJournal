import { useState, type ImgHTMLAttributes } from 'react';
import { ImageIcon } from 'lucide-react';

export function ImageSkeleton({ animated = true }: { animated?: boolean }) {
  return <span className={'image-skeleton'+(animated ? ' is-loading' : '')} aria-hidden="true" />;
}
function LoadingImage({ onLoad, onError, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  return <span className="skeleton-image" data-state={state}>
    <img {...props} decoding="async" onLoad={event => {
      const image = event.currentTarget;
      onLoad?.(event);
      void image.decode().then(() => { if (image.isConnected) setState('ready'); })
        .catch(() => { if (image.isConnected) setState('error'); });
    }} onError={event => { setState('error'); onError?.(event); }} />
    {state === 'loading' && <ImageSkeleton />}
    {state === 'error' && <span className="image-fallback" aria-hidden="true"><ImageIcon size={28} strokeWidth={1.2} /></span>}
  </span>;
}
export function SkeletonImage(props: ImgHTMLAttributes<HTMLImageElement>) {
  // A renewed signed URL starts a fresh loading state, including cached images.
  return <LoadingImage key={props.src} {...props} />;
}
