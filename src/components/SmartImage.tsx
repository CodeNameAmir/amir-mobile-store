import React, { useEffect, useMemo, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { buildResponsiveImageSrcSet, optimizeImageUrl } from '../utils/imageOptimize';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  optimizeWidth?: number;
  optimizeQuality?: number;
  sizes?: string;
  width?: number;
  height?: number;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = '',
  loading = 'lazy',
  fetchPriority,
  optimizeWidth = 480,
  optimizeQuality = 80,
  sizes,
  width,
  height,
}) => {
  const [failed, setFailed] = useState(false);
  const [fallbackToRaw, setFallbackToRaw] = useState(false);

  const optimizedSrc = useMemo(
    () => optimizeImageUrl(src, { width: optimizeWidth, quality: optimizeQuality }),
    [src, optimizeWidth, optimizeQuality]
  );

  const responsiveSrcSet = useMemo(
    () => buildResponsiveImageSrcSet(src, optimizeWidth, optimizeQuality),
    [src, optimizeWidth, optimizeQuality]
  );

  useEffect(() => {
    setFailed(false);
    setFallbackToRaw(false);
  }, [optimizedSrc, src]);

  const activeSrc = fallbackToRaw ? String(src || '').trim() : optimizedSrc;
  const activeSrcSet = fallbackToRaw ? undefined : responsiveSrcSet;

  if (failed || !activeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3F5F8] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] ${containerClassName || className}`}
        aria-label={alt}
      >
        <Smartphone className="w-10 h-10 text-[#576071] dark:text-[#8E99AA] mb-2" strokeWidth={1.5} />
        <span className="text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] px-2 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${containerClassName || 'bg-[#F3F5F8] dark:bg-[#10151E] w-full h-full'}`}>
      <img
        src={activeSrc}
        srcSet={activeSrcSet}
        sizes={activeSrcSet ? sizes || `${optimizeWidth}px` : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={fetchPriority === 'high' ? 'sync' : 'async'}
        fetchPriority={fetchPriority}
        referrerPolicy="no-referrer"
        onError={() => {
          const raw = String(src || '').trim();
          if (!fallbackToRaw && raw && raw !== optimizedSrc) {
            setFallbackToRaw(true);
            return;
          }
          setFailed(true);
        }}
        className={className}
      />
    </div>
  );
};
