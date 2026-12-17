import { useState } from 'react';
import { Package } from 'lucide-react';

export function SafeImage({
  src,
  alt,
  className = '',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E0EFFF] to-[#F4F7FF] text-[#3456D1] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 opacity-75 mb-1.5" />
        <span className="text-xs font-medium text-[#0B1F44]/70 px-3 text-center line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
