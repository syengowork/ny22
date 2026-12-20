import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { verifyPaystackWebhookSignature } from "@/lib/services/paystack";

interface PaystackWebhookEvent {
  event?: string;
  data?: {
    id?: number;
    reference?: string;
    amount?: number;
    currency?: string;
    status?: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-paystack-signature");

    if (!verifyPaystackWebhookSignature(rawBody, signature)) {
      console.error("[PAYSTACK_WEBHOOK_INVALID_SIGNATURE]");
      return NextResponse.json({ message: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as PaystackWebhookEvent;
    const reference = payload.data?.reference;
    if (!reference) {
      return NextResponse.json({ received: true });
    }

    const supabase = createSupabaseAdminClient();
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_number, status")
      .eq("payment_reference", reference)
      .single();

    if (!order) {
      console.warn("[PAYSTACK_ORPHAN_WEBHOOK]", { reference });
      return NextResponse.json({ received: true });
    }

    if (payload.event === "charge.success") {
      if ((payload.data?.currency ?? "KES").toUpperCase() !== "KES") {
        console.error("[PAYSTACK_CURRENCY_MISMATCH]", payload.data?.currency);
        return NextResponse.json({ message: "Unsupported currency" }, { status: 400 });
      }

      const eventKey = `paystack_${payload.data?.id ?? reference}`;
      const paidCents =
        typeof payload.data?.amount === "number" ? payload.data.amount : null;

      const { error: rpcError } = await supabase.rpc("confirm_order_payment", {
        p_order_id: order.id,
        p_provider: "paystack",
        p_event_key: eventKey,
        p_receipt: reference,
        p_paid_cents: paidCents,
        p_raw_payload: payload,
      });

      if (rpcError) {
        console.error("[PAYSTACK_RPC_ERROR]", rpcError);
        return NextResponse.json({ message: "Confirmation failed" }, { status: 500 });
      }

      revalidatePath("/shop");
      revalidatePath(`/track-order/${order.order_number}`);
    } else if (payload.event === "charge.failed") {
      if (order.status === "pending_payment") {
        await supabase
          .from("orders")
          .update({ status: "failed" })
          .eq("id", order.id)
          .eq("status", "pending_payment");
      }

      await supabase.from("payment_events").upsert(
        {
          provider: "paystack",
          event_key: `paystack_fail_${payload.data?.id ?? reference}`,
          event_type: "charge_failed",
          order_id: order.id,
          amount_cents: payload.data?.amount ?? null,
          status: "failed",
          raw_payload: payload,
        },
        { onConflict: "event_key", ignoreDuplicates: true }
      );

      revalidatePath(`/track-order/${order.order_number}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[PAYSTACK_WEBHOOK_CRASH]", err);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}