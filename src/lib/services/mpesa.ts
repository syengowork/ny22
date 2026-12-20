import { Buffer } from "node:buffer";

const MPESA_ENV = process.env.MPESA_ENV || "sandbox";
const BASE_URL =
  MPESA_ENV === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

interface MpesaTokenResponse {
  access_token: string;
  expires_in: string;
}

interface MpesaErrorResponse {
  requestId?: string;
  errorCode?: string;
  errorMessage?: string;
  ResponseDescription?: string;
}

export interface MpesaStkQueryResult {
  state: "paid" | "failed" | "pending";
  resultCode?: string;
  resultDesc?: string;
  raw: Record<string, unknown>;
}

const globalForMpesa = globalThis as unknown as {
  nyMpesaToken?: string | null;
  nyMpesaTokenExpiry?: number | null;
};

function getEnvVar(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

async function fetchWithTimeout(
  resource: string,
  options: RequestInit & { timeout?: number } = {}
) {
  const { timeout = 15000, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    return await fetch(resource, { ...rest, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "Safaricom M-Pesa took too long to respond. Please try again in a moment."
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Strict EAT (Africa/Nairobi, UTC+3) YYYYMMDDHHmmss timestamp using h23 (00..23) */
function getNairobiDarajaTimestamp(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pick("year")}${pick("month")}${pick("day")}${pick("hour")}${pick("minute")}${pick("second")}`;
}

export function formatKenyanMpesaPhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `254${digits.slice(1)}`;
  else if (!digits.startsWith("254")) digits = `254${digits}`;

  if (!/^254(7|1)\d{8}$/.test(digits)) {
    throw new Error(
      "Please enter a valid Kenyan M-Pesa number (e.g., 0712 345 678 or 0114 513 647)."
    );
  }
  return digits;
}

export async function getMpesaAccessToken(): Promise<string> {
  const now = Date.now();
  if (
    globalForMpesa.nyMpesaToken &&
    globalForMpesa.nyMpesaTokenExpiry &&
    now < globalForMpesa.nyMpesaTokenExpiry - 180_000
  ) {
    return globalForMpesa.nyMpesaToken;
  }

  const consumerKey = getEnvVar("MPESA_CONSUMER_KEY");
  const consumerSecret = getEnvVar("MPESA_CONSUMER_SECRET");
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

  const res = await fetchWithTimeout(
    `${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: "GET",
      headers: { Authorization: `Basic ${auth}` },
      cache: "no-store",
      timeout: 12000,
    }
  );

  if (!res.ok) {
    const errData: MpesaErrorResponse = await res.json().catch(() => ({}));
    throw new Error(
      errData.errorMessage || `M-Pesa OAuth failed (HTTP ${res.status})`
    );
  }

  const data: MpesaTokenResponse = await res.json();
  const expiresSec = Number.parseInt(data.expires_in, 10) || 3599;

  globalForMpesa.nyMpesaToken = data.access_token;
  globalForMpesa.nyMpesaTokenExpiry = now + expiresSec * 1000;
  return data.access_token;
}

export async function initiateSTKPush(params: {
  phoneNumber: string;
  amountCents: number;
  orderNumber: string;
}) {
  const wholeKes = Math.ceil(params.amountCents / 100);
  if (!Number.isFinite(wholeKes) || wholeKes <= 0) {
    throw new Error("Invalid M-Pesa payment amount.");
  }

  const formattedPhone = formatKenyanMpesaPhone(params.phoneNumber);
  const token = await getMpesaAccessToken();

  const shortcode = getEnvVar("MPESA_SHORTCODE");
  const partyB = process.env.MPESA_TILL_NUMBER || shortcode;
  const passkey = getEnvVar("MPESA_PASSKEY");
  const appUrl = getEnvVar("NEXT_PUBLIC_APP_URL").replace(/\/$/, "");
  const callbackSecret = getEnvVar("MPESA_CALLBACK_SECRET");
  const defaultTxType =
    MPESA_ENV !== "production" && shortcode === "174379"
      ? "CustomerPayBillOnline"
      : "CustomerBuyGoodsOnline";
  const transactionType = process.env.MPESA_TRANSACTION_TYPE || defaultTxType;

  const timestamp = getNairobiDarajaTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

  // Daraja enforces <= 12 chars on AccountReference and <= 13 chars on TransactionDesc
  const accountRef = "NairobiYetu";
  const txDesc = params.orderNumber.replace(/[^a-zA-Z0-9-]/g, "").slice(-13) || "NYOrder";

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: transactionType,
    Amount: wholeKes,
    PartyA: formattedPhone,
    PartyB: partyB,
    PhoneNumber: formattedPhone,
    CallBackURL: `${appUrl}/api/mpesa/callback?secret=${encodeURIComponent(callbackSecret)}`,
    AccountReference: accountRef,
    TransactionDesc: txDesc,
  };

  const res = await fetchWithTimeout(`${BASE_URL}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    timeout: 15000,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.errorCode || data.errorMessage || data.ResponseCode !== "0") {
    console.error("[MPESA_STK_REJECTED]", data);
    throw new Error(
      data.errorMessage ||
        data.ResponseDescription ||
        "Safaricom rejected the M-Pesa prompt. Please try again."
    );
  }

  return {
    success: true,
    checkoutRequestId: String(data.CheckoutRequestID),
    merchantRequestId: String(data.MerchantRequestID),
    customerMessage: String(
      data.CustomerMessage || "M-Pesa prompt sent to your handset."
    ),
  };
}

/**
 * Active server-to-server Daraja STK Push Query fallback.
 * Verifies payment or cancellation directly with Safaricom over TLS when
 * asynchronous callbacks are delayed or dropped (especially in Sandbox).
 */
export async function querySTKPushStatus(
  checkoutRequestId: string
): Promise<MpesaStkQueryResult> {
  const token = await getMpesaAccessToken();
  const shortcode = getEnvVar("MPESA_SHORTCODE");
  const passkey = getEnvVar("MPESA_PASSKEY");
  const timestamp = getNairobiDarajaTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

  const res = await fetchWithTimeout(`${BASE_URL}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    cache: "no-store",
    timeout: 12000,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  // Daraja returns HTTP 500 with errorCode 500.001.1001 while the PIN prompt is still open
  const errorCode = String(data.errorCode ?? "");
  if (!res.ok || errorCode) {
    return {
      state: "pending",
      resultCode: errorCode || String(res.status),
      resultDesc: String(data.errorMessage ?? "Transaction still processing"),
      raw: data,
    };
  }

  const rawCode = data.ResultCode;
  const resultCode =
    rawCode !== undefined && rawCode !== null ? String(rawCode).trim() : "";
  const resultDesc = String(data.ResultDesc ?? "");

  if (resultCode === "0") {
    return { state: "paid", resultCode, resultDesc, raw: data };
  }

  // Empty ResultCode or 4999 ("still under processing") must remain pending
  if (!resultCode || resultCode === "4999") {
    return { state: "pending", resultCode, resultDesc, raw: data };
  }

  // Terminal failure codes (e.g., 1032 cancelled, 1037 timeout, 1 insufficient funds, 2001 wrong PIN)
  return { state: "failed", resultCode, resultDesc, raw: data };
}