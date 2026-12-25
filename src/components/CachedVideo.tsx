import React, { useEffect, useRef, useState } from 'react';
import { getCachedVideoUrl } from '../services/videoCache';

export function CachedVideo({ src, className, poster }: { src: string; className?: string; poster?: string }) {
  const [url, setUrl] = useState(src);
  const objectUrlRef = useRef('');
  useEffect(() => {
    let alive = true;
    const prevObjectUrl = objectUrlRef.current;
    objectUrlRef.current = '';
    if (prevObjectUrl) URL.revokeObjectURL(prevObjectUrl);
    getCachedVideoUrl(src).then(u => {
      if (!alive) { if (u.startsWith('blob:')) URL.revokeObjectURL(u); return; }
      setUrl(u);
      if (u.startsWith('blob:')) objectUrlRef.current = u;
    });
    return () => { alive = false; };
  }, [src]);
  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = '';
  }, []);
  // preload="metadata"：旧实现 auto 会让每个可见视频都下载完整文件，批量出片时直接爆内存/流量。
  return <video src={url} poster={poster} controls playsInline preload="metadata" className={className}
    onLoadedMetadata={e => { const v = e.currentTarget; if (v.currentTime === 0 && v.duration > 0) { try { v.currentTime = Math.min(0.01, v.duration); } catch {} } }} />;
}
