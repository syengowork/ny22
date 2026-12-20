"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useLoadScript } from "@react-google-maps/api";
import {
  clearCart,
  getCartServerSnapshot,
  getCartSnapshot,
  subscribeCart,
  syncCartWithLiveStock,
  type LiveVariantSync,
} from "@/lib/cart-store";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  DEFAULT_SHIPPING_ZONES,
  calculateShippingQuote,
  getCountryByCode,
  getDispatchSchedule,
  getStaticDispatchSchedule,
  type ShippingZoneConfig,
} from "@/lib/shipping";
import { processCheckout } from "@/app/checkout/actions";
import { ContactSection } from "@/components/checkout/ContactSection";
import { FulfillmentSection } from "@/components/checkout/FulfillmentSection";
import {
  PaymentMethodSection,
  type CheckoutPaymentMethod,
} from "@/components/checkout/PaymentMethodSection";
import {
  OrderSummary,
  type CheckoutSummaryItem,
} from "@/components/checkout/OrderSummary";
import type { SelectedPlacePayload } from "@/components/checkout/AddressAutocomplete";

const MAPS_LIBRARIES: "places"[] = ["places"];
const KENYA_PHONE_REGEX = /^(?:254|\+254|0)?(7|1)\d{8}$/;
const INTL_PHONE_REGEX = /^\+?[0-9\s()-]{7,18}$/;

interface LiveVariantQuote {
  unitPriceCents: number;
  weightGrams: number;
  stockQuantity: number;
}

function pickGeocoderComponent(
  comps: google.maps.GeocoderAddressComponent[] | undefined,
  types: string[],
  short = false
): string | undefined {
  if (!comps) return undefined;
  const hit = comps.find((c) => types.some((t) => c.types.includes(t)));
  return hit ? (short ? hit.short_name : hit.long_name) : undefined;
}

export default function CheckoutPage() {
  const router = useRouter();
  const cartItems = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot
  );

  const isSuccessRef = useRef(false);

  const { isLoaded: isMapsLoaded, loadError: mapsLoadError } = useLoadScript({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
    libraries: MAPS_LIBRARIES,
  });

  // Live Supabase pricing, weights & shipping zones
  const [liveMap, setLiveMap] = useState<Record<string, LiveVariantQuote>>({});
  const [zones, setZones] = useState<ShippingZoneConfig[]>(DEFAULT_SHIPPING_ZONES);

  // Client-only clock + detected timezone (prevents Next.js 16 Blocking Route prerender error)
  const [clientClock, setClientClock] = useState<{ now: Date; tz: string } | null>(null);

  // Checkout Form State
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [separateRecipient, setSeparateRecipient] = useState(false);

  const [deliveryMethod, setDeliveryMethod] = useState<"delivery" | "pickup">("delivery");
  const [countryCode, setCountryCode] = useState("KE");
  const [city, setCity] = useState("Nairobi");
  const [postalCode, setPostalCode] = useState("");
  const [addressText, setAddressText] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("mpesa");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Populate live Nairobi/local clock strictly on client mount & tick every 60s
  useEffect(() => {
    const updateClock = () => {
      const tz =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Nairobi";
      setClientClock({ now: new Date(), tz });
    };

    const rafId = window.requestAnimationFrame(updateClock);
    const intervalId = window.setInterval(updateClock, 60_000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
    };
  }, []);

  const productIdsKey = useMemo(
    () => Array.from(new Set(cartItems.map((i) => i.id))).sort().join(","),
    [cartItems]
  );

  // Sync live variant prices, weights & shipping zones from Supabase
  const syncLiveCatalog = useCallback(async () => {
    if (isSuccessRef.current) return;
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const ids = productIdsKey ? productIdsKey.split(",") : [];

      const [zonesRes, varsRes] = await Promise.all([
        supabase.from("shipping_zones").select("*").eq("is_active", true),
        ids.length > 0
          ? supabase
              .from("variants")
              .select(
                "id, product_id, size, price_adjustment_cents, stock_quantity, products(base_price_cents, sale_price_cents, weight_grams)"
              )
              .in("product_id", ids)
          : Promise.resolve({ data: null }),
      ]);

      if (zonesRes.data && zonesRes.data.length > 0) {
        setZones(zonesRes.data as ShippingZoneConfig[]);
      }

      if (varsRes.data) {
        const nextMap: Record<string, LiveVariantQuote> = {};
        const syncPayload: LiveVariantSync[] = [];

        for (const row of varsRes.data as Array<{
          id: string;
          product_id: string;
          size: string;
          price_adjustment_cents: number;
          stock_quantity: number;
          products:
            | { base_price_cents: number; sale_price_cents: number | null; weight_grams: number }
            | { base_price_cents: number; sale_price_cents: number | null; weight_grams: number }[]
            | null;
        }>) {
          const prod = Array.isArray(row.products) ? row.products[0] : row.products;
          if (!prod) continue;
          const base = prod.sale_price_cents ?? prod.base_price_cents;
          const unitPriceCents = base + (row.price_adjustment_cents ?? 0);
          const weightGrams = prod.weight_grams || 350;

          nextMap[`${row.product_id}::${row.size}`] = {
            unitPriceCents,
            weightGrams,
            stockQuantity: row.stock_quantity ?? 0,
          };

          syncPayload.push({
            productId: row.product_id,
            size: row.size,
            variantId: row.id,
            priceKes: Math.round(unitPriceCents / 100),
            weightGrams,
            maxStock: row.stock_quantity ?? 0,
          });
        }

        setLiveMap(nextMap);
        if (syncPayload.length > 0) {
          syncCartWithLiveStock(syncPayload);
        }
      }
    } catch (err) {
      console.warn("[Checkout] Live Supabase sync skipped:", err);
    }
  }, [productIdsKey]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      void syncLiveCatalog();
    });
    const onFocus = () => void syncLiveCatalog();
    window.addEventListener("focus", onFocus);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [syncLiveCatalog]);

  const summaryItems: CheckoutSummaryItem[] = useMemo(
    () =>
      cartItems.map((item) => {
        const live = liveMap[item.key];
        return {
          key: item.key,
          name: item.name,
          colorway: item.colorway,
          size: item.size,
          quantity: item.qty,
          unitPriceCents: live ? live.unitPriceCents : item.priceKes * 100,
          imageSrc: item.imageSrc,
        };
      }),
    [cartItems, liveMap]
  );

  const subtotalCents = useMemo(
    () => summaryItems.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0),
    [summaryItems]
  );

  const itemsWeightGrams = useMemo(
    () =>
      cartItems.reduce((sum, i) => {
        const live = liveMap[i.key];
        return sum + (live ? live.weightGrams : i.weightGrams || 340) * i.qty;
      }, 0),
    [cartItems, liveMap]
  );

  const quote = useMemo(
    () =>
      calculateShippingQuote({
        deliveryMethod,
        countryCode,
        city,
        coords,
        subtotalCents,
        itemsWeightGrams,
        zones,
      }),
    [deliveryMethod, countryCode, city, coords, subtotalCents, itemsWeightGrams, zones]
  );

  const grandTotalCents = subtotalCents + quote.deliveryFeeCents;
  const countryMeta = getCountryByCode(countryCode);

  const schedule = useMemo(
    () =>
      clientClock
        ? getDispatchSchedule(quote.zoneCode, clientClock.tz, clientClock.now)
        : getStaticDispatchSchedule(quote.zoneCode),
    [quote.zoneCode, clientClock]
  );

  const effectivePaymentMethod: CheckoutPaymentMethod =
    countryCode !== "KE" && paymentMethod === "mpesa" ? "card" : paymentMethod;

  const trimmedPhone = phone.replace(/\s+/g, "");
  const phoneError =
    trimmedPhone.length > 3 &&
    (effectivePaymentMethod === "mpesa"
      ? !KENYA_PHONE_REGEX.test(trimmedPhone)
      : !INTL_PHONE_REGEX.test(trimmedPhone));

  const handleCountryChange = (nextCode: string) => {
    setCountryCode(nextCode);
    setCoords(null);
    setAddressText("");
    setCity(nextCode === "KE" ? "Nairobi" : "");
    setPostalCode("");
    if (nextCode !== "KE" && paymentMethod === "mpesa") {
      setPaymentMethod("card");
    }
  };

  const handlePlaceSelected = (payload: SelectedPlacePayload) => {
    setAddressText(payload.address);
    setCoords(payload.coords);
    if (payload.city) setCity(payload.city);
    if (payload.postalCode) setPostalCode(payload.postalCode);
    if (payload.countryCode && payload.countryCode.length === 2) {
      setCountryCode(payload.countryCode.toUpperCase());
    }
    setShowMap(true);
  };

  const reverseGeocodeLatLng = useCallback((lat: number, lng: number) => {
    setCoords({ lat, lng });

    if (!window.google?.maps?.Geocoder) {
      setAddressText(`Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      return;
    }

    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === "OK" && results && results[0]) {
        const first = results[0];
        setAddressText(first.formatted_address);

        const foundCity = pickGeocoderComponent(first.address_components, [
          "locality",
          "postal_town",
          "administrative_area_level_2",
          "administrative_area_level_1",
        ]);
        const foundPostal = pickGeocoderComponent(first.address_components, [
          "postal_code",
        ]);
        const foundCountry = pickGeocoderComponent(
          first.address_components,
          ["country"],
          true
        );

        if (foundCity) setCity(foundCity);
        if (foundPostal) setPostalCode(foundPostal);
        if (foundCountry && foundCountry.length === 2) {
          setCountryCode(foundCountry.toUpperCase());
        }
      } else {
        setAddressText(`Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      }
    });
  }, []);

  const handleLiveLocation = () => {
    if (!navigator.geolocation) {
      setError("Your browser does not support GPS location.");
      return;
    }
    setError(null);
    setIsLocating(true);
    setShowMap(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        reverseGeocodeLatLng(pos.coords.latitude, pos.coords.longitude);
        setIsLocating(false);
      },
      (geoErr) => {
        setIsLocating(false);
        setError(
          geoErr.code === 1
            ? "Location permission denied. Allow location access or search your street manually."
            : "Could not lock GPS signal. Search your street or drag the 047 pin on the map."
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError("Please accept the dispatch and payment terms to continue.");
      return;
    }
    if (phoneError || !trimmedPhone) {
      setError(
        effectivePaymentMethod === "mpesa"
          ? "Please enter a valid Kenyan M-Pesa number (e.g. 0712 345 678)."
          : "Please enter a valid phone number with country code."
      );
      document.getElementById("ny-customer-phone")?.focus();
      return;
    }

    setLoading(true);
    const formData = new FormData(e.currentTarget);
    formData.set("deliveryMethod", deliveryMethod);
    formData.set("paymentMethod", effectivePaymentMethod);
    formData.set("countryCode", countryCode);
    formData.set("city", city);
    formData.set("streetAddress", addressText);
    if (coords) {
      formData.set("coordinates", `${coords.lat},${coords.lng}`);
    }

    const lines = cartItems.map((item) => ({
      productId: item.id,
      size: item.size,
      quantity: item.qty,
    }));

    try {
      const result = await processCheckout(formData, lines, grandTotalCents);

      if (result.success && result.orderNumber && result.trackingToken) {
        isSuccessRef.current = true;
        clearCart();

        if (result.authorizationUrl) {
          window.location.href = result.authorizationUrl;
          return;
        }

        const warnParam = result.warning
          ? `&warn=${encodeURIComponent(result.warning)}`
          : "";
        router.push(
          `/track-order/${encodeURIComponent(result.orderNumber)}?token=${encodeURIComponent(result.trackingToken)}${warnParam}`
        );
        return;
      }

      setError(result.error || "Checkout could not be completed. Please try again.");
      if (result.triggerSync) {
        void syncLiveCatalog();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network interruption. Please try again."
      );
    } finally {
      if (!isSuccessRef.current) setLoading(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <main
        id="main-content"
        className="ny-section flex min-h-[82svh] flex-col items-center justify-center px-6 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top))] text-center"
      >
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
          047 Checkout
        </p>
        <h1 className="ny-display mt-3 text-2xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-3xl">
          Your Bag is Empty
        </h1>
        <p className="mt-2 max-w-[34ch] text-xs text-[var(--fg-soft)]">
          Explore the Nairobi Edition tees, 047 kits, and headwear archive before checking out.
        </p>
        <Link href="/shop" className="ny-pill mt-6 h-11 px-6">
          <span>Return to Shop</span>
        </Link>
      </main>
    );
  }

  const isSubmitDisabled =
    loading ||
    !acceptedTerms ||
    phoneError ||
    !customerName.trim() ||
    !customerEmail.trim() ||
    !trimmedPhone ||
    (deliveryMethod === "delivery" &&
      (!addressText.trim() ||
        !city.trim() ||
        (countryMeta.postalRequired && !postalCode.trim())));

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="ny-section min-h-screen w-full pb-28 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+24px)] lg:pb-20"
    >
      <div className="ny-wrap">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/shop"
            className="ny-ulink inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Shop</span>
          </Link>
          <span className="border border-[var(--ny-line)] px-2.5 py-1 text-[9px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            047
          </span>
        </div>

        <h1 className="ny-display mb-8 text-3xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-4xl">
          CHECKOUT
        </h1>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <form
            id="ny-checkout-form"
            onSubmit={handleSubmit}
            className="space-y-6 lg:col-span-7"
          >
            <ContactSection
              customerName={customerName}
              setCustomerName={setCustomerName}
              customerEmail={customerEmail}
              setCustomerEmail={setCustomerEmail}
              phone={phone}
              setPhone={setPhone}
              phoneError={phoneError}
              isMpesa={effectivePaymentMethod === "mpesa"}
              dialCode={countryMeta.dialCode}
              separateRecipient={separateRecipient}
              setSeparateRecipient={setSeparateRecipient}
            />

            <FulfillmentSection
              deliveryMethod={deliveryMethod}
              setDeliveryMethod={setDeliveryMethod}
              countryCode={countryCode}
              onCountryChange={handleCountryChange}
              city={city}
              setCity={setCity}
              postalCode={postalCode}
              setPostalCode={setPostalCode}
              addressText={addressText}
              setAddressText={setAddressText}
              coords={coords}
              onPlaceSelected={handlePlaceSelected}
              onPinCoordinatesChange={reverseGeocodeLatLng}
              showMap={showMap}
              setShowMap={setShowMap}
              isMapsLoaded={isMapsLoaded}
              mapsLoadError={mapsLoadError}
              isLocating={isLocating}
              onLiveLocation={handleLiveLocation}
              quote={quote}
              schedule={schedule}
            />

            <PaymentMethodSection
              paymentMethod={effectivePaymentMethod}
              setPaymentMethod={setPaymentMethod}
              countryCode={countryCode}
            />
          </form>

          <div className="lg:col-span-5">
            <OrderSummary
              items={summaryItems}
              subtotalCents={subtotalCents}
              quote={quote}
              grandTotalCents={grandTotalCents}
              paymentMethod={effectivePaymentMethod}
              phone={phone}
              loading={loading}
              error={error}
              mobileOpen={mobileSummaryOpen}
              setMobileOpen={setMobileSummaryOpen}
              acceptedTerms={acceptedTerms}
              setAcceptedTerms={setAcceptedTerms}
              isSubmitDisabled={isSubmitDisabled}
            />
          </div>
        </div>
      </div>
    </main>
  );
}