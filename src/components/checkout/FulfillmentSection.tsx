"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Globe,
  Loader2,
  MapPin,
  Package,
  Store,
  Truck,
} from "lucide-react";
import { GoogleMap } from "@react-google-maps/api";
import {
  AddressAutocomplete,
  type SelectedPlacePayload,
} from "@/components/checkout/AddressAutocomplete";
import {
  STUDIO_ORIGIN,
  SUPPORTED_COUNTRIES,
  formatKesCents,
  getCountryByCode,
  type DispatchSchedule,
  type ShippingQuote,
} from "@/lib/shipping";

interface FulfillmentSectionProps {
  deliveryMethod: "delivery" | "pickup";
  setDeliveryMethod: (m: "delivery" | "pickup") => void;
  countryCode: string;
  onCountryChange: (code: string) => void;
  city: string;
  setCity: (v: string) => void;
  postalCode: string;
  setPostalCode: (v: string) => void;
  addressText: string;
  setAddressText: (v: string) => void;
  coords: { lat: number; lng: number } | null;
  onPlaceSelected: (payload: SelectedPlacePayload) => void;
  onPinCoordinatesChange: (lat: number, lng: number) => void;
  showMap: boolean;
  setShowMap: (v: boolean) => void;
  isMapsLoaded: boolean;
  mapsLoadError?: Error;
  isLocating: boolean;
  onLiveLocation: () => void;
  quote: ShippingQuote;
  schedule: DispatchSchedule;
}

const DEFAULT_COUNTRY_CENTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  KE: { lat: STUDIO_ORIGIN.lat, lng: STUDIO_ORIGIN.lng, zoom: 13 },
  UG: { lat: 0.3476, lng: 32.5825, zoom: 12 },
  TZ: { lat: -6.7924, lng: 39.2083, zoom: 12 },
  RW: { lat: -1.9441, lng: 30.0619, zoom: 12 },
  ZA: { lat: -26.2041, lng: 28.0473, zoom: 11 },
  NG: { lat: 6.5244, lng: 3.3792, zoom: 11 },
  GB: { lat: 51.5072, lng: -0.1276, zoom: 11 },
  AE: { lat: 25.2048, lng: 55.2708, zoom: 11 },
  US: { lat: 40.7128, lng: -74.006, zoom: 10 },
};

const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#15151a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#15151a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8d8d99" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#26262f" }] },
  { featureType: "road.arterial", elementType: "geometry", stylers: [{ color: "#31313d" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0c0e14" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#17201b" }] },
];

export function FulfillmentSection({
  deliveryMethod,
  setDeliveryMethod,
  countryCode,
  onCountryChange,
  city,
  setCity,
  postalCode,
  setPostalCode,
  addressText,
  setAddressText,
  coords,
  onPlaceSelected,
  onPinCoordinatesChange,
  showMap,
  setShowMap,
  isMapsLoaded,
  mapsLoadError,
  isLocating,
  onLiveLocation,
  quote,
  schedule,
}: FulfillmentSectionProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const country = getCountryByCode(countryCode);
  const canRenderMap =
    Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) &&
    isMapsLoaded &&
    !mapsLoadError;

  const fallbackCenter =
    DEFAULT_COUNTRY_CENTERS[countryCode] ?? { lat: 20, lng: 10, zoom: 3 };

  // Smoothly fly the map whenever autocomplete or GPS updates coords externally
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords || isPanning) return;
    map.panTo(coords);
    const curZoom = map.getZoom() ?? 12;
    if (curZoom < 16) map.setZoom(17);
  }, [coords, isPanning]);

  const handleMapClick = useCallback(
    (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      mapRef.current?.panTo({ lat, lng });
      onPinCoordinatesChange(lat, lng);
    },
    [onPinCoordinatesChange]
  );

  const handleDragEnd = useCallback(() => {
    setIsPanning(false);
    const center = mapRef.current?.getCenter();
    if (!center) return;
    onPinCoordinatesChange(center.lat(), center.lng());
  }, [onPinCoordinatesChange]);

  const isDarkTheme =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") !== "light";

  return (
    <section className="border border-[var(--ny-line)] bg-[var(--ny-surface)]/30 p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-[var(--ny-line)] pb-3.5">
        <h2 className="ny-display flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
          <Globe className="h-3.5 w-3.5 text-[var(--fg-soft)]" />
          <span>02 · Worldwide Delivery or Pickup</span>
        </h2>
        <span className="ny-tnum text-[9px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
          {(quote.parcelWeightGrams / 1000).toFixed(2)} kg parcel
        </span>
      </div>

      {/* Method Toggle */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setDeliveryMethod("delivery")}
          aria-pressed={deliveryMethod === "delivery"}
          className={`flex items-center gap-3 border p-4 text-left transition-colors ${
            deliveryMethod === "delivery"
              ? "border-[var(--fg-strong)] bg-[var(--ny-surface)] text-[var(--fg-strong)]"
              : "border-[var(--ny-line)] text-[var(--fg-soft)] hover:border-[var(--ny-line-strong)]"
          }`}
        >
          <Truck className="h-4 w-4 shrink-0" />
          <div>
            <p className="ny-display text-xs font-medium uppercase tracking-[0.14em]">
              Courier Delivery
            </p>
            <p className="mt-0.5 text-[10px] opacity-70">
              Nairobi, Kenya &amp; Worldwide
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDeliveryMethod("pickup")}
          aria-pressed={deliveryMethod === "pickup"}
          className={`flex items-center gap-3 border p-4 text-left transition-colors ${
            deliveryMethod === "pickup"
              ? "border-[var(--fg-strong)] bg-[var(--ny-surface)] text-[var(--fg-strong)]"
              : "border-[var(--ny-line)] text-[var(--fg-soft)] hover:border-[var(--ny-line-strong)]"
          }`}
        >
          <Store className="h-4 w-4 shrink-0" />
          <div>
            <p className="ny-display text-xs font-medium uppercase tracking-[0.14em]">
              Studio Pickup
            </p>
            <p className="mt-0.5 text-[10px] opacity-70">
              Nairobi · Free (2 hrs)
            </p>
          </div>
        </button>
      </div>

      {/* Live EAT / Local Time Zone Dispatch SLA Banner */}
      <div className="mt-4 flex items-start gap-3 border border-[var(--ny-line)] bg-[var(--bg)]/55 px-3.5 py-3">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-strong)]" />
        <div className="min-w-0 text-[11px]">
          <p className="font-medium text-[var(--fg-strong)]">{schedule.headline}</p>
          <p className="ny-tnum mt-0.5 text-[10px] text-[var(--fg-subtle)]">
            {schedule.subline}
          </p>
        </div>
      </div>

      {deliveryMethod === "pickup" ? (
        <div className="mt-5 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/55 p-4">
          <p className="ny-display text-xs font-semibold uppercase tracking-[0.16em] text-[var(--fg-strong)]">
            {STUDIO_ORIGIN.name}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-soft)]">
            {STUDIO_ORIGIN.address}
          </p>
          <p className="ny-tnum mt-2 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
            {STUDIO_ORIGIN.hoursLabel} · Bring your order number
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Country + City + Postal Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="ny-country"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Country / Destination
              </label>
              <select
                id="ny-country"
                name="countryCode"
                value={countryCode}
                onChange={(e) => onCountryChange(e.target.value)}
                className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--fg-strong)] focus:border-[var(--fg-strong)] focus:outline-none"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ny-city"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                City / Town
              </label>
              <input
                id="ny-city"
                name="city"
                required
                autoComplete="address-level2"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={countryCode === "KE" ? "Nairobi" : "London / New York"}
                className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ny-postal"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Postal / ZIP {country.postalRequired ? "*" : "(Optional)"}
              </label>
              <input
                id="ny-postal"
                name="postalCode"
                required={country.postalRequired}
                autoComplete="postal-code"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder={countryCode === "KE" ? "00100" : "SW1A 1AA / 10001"}
                className="ny-tnum h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>
          </div>

          {/* Street Address + Custom 047 Pin Picker */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]">
                  Street Address &amp; Building
                </label>
                {coords && (
                  <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-emerald-500">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Pin Locked</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onLiveLocation}
                  disabled={isLocating}
                  className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] transition-colors hover:text-[var(--fg-strong)] disabled:opacity-50"
                >
                  {isLocating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Crosshair className="h-3 w-3" />
                  )}
                  <span>Use GPS</span>
                </button>

                {canRenderMap && (
                  <button
                    type="button"
                    onClick={() => setShowMap(!showMap)}
                    className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] underline-offset-4 hover:underline"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{showMap ? "Hide Map" : "Drop Pin on Map"}</span>
                  </button>
                )}
              </div>
            </div>

            <AddressAutocomplete
              countryCode={countryCode}
              isLoaded={isMapsLoaded}
              loadError={mapsLoadError}
              selectedAddress={addressText}
              onLocationSelect={onPlaceSelected}
              onAddressEdit={setAddressText}
            />

            {/* Interactive Custom 047 Pin Map (Zero Marker Deprecations) */}
            {showMap && canRenderMap && (
              <div className="relative mt-3 h-[300px] w-full overflow-hidden border border-[var(--ny-line-strong)]">
                <GoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={coords ?? { lat: fallbackCenter.lat, lng: fallbackCenter.lng }}
                  zoom={coords ? 17 : fallbackCenter.zoom}
                  onLoad={(map) => {
                    mapRef.current = map;
                  }}
                  onUnmount={() => {
                    mapRef.current = null;
                  }}
                  onClick={handleMapClick}
                  onDragStart={() => setIsPanning(true)}
                  onDragEnd={handleDragEnd}
                  options={{
                    disableDefaultUI: true,
                    zoomControl: true,
                    clickableIcons: false,
                    gestureHandling: "greedy",
                    styles: isDarkTheme ? DARK_MAP_STYLES : undefined,
                  }}
                />

                {/* Top Instruction Pill */}
                <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex justify-center">
                  <span className="ny-badge rounded-full px-3 py-1 text-[9px] font-medium uppercase tracking-[0.18em]">
                    {isPanning
                      ? "Release to lock building pin"
                      : "Drag map or tap rooftop to drop 047 pin"}
                  </span>
                </div>

                {/* Custom Branded Nairobi Yetu "047" Center Pin with Lift/Drop Physics */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full"
                >
                  <div
                    className={`flex flex-col items-center transition-transform duration-200 ease-out ${
                      isPanning ? "-translate-y-3 scale-105" : "translate-y-0 scale-100"
                    }`}
                  >
                    {/* Custom 047 Teardrop SVG Pin */}
                    <svg
                      width="44"
                      height="54"
                      viewBox="0 0 44 54"
                      fill="none"
                      className="drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
                    >
                      <path
                        d="M22 2C11.5066 2 3 10.5066 3 21C3 34.25 22 52 22 52C22 52 41 34.25 41 21C41 10.5066 32.4934 2 22 2Z"
                        fill="#0a0a0c"
                        stroke="#f2f0ea"
                        strokeWidth="2.2"
                      />
                      <circle cx="22" cy="20.5" r="11.5" fill="#c93b32" />
                      <text
                        x="22"
                        y="23.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="9"
                        fontWeight="800"
                        letterSpacing="0.8"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        047
                      </text>
                    </svg>
                  </div>

                  {/* Ground Target Reticle & Shadow */}
                  <div className="relative -mt-1 flex items-center justify-center">
                    <span
                      className={`block rounded-full bg-black/55 blur-[2px] transition-all duration-200 ${
                        isPanning ? "h-2 w-5 opacity-45" : "h-1.5 w-3.5 opacity-80"
                      }`}
                    />
                    {!isPanning && coords && (
                      <span className="absolute h-5 w-5 animate-ping rounded-full bg-[#c93b32]/40" />
                    )}
                  </div>
                </div>

                {/* Floating GPS Re-Center Button */}
                <button
                  type="button"
                  onClick={onLiveLocation}
                  disabled={isLocating}
                  aria-label="Pin my current GPS location"
                  className="ny-touch-fab absolute bottom-3 left-3 z-20 inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[10px] font-medium uppercase tracking-[0.16em] active:scale-95"
                >
                  {isLocating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="h-3.5 w-3.5 text-[#c93b32]" />
                  )}
                  <span>Locate Me</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ny-apt"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Apt / Suite / Gate Code (Optional)
              </label>
              <input
                id="ny-apt"
                name="apartmentDetails"
                placeholder="Block B, Floor 3, Door 12"
                className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ny-notes"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Delivery Instructions (Optional)
              </label>
              <input
                id="ny-notes"
                name="notes"
                placeholder="Call on arrival / leave with concierge"
                className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Calculated Zone, Weight & Carrier Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ny-line)] bg-[var(--bg)]/60 px-4 py-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-soft)]" />
              <div>
                <p className="font-medium text-[var(--fg-strong)]">
                  {quote.zoneLabel} · {quote.carrier}
                </p>
                <p className="ny-tnum mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                  ETA: {quote.etaLabel}
                  {quote.distanceKm !== null && countryCode === "KE"
                    ? ` · ${quote.distanceKm.toFixed(1)} km from Studio`
                    : ""}
                  {quote.weightSurchargeCents > 0
                    ? ` · Incl. ${formatKesCents(quote.weightSurchargeCents)} weight tier`
                    : ""}
                </p>
              </div>
            </div>

            <span className="ny-tnum text-xs font-semibold uppercase tracking-[0.12em] text-[var(--fg-strong)]">
              {quote.isFreeShipping ? "FREE" : formatKesCents(quote.deliveryFeeCents)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}