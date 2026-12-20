import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/* ============================================================================
   CUSTOM EDITORIAL SOCIAL ICONS (Matched to street-icons.tsx stroke language)
   ============================================================================ */

export function SocialInstagramIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      {...props}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SocialTikTokIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M14.5 3.5v11.2a3.7 3.7 0 1 1-2.8-3.58" />
      <path d="M14.5 3.5c.65 2.4 2.35 4.05 4.8 4.4" />
    </svg>
  );
}

export function SocialXIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="square"
      aria-hidden="true"
      {...props}
    >
      <path d="M4.5 4.5 19.5 19.5" />
      <path d="M19.5 4.5 4.5 19.5" />
      <path d="M4.5 4.5h3.8l11.2 15h-3.8z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SocialYouTubeIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="2.8" y="5.5" width="18.4" height="13" rx="3.8" />
      <polygon points="10.2,9.3 15.4,12 10.2,14.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SocialPhoneIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6.6 3.8h3l1.3 4-1.8 1.6a12.5 12.5 0 0 0 5.5 5.5l1.6-1.8 4 1.3v3a2 2 0 0 1-2.2 2A15.8 15.8 0 0 1 4.6 6a2 2 0 0 1 2-2.2Z" />
    </svg>
  );
}

/* ============================================================================
   ACCEPTED PAYMENT CARD TILES (Crisp 38x24 rounded vector badges)
   ============================================================================ */

export function PaymentMethodBadges() {
  return (
    <ul
      aria-label="Accepted payment methods"
      className="ny-payment-shelf flex flex-wrap items-end justify-center gap-1.5 sm:gap-2"
    >
      {/* M-Pesa Express */}
      <li className="ny-pay-card" title="Safaricom M-Pesa">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="M-Pesa">
          <rect width="42" height="26" rx="4" fill="#39B54A" />
          <rect x="0" y="21.5" width="42" height="4.5" rx="0" fill="#E32119" clipPath="inset(0 round 0 0 4px 4px)" />
          <text
            x="21"
            y="14.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.2"
            fontWeight="800"
            letterSpacing="0.3"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            M-PESA
          </text>
        </svg>
      </li>

      {/* Visa */}
      <li className="ny-pay-card" title="Visa">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="Visa">
          <rect width="42" height="26" rx="4" fill="#1434CB" />
          <text
            x="21"
            y="16.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="0.5"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            VISA
          </text>
        </svg>
      </li>

      {/* Mastercard */}
      <li className="ny-pay-card" title="Mastercard">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="Mastercard">
          <rect width="42" height="26" rx="4" fill="#1C1C21" />
          <circle cx="16.6" cy="13" r="6.6" fill="#EB001B" />
          <circle cx="25.4" cy="13" r="6.6" fill="#F79E1B" />
          <path
            d="M21 7.8a6.6 6.6 0 0 0 0 10.4 6.6 6.6 0 0 0 0-10.4Z"
            fill="#FF5F00"
          />
        </svg>
      </li>

      {/* Apple Pay */}
      <li className="ny-pay-card ny-pay-card--light" title="Apple Pay">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="Apple Pay">
          <rect width="42" height="26" rx="4" fill="#FFFFFF" />
          <path
            d="M12.9 10.1c.4-.5.7-1.1.6-1.8-.6 0-1.3.4-1.7.9-.4.4-.7 1.1-.6 1.7.7.1 1.3-.3 1.7-.8Zm.6 1c-.9-.1-1.7.5-2.1.5-.4 0-1.1-.5-1.9-.5-1 0-1.9.6-2.4 1.5-1 1.8-.3 4.4.7 5.8.5.7 1.1 1.5 1.8 1.4.7 0 1-.5 1.9-.5.9 0 1.1.5 1.9.5.8 0 1.3-.7 1.8-1.4.6-.8.8-1.6.8-1.7 0 0-1.6-.6-1.6-2.4 0-1.5 1.2-2.2 1.3-2.3-.7-1-1.8-1.1-2.2-1.1Z"
            fill="#111114"
          />
          <text
            x="27.2"
            y="16.4"
            textAnchor="middle"
            fill="#111114"
            fontSize="8.8"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            Pay
          </text>
        </svg>
      </li>

      {/* Google Pay */}
      <li className="ny-pay-card ny-pay-card--light" title="Google Pay">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="Google Pay">
          <rect width="42" height="26" rx="4" fill="#FFFFFF" />
          <path d="M14.7 13.2c0-.4 0-.7-.1-1h-4.3v1.9h2.5c-.1.6-.4 1.1-.9 1.4v1.2h1.5c.9-.8 1.3-2 1.3-3.5Z" fill="#4285F4" />
          <path d="M10.3 17.6c1.2 0 2.3-.4 3-1.1l-1.5-1.2c-.4.3-.9.4-1.5.4-1.2 0-2.2-.8-2.5-1.9H6.2v1.2c.8 1.5 2.3 2.6 4.1 2.6Z" fill="#34A853" />
          <path d="M7.8 13.8c-.1-.3-.1-.5-.1-.8s.1-.6.1-.8V11H6.2c-.3.6-.5 1.3-.5 2s.2 1.4.5 2l1.6-1.2Z" fill="#FBBC05" />
          <path d="M10.3 10.2c.7 0 1.3.2 1.8.7l1.3-1.3c-.8-.8-1.9-1.2-3.1-1.2-1.8 0-3.3 1-4.1 2.6l1.6 1.2c.3-1.1 1.3-2 2.5-2Z" fill="#EA4335" />
          <text
            x="27.2"
            y="16.2"
            textAnchor="middle"
            fill="#5F6368"
            fontSize="8.6"
            fontWeight="600"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            Pay
          </text>
        </svg>
      </li>

      {/* American Express */}
      <li className="ny-pay-card" title="American Express">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="American Express">
          <rect width="42" height="26" rx="4" fill="#006FCF" />
          <text
            x="21"
            y="12.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.4"
            fontWeight="900"
            letterSpacing="0.5"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            AM
          </text>
          <text
            x="21"
            y="19.6"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.4"
            fontWeight="900"
            letterSpacing="0.5"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            EX
          </text>
        </svg>
      </li>

      {/* Discover */}
      <li className="ny-pay-card ny-pay-card--light" title="Discover">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="Discover">
          <rect width="42" height="26" rx="4" fill="#FFFFFF" />
          <path d="M23 26h15a4 4 0 0 0 4-4v-5.5c-5.2 4.3-12 7.6-19 9.5Z" fill="#F27222" />
          <text
            x="21"
            y="14.5"
            textAnchor="middle"
            fill="#141417"
            fontSize="6.4"
            fontWeight="800"
            letterSpacing="0.3"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            DISCOVER
          </text>
        </svg>
      </li>

      {/* UnionPay */}
      <li className="ny-pay-card" title="UnionPay">
        <svg viewBox="0 0 42 26" className="h-[24px] w-[38px] sm:h-[26px] sm:w-[42px]" role="img" aria-label="UnionPay">
          <rect width="42" height="26" rx="4" fill="#16213E" />
          <path d="M5 4h11l-3 18H2z" fill="#E21836" />
          <path d="M16 4h11l-3 18H13z" fill="#00447C" />
          <path d="M27 4h11l-3 18H24z" fill="#007B84" />
          <text
            x="21"
            y="15.3"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.6"
            fontWeight="800"
            fontStyle="italic"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            UnionPay
          </text>
        </svg>
      </li>
    </ul>
  );
}