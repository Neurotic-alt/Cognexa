import { cn } from "@/lib/utils";

/** App mark: an open book with a gold spark, matching the app icons. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cognexa-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#53886c" />
          <stop offset="1" stopColor="#152e28" />
        </linearGradient>
        <radialGradient
          id="cognexa-mark-light"
          gradientUnits="userSpaceOnUse"
          cx="133"
          cy="82"
          r="384"
        >
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cognexa-mark-page-left" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcfaf4" />
          <stop offset="1" stopColor="#ece6d7" />
        </linearGradient>
        <linearGradient id="cognexa-mark-page-right" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5f1e7" />
          <stop offset="1" stopColor="#e1dac8" />
        </linearGradient>
        <linearGradient id="cognexa-mark-pages-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2dac6" />
          <stop offset="1" stopColor="#c9c0ab" />
        </linearGradient>
        <radialGradient
          id="cognexa-mark-glow"
          gradientUnits="userSpaceOnUse"
          cx="256"
          cy="112"
          r="105"
        >
          <stop offset="0" stopColor="#ffcd73" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffcd73" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cognexa-mark-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9ac" />
          <stop offset="1" stopColor="#eeae48" />
        </linearGradient>
        <filter id="cognexa-mark-shadow" x="-20%" y="-30%" width="140%" height="160%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#cognexa-mark-bg)" />
      <rect width="512" height="512" rx="112" fill="url(#cognexa-mark-light)" />
      <g filter="url(#cognexa-mark-shadow)" transform="translate(0 9)" opacity="0.5">
        <path
          d="M246 238 C190 196 136 188 84 196 L84 372 C136 372 190 384 246 404 Z
             M266 238 C322 196 376 188 428 196 L428 372 C376 372 322 384 266 404 Z
             M244 228 C186 185 130 177 77 184 L77 381 C130 381 186 393 244 412 Z
             M268 228 C326 185 382 177 435 184 L435 381 C382 381 326 393 268 412 Z"
          fill="#06100d"
        />
      </g>
      <path
        d="M244 228 C186 185 130 177 77 184 L77 381 C130 381 186 393 244 412 Z
           M268 228 C326 185 382 177 435 184 L435 381 C382 381 326 393 268 412 Z"
        fill="url(#cognexa-mark-pages-back)"
      />
      <path
        d="M246 238 C190 196 136 188 84 196 L84 372 C136 372 190 384 246 404 Z"
        fill="url(#cognexa-mark-page-left)"
      />
      <path
        d="M266 238 C322 196 376 188 428 196 L428 372 C376 372 322 384 266 404 Z"
        fill="url(#cognexa-mark-page-right)"
      />
      <circle cx="256" cy="112" r="105" fill="url(#cognexa-mark-glow)" />
      <path
        d="M256 54 C264.1 87.6 280.4 103.9 314 112 C280.4 120.1 264.1 136.4 256 170
           C247.9 136.4 231.6 120.1 198 112 C231.6 103.9 247.9 87.6 256 54 Z"
        fill="url(#cognexa-mark-spark)"
      />
      <path
        d="M342 57 C344.1 65.7 348.3 69.9 357 72 C348.3 74.1 344.1 78.3 342 87
           C339.9 78.3 335.7 74.1 327 72 C335.7 69.9 339.9 65.7 342 57 Z"
        fill="#ffd98c"
      />
      <circle cx="178" cy="88" r="5" fill="#ffd98c" opacity="0.9" />
    </svg>
  );
}

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="size-9 shrink-0 rounded-xl shadow-glow" />
      {!compact && (
        <span className="font-display text-lg font-semibold tracking-tight">
          Cog<span className="text-gradient-primary">nexa</span>
        </span>
      )}
    </div>
  );
}
