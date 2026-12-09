'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import type { BotShape } from '@/lib/types';

interface BotAvatarProps {
  name: string;
  avatarUrl?: string;
  color: string;
  shape?: BotShape;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  working?: boolean;
  isDefault?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BotAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[11px]',
  md: 'w-8 h-8 text-[13px]',
  lg: 'w-11 h-11 text-[16px]',
  xl: 'w-16 h-16 text-[24px]',
};

const SHAPE_RADIUS: Record<BotShape, string> = {
  circle: 'rounded-full',
  pill: 'rounded-[42%]',
  pentagon: 'rounded-[34%]',
  triangle: 'rounded-[30%]',
  scallop: 'rounded-[38%]',
  organic: 'rounded-[44%]',
  square: 'rounded-[28%]',
  blob: 'rounded-[40%]',
};

function getInitials(name: string): string {
  const cleaned = name.replace(/[·\-_]/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'H';
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function BotAvatar({
  name,
  avatarUrl,
  color,
  shape = 'circle',
  size = 'md',
  working = false,
  isDefault = false,
  className = '',
}: BotAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (working) {
    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${className}`}
        aria-hidden="true"
      >
        <div className="flex items-center justify-center gap-1">
          <span
            className="w-2 h-2 rounded-full working-dot-1"
            style={{ backgroundColor: color }}
          />
          <span
            className="w-2 h-2 rounded-full working-dot-2"
            style={{ backgroundColor: color }}
          />
          <span
            className="w-2 h-2 rounded-full working-dot-3"
            style={{ backgroundColor: color }}
          />
        </div>
      </div>
    );
  }

  const showImage = Boolean(avatarUrl && !imgFailed);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${SHAPE_RADIUS[shape]} border border-light-outline-variant/40 dark:border-dark-outline-variant/40`}
        />
      ) : (
        <div
          className={`w-full h-full flex items-center justify-center font-title font-semibold text-white shadow-xs ${SHAPE_RADIUS[shape]}`}
          style={{ backgroundColor: color }}
          aria-hidden="true"
        >
          <span>{getInitials(name)}</span>
        </div>
      )}

      {isDefault && (size === 'lg' || size === 'xl') && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center w-5 h-5 rounded-full bg-badge-star ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-lowest text-white"
          title="Default agent"
        >
          <Star className="w-2.5 h-2.5 fill-current" />
        </span>
      )}
    </div>
  );
}
