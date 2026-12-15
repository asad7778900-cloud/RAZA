import React from 'react';

export const BrandLogoMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="nexoraMarkGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
    </defs>
    <rect width="32" height="32" rx="7" fill="#0F172A" />
    <path d="M8.5 23.5V8.5H12.2L19.8 18.2V8.5H23.5V23.5H19.8L12.2 13.8V23.5H8.5Z" fill="url(#nexoraMarkGrad)" />
  </svg>
);
