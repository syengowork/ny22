export type ShippingZoneCode =
  | "pickup"
  | "nairobi_metro"
  | "kenya_regional"
  | "east_africa"
  | "rest_of_africa"
  | "emea"
  | "worldwide";

export interface ShippingZoneConfig {
  zone_code: ShippingZoneCode;
  label: string;
  countries: string[];
  base_fee_cents: number;
  extra_half_kg_cents: number;
  free_threshold_cents: number | null;
  eta_label: string;
  carrier: string;
}

export interface SupportedCountry {
  code: string;
  name: string;
  dialCode: string;
  defaultZone: Exclude<ShippingZoneCode, "pickup" | "nairobi_metro">;
  postalRequired: boolean;
}

/** Nairobi Yetu Studio Dispatch Coordinates (Westlands / Kilimani corridor, Nairobi) */
export const STUDIO_ORIGIN = {
  name: "Nairobi Yetu Studio",
  address: "Kilimani / Westlands Dispatch Hub, Nairobi, Kenya",
  hoursLabel: "Mon–Sat, 09:00 – 19:00 EAT (UTC+3)",
  lat: -1.2864,
  lng: 36.8019,
  metroRadiusKm: 35,
  timezone: "Africa/Nairobi",
} as const;

/** Protective waterproof poly-mailer / garment box tare weight (grams) */
export const PACKAGING_TARE_GRAMS = 120;
/** Base zone shipping rate covers up to 1.0 kg (1,000g) before extra 500g tiers apply */
export const BASE_INCLUDED_WEIGHT_GRAMS = 1000;
/** Standard Kenya Value Added Tax rate (16%) included in domestic retail prices */
export const KENYA_VAT_RATE = 0.16;

export const NAIROBI_METRO_CITIES = new Set([
  "nairobi",
  "westlands",
  "kilimani",
  "kileleshwa",
  "lavington",
  "karen",
  "langata",
  "parklands",
  "runda",
  "muthaiga",
  "gigiri",
  "ruaka",
  "kiambu",
  "syokimau",
  "mlolongo",
  "athi river",
  "kitengela",
  "ngong",
  "rongai",
  "ongata rongai",
  "kikuyu",
  "ruiru",
  "tatu city",
  "thindigua",
  "kasarani",
  "roysambu",
  "embakasi",
  "south b",
  "south c",
  "madaraka",
  "upper hill",
  "cbd",
]);

/** Canonical fallback matching supabase/migrations/001_naiyetu_commerce.sql */
export const DEFAULT_SHIPPING_ZONES: ShippingZoneConfig[] = [
  {
    zone_code: "pickup",
    label: "Nairobi Studio Pickup",
    countries: ["KE"],
    base_fee_cents: 0,
    extra_half_kg_cents: 0,
    free_threshold_cents: null,
    eta_label: "Ready in 2 hours",
    carrier: "Nairobi Yetu Studio",
  },
  {
    zone_code: "nairobi_metro",
    label: "Nairobi Metro Rider",
    countries: ["KE"],
    base_fee_cents: 25000,
    extra_half_kg_cents: 0,
    free_threshold_cents: 1200000,
    eta_label: "Same Day (2–6 hrs)",
    carrier: "Nairobi Yetu Rider",
  },
  {
    zone_code: "kenya_regional",
    label: "Kenya Upcountry Courier",
    countries: ["KE"],
    base_fee_cents: 65000,
    extra_half_kg_cents: 15000,
    free_threshold_cents: 1500000,
    eta_label: "1–2 Business Days",
    carrier: "Fargo / G4S Kenya",
  },
  {
    zone_code: "east_africa",
    label: "East Africa Express",
    countries: ["UG", "TZ", "RW", "BI", "SS", "ET"],
    base_fee_cents: 250000,
    extra_half_kg_cents: 60000,
    free_threshold_cents: 3500000,
    eta_label: "2–4 Business Days",
    carrier: "DHL / Aramex East Africa",
  },
  {
    zone_code: "rest_of_africa",
    label: "Pan-Africa Express",
    countries: ["ZA", "NG", "GH", "EG", "MA", "BW", "ZM", "ZW", "SN"],
    base_fee_cents: 450000,
    extra_half_kg_cents: 100000,
    free_threshold_cents: 5500000,
    eta_label: "3–6 Business Days",
    carrier: "DHL Express",
  },
  {
    zone_code: "emea",
    label: "UK, Europe & Middle East",
    countries: ["GB", "FR", "DE", "NL", "IT", "ES", "CH", "SE", "IE", "AE", "SA", "QA", "KW"],
    base_fee_cents: 580000,
    extra_half_kg_cents: 130000,
    free_threshold_cents: 6500000,
    eta_label: "4–7 Business Days",
    carrier: "DHL Express Worldwide",
  },
  {
    zone_code: "worldwide",
    label: "Americas, APAC & Worldwide",
    countries: ["US", "CA", "AU", "NZ", "JP", "SG", "KR", "BR", "MX"],
    base_fee_cents: 680000,
    extra_half_kg_cents: 150000,
    free_threshold_cents: 7500000,
    eta_label: "5–8 Business Days",
    carrier: "DHL Express Worldwide",
  },
];

export const SUPPORTED_COUNTRIES: SupportedCountry[] = [
  // Kenya & East Africa
  { code: "KE", name: "Kenya", dialCode: "+254", defaultZone: "kenya_regional", postalRequired: false },
  { code: "UG", name: "Uganda", dialCode: "+256", defaultZone: "east_africa", postalRequired: false },
  { code: "TZ", name: "Tanzania", dialCode: "+255", defaultZone: "east_africa", postalRequired: false },
  { code: "RW", name: "Rwanda", dialCode: "+250", defaultZone: "east_africa", postalRequired: false },
  { code: "ET", name: "Ethiopia", dialCode: "+251", defaultZone: "east_africa", postalRequired: false },
  { code: "SS", name: "South Sudan", dialCode: "+211", defaultZone: "east_africa", postalRequired: false },
  { code: "BI", name: "Burundi", dialCode: "+257", defaultZone: "east_africa", postalRequired: false },
  // Pan-Africa
  { code: "ZA", name: "South Africa", dialCode: "+27", defaultZone: "rest_of_africa", postalRequired: true },
  { code: "NG", name: "Nigeria", dialCode: "+234", defaultZone: "rest_of_africa", postalRequired: false },
  { code: "GH", name: "Ghana", dialCode: "+233", defaultZone: "rest_of_africa", postalRequired: false },
  { code: "EG", name: "Egypt", dialCode: "+20", defaultZone: "rest_of_africa", postalRequired: true },
  { code: "MA", name: "Morocco", dialCode: "+212", defaultZone: "rest_of_africa", postalRequired: true },
  { code: "BW", name: "Botswana", dialCode: "+267", defaultZone: "rest_of_africa", postalRequired: false },
  { code: "ZM", name: "Zambia", dialCode: "+260", defaultZone: "rest_of_africa", postalRequired: false },
  { code: "ZW", name: "Zimbabwe", dialCode: "+263", defaultZone: "rest_of_africa", postalRequired: false },
  { code: "SN", name: "Senegal", dialCode: "+221", defaultZone: "rest_of_africa", postalRequired: false },
  // UK, Europe & Middle East
  { code: "GB", name: "United Kingdom", dialCode: "+44", defaultZone: "emea", postalRequired: true },
  { code: "FR", name: "France", dialCode: "+33", defaultZone: "emea", postalRequired: true },
  { code: "DE", name: "Germany", dialCode: "+49", defaultZone: "emea", postalRequired: true },
  { code: "NL", name: "Netherlands", dialCode: "+31", defaultZone: "emea", postalRequired: true },
  { code: "IT", name: "Italy", dialCode: "+39", defaultZone: "emea", postalRequired: true },
  { code: "ES", name: "Spain", dialCode: "+34", defaultZone: "emea", postalRequired: true },
  { code: "CH", name: "Switzerland", dialCode: "+41", defaultZone: "emea", postalRequired: true },
  { code: "SE", name: "Sweden", dialCode: "+46", defaultZone: "emea", postalRequired: true },
  { code: "IE", name: "Ireland", dialCode: "+353", defaultZone: "emea", postalRequired: true },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971", defaultZone: "emea", postalRequired: false },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966", defaultZone: "emea", postalRequired: true },
  { code: "QA", name: "Qatar", dialCode: "+974", defaultZone: "emea", postalRequired: false },
  { code: "KW", name: "Kuwait", dialCode: "+965", defaultZone: "emea", postalRequired: true },
  // Americas & APAC
  { code: "US", name: "United States", dialCode: "+1", defaultZone: "worldwide", postalRequired: true },
  { code: "CA", name: "Canada", dialCode: "+1", defaultZone: "worldwide", postalRequired: true },
  { code: "AU", name: "Australia", dialCode: "+61", defaultZone: "worldwide", postalRequired: true },
  { code: "NZ", name: "New Zealand", dialCode: "+64", defaultZone: "worldwide", postalRequired: true },
  { code: "JP", name: "Japan", dialCode: "+81", defaultZone: "worldwide", postalRequired: true },
  { code: "SG", name: "Singapore", dialCode: "+65", defaultZone: "worldwide", postalRequired: true },
  { code: "KR", name: "South Korea", dialCode: "+82", defaultZone: "worldwide", postalRequired: true },
  { code: "BR", name: "Brazil", dialCode: "+55", defaultZone: "worldwide", postalRequired: true },
  { code: "MX", name: "Mexico", dialCode: "+52", defaultZone: "worldwide", postalRequired: true },
];

export function getCountryByCode(code: string): SupportedCountry {
  const upper = code.trim().toUpperCase();
  return (
    SUPPORTED_COUNTRIES.find((c) => c.code === upper) ?? {
      code: upper.length === 2 ? upper : "US",
      name: upper || "International",
      dialCode: "+",
      defaultZone: "worldwide",
      postalRequired: true,
    }
  );
}

/** Great-circle Haversine distance in kilometers */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export interface ShippingQuoteInput {
  deliveryMethod: "delivery" | "pickup";
  countryCode: string;
  city: string;
  coords?: { lat: number; lng: number } | null;
  subtotalCents: number;
  itemsWeightGrams: number;
  zones?: ShippingZoneConfig[];
}

export interface ShippingQuote {
  zoneCode: ShippingZoneCode;
  zoneLabel: string;
  carrier: string;
  etaLabel: string;
  isInternational: boolean;
  distanceKm: number | null;
  parcelWeightGrams: number;
  baseFeeCents: number;
  weightSurchargeCents: number;
  deliveryFeeCents: number;
  isFreeShipping: boolean;
  freeThresholdCents: number | null;
  amountToFreeShippingCents: number;
  /** Domestic KE: 16% VAT included in retail subtotal; International: 0% Export (DAP) */
  includedVatCents: number;
  incoterms: "DOMESTIC_VAT_INCL" | "DAP_EXPORT_ZERO_RATED";
  taxDisclosure: string;
  hsCodeSummary: string;
}

export function resolveShippingZoneCode(
  deliveryMethod: "delivery" | "pickup",
  countryCode: string,
  city: string,
  distanceKm: number | null,
  zones: ShippingZoneConfig[] = DEFAULT_SHIPPING_ZONES
): ShippingZoneCode {
  if (deliveryMethod === "pickup") return "pickup";

  const upper = countryCode.trim().toUpperCase();
  if (upper === "KE") {
    if (distanceKm !== null) {
      return distanceKm <= STUDIO_ORIGIN.metroRadiusKm
        ? "nairobi_metro"
        : "kenya_regional";
    }
    const normalizedCity = city.trim().toLowerCase();
    for (const metroName of NAIROBI_METRO_CITIES) {
      if (normalizedCity.includes(metroName)) {
        return "nairobi_metro";
      }
    }
    return "kenya_regional";
  }

  const matchedZone = zones.find(
    (z) =>
      z.zone_code !== "pickup" &&
      z.zone_code !== "nairobi_metro" &&
      z.zone_code !== "kenya_regional" &&
      z.countries.includes(upper)
  );

  return matchedZone ? matchedZone.zone_code : "worldwide";
}

export function calculateShippingQuote(input: ShippingQuoteInput): ShippingQuote {
  const zones = input.zones && input.zones.length > 0 ? input.zones : DEFAULT_SHIPPING_ZONES;
  const upperCountry = input.countryCode.trim().toUpperCase() || "KE";
  const isInternational = input.deliveryMethod === "delivery" && upperCountry !== "KE";

  const distanceKm =
    input.deliveryMethod === "delivery" && input.coords
      ? calculateDistanceKm(
          STUDIO_ORIGIN.lat,
          STUDIO_ORIGIN.lng,
          input.coords.lat,
          input.coords.lng
        )
      : null;

  const zoneCode = resolveShippingZoneCode(
    input.deliveryMethod,
    upperCountry,
    input.city,
    distanceKm,
    zones
  );

  const zone =
    zones.find((z) => z.zone_code === zoneCode) ??
    DEFAULT_SHIPPING_ZONES.find((z) => z.zone_code === zoneCode) ??
    DEFAULT_SHIPPING_ZONES[DEFAULT_SHIPPING_ZONES.length - 1];

  const parcelWeightGrams =
    input.itemsWeightGrams > 0 ? input.itemsWeightGrams + PACKAGING_TARE_GRAMS : 0;

  const extraWeightGrams = Math.max(0, parcelWeightGrams - BASE_INCLUDED_WEIGHT_GRAMS);
  const extraHalfKgSteps =
    extraWeightGrams > 0 ? Math.ceil(extraWeightGrams / 500) : 0;

  const baseFeeCents = zone.base_fee_cents;
  const weightSurchargeCents = extraHalfKgSteps * zone.extra_half_kg_cents;
  const rawDeliveryFeeCents = baseFeeCents + weightSurchargeCents;

  const freeThresholdCents = zone.free_threshold_cents;
  const qualifiedForFree =
    zoneCode === "pickup" ||
    (freeThresholdCents !== null && input.subtotalCents >= freeThresholdCents);

  const deliveryFeeCents = qualifiedForFree ? 0 : rawDeliveryFeeCents;
  const amountToFreeShippingCents =
    freeThresholdCents !== null && !qualifiedForFree
      ? Math.max(0, freeThresholdCents - input.subtotalCents)
      : 0;

  // Tax & Incoterms compliance
  const includedVatCents = !isInternational
    ? Math.round((input.subtotalCents * KENYA_VAT_RATE) / (1 + KENYA_VAT_RATE))
    : 0;

  const incoterms = isInternational ? "DAP_EXPORT_ZERO_RATED" : "DOMESTIC_VAT_INCL";
  const taxDisclosure = isInternational
    ? "Zero-rated Kenya export (0% KE VAT). Shipped DAP (Incoterms® 2020): destination import duties, customs brokerage, and local VAT/GST are assessed by your local customs authority on arrival."
    : "Prices include 16% Kenya VAT. Official KRA-compliant order invoice issued upon payment confirmation.";

  return {
    zoneCode,
    zoneLabel: zone.label,
    carrier: zone.carrier,
    etaLabel: zone.eta_label,
    isInternational,
    distanceKm,
    parcelWeightGrams,
    baseFeeCents,
    weightSurchargeCents,
    deliveryFeeCents,
    isFreeShipping: deliveryFeeCents === 0,
    freeThresholdCents,
    amountToFreeShippingCents,
    includedVatCents,
    incoterms,
    taxDisclosure,
    hsCodeSummary: "HS 6109.10 (Cotton Apparel) · 6505.00 (Headwear) · 4202.92 (Canvas Totes)",
  };
}

/** Format KES minor units (cents) into crisp display string: e.g. 450000 -> "KES 4,500" */
export function formatKesCents(cents: number): string {
  const whole = Math.round(cents / 100);
  return `KES ${whole.toLocaleString("en-KE")}`;
}

export interface DispatchSchedule {
  nairobiTimeLabel: string;
  customerTimeZone: string;
  sameDayOpen: boolean;
  headline: string;
  subline: string;
}

/** Deterministic SSR/prerender fallback — avoids unstable new Date() during Next.js 16 prerender */
export function getStaticDispatchSchedule(
  zoneCode: ShippingZoneCode
): DispatchSchedule {
  if (zoneCode === "pickup") {
    return {
      nairobiTimeLabel: "EAT (UTC+3)",
      customerTimeZone: STUDIO_ORIGIN.timezone,
      sameDayOpen: true,
      headline: "Ready for studio pickup within 2 hours during studio hours",
      subline: STUDIO_ORIGIN.hoursLabel,
    };
  }

  const isInternational =
    zoneCode === "east_africa" ||
    zoneCode === "rest_of_africa" ||
    zoneCode === "emea" ||
    zoneCode === "worldwide";

  return {
    nairobiTimeLabel: "EAT (UTC+3)",
    customerTimeZone: STUDIO_ORIGIN.timezone,
    sameDayOpen: true,
    headline: isInternational
      ? "Same-day DHL Express air manifest for orders before 14:00 EAT"
      : "Same-day Nairobi dispatch for orders placed before 16:00 EAT",
    subline: "Dispatch clock calculated in Africa/Nairobi (UTC+3)",
  };
}

/** Time-zone aware studio dispatch SLA computed against Africa/Nairobi (EAT, UTC+3) */
export function getDispatchSchedule(
  zoneCode: ShippingZoneCode,
  customerTimeZone?: string,
  now: Date = new Date()
): DispatchSchedule {
  const tz = customerTimeZone || STUDIO_ORIGIN.timezone;

  const nairobiParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STUDIO_ORIGIN.timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekday = nairobiParts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(nairobiParts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(nairobiParts.find((p) => p.type === "minute")?.value ?? 0);

  const nairobiTimeLabel = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} EAT`;
  const isSunday = weekday === "Sun";
  const isSaturday = weekday === "Sat";

  const isInternational =
    zoneCode === "east_africa" ||
    zoneCode === "rest_of_africa" ||
    zoneCode === "emea" ||
    zoneCode === "worldwide";

  if (zoneCode === "pickup") {
    const open = !isSunday && hour >= 9 && hour < 17;
    return {
      nairobiTimeLabel,
      customerTimeZone: tz,
      sameDayOpen: open,
      headline: open
        ? "Ready for studio pickup today (within 2 hrs)"
        : "Packed for next studio opening (09:00 EAT)",
      subline: `Nairobi Studio Time: ${nairobiTimeLabel} · Mon–Sat 09:00–19:00 EAT`,
    };
  }

  const cutoffHour = isInternational ? 14 : 16;
  const open = !isSunday && (!isInternational || !isSaturday) && hour < cutoffHour;

  if (open) {
    const remainingMins = (cutoffHour - hour) * 60 - minute;
    const remH = Math.floor(remainingMins / 60);
    const remM = remainingMins % 60;
    return {
      nairobiTimeLabel,
      customerTimeZone: tz,
      sameDayOpen: true,
      headline: `Order within ${remH}h ${remM}m for today's ${isInternational ? "DHL Express air" : "Nairobi"} dispatch`,
      subline: `Studio clock: ${nairobiTimeLabel} · Your TZ: ${tz}`,
    };
  }

  return {
    nairobiTimeLabel,
    customerTimeZone: tz,
    sameDayOpen: false,
    headline: isInternational
      ? "Scheduled for next business day DHL air manifest (14:00 EAT)"
      : "Scheduled for tomorrow's morning dispatch wave (09:30 EAT)",
    subline: `Studio clock: ${nairobiTimeLabel} · Your TZ: ${tz}`,
  };
}