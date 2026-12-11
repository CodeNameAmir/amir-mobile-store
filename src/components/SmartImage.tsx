import React, { useEffect, useMemo, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { STORE_ASSETS } from '../data/assets';
import { buildImageProxyUrl } from '../lib/authApi';
import { buildResponsiveImageSrcSet, optimizeImageUrl } from '../utils/imageOptimize';

type ImageLoadStage = 'optimized' | 'raw' | 'proxy' | 'fallback' | 'failed';

interface SmartImageProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  optimizeWidth?: number;
  optimizeQuality?: number;
  sizes?: string;
  width?: number;
  height?: number;
  'data-testid'?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  fallbackSrc,
  className = 'w-full h-full object-cover',
  containerClassName = '',
  loading = 'lazy',
  fetchPriority,
  optimizeWidth = 480,
  optimizeQuality = 80,
  sizes,
  width,
  height,
  'data-testid': testId,
}) => {
  const rawSrc = useMemo(() => String(src || '').trim(), [src]);
  const safeAlt = useMemo(() => String(alt || '').trim() || 'تصویر محصول', [alt]);

  const optimizedSrc = useMemo(
    () => optimizeImageUrl(rawSrc, { width: optimizeWidth, quality: optimizeQuality }),
    [rawSrc, optimizeWidth, optimizeQuality]
  );

  const responsiveSrcSet = useMemo(
    () => buildResponsiveImageSrcSet(rawSrc, optimizeWidth, optimizeQuality),
    [rawSrc, optimizeWidth, optimizeQuality]
  );

  const proxySrc = useMemo(() => buildImageProxyUrl(rawSrc), [rawSrc]);

  const resolvedFallback = useMemo(() => {
    const candidate = String(fallbackSrc || '').trim() || STORE_ASSETS.heroIphone;
    return candidate === rawSrc ? '' : candidate;
  }, [fallbackSrc, rawSrc]);

  const initialStage: ImageLoadStage = rawSrc
    ? 'optimized'
    : resolvedFallback
      ? 'fallback'
      : 'failed';

  const [stage, setStage] = useState<ImageLoadStage>(initialStage);

  useEffect(() => {
    setStage(rawSrc ? 'optimized' : resolvedFallback ? 'fallback' : 'failed');
  }, [optimizedSrc, rawSrc, resolvedFallback]);

  const activeSrc =
    stage === 'optimized'
      ? optimizedSrc
      : stage === 'raw'
        ? rawSrc
        : stage === 'proxy'
          ? proxySrc || rawSrc
          : stage === 'fallback'
            ? resolvedFallback
            : '';

  const activeSrcSet = stage === 'optimized' ? responsiveSrcSet : undefined;

  if (stage === 'failed' || !activeSrc || !activeSrc.trim()) {
    return (
      <div
        data-testid={testId}
        className={`flex flex-col items-center justify-center bg-[#F3F5F8] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] ${containerClassName || className}`}
        aria-label={safeAlt}
      >
        <Smartphone className="w-10 h-10 text-[#576071] dark:text-[#8E99AA] mb-2" strokeWidth={1.5} />
        <span className="text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] px-2 text-center line-clamp-1">
          {safeAlt}
        </span>
      </div>
    );
  }

  const isDigikalaCdn = rawSrc.includes('dkstatics-public.digikala.com');

  return (
    <div className={`relative overflow-hidden ${containerClassName || 'bg-[#F3F5F8] dark:bg-[#10151E] w-full h-full'}`}>
      <img
        src={activeSrc}
        srcSet={activeSrcSet}
        sizes={activeSrcSet ? sizes || `${optimizeWidth}px` : undefined}
        alt={safeAlt}
        width={width}
        height={height}
        data-testid={testId}
        loading={loading}
        decoding={fetchPriority === 'high' ? 'sync' : 'async'}
        fetchPriority={fetchPriority}
        referrerPolicy="no-referrer"
        onError={() => {
          if (stage === 'optimized') {
            if (!isDigikalaCdn && rawSrc && rawSrc !== optimizedSrc) {
              setStage('raw');
              return;
            }
            if (proxySrc) {
              setStage('proxy');
              return;
            }
            if (rawSrc && rawSrc !== optimizedSrc) {
              setStage('raw');
              return;
            }
            if (resolvedFallback) {
              setStage('fallback');
              return;
            }
            setStage('failed');
            return;
          }
          if (stage === 'raw') {
            if (proxySrc) {
              setStage('proxy');
              return;
            }
            if (resolvedFallback) {
              setStage('fallback');
              return;
            }
            setStage('failed');
            return;
          }
          if (stage === 'proxy' && resolvedFallback) {
            setStage('fallback');
            return;
          }
          setStage('failed');
        }}
        className={className}
      />
    </div>
  );
};

