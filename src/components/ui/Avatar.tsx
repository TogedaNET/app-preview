"use client";

import { useState } from "react";

/** iOS `ImageSize` (GeneralEnums.swift:35-65): xxSmall 28 · xSmall 32 · small 40 · xMedium 50 · medium 60 · xxLarge 80. */
export type AvatarSize = 28 | 32 | 40 | 50 | 60 | 80;

const BOX: Record<AvatarSize, string> = {
  28: "h-7 w-7 text-xs",
  32: "h-8 w-8 text-xs",
  40: "h-10 w-10 text-sm",
  50: "h-12.5 w-12.5 text-lg",
  60: "h-15 w-15 text-xl",
  80: "h-20 w-20 text-2xl",
};

/**
 * A person's round photo. Without one (or when it fails to load) their initial on a neutral disc;
 * with no name either, the disc alone. `decorative` when a label next to it already names them.
 */
export function Avatar({
  src,
  name,
  size,
  decorative = false,
  className = "",
}: {
  src?: string | null;
  name: string;
  size: AvatarSize;
  decorative?: boolean;
  className?: string;
}) {
  // The src that failed, so a new photo gets its own try.
  const [failed, setFailed] = useState<string | null>(null);
  const label = decorative ? "" : name.trim();

  if (src && failed !== src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos come straight from S3; next/image would proxy every avatar through our server
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(src)}
        className={`${BOX[size]} shrink-0 rounded-full bg-fill-strong object-cover ${className}`}
      />
    );
  }

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={`${BOX[size]} inline-flex shrink-0 select-none items-center justify-center rounded-full bg-fill-strong font-semibold text-fg-soft ${className}`}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
