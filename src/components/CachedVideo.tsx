import React, { useEffect, useState } from 'react';
import { getCachedVideoUrl } from '../services/videoCache';

export function CachedVideo({ src, className, poster }: { src: string; className?: string; poster?: string }) {
  const [url, setUrl] = useState(src);
  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    getCachedVideoUrl(src).then(u => { if (alive) { setUrl(u); if (u.startsWith('blob:')) objectUrl = u; } });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);
  return <video src={url} poster={poster} controls playsInline preload="auto" className={className}
    onLoadedMetadata={e => { const v = e.currentTarget; if (v.currentTime === 0 && v.duration > 0) { try { v.currentTime = Math.min(0.01, v.duration); } catch {} } }} />;
}
