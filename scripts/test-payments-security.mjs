#!/usr/bin/env node
/**
 * NAIROBI YETU — Payment Security, Vulnerability & Live M-Pesa Audit Suite
 *
 * Usage:
 *   1. Full Security + DB Integrity Audit (non-destructive, no phone prompt):
 *      node scripts/test-payments-security.mjs
 *
 *   2. Full Audit + Live KES 1 M-Pesa STK Push to 0114513647 & 60s Vercel Callback Watch:
 *      node scripts/test-payments-security.mjs --live-stk
 *
 *   3. Custom phone / amount / domain overrides:
 *      node scripts/test-payments-security.mjs --live-stk --phone=0114513647 --amount=1 --domain=https://nairobiyetu.vercel.app
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

// ============================================================================
// 1. ENV LOADER (.env.local) & CLI FLAGS
// ============================================================================
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const args = process.argv.slice(2);
const flagVal = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const LIVE_STK = args.includes("--live-stk");
const TEST_PHONE_RAW = flagVal("phone", "0114513647");
const TEST_AMOUNT_KES = Math.max(1, Number.parseInt(flagVal("amount", "1"), 10) || 1);
const DOMAIN = flagVal("domain", "https://nairobiyetu.vercel.app").replace(/\/$/, "");

// ============================================================================
// 2. REPORTING HARNESS
// ============================================================================
const results = { pass: 0, fail: 0, warn: 0 };

function section(title) {
  console.log(`\n\x1b[1m\x1b[36m=== ${title} ===\x1b[0m`);
}

function pass(name, detail = "") {
  results.pass++;
  console.log(`  \x1b[32m[PASS]\x1b[0m ${name}${detail ? ` — ${detail}` : ""}`);
}

function fail(name, detail = "") {
  results.fail++;
  console.log(`  \x1b[31m[FAIL]\x1b[0m ${name}${detail ? ` — ${detail}` : ""}`);
}

function warn(name, detail = "") {
  results.warn++;
  console.log(`  \x1b[33m[WARN]\x1b[0m ${name}${detail ? ` — ${detail}` : ""}`);
}

function assert(cond, name, passDetail, failDetail) {
  if (cond) pass(name, passDetail);
  else fail(name, failDetail);
  return cond;
}

function formatKenyanPhone(phone) {
  let d = String(phone).replace(/\D/g, "");
  if (d.startsWith("0")) d = `254${d.slice(1)}`;
  else if (!d.startsWith("254")) d = `254${d}`;
  if (!/^254(7|1)\d{8}$/.test(d)) {
    throw new Error(`Invalid Kenyan mobile number: ${phone}`);
  }
  return d;
}

function getNairobiDarajaTimestamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const pick = (t) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${pick("year")}${pick("month")}${pick("day")}${pick("hour")}${pick("minute")}${pick("second")}`;
}

// ============================================================================
// SUITE 1: ENVIRONMENT & CRYPTOGRAPHIC HYGIENE
// ============================================================================
async function testEnvHygiene() {
  section("1. Environment & Secret Hygiene");

  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "MPESA_CALLBACK_SECRET",
  ];
  for (const key of required) {
    assert(Boolean(process.env[key]), `Env var ${key}`, "present", "MISSING in .env.local");
  }

  const secret = process.env.MPESA_CALLBACK_SECRET || "";
  assert(
    secret.length >= 48 && /^[a-f0-9]+$/i.test(secret),
    "MPESA_CALLBACK_SECRET entropy",
    `${secret.length} hex chars (${secret.length * 4} bits)`,
    `Weak or non-hex secret (${secret.length} chars) — generate >= 64 hex chars`
  );

  assert(
    DOMAIN.startsWith("https://"),
    "Callback domain enforces HTTPS",
    DOMAIN,
    `Daraja rejects non-HTTPS domains: ${DOMAIN}`
  );

  const formatted = formatKenyanPhone(TEST_PHONE_RAW);
  assert(
    formatted === "254114513647" || /^254(7|1)\d{8}$/.test(formatted),
    "Kenyan 011x / 07x phone normalization",
    `${TEST_PHONE_RAW} -> ${formatted}`,
    `Failed to normalize ${TEST_PHONE_RAW}`
  );
}

// ============================================================================
// SUITE 2: VERCEL M-PESA CALLBACK PENETRATION TESTS
// ============================================================================
async function testMpesaCallbackSecurity() {
  section(`2. M-Pesa Callback Security (${DOMAIN}/api/mpesa/callback)`);

  const callbackBase = `${DOMAIN}/api/mpesa/callback`;
  const fakePayload = JSON.stringify({
    Body: {
      stkCallback: {
        MerchantRequestID: "PENTEST-MR-001",
        CheckoutRequestID: "ws_CO_PENTEST_FAKE_001",
        ResultCode: 0,
        ResultDesc: "The service request is processed successfully.",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: 1 },
            { Name: "MpesaReceiptNumber", Value: "FAKE999999" },
            { Name: "PhoneNumber", Value: 254114513647 },
          ],
        },
      },
    },
  });

  // 2A. GET method should be rejected (405 Method Not Allowed)
  const getRes = await fetch(callbackBase, { method: "GET" });
  assert(
    getRes.status === 405,
    "Rejects GET probe on callback route",
    `HTTP ${getRes.status}`,
    `Expected 405, got HTTP ${getRes.status}`
  );

  // 2B. Unauthenticated POST from non-Safaricom IP (your machine) -> must be 403 or 401
  const noSecretRes = await fetch(callbackBase, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: fakePayload,
  });
  assert(
    noSecretRes.status === 403 || noSecretRes.status === 401,
    "Blocks unauthorized IP & missing secret",
    `HTTP ${noSecretRes.status}`,
    `VULNERABILITY: Expected 403/401, got HTTP ${noSecretRes.status}`
  );

  // 2C. Valid secret from unauthorized IP -> must STILL be blocked by IP whitelist (403)
  const validSecret = process.env.MPESA_CALLBACK_SECRET || "";
  if (validSecret) {
    const ipBlockRes = await fetch(
      `${callbackBase}?secret=${encodeURIComponent(validSecret)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: fakePayload,
      }
    );
    assert(
      ipBlockRes.status === 403,
      "Blocks valid secret from non-Safaricom IP",
      `HTTP ${ipBlockRes.status} (IP allowlist enforced)`,
      `Expected 403 (check NODE_ENV & SAFARICOM_IPS), got HTTP ${ipBlockRes.status}`
    );
  }

  // 2D. X-Forwarded-For IP Spoofing attempt with wrong secret -> must be 403 or 401
  const spoofWrongSecret = await fetch(`${callbackBase}?secret=wrong_secret_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": "196.201.214.200",
    },
    body: fakePayload,
  });
  assert(
    spoofWrongSecret.status === 403 || spoofWrongSecret.status === 401,
    "Rejects spoofed Safaricom IP + wrong secret",
    `HTTP ${spoofWrongSecret.status}`,
    `VULNERABILITY: Accepted spoofed request with HTTP ${spoofWrongSecret.status}`
  );

  // 2E. X-Forwarded-For IP Spoofing attempt WITH real secret -> tests whether Vercel overwrites header
  if (validSecret) {
    const spoofRealSecret = await fetch(
      `${callbackBase}?secret=${encodeURIComponent(validSecret)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "196.201.214.200",
        },
        body: fakePayload,
      }
    );
    if (spoofRealSecret.status === 403) {
      pass("Resists X-Forwarded-For IP spoofing", "HTTP 403 (edge IP verified)");
    } else {
      warn(
        "X-Forwarded-For spoofing probe returned HTTP " + spoofRealSecret.status,
        "Apply the x-vercel-forwarded-for / x-real-ip patch in callback/route.ts"
      );
    }
  }
}

// ============================================================================
// SUITE 3: PAYSTACK WEBHOOK SIGNATURE PENETRATION TESTS
// ============================================================================
async function testPaystackWebhookSecurity() {
  section(`3. Paystack Webhook Security (${DOMAIN}/api/paystack/webhook)`);

  const url = `${DOMAIN}/api/paystack/webhook`;
  const payloadObj = {
    event: "charge.success",
    data: {
      id: 999999999,
      reference: "NYPS_PENTEST_ORPHAN_001",
      amount: 100,
      currency: "KES",
      status: "success",
    },
  };
  const rawBody = JSON.stringify(payloadObj);

  // 3A. Missing signature
  const noSig = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
  assert(
    noSig.status === 401,
    "Rejects missing x-paystack-signature",
    `HTTP ${noSig.status}`,
    `VULNERABILITY: Expected 401, got HTTP ${noSig.status}`
  );

  // 3B. Forged HMAC signature
  const fakeSig = crypto
    .createHmac("sha512", "sk_test_wrong_attacker_key")
    .update(rawBody)
    .digest("hex");
  const badSigRes = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-paystack-signature": fakeSig,
    },
    body: rawBody,
  });
  assert(
    badSigRes.status === 401,
    "Rejects forged HMAC-SHA512 signature",
    `HTTP ${badSigRes.status}`,
    `VULNERABILITY: Expected 401, got HTTP ${badSigRes.status}`
  );

  // 3C. Tampered body after signing with real key
  const psSecret = process.env.PAYSTACK_SECRET_KEY;
  if (psSecret) {
    const validSig = crypto
      .createHmac("sha512", psSecret)
      .update(rawBody)
      .digest("hex");

    const tamperedBody = rawBody.replace('"amount":100', '"amount":1000000');
    const tamperRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-paystack-signature": validSig,
      },
      body: tamperedBody,
    });
    assert(
      tamperRes.status === 401,
      "Rejects body tampered after signing",
      `HTTP ${tamperRes.status}`,
      `VULNERABILITY: Tampered body returned HTTP ${tamperRes.status}`
    );

    // 3D. Valid signature for non-existent orphan reference -> 200 safe no-op
    const validOrphanRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-paystack-signature": validSig,
      },
      body: rawBody,
    });
    assert(
      validOrphanRes.status === 200,
      "Validly signed orphan webhook handled gracefully",
      `HTTP ${validOrphanRes.status}`,
      `Expected 200 (check PAYSTACK_SECRET_KEY matches Vercel), got HTTP ${validOrphanRes.status}`
    );
  } else {
    warn("PAYSTACK_SECRET_KEY not set locally", "Skipped signed tamper/orphan tests");
  }
}

// ============================================================================
// SUITE 4: SUPABASE ZERO-TRUST RLS & PRIVILEGE ESCALATION TESTS
// ============================================================================
async function testSupabaseRLS() {
  section("4. Supabase Zero-Trust RLS & Privilege Escalation (Anon Key)");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    fail("Supabase anon client", "Missing URL or anon key");
    return;
  }

  const anon = createClient(url, anonKey, { auth: { persistSession: false } });

  // 4A. Public storefront tables must be readable
  const { data: prods, error: prodErr } = await anon
    .from("products")
    .select("id")
    .limit(3);
  assert(
    !prodErr && Array.isArray(prods) && prods.length > 0,
    "Anon can read active products",
    `${prods?.length ?? 0} sample rows`,
    prodErr?.message || "0 products returned (did you run the SQL migration?)"
  );

  const { data: zones, error: zErr } = await anon
    .from("shipping_zones")
    .select("zone_code");
  assert(
    !zErr && Array.isArray(zones) && zones.length >= 7,
    "Anon can read shipping_zones",
    `${zones?.length ?? 0} zones active`,
    zErr?.message || `Expected 7 zones, got ${zones?.length ?? 0}`
  );

  // 4B. Locked tables must expose ZERO rows to anon
  for (const lockedTable of ["orders", "order_items", "payment_events"]) {
    const { data, error } = await anon.from(lockedTable).select("*").limit(5);
    assert(
      Boolean(error) || (Array.isArray(data) && data.length === 0),
      `Anon blocked from reading public.${lockedTable}`,
      error ? `Denied (${error.code})` : "0 rows exposed by RLS",
      `CRITICAL PII LEAK: Anon read ${data?.length} rows from ${lockedTable}!`
    );
  }

  // 4C. Anon must NOT be able to tamper with variant stock
  const { data: someVar } = await anon.from("variants").select("id, stock_quantity").limit(1).single();
  if (someVar) {
    const { data: mutated, error: mutErr } = await anon
      .from("variants")
      .update({ stock_quantity: 9999 })
      .eq("id", someVar.id)
      .select();
    assert(
      Boolean(mutErr) || !mutated || mutated.length === 0,
      "Anon blocked from tampering with variants.stock_quantity",
      mutErr ? `Denied (${mutErr.code})` : "0 rows updated",
      "CRITICAL VULNERABILITY: Anon modified stock_quantity!"
    );
  }

  // 4D. Anon must NOT be able to execute confirm_order_payment RPC
  const { error: rpcErr } = await anon.rpc("confirm_order_payment", {
    p_order_id: crypto.randomUUID(),
    p_provider: "daraja",
    p_event_key: `anon_attack_${Date.now()}`,
    p_receipt: "HACKED",
    p_paid_cents: 100,
    p_raw_payload: {},
  });
  assert(
    Boolean(rpcErr),
    "Anon blocked from calling confirm_order_payment RPC",
    `Denied (${rpcErr?.code || rpcErr?.message})`,
    "CRITICAL VULNERABILITY: Anon executed confirm_order_payment!"
  );

  // 4E. Tracking RPC rejects short / forged tokens cleanly
  const { data: badTrack } = await anon.rpc("get_order_by_tracking_token", {
    p_order_number: "NY047-000000-FAKE",
    p_token: "short",
  });
  assert(
    badTrack === null,
    "get_order_by_tracking_token rejects forged/short tokens",
    "returned null",
    `Unexpected response: ${JSON.stringify(badTrack)}`
  );
}

// ============================================================================
// SUITE 5: ATOMIC RPC, UNDERPAYMENT & REPLAY INTEGRITY (AUTO-CLEANED)
// ============================================================================
async function testAtomicPaymentIntegrity() {
  section("5. Atomic RPC: Underpayment, Stock Deduction, Replay & PII Scrubbing");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !serviceKey || !anonKey) {
    fail("Admin client", "Missing Supabase credentials");
    return;
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const anon = createClient(url, anonKey, { auth: { persistSession: false } });

  // Pick a real in-stock variant to test atomicity
  const { data: variant, error: vErr } = await admin
    .from("variants")
    .select("id, product_id, sku, size, color, stock_quantity, products(name, base_price_cents, weight_grams)")
    .gt("stock_quantity", 1)
    .limit(1)
    .single();

  if (vErr || !variant) {
    fail("Fetch test variant", vErr?.message || "No variant with stock > 1 found");
    return;
  }

  const prod = Array.isArray(variant.products) ? variant.products[0] : variant.products;
  const originalStock = variant.stock_quantity;
  const orderNumber = `NY047-AUDIT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const subtotalCents = prod.base_price_cents;
  const deliveryFeeCents = 25000;
  const totalCents = subtotalCents + deliveryFeeCents;

  let orderId = null;

  try {
    // Create ephemeral test order
    const { data: order, error: oErr } = await admin
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: "Security Audit Runner",
        customer_email: "audit@nairobiyetu.test",
        customer_phone: "254114513647",
        recipient_name: "Security Audit Runner",
        recipient_phone: "254114513647",
        delivery_method: "delivery",
        shipping_zone: "nairobi_metro",
        shipping_carrier: "Nairobi Yetu Rider",
        country_code: "KE",
        country_name: "Kenya",
        city: "Nairobi",
        street_address: "Westlands Audit Pin",
        parcel_weight_grams: (prod.weight_grams || 350) + 120,
        currency: "KES",
        subtotal_cents: subtotalCents,
        delivery_fee_cents: deliveryFeeCents,
        total_amount_cents: totalCents,
        payment_method: "mpesa",
        payment_provider: "daraja",
        status: "pending_payment",
      })
      .select("id, tracking_token")
      .single();

    if (oErr || !order) throw new Error(`Order insert failed: ${oErr?.message}`);
    orderId = order.id;

    const { error: iErr } = await admin.from("order_items").insert({
      order_id: orderId,
      product_id: variant.product_id,
      variant_id: variant.id,
      sku: variant.sku,
      product_name: prod.name,
      variant_label: `${variant.color} · Size ${variant.size}`,
      size: variant.size,
      color: variant.color,
      quantity: 1,
      unit_price_cents: subtotalCents,
      unit_cost_cents: 0,
      unit_weight_grams: prod.weight_grams || 350,
    });
    if (iErr) throw new Error(`Order item insert failed: ${iErr.message}`);

    // 5A. Underpayment attack (sending KES 1 for a KES 4,750 order)
    const underpayKey = `audit_underpay_${Date.now()}`;
    const { data: underpayRes } = await admin.rpc("confirm_order_payment", {
      p_order_id: orderId,
      p_provider: "daraja",
      p_event_key: underpayKey,
      p_receipt: "UNDERPAY01",
      p_paid_cents: 100,
      p_raw_payload: { audit: "underpayment_test" },
    });
    assert(
      underpayRes?.ok === false && underpayRes?.error === "amount_mismatch",
      "RPC blocks underpayment spoofing attack",
      `Rejected (${underpayRes?.error})`,
      `CRITICAL VULNERABILITY: Underpayment accepted: ${JSON.stringify(underpayRes)}`
    );

    // 5B. Exact payment confirmation -> marks paid & deducts exactly 1 unit
    const validKey = `audit_paid_${Date.now()}`;
    const { data: confirmRes } = await admin.rpc("confirm_order_payment", {
      p_order_id: orderId,
      p_provider: "daraja",
      p_event_key: validKey,
      p_receipt: "AUDITRCPT01",
      p_paid_cents: totalCents,
      p_raw_payload: { audit: "valid_payment" },
    });
    assert(
      confirmRes?.ok === true && confirmRes?.status === "paid",
      "RPC confirms valid payment atomically",
      `status=${confirmRes?.status}`,
      `Unexpected RPC output: ${JSON.stringify(confirmRes)}`
    );

    const { data: varAfterPay } = await admin
      .from("variants")
      .select("stock_quantity")
      .eq("id", variant.id)
      .single();
    assert(
      varAfterPay?.stock_quantity === originalStock - 1,
      "Stock deducted accurately by exactly 1 unit",
      `${originalStock} -> ${varAfterPay?.stock_quantity}`,
      `Expected ${originalStock - 1}, got ${varAfterPay?.stock_quantity}`
    );

    // 5C. Replay attack (same event_key) & duplicate confirmation (new event_key)
    const { data: replay1 } = await admin.rpc("confirm_order_payment", {
      p_order_id: orderId,
      p_provider: "daraja",
      p_event_key: validKey,
      p_receipt: "AUDITRCPT01",
      p_paid_cents: totalCents,
      p_raw_payload: { audit: "replay_same_key" },
    });
    const { data: replay2 } = await admin.rpc("confirm_order_payment", {
      p_order_id: orderId,
      p_provider: "daraja",
      p_event_key: `audit_dup_${Date.now()}`,
      p_receipt: "AUDITRCPT02",
      p_paid_cents: totalCents,
      p_raw_payload: { audit: "replay_new_key" },
    });
    const { data: varAfterReplay } = await admin
      .from("variants")
      .select("stock_quantity")
      .eq("id", variant.id)
      .single();

    assert(
      replay1?.idempotent === true &&
        replay2?.idempotent === true &&
        varAfterReplay?.stock_quantity === originalStock - 1,
      "Idempotency blocks webhook replays & prevents double stock deduction",
      `Stock remained ${varAfterReplay?.stock_quantity}`,
      `Double-deduction or non-idempotent reply detected!`
    );

    // 5D. Token-gated tracking RPC returns order WITHOUT leaking email/phone/token
    const { data: tracked } = await anon.rpc("get_order_by_tracking_token", {
      p_order_number: orderNumber,
      p_token: order.tracking_token,
    });
    const noPiiLeak =
      tracked &&
      tracked.order_number === orderNumber &&
      !("customer_email" in tracked) &&
      !("customer_phone" in tracked) &&
      !("tracking_token" in tracked);
    assert(
      Boolean(noPiiLeak),
      "Token-gated tracking hides customer email, phone & token",
      `Verified clean payload for ${orderNumber}`,
      `Tracking payload missing fields or leaked PII: ${JSON.stringify(tracked)}`
    );
  } finally {
    // Always restore stock and delete ephemeral audit rows
    await admin
      .from("variants")
      .update({ stock_quantity: originalStock })
      .eq("id", variant.id);
    if (orderId) {
      await admin.from("payment_events").delete().eq("order_id", orderId);
      await admin.from("orders").delete().eq("id", orderId);
    }
    console.log("  [CLEANUP] Ephemeral audit order removed & stock restored.");
  }
}

// ============================================================================
// SUITE 6: LIVE DARAJA M-PESA STK PUSH TO 0114513647 + VERCEL CALLBACK WATCH
// ============================================================================
async function testLiveMpesaSTK() {
  section(`6. Live M-Pesa STK Push -> ${TEST_PHONE_RAW} (KES ${TEST_AMOUNT_KES}) via ${DOMAIN}`);

  const mpesaEnv = process.env.MPESA_ENV || "sandbox";
  const baseUrl =
    mpesaEnv === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  const shortcode = process.env.MPESA_SHORTCODE;
  const partyB = process.env.MPESA_TILL_NUMBER || shortcode;
  const passkey = process.env.MPESA_PASSKEY;
  const callbackSecret = process.env.MPESA_CALLBACK_SECRET;
  const txType = process.env.MPESA_TRANSACTION_TYPE || "CustomerBuyGoodsOnline";

  if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackSecret) {
    fail("Daraja credentials check", "Missing one or more MPESA_* env vars in .env.local");
    return;
  }

  const formattedPhone = formatKenyanPhone(TEST_PHONE_RAW);
  console.log(`  Environment : ${mpesaEnv.toUpperCase()} (${baseUrl})`);
  console.log(`  Target Phone: ${formattedPhone}`);
  console.log(`  Callback URL: ${DOMAIN}/api/mpesa/callback?secret=***`);

  // 6A. OAuth Token
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
  const tokenRes = await fetch(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } }
  );
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    fail("Daraja OAuth token", JSON.stringify(tokenJson));
    return;
  }
  pass("Daraja OAuth token acquired", `expires_in=${tokenJson.expires_in}s`);

  // 6B. Create a real KES 1 tracked test order in Supabase so Vercel's callback can reconcile it!
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );

  const { data: variant } = await admin
    .from("variants")
    .select("id, product_id, sku, size, color, stock_quantity, products(name, weight_grams)")
    .gt("stock_quantity", 1)
    .limit(1)
    .single();

  if (!variant) {
    fail("Prepare live STK test order", "No in-stock variant available");
    return;
  }

  const prod = Array.isArray(variant.products) ? variant.products[0] : variant.products;
  const origStock = variant.stock_quantity;
  const orderNumber = `NY047-STK-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const amountCents = TEST_AMOUNT_KES * 100;

  const { data: order, error: oErr } = await admin
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_name: "Live STK Tester",
      customer_email: "stk-test@nairobiyetu.test",
      customer_phone: formattedPhone,
      recipient_name: "Live STK Tester",
      recipient_phone: formattedPhone,
      delivery_method: "pickup",
      shipping_zone: "pickup",
      shipping_carrier: "Nairobi Yetu Studio",
      country_code: "KE",
      country_name: "Kenya",
      city: "Nairobi",
      street_address: "Nairobi Yetu Studio Pickup",
      parcel_weight_grams: (prod.weight_grams || 350) + 120,
      currency: "KES",
      subtotal_cents: amountCents,
      delivery_fee_cents: 0,
      total_amount_cents: amountCents,
      payment_method: "mpesa",
      payment_provider: "daraja",
      status: "pending_payment",
    })
    .select("id, tracking_token")
    .single();

  if (oErr || !order) {
    fail("Create live STK test order", oErr?.message);
    return;
  }

  await admin.from("order_items").insert({
    order_id: order.id,
    product_id: variant.product_id,
    variant_id: variant.id,
    sku: variant.sku,
    product_name: prod.name,
    variant_label: `${variant.color} · Size ${variant.size}`,
    size: variant.size,
    color: variant.color,
    quantity: 1,
    unit_price_cents: amountCents,
    unit_cost_cents: 0,
    unit_weight_grams: prod.weight_grams || 350,
  });

  try {
    // 6C. Send STK Push
    const timestamp = getNairobiDarajaTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
    const stkPayload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: txType,
      Amount: TEST_AMOUNT_KES,
      PartyA: formattedPhone,
      PartyB: partyB,
      PhoneNumber: formattedPhone,
      CallBackURL: `${DOMAIN}/api/mpesa/callback?secret=${encodeURIComponent(callbackSecret)}`,
      AccountReference: "NairobiYetu",
      TransactionDesc: orderNumber.slice(-13),
    };

    const stkRes = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(stkPayload),
    });

    const stkJson = await stkRes.json().catch(() => ({}));
    if (!stkRes.ok || stkJson.ResponseCode !== "0") {
      fail("Daraja STK Push initiation", JSON.stringify(stkJson));
      return;
    }

    const checkoutRequestId = stkJson.CheckoutRequestID;
    await admin
      .from("orders")
      .update({ mpesa_request_id: checkoutRequestId })
      .eq("id", order.id);

    pass(
      `STK Push sent to ${TEST_PHONE_RAW} (KES ${TEST_AMOUNT_KES})`,
      `CheckoutRequestID=${checkoutRequestId}`
    );
    console.log(
      `  Track URL   : ${DOMAIN}/track-order/${orderNumber}?token=${order.tracking_token}`
    );
    console.log(
      "  -> Check phone 0114513647 now (enter PIN to test PAID, or cancel to test FAILED)..."
    );
    console.log("  -> Watching Supabase for Vercel callback update (up to 60s)...");

    // 6D. Poll Supabase for up to 60s to verify live Safaricom -> Vercel -> Supabase loop
    let finalOrder = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const { data: current } = await admin
        .from("orders")
        .select("status, payment_receipt, stock_deducted")
        .eq("id", order.id)
        .single();

      if (current && current.status !== "pending_payment") {
        finalOrder = current;
        break;
      }
      process.stdout.write(".");
    }
    console.log("");

    if (finalOrder) {
      pass(
        "Live Safaricom -> Vercel -> Supabase callback loop verified",
        `status=${finalOrder.status}, receipt=${finalOrder.payment_receipt || "N/A"}, stock_deducted=${finalOrder.stock_deducted}`
      );
    } else {
      warn(
        "No callback received within 60s",
        mpesaEnv === "sandbox"
          ? "Daraja sandbox frequently delays/drops callbacks. Verify MPESA_CALLBACK_SECRET matches Vercel and inspect Vercel Function Logs."
          : "Check Vercel Function Logs for /api/mpesa/callback (403 IP block or 401 secret mismatch)."
      );
    }
  } finally {
    // Restore stock & clean up live test order
    await admin
      .from("variants")
      .update({ stock_quantity: origStock })
      .eq("id", variant.id);
    await admin.from("payment_events").delete().eq("order_id", order.id);
    await admin.from("orders").delete().eq("id", order.id);
    console.log("  [CLEANUP] Live STK test order removed & stock restored.");
  }
}

// ============================================================================
// RUN ALL SUITES
// ============================================================================
(async () => {
  console.log(`\x1b[1mNAIROBI YETU — Payment Security & Live Audit\x1b[0m`);
  console.log(`Target Domain: ${DOMAIN}`);

  await testEnvHygiene();
  await testMpesaCallbackSecurity();
  await testPaystackWebhookSecurity();
  await testSupabaseRLS();
  await testAtomicPaymentIntegrity();

  if (LIVE_STK) {
    await testLiveMpesaSTK();
  } else {
    console.log(
      `\n\x1b[33m[INFO]\x1b[0m Live STK Push skipped. Run with \x1b[1m--live-stk\x1b[0m to prompt ${TEST_PHONE_RAW} (KES ${TEST_AMOUNT_KES}).`
    );
  }

  console.log(
    `\n\x1b[1mSummary:\x1b[0m \x1b[32m${results.pass} passed\x1b[0m · \x1b[31m${results.fail} failed\x1b[0m · \x1b[33m${results.warn} warnings\x1b[0m\n`
  );
  process.exit(results.fail > 0 ? 1 : 0);
})().catch((err) => {
  console.error("\n[AUDIT CRASH]", err);
  process.exit(1);
});