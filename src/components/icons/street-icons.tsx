import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** Staggered brutalist 3-bar menu trigger */
export function StreetMenuIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="square" {...props}>
      <path d="M3 6.5h18" />
      <path d="M3 12h13" />
      <path d="M3 17.5h18" />
      <rect x="19" y="11" width="2" height="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Stencil viewfinder reticle search icon */
export function StreetSearchIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="square" {...props}>
      <circle cx="10.5" cy="10.5" r="6.25" />
      <path d="M15.4 15.4 20.5 20.5" />
      <path d="M10.5 7.5v1.3M10.5 12.2v1.3M7.5 10.5h1.3M12.2 10.5h1.3" strokeWidth={1.3} opacity={0.75} />
    </svg>
  );
}

/** Structured retail carrier tote icon (matches Nairobi Yetu flagship bag) */
export function StreetBagIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="square" strokeLinejoin="miter" {...props}>
      <path d="M4.5 8h15l1 12.5h-17L4.5 8Z" />
      <path d="M8.5 8V6.2a3.5 3.5 0 0 1 7 0V8" />
      <path d="M9.5 12.5h5" strokeWidth={1.4} opacity={0.75} />
    </svg>
  );
}

/** Eclipse dual-mode theme icon (CSS rotates/swaps rays smoothly on data-theme) */
export function StreetThemeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="square" {...props}>
      <circle cx="12" cy="12" r="4.8" />
      <path className="ny-theme-eclipse" d="M12 7.2a4.8 4.8 0 0 1 0 9.6Z" fill="currentColor" stroke="none" />
      <path d="M12 2.5v2.1M12 19.4v2.1M2.5 12h2.1M19.4 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" strokeWidth={1.5} />
    </svg>
  );
}

/** Streetwear radar/compass Explore icon */
export function StreetExploreIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="square" {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <polygon points="15.8,8.2 13.4,13.4 8.2,15.8 10.6,10.6" strokeLinejoin="miter" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Signature Nairobi Yetu 3-Star Arch Home icon */
export function StreetHomeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="square" strokeLinejoin="miter" {...props}>
      <path d="M3.5 11.2 12 4.5l8.5 6.7" />
      <path d="M6 10v9.5h12V10" />
      <path d="M10 19.5v-5h4v5" />
      <path d="M12 8.2l.45.95 1.05.12-.78.72.2 1.04-.92-.52-.92.52.2-1.04-.78-.72 1.05-.12Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Streetwear garment hanger & price-tag Shop icon */
export function StreetShopIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="square" strokeLinejoin="miter" {...props}>
      <path d="M12 5.2a1.8 1.8 0 1 1 1.8 1.8c0 .8-.8 1.2-1.8 1.8v1.2" />
      <path d="M3.5 16.2 12 10.2l8.5 6v2.3h-17v-2.3Z" />
      <path d="M9.5 15.8h5" strokeWidth={1.4} opacity={0.75} />
    </svg>
  );
}

/** Crisp architectural close mark */
export function StreetCloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="square" {...props}>
      <path d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5" />
    </svg>
  );
}

/** Diagonal streetwear editorial arrow */
export function StreetArrowUpRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="square" {...props}>
      <path d="M7 17 17 7" />
      <path d="M8.5 7H17v8.5" />
    </svg>
  );
}

/** Upward back-to-top chevron */
export function StreetArrowUpIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="square" {...props}>
      <path d="M12 19V5.5" />
      <path d="M6.5 11 12 5.5 17.5 11" />
    </svg>
  );
}