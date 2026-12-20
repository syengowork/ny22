import crypto from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

interface MpesaCallbackItem {
  Name: string;
  Value?: string | number;
}

interface MpesaCallbackPayload {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: {
        Item?: MpesaCallbackItem[];
      };
    };
  };
}

interface ConfirmOrderRpcResult {
  ok?: boolean;
  idempotent?: boolean;
  status?: string;
  error?: string;
}

const SAFARICOM_IPS = new Set([
  "196.201.214.200",
  "196.201.214.206",
  "196.201.213.114",
  "196.201.214.207",
  "196.201.214.208",
  "196.201.213.44",
  "196.201.212.127",
  "196.201.212.138",
  "196.201.212.129",
  "196.201.212.136",
  "196.201.212.74",
  "196.201.212.69",
]);

function getAllowedIps(): Set<string> {
  const extra = (process.env.MPESA_EXTRA_ALLOWED_IPS ?? "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);

  if (extra.length === 0) return SAFARICOM_IPS;
  return new Set([...SAFARICOM_IPS, ...extra]);
}

/**
 * Trust Vercel edge-verified headers first so spoofed X-Forwarded-For values
 * cannot bypass the Safaricom IP allowlist.
 */
function extractClientIp(request: NextRequest): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const forwardedFor = request.headers.get("x-forwarded-for");

  const raw = vercelIp || realIp || forwardedFor || "";
  if (!raw) return "UNKNOWN";

  const firstHop = raw.split(",")[0].trim();
  return firstHop.startsWith("::ffff:") ? firstHop.slice(7) : firstHop;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getMetadataValue(
  items: MpesaCallbackItem[],
  key: string
): string | number | undefined {
  return items.find((item) => item?.Name === key)?.Value;
}

function escapeTelegramHtml(input: unknown): string {
  return String(input ?? "").replace(/[&<>]/g, (ch) => {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    return "&gt;";
  });
}

async function notifyOpsTelegram(message: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("[TELEGRAM_ALERT_HTTP_ERROR]", { status: res.status });
    }
  } catch (err) {
    console.error("[TELEGRAM_ALERT_FAILED]", err);
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  try {
    // 1. Edge-Verified IP Allowlist Guard (active in production)
    const clientIp = extractClientIp(request);
    if (process.env.NODE_ENV === "production" && !getAllowedIps().has(clientIp)) {
      console.error("[MPESA_SECURITY_IP_BLOCK]", { clientIp });
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    // 2. Constant-Time Callback Secret Verification
    const urlSecret = request.nextUrl.searchParams.get("secret") ?? "";
    const envSecret = process.env.MPESA_CALLBACK_SECRET ?? "";
    if (!envSecret || !safeEqual(urlSecret, envSecret)) {
      console.error("[MPESA_SECURITY_SECRET_INVALID]", { clientIp });
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // 3. Strict JSON & Schema Validation
    let body: MpesaCallbackPayload;
    try {
      body = (await request.json()) as MpesaCallbackPayload;
    } catch {
      return NextResponse.json({ message: "Malformed JSON" }, { status: 400 });
    }

    const cb = body?.Body?.stkCallback;
    const checkoutRequestId =
      typeof cb?.CheckoutRequestID === "string" ? cb.CheckoutRequestID.trim() : "";

    if (!cb || !checkoutRequestId || typeof cb.ResultCode !== "number") {
      return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();

    // 4. Lookup Order (maybeSingle distinguishes DB outage from true orphan)
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select(
        "id, order_number, status, customer_name, total_amount_cents, city, country_name"
      )
      .eq("mpesa_request_id", checkoutRequestId)
      .maybeSingle();

    if (orderErr) {
      console.error("[MPESA_DB_LOOKUP_ERROR]", {
        checkoutRequestId,
        error: orderErr.message,
      });
      return NextResponse.json(
        { message: "Temporary database error" },
        { status: 500 }
      );
    }

    if (!order) {
      console.warn("[MPESA_ORPHAN_CALLBACK]", { checkoutRequestId });
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    // 5. Handle Failure / Cancellation / Timeout
    if (cb.ResultCode !== 0) {
      const failKey = `daraja_fail_${checkoutRequestId}`;

      if (order.status === "pending_payment") {
        const { error: failUpdateErr } = await supabase
          .from("orders")
          .update({ status: "failed" })
          .eq("id", order.id)
          .eq("status", "pending_payment");

        if (failUpdateErr) {
          console.error("[MPESA_FAIL_UPDATE_ERROR]", {
            orderId: order.id,
            error: failUpdateErr.message,
          });
          return NextResponse.json(
            { message: "Failed to persist status" },
            { status: 500 }
          );
        }
      }

      const { error: failEventErr } = await supabase.from("payment_events").upsert(
        {
          provider: "daraja",
          event_key: failKey,
          event_type: "stk_failed",
          order_id: order.id,
          amount_cents: null,
          status: "failed",
          raw_payload: body,
        },
        { onConflict: "event_key", ignoreDuplicates: true }
      );

      if (failEventErr) {
        console.error("[MPESA_FAIL_EVENT_LOG_ERROR]", failEventErr.message);
      }

      try {
        revalidatePath(`/track-order/${order.order_number}`);
      } catch (revalErr) {
        console.warn("[MPESA_REVALIDATE_WARN]", revalErr);
      }

      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    // 6. Strict Success Metadata Verification (Fail-Closed: never pass NULL amount)
    const metaItems = Array.isArray(cb.CallbackMetadata?.Item)
      ? cb.CallbackMetadata.Item
      : [];

    const rawReceipt = getMetadataValue(metaItems, "MpesaReceiptNumber");
    const receipt =
      rawReceipt !== undefined && String(rawReceipt).trim().length > 0
        ? String(rawReceipt).trim()
        : checkoutRequestId;

    const rawAmount = getMetadataValue(metaItems, "Amount");
    const paidAmountKes =
      rawAmount !== undefined && rawAmount !== "" ? Number(rawAmount) : Number.NaN;

    if (!Number.isFinite(paidAmountKes) || paidAmountKes <= 0) {
      console.error("[MPESA_INVALID_AMOUNT_METADATA]", {
        orderId: order.id,
        orderNumber: order.order_number,
        rawAmount,
      });

      await supabase.from("payment_events").upsert(
        {
          provider: "daraja",
          event_key: `daraja_invalid_amt_${checkoutRequestId}`,
          event_type: "invalid_amount_metadata",
          order_id: order.id,
          amount_cents: 0,
          status: "rejected",
          raw_payload: body,
        },
        { onConflict: "event_key", ignoreDuplicates: true }
      );

      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    const paidCents = Math.round(paidAmountKes * 100);

    // 7. Atomic, Idempotent Confirmation RPC (locks order + variants, verifies amount, deducts stock)
    const { data: rpcRaw, error: rpcError } = await supabase.rpc(
      "confirm_order_payment",
      {
        p_order_id: order.id,
        p_provider: "daraja",
        p_event_key: `daraja_${receipt}`,
        p_receipt: receipt,
        p_paid_cents: paidCents,
        p_raw_payload: body,
      }
    );

    if (rpcError) {
      console.error("[MPESA_RPC_ERROR]", {
        orderId: order.id,
        error: rpcError.message,
      });
      return NextResponse.json({ message: "Confirmation failed" }, { status: 500 });
    }

    const rpcResult = (rpcRaw ?? {}) as ConfirmOrderRpcResult;

    if (!rpcResult.ok) {
      console.error("[MPESA_RPC_REJECTED]", {
        orderId: order.id,
        orderNumber: order.order_number,
        paidCents,
        expectedCents: order.total_amount_cents,
        rpcResult,
      });

      after(async () => {
        await notifyOpsTelegram(
          `<b>⚠️ NAIROBI YETU — PAYMENT REJECTED (${escapeTelegramHtml(rpcResult.error ?? "unknown")})</b>\n` +
            `Order: <code>${escapeTelegramHtml(order.order_number)}</code>\n` +
            `Receipt: <code>${escapeTelegramHtml(receipt)}</code>\n` +
            `Paid: KES ${(paidCents / 100).toLocaleString("en-KE")} / Expected: KES ${(order.total_amount_cents / 100).toLocaleString("en-KE")}`
        );
      });

      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    // 8. Guaranteed Post-Response Ops Alert via Next.js `after()`
    if (!rpcResult.idempotent) {
      const statusLabel =
        rpcResult.status === "paid_backorder"
          ? "⚠️ PAID (BACKORDER — CHECK STOCK)"
          : `PAID (${rpcResult.status ?? "paid"})`;

      after(async () => {
        await notifyOpsTelegram(
          `<b>NAIROBI YETU — ${escapeTelegramHtml(statusLabel)}</b>\n` +
            `Order: <code>${escapeTelegramHtml(order.order_number)}</code>\n` +
            `Receipt: <code>${escapeTelegramHtml(receipt)}</code>\n` +
            `Customer: ${escapeTelegramHtml(order.customer_name)}\n` +
            `Dest: ${escapeTelegramHtml(order.city)}, ${escapeTelegramHtml(order.country_name)}\n` +
            `Total: KES ${(order.total_amount_cents / 100).toLocaleString("en-KE")}`
        );
      });
    }

    try {
      revalidatePath("/shop");
      revalidatePath(`/track-order/${order.order_number}`);
    } catch (revalErr) {
      console.warn("[MPESA_REVALIDATE_WARN]", revalErr);
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (err) {
    console.error("[MPESA_CALLBACK_CRASH]", err);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}