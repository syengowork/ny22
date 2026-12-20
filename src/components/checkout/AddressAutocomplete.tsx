"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search, X } from "lucide-react";

export interface SelectedPlacePayload {
  address: string;
  coords: { lat: number; lng: number };
  city?: string;
  postalCode?: string;
  countryCode?: string;
}

interface AddressAutocompleteProps {
  countryCode: string;
  isLoaded: boolean;
  loadError?: Error;
  selectedAddress: string;
  onLocationSelect: (payload: SelectedPlacePayload) => void;
  onAddressEdit: (address: string) => void;
}

interface ModernAddressComponent {
  longText?: string;
  shortText?: string;
  types: string[];
}

interface ModernPlaceInstance {
  formattedAddress?: string;
  displayName?: string;
  location?: google.maps.LatLng;
  addressComponents?: ModernAddressComponent[];
  fetchFields: (opts: { fields: string[] }) => Promise<void>;
}

interface ModernPlacePrediction {
  placeId: string;
  text?: { text?: string };
  mainText?: { text?: string };
  secondaryText?: { text?: string };
  toPlace: () => ModernPlaceInstance;
}

interface ModernPlacesApi {
  AutocompleteSessionToken?: new () => unknown;
  AutocompleteSuggestion?: {
    fetchAutocompleteSuggestions: (request: {
      input: string;
      sessionToken?: unknown;
      includedRegionCodes?: string[];
    }) => Promise<{ suggestions: Array<{ placePrediction?: ModernPlacePrediction }> }>;
  };
}

interface SuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  prediction?: ModernPlacePrediction;
  geocoderResult?: google.maps.GeocoderResult;
}

function pickFromModern(
  comps: ModernAddressComponent[] | undefined,
  types: string[],
  short = false
): string | undefined {
  if (!comps) return undefined;
  const hit = comps.find((c) => types.some((t) => c.types.includes(t)));
  return hit ? (short ? hit.shortText : hit.longText) : undefined;
}

function pickFromGeocoder(
  comps: google.maps.GeocoderAddressComponent[] | undefined,
  types: string[],
  short = false
): string | undefined {
  if (!comps) return undefined;
  const hit = comps.find((c) => types.some((t) => c.types.includes(t)));
  return hit ? (short ? hit.short_name : hit.long_name) : undefined;
}

function geocoderResultToPayload(
  result: google.maps.GeocoderResult
): SelectedPlacePayload {
  const loc = result.geometry.location;
  const comps = result.address_components;
  return {
    address: result.formatted_address,
    coords: { lat: loc.lat(), lng: loc.lng() },
    city: pickFromGeocoder(comps, [
      "locality",
      "postal_town",
      "administrative_area_level_2",
      "administrative_area_level_1",
    ]),
    postalCode: pickFromGeocoder(comps, ["postal_code"]),
    countryCode: pickFromGeocoder(comps, ["country"], true),
  };
}

export function AddressAutocomplete({
  countryCode,
  isLoaded,
  loadError,
  selectedAddress,
  onLocationSelect,
  onAddressEdit,
}: AddressAutocompleteProps) {
  const hasApiKey = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
  const mapsReady = hasApiKey && isLoaded && !loadError;

  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const requestSeqRef = useRef(0);

  // Close dropdown on outside click & clear pending debounce on unmount
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  // Reset session token & pending search when destination country changes
  useEffect(() => {
    sessionTokenRef.current = null;
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
  }, [countryCode]);

  const runGeocoderSearch = useCallback(
    async (query: string): Promise<SuggestionItem[]> => {
      if (!window.google?.maps?.Geocoder) return [];
      const geocoder = new window.google.maps.Geocoder();
      return new Promise((resolve) => {
        geocoder.geocode(
          {
            address: query,
            componentRestrictions: { country: countryCode.toUpperCase() },
          },
          (results, status) => {
            if (status !== "OK" || !results) {
              resolve([]);
              return;
            }
            resolve(
              results.slice(0, 5).map((r) => {
                const parts = r.formatted_address.split(",");
                return {
                  id: r.place_id || r.formatted_address,
                  mainText: parts[0]?.trim() || r.formatted_address,
                  secondaryText: parts.slice(1).join(",").trim(),
                  fullText: r.formatted_address,
                  geocoderResult: r,
                };
              })
            );
          }
        );
      });
    },
    [countryCode]
  );

  const fetchSuggestions = useCallback(
    async (input: string) => {
      const trimmed = input.trim();
      if (!mapsReady || trimmed.length < 3) {
        setSuggestions([]);
        setOpen(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      setSearching(true);

      try {
        const placesNs = window.google?.maps?.places as unknown as
          | ModernPlacesApi
          | undefined;

        if (placesNs?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
          if (!sessionTokenRef.current && placesNs.AutocompleteSessionToken) {
            sessionTokenRef.current = new placesNs.AutocompleteSessionToken();
          }

          const { suggestions: raw } =
            await placesNs.AutocompleteSuggestion.fetchAutocompleteSuggestions({
              input: trimmed,
              sessionToken: sessionTokenRef.current ?? undefined,
              includedRegionCodes: [countryCode.toUpperCase()],
            });

          if (seq !== requestSeqRef.current) return;

          const items: SuggestionItem[] = raw
            .map((entry) => entry.placePrediction)
            .filter((p): p is ModernPlacePrediction => Boolean(p))
            .slice(0, 6)
            .map((prediction) => {
              const full = prediction.text?.text || "";
              return {
                id: prediction.placeId || full,
                mainText: prediction.mainText?.text || full,
                secondaryText: prediction.secondaryText?.text || "",
                fullText: full,
                prediction,
              };
            });

          setSuggestions(items);
          setHighlightIdx(-1);
          setOpen(items.length > 0);
          return;
        }

        const geoItems = await runGeocoderSearch(trimmed);
        if (seq !== requestSeqRef.current) return;
        setSuggestions(geoItems);
        setHighlightIdx(-1);
        setOpen(geoItems.length > 0);
      } catch {
        const geoItems = await runGeocoderSearch(trimmed);
        if (seq !== requestSeqRef.current) return;
        setSuggestions(geoItems);
        setHighlightIdx(-1);
        setOpen(geoItems.length > 0);
      } finally {
        if (seq === requestSeqRef.current) setSearching(false);
      }
    },
    [countryCode, mapsReady, runGeocoderSearch]
  );

  const handleSelectItem = useCallback(
    async (item: SuggestionItem) => {
      setOpen(false);
      setSuggestions([]);
      onAddressEdit(item.fullText);

      // 1. Modern Place Details resolution
      if (item.prediction) {
        try {
          const place = item.prediction.toPlace();
          await place.fetchFields({
            fields: ["formattedAddress", "location", "addressComponents", "displayName"],
          });
          sessionTokenRef.current = null;

          if (place.location) {
            onLocationSelect({
              address: place.formattedAddress || item.fullText,
              coords: {
                lat: place.location.lat(),
                lng: place.location.lng(),
              },
              city: pickFromModern(place.addressComponents, [
                "locality",
                "postal_town",
                "administrative_area_level_2",
                "administrative_area_level_1",
              ]),
              postalCode: pickFromModern(place.addressComponents, ["postal_code"]),
              countryCode: pickFromModern(place.addressComponents, ["country"], true),
            });
            return;
          }
        } catch (err) {
          console.warn("[AddressAutocomplete] Place fetchFields fallback:", err);
        }
      }

      // 2. Geocoder result resolution
      if (item.geocoderResult) {
        onLocationSelect(geocoderResultToPayload(item.geocoderResult));
        return;
      }

      // 3. Direct geocode fallback by address string (non-recursive)
      const fallback = await runGeocoderSearch(item.fullText);
      if (fallback[0]?.geocoderResult) {
        onLocationSelect(geocoderResultToPayload(fallback[0].geocoderResult));
      }
    },
    [onAddressEdit, onLocationSelect, runGeocoderSearch]
  );

  const handleManualLocate = async () => {
    const trimmed = selectedAddress.trim();
    if (!mapsReady || trimmed.length < 3) return;
    setSearching(true);
    try {
      const hits = await runGeocoderSearch(trimmed);
      if (hits[0]?.geocoderResult) {
        setOpen(false);
        setSuggestions([]);
        onLocationSelect(geocoderResultToPayload(hits[0].geocoderResult));
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <MapPin
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)]"
        size={15}
      />

      <input
        name="streetAddress"
        required
        value={selectedAddress}
        onFocus={() => {
          if (suggestions.length > 0) setOpen(true);
        }}
        onChange={(e) => {
          const text = e.target.value;
          onAddressEdit(text);
          if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
          debounceRef.current = window.setTimeout(() => {
            void fetchSuggestions(text);
          }, 260);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (open && suggestions.length > 0) {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlightIdx((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlightIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
            } else if (e.key === "Enter" && highlightIdx >= 0) {
              e.preventDefault();
              void handleSelectItem(suggestions[highlightIdx]);
            }
          }
        }}
        placeholder={
          countryCode === "KE"
            ? "Search road, estate, or landmark (e.g. Kilimani, Westlands)..."
            : "Search street address, building, or postal district..."
        }
        autoComplete="street-address"
        className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 pl-10 pr-24 text-xs tracking-[0.03em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
      />

      {/* Right Utility Cluster: Spinner, Clear & Quick Locate */}
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {searching && (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--fg-soft)]" />
        )}
        {selectedAddress && !searching && (
          <button
            type="button"
            onClick={() => {
              onAddressEdit("");
              setSuggestions([]);
              setOpen(false);
            }}
            aria-label="Clear address"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--fg-subtle)] hover:text-[var(--fg-strong)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {mapsReady && selectedAddress.trim().length >= 3 && (
          <button
            type="button"
            onClick={() => void handleManualLocate()}
            aria-label="Locate typed address on map"
            className="inline-flex h-7 items-center gap-1 border border-[var(--ny-line-strong)] bg-[var(--bg)] px-2 text-[9px] font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)]"
          >
            <Search className="h-3 w-3" />
            <span className="hidden sm:inline">Find</span>
          </button>
        )}
      </div>

      {/* Live Suggestions Dropdown */}
      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          data-lenis-prevent
          className="ny-popover absolute z-50 mt-1.5 max-h-64 w-full overflow-y-auto overscroll-contain rounded-xl py-1"
        >
          {suggestions.map((item, idx) => (
            <li key={item.id} role="option" aria-selected={idx === highlightIdx}>
              <button
                type="button"
                onClick={() => void handleSelectItem(item)}
                className={`flex w-full items-start gap-2.5 border-b border-[var(--ny-line)] px-3.5 py-2.5 text-left transition-colors last:border-b-0 ${
                  idx === highlightIdx
                    ? "bg-[var(--ny-surface)] text-[var(--fg-strong)]"
                    : "text-[var(--fg)] hover:bg-[var(--ny-surface)]"
                }`}
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-subtle)]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[var(--fg-strong)]">
                    {item.mainText}
                  </p>
                  {item.secondaryText && (
                    <p className="truncate text-[10px] text-[var(--fg-soft)]">
                      {item.secondaryText}
                    </p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}