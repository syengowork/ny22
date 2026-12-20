import crypto from "crypto";

const PAYSTACK_BASE = "https://api.paystack.co";

function getPaystackSecret(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("Missing environment variable: PAYSTACK_SECRET_KEY");
  return key;
}

export interface PaystackInitResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export async function initializePaystackTransaction(params: {
  email: string;
  amountCents: number;
  reference: string;
  callbackUrl: string;
  channels?: ("card" | "apple_pay" | "mobile_money")[];
  metadata?: Record<string, unknown>;
}): Promise<PaystackInitResult> {
  const secret = getPaystackSecret();

  const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountCents, // Paystack KES expects minor units (cents)
      currency: "KES",
      reference: params.reference,
      callback_url: params.callbackUrl,
      channels: params.channels ?? ["card", "apple_pay"],
      metadata: params.metadata ?? {},
    }),
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.status || !json.data?.authorization_url) {
    console.error("[PAYSTACK_INIT_ERROR]", json);
    throw new Error(
      json.message || "Unable to initialize card payment right now. Please try again."
    );
  }

  return {
    authorizationUrl: String(json.data.authorization_url),
    accessCode: String(json.data.access_code),
    reference: String(json.data.reference),
  };
}

export interface PaystackVerifyData {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  paid_at?: string;
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerifyData | null> {
  const secret = getPaystackSecret();
  const res = await fetch(
    `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.status || !json.data) return null;
  return json.data as PaystackVerifyData;
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return false;

  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signatureHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}