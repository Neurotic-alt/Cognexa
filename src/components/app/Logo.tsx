import { cn } from "@/lib/utils";

/** App mark: an open book with a gold spark, matching the app icons. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cognexa-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a7a62" />
          <stop offset="1" stopColor="#1d342b" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#cognexa-mark-bg)" />
      <path d="M246 246 C198 206 140 192 88 192 L88 356 C140 356 198 370 246 410 Z" fill="#f8f5ed" />
      <path d="M266 246 C314 206 372 192 424 192 L424 356 C372 356 314 370 266 410 Z" fill="#f8f5ed" />
      <path d="M256 78 C260 106 282 124 308 128 C282 132 260 150 256 178 C252 150 230 132 204 128 C230 124 252 106 256 78 Z" fill="#f4c66b" />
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
