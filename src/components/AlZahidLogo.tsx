import { useState } from 'react';

interface AlZahidLogoProps {
  className?: string;
  alt?: string;
}

export function AlZahidLogo({
  className = 'h-10 w-10',
  alt = 'موسوعة الزاهد',
}: AlZahidLogoProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-label={alt}
        className={className}
      >
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="14"
          className="fill-[#0D414F] stroke-[#E5B254]"
          strokeWidth="2.5"
        />
        <path
          d="M20 44L32 16L44 44M24.5 35H39.5"
          stroke="#E5B254"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <img
      src="/assets/aistudio/_______788dbfd6.png"
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-contain select-none ${className}`}
    />
  );
}
