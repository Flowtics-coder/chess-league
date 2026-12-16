import React, { useState, useEffect } from 'react';

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-28 h-28 text-2xl',
};

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Avatar({ src, name = '', size = 'md', className = '', ring = false }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const ringClass = ring
    ? 'ring-2 ring-amber-400/80 ring-offset-2 ring-offset-white dark:ring-offset-[#151A23]'
    : '';

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 bg-slate-200 dark:bg-[#1E2534] border border-slate-200 dark:border-[#242C3D] ${ringClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full shrink-0 flex items-center justify-center font-bold bg-gradient-to-br from-amber-500/20 to-emerald-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 ${ringClass} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
