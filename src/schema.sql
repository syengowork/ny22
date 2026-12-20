


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."admin_adjust_stock"("p_variant_id" "uuid", "p_qty_delta" integer, "p_reason" "text", "p_note" "text", "p_actor_email" "text", "p_ref_type" "text" DEFAULT 'admin_console'::"text", "p_ref_id" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_variant    public.variants%ROWTYPE;
  v_cost       INTEGER;
  v_new_qty    INTEGER;
BEGIN
  IF p_qty_delta = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'delta_cannot_be_zero');
  END IF;

  SELECT * INTO v_variant
    FROM public.variants
   WHERE id = p_variant_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'variant_not_found');
  END IF;

  v_new_qty := v_variant.stock_quantity + p_qty_delta;
  IF v_new_qty < 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'insufficient_stock', 'current', v_variant.stock_quantity);
  END IF;

  SELECT cost_price_cents INTO v_cost
    FROM public.products
   WHERE id = v_variant.product_id;

  UPDATE public.variants
     SET stock_quantity = v_new_qty
   WHERE id = p_variant_id;

  INSERT INTO public.inventory_ledger (
    product_id, variant_id, sku, reason,
    qty_before, qty_delta, qty_after, unit_cost_cents,
    reference_type, reference_id, note, actor_email
  ) VALUES (
    v_variant.product_id, v_variant.id, v_variant.sku, p_reason,
    v_variant.stock_quantity, p_qty_delta, v_new_qty, COALESCE(v_cost, 0),
    p_ref_type, p_ref_id, p_note, COALESCE(p_actor_email, 'admin')
  );

  RETURN jsonb_build_object(
    'ok', true,
    'variant_id', v_variant.id,
    'qty_before', v_variant.stock_quantity,
    'qty_after', v_new_qty
  );
END;
$$;


ALTER FUNCTION "public"."admin_adjust_stock"("p_variant_id" "uuid", "p_qty_delta" integer, "p_reason" "text", "p_note" "text", "p_actor_email" "text", "p_ref_type" "text", "p_ref_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_refund_order"("p_order_id" "uuid", "p_refund_cents" integer, "p_restock" boolean, "p_note" "text", "p_actor_email" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item  RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'order_not_found');
  END IF;

  IF v_order.status NOT IN ('paid', 'paid_backorder', 'processing', 'shipped', 'delivered') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'order_not_refundable');
  END IF;

  IF p_refund_cents <= 0 OR p_refund_cents > v_order.total_amount_cents THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_refund_amount');
  END IF;

  UPDATE public.orders
     SET status = 'refunded',
         refunded_amount_cents = p_refund_cents
   WHERE id = p_order_id;

  INSERT INTO public.financial_ledger (
    entry_key, entry_date, entry_type, amount_cents, order_id, provider, description, actor_email
  ) VALUES (
    'ord_refund_' || v_order.id, now(), 'refund_outflow',
    -p_refund_cents, v_order.id, v_order.payment_provider,
    'Refund for ' || v_order.order_number || COALESCE(' — ' || NULLIF(trim(p_note), ''), ''),
    COALESCE(p_actor_email, 'admin')
  ) ON CONFLICT (entry_key) DO NOTHING;

  IF p_restock AND v_order.stock_deducted THEN
    FOR v_item IN
      SELECT variant_id, quantity FROM public.order_items WHERE order_id = v_order.id
    LOOP
      PERFORM public.admin_adjust_stock(
        v_item.variant_id,
        v_item.quantity,
        'return_restock',
        'Restocked from refunded order ' || v_order.order_number,
        COALESCE(p_actor_email, 'admin'),
        'refund',
        v_order.order_number
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object('ok', true, 'order_number', v_order.order_number);
END;
$$;


ALTER FUNCTION "public"."admin_refund_order"("p_order_id" "uuid", "p_refund_cents" integer, "p_restock" boolean, "p_note" "text", "p_actor_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."confirm_order_payment"("p_order_id" "uuid", "p_provider" "text", "p_event_key" "text", "p_receipt" "text", "p_paid_cents" integer, "p_raw_payload" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_order         public.orders%ROWTYPE;
  v_item          RECORD;
  v_stock         INTEGER;
  v_shortage      BOOLEAN := false;
  v_final_status  TEXT := 'paid';
BEGIN
  -- 1. Idempotency guard: ignore replayed webhooks cleanly
  IF EXISTS (SELECT 1 FROM public.payment_events WHERE event_key = p_event_key) THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true);
  END IF;

  -- 2. Lock the order row exclusively
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'order_not_found');
  END IF;

  -- 3. Amount verification guard (allow 100-cent / 1 KES rounding buffer for Daraja ceiling)
  IF p_paid_cents IS NOT NULL AND p_paid_cents < (v_order.total_amount_cents - 100) THEN
    INSERT INTO public.payment_events (provider, event_key, event_type, order_id, amount_cents, status, raw_payload)
    VALUES (p_provider, p_event_key, 'amount_mismatch', p_order_id, p_paid_cents, 'rejected', p_raw_payload);
    RETURN jsonb_build_object('ok', false, 'error', 'amount_mismatch');
  END IF;

  -- 4. Already paid? Log event and exit safely
  IF v_order.stock_deducted OR v_order.status IN ('paid', 'paid_backorder', 'processing', 'shipped', 'delivered') THEN
    INSERT INTO public.payment_events (provider, event_key, event_type, order_id, amount_cents, status, raw_payload)
    VALUES (p_provider, p_event_key, 'duplicate_confirmation', p_order_id, p_paid_cents, 'ignored', p_raw_payload);
    RETURN jsonb_build_object('ok', true, 'idempotent', true);
  END IF;

  -- 5. Lock all variant rows in deterministic order (prevents deadlocks) & check stock
  FOR v_item IN
    SELECT oi.variant_id, oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.variant_id
  LOOP
    SELECT stock_quantity INTO v_stock
    FROM public.variants
    WHERE id = v_item.variant_id
    FOR UPDATE;

    IF v_stock IS NULL OR v_stock < v_item.quantity THEN
      v_shortage := true;
    END IF;
  END LOOP;

  -- 6. Deduct stock (if last unit raced and sold out, mark paid_backorder so ops handles priority fulfillment/refund rather than dropping paid funds)
  IF NOT v_shortage THEN
    UPDATE public.variants v
    SET stock_quantity = v.stock_quantity - oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id AND oi.variant_id = v.id;
  ELSE
    v_final_status := 'paid_backorder';
  END IF;

  -- 7. Finalize order state
  UPDATE public.orders
  SET status = v_final_status,
      payment_receipt = COALESCE(p_receipt, payment_receipt),
      stock_deducted = NOT v_shortage,
      paid_at = now()
  WHERE id = p_order_id;

  -- 8. Record forensic audit event
  INSERT INTO public.payment_events (provider, event_key, event_type, order_id, amount_cents, status, raw_payload)
  VALUES (p_provider, p_event_key, 'payment_confirmed', p_order_id, p_paid_cents, v_final_status, p_raw_payload);

  RETURN jsonb_build_object('ok', true, 'status', v_final_status);
END;
$$;


ALTER FUNCTION "public"."confirm_order_payment"("p_order_id" "uuid", "p_provider" "text", "p_event_key" "text", "p_receipt" "text", "p_paid_cents" integer, "p_raw_payload" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_items JSONB;
BEGIN
  IF p_order_number IS NULL OR p_token IS NULL OR char_length(p_token) < 32 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE order_number = p_order_number
    AND tracking_token = p_token;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', oi.id,
      'product_name', oi.product_name,
      'variant_label', oi.variant_label,
      'size', oi.size,
      'color', oi.color,
      'image_src', oi.image_src,
      'quantity', oi.quantity,
      'unit_price_cents', oi.unit_price_cents
    ) ORDER BY oi.created_at
  ), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  RETURN jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'status', v_order.status,
    'customer_name', v_order.customer_name,
    'recipient_name', v_order.recipient_name,
    'delivery_method', v_order.delivery_method,
    'shipping_zone', v_order.shipping_zone,
    'shipping_carrier', v_order.shipping_carrier,
    'country_code', v_order.country_code,
    'country_name', v_order.country_name,
    'city', v_order.city,
    'street_address', v_order.street_address,
    'apartment_details', v_order.apartment_details,
    'parcel_weight_grams', v_order.parcel_weight_grams,
    'currency', v_order.currency,
    'subtotal_cents', v_order.subtotal_cents,
    'delivery_fee_cents', v_order.delivery_fee_cents,
    'total_amount_cents', v_order.total_amount_cents,
    'payment_method', v_order.payment_method,
    'payment_provider', v_order.payment_provider,
    'payment_receipt', v_order.payment_receipt,
    'tracking_code', v_order.tracking_code,
    'paid_at', v_order.paid_at,
    'created_at', v_order.created_at,
    'order_items', v_items
  );
END;
$$;


ALTER FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."record_paid_order_ledgers"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_cogs_cents        INTEGER := 0;
  v_gateway_fee_cents INTEGER := 0;
  v_item              RECORD;
  v_current_stock     INTEGER;
BEGIN
  IF NEW.status IN ('paid', 'paid_backorder')
     AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('paid', 'paid_backorder', 'processing', 'shipped', 'delivered')) THEN

    -- 1. Compute total COGS from immutable order_items snapshot
    SELECT COALESCE(SUM(unit_cost_cents * quantity), 0)
      INTO v_cogs_cents
      FROM public.order_items
     WHERE order_id = NEW.id;

    -- 2. Compute default payment gateway fee if not explicitly populated
    --    Paystack Kenya cards: ~2.9% | Safaricom M-Pesa Till: ~0.55% (capped at KES 105)
    IF NEW.gateway_fee_cents > 0 THEN
      v_gateway_fee_cents := NEW.gateway_fee_cents;
    ELSIF NEW.payment_provider = 'paystack' THEN
      v_gateway_fee_cents := ROUND(NEW.total_amount_cents * 0.029);
    ELSE
      v_gateway_fee_cents := LEAST(10500, ROUND(NEW.total_amount_cents * 0.0055));
    END IF;

    UPDATE public.orders
       SET gateway_fee_cents = v_gateway_fee_cents
     WHERE id = NEW.id AND gateway_fee_cents = 0;

    -- 3. Financial Ledger: Merchandise Revenue (+)
    INSERT INTO public.financial_ledger (
      entry_key, entry_date, entry_type, amount_cents, order_id, provider, description, actor_email
    ) VALUES (
      'ord_rev_' || NEW.id, COALESCE(NEW.paid_at, now()), 'sale_revenue',
      NEW.subtotal_cents, NEW.id, NEW.payment_provider,
      'Order ' || NEW.order_number || ' merchandise revenue', 'system'
    ) ON CONFLICT (entry_key) DO NOTHING;

    -- 4. Financial Ledger: Shipping Collected (+)
    IF NEW.delivery_fee_cents > 0 THEN
      INSERT INTO public.financial_ledger (
        entry_key, entry_date, entry_type, amount_cents, order_id, provider, description, actor_email
      ) VALUES (
        'ord_ship_' || NEW.id, COALESCE(NEW.paid_at, now()), 'shipping_collected',
        NEW.delivery_fee_cents, NEW.id, NEW.shipping_carrier,
        'Order ' || NEW.order_number || ' shipping fee (' || NEW.shipping_zone || ')', 'system'
      ) ON CONFLICT (entry_key) DO NOTHING;
    END IF;

    -- 5. Financial Ledger: Cost of Goods Sold (-)
    IF v_cogs_cents > 0 THEN
      INSERT INTO public.financial_ledger (
        entry_key, entry_date, entry_type, amount_cents, order_id, provider, description, actor_email
      ) VALUES (
        'ord_cogs_' || NEW.id, COALESCE(NEW.paid_at, now()), 'cogs_expense',
        -v_cogs_cents, NEW.id, 'inventory',
        'Order ' || NEW.order_number || ' COGS', 'system'
      ) ON CONFLICT (entry_key) DO NOTHING;
    END IF;

    -- 6. Financial Ledger: Gateway Processing Fee (-)
    IF v_gateway_fee_cents > 0 THEN
      INSERT INTO public.financial_ledger (
        entry_key, entry_date, entry_type, amount_cents, order_id, provider, description, actor_email
      ) VALUES (
        'ord_fee_' || NEW.id, COALESCE(NEW.paid_at, now()), 'gateway_fee',
        -v_gateway_fee_cents, NEW.id, NEW.payment_provider,
        'Order ' || NEW.order_number || ' ' || UPPER(NEW.payment_provider) || ' settlement fee', 'system'
      ) ON CONFLICT (entry_key) DO NOTHING;
    END IF;

    -- 7. Inventory Ledger: Record each deducted variant line item
    IF NEW.stock_deducted THEN
      FOR v_item IN
        SELECT id, product_id, variant_id, sku, quantity, unit_cost_cents
          FROM public.order_items
         WHERE order_id = NEW.id
      LOOP
        SELECT stock_quantity INTO v_current_stock
          FROM public.variants
         WHERE id = v_item.variant_id;

        INSERT INTO public.inventory_ledger (
          entry_key, product_id, variant_id, sku, reason,
          qty_before, qty_delta, qty_after, unit_cost_cents,
          reference_type, reference_id, note, actor_email
        ) VALUES (
          'sale_item_' || v_item.id,
          v_item.product_id, v_item.variant_id, v_item.sku, 'sale',
          COALESCE(v_current_stock, 0) + v_item.quantity,
          -v_item.quantity,
          COALESCE(v_current_stock, 0),
          v_item.unit_cost_cents,
          'order', NEW.order_number,
          'Sold via order ' || NEW.order_number, 'system'
        ) ON CONFLICT (entry_key) DO NOTHING;
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."record_paid_order_ledgers"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."admin_users" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "email" "text" NOT NULL,
    "full_name" "text" DEFAULT '047 Admin'::"text" NOT NULL,
    "role" "text" DEFAULT 'owner'::"text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "admin_users_role_check" CHECK (("role" = ANY (ARRAY['owner'::"text", 'manager'::"text", 'fulfillment'::"text"])))
);


ALTER TABLE "public"."admin_users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."financial_ledger" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "entry_key" "text" NOT NULL,
    "entry_date" timestamp with time zone DEFAULT "now"() NOT NULL,
    "entry_type" "text" NOT NULL,
    "amount_cents" integer NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text" NOT NULL,
    "order_id" "uuid",
    "expense_id" "uuid",
    "provider" "text",
    "description" "text" NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "actor_email" "text" DEFAULT 'system'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "financial_ledger_entry_type_check" CHECK (("entry_type" = ANY (ARRAY['sale_revenue'::"text", 'shipping_collected'::"text", 'cogs_expense'::"text", 'gateway_fee'::"text", 'courier_cost'::"text", 'refund_outflow'::"text", 'operating_expense'::"text", 'manual_adjustment'::"text"])))
);


ALTER TABLE "public"."financial_ledger" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory_ledger" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "entry_key" "text",
    "product_id" "text" NOT NULL,
    "variant_id" "uuid" NOT NULL,
    "sku" "text" NOT NULL,
    "reason" "text" NOT NULL,
    "qty_before" integer NOT NULL,
    "qty_delta" integer NOT NULL,
    "qty_after" integer NOT NULL,
    "unit_cost_cents" integer DEFAULT 0 NOT NULL,
    "reference_type" "text",
    "reference_id" "text",
    "note" "text",
    "actor_email" "text" DEFAULT 'system'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "inventory_ledger_qty_after_check" CHECK (("qty_after" >= 0)),
    CONSTRAINT "inventory_ledger_reason_check" CHECK (("reason" = ANY (ARRAY['sale'::"text", 'restock'::"text", 'return_restock'::"text", 'damage'::"text", 'shrinkage'::"text", 'audit_adjustment'::"text", 'initial_seed'::"text"]))),
    CONSTRAINT "inventory_ledger_unit_cost_cents_check" CHECK (("unit_cost_cents" >= 0))
);


ALTER TABLE "public"."inventory_ledger" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."operating_expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "expense_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "category" "text" NOT NULL,
    "title" "text" NOT NULL,
    "vendor" "text",
    "amount_cents" integer NOT NULL,
    "payment_ref" "text",
    "notes" "text",
    "actor_email" "text" DEFAULT 'system'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "operating_expenses_amount_cents_check" CHECK (("amount_cents" > 0)),
    CONSTRAINT "operating_expenses_category_check" CHECK (("category" = ANY (ARRAY['marketing_ads'::"text", 'packaging'::"text", 'studio_rent'::"text", 'production_shoot'::"text", 'logistics_subsidy'::"text", 'software_infra'::"text", 'salaries_stipends'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."operating_expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."order_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "product_id" "text" NOT NULL,
    "variant_id" "uuid" NOT NULL,
    "sku" "text" NOT NULL,
    "product_name" "text" NOT NULL,
    "variant_label" "text" NOT NULL,
    "size" "text" NOT NULL,
    "color" "text" NOT NULL,
    "image_src" "text",
    "quantity" integer NOT NULL,
    "unit_price_cents" integer NOT NULL,
    "unit_cost_cents" integer DEFAULT 0 NOT NULL,
    "unit_weight_grams" integer DEFAULT 350 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "order_items_quantity_check" CHECK ((("quantity" > 0) AND ("quantity" <= 25))),
    CONSTRAINT "order_items_unit_cost_cents_check" CHECK (("unit_cost_cents" >= 0)),
    CONSTRAINT "order_items_unit_price_cents_check" CHECK (("unit_price_cents" > 0)),
    CONSTRAINT "order_items_unit_weight_grams_check" CHECK (("unit_weight_grams" > 0))
);


ALTER TABLE "public"."order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_number" "text" NOT NULL,
    "tracking_token" "text" DEFAULT "encode"("extensions"."gen_random_bytes"(24), 'hex'::"text") NOT NULL,
    "customer_name" "text" NOT NULL,
    "customer_email" "text" NOT NULL,
    "customer_phone" "text" NOT NULL,
    "recipient_name" "text" NOT NULL,
    "recipient_phone" "text" NOT NULL,
    "delivery_method" "text" NOT NULL,
    "shipping_zone" "text" NOT NULL,
    "shipping_carrier" "text" DEFAULT 'Nairobi Yetu Dispatch'::"text" NOT NULL,
    "country_code" "text" DEFAULT 'KE'::"text" NOT NULL,
    "country_name" "text" DEFAULT 'Kenya'::"text" NOT NULL,
    "city" "text" DEFAULT 'Nairobi'::"text" NOT NULL,
    "postal_code" "text",
    "street_address" "text" NOT NULL,
    "apartment_details" "text",
    "delivery_coordinates" "text",
    "distance_km" numeric(8,2),
    "parcel_weight_grams" integer DEFAULT 0 NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text" NOT NULL,
    "subtotal_cents" integer NOT NULL,
    "delivery_fee_cents" integer DEFAULT 0 NOT NULL,
    "total_amount_cents" integer NOT NULL,
    "payment_method" "text" NOT NULL,
    "payment_provider" "text" NOT NULL,
    "payment_reference" "text",
    "mpesa_request_id" "text",
    "payment_receipt" "text",
    "status" "text" DEFAULT 'pending_payment'::"text" NOT NULL,
    "stock_deducted" boolean DEFAULT false NOT NULL,
    "tracking_code" "text",
    "notes" "text",
    "paid_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "actual_shipping_cost_cents" integer DEFAULT 0 NOT NULL,
    "gateway_fee_cents" integer DEFAULT 0 NOT NULL,
    "refunded_amount_cents" integer DEFAULT 0 NOT NULL,
    "shipped_at" timestamp with time zone,
    "delivered_at" timestamp with time zone,
    CONSTRAINT "orders_actual_shipping_cost_cents_check" CHECK (("actual_shipping_cost_cents" >= 0)),
    CONSTRAINT "orders_check" CHECK (("total_amount_cents" = ("subtotal_cents" + "delivery_fee_cents"))),
    CONSTRAINT "orders_country_code_check" CHECK (("char_length"("country_code") = 2)),
    CONSTRAINT "orders_customer_email_check" CHECK (("customer_email" ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::"text")),
    CONSTRAINT "orders_customer_name_check" CHECK (("char_length"(TRIM(BOTH FROM "customer_name")) >= 2)),
    CONSTRAINT "orders_customer_phone_check" CHECK (("char_length"("customer_phone") >= 7)),
    CONSTRAINT "orders_delivery_fee_cents_check" CHECK (("delivery_fee_cents" >= 0)),
    CONSTRAINT "orders_delivery_method_check" CHECK (("delivery_method" = ANY (ARRAY['delivery'::"text", 'pickup'::"text"]))),
    CONSTRAINT "orders_gateway_fee_cents_check" CHECK (("gateway_fee_cents" >= 0)),
    CONSTRAINT "orders_parcel_weight_grams_check" CHECK (("parcel_weight_grams" >= 0)),
    CONSTRAINT "orders_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['mpesa'::"text", 'card'::"text", 'google_pay'::"text", 'apple_pay'::"text"]))),
    CONSTRAINT "orders_payment_provider_check" CHECK (("payment_provider" = ANY (ARRAY['daraja'::"text", 'paystack'::"text"]))),
    CONSTRAINT "orders_refunded_amount_cents_check" CHECK (("refunded_amount_cents" >= 0)),
    CONSTRAINT "orders_status_check" CHECK (("status" = ANY (ARRAY['pending_payment'::"text", 'paid'::"text", 'paid_backorder'::"text", 'processing'::"text", 'shipped'::"text", 'delivered'::"text", 'failed'::"text", 'cancelled'::"text", 'refunded'::"text"]))),
    CONSTRAINT "orders_subtotal_cents_check" CHECK (("subtotal_cents" > 0))
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "provider" "text" NOT NULL,
    "event_key" "text" NOT NULL,
    "event_type" "text" NOT NULL,
    "order_id" "uuid",
    "amount_cents" integer,
    "status" "text" NOT NULL,
    "raw_payload" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "payment_events_provider_check" CHECK (("provider" = ANY (ARRAY['daraja'::"text", 'paystack'::"text"])))
);


ALTER TABLE "public"."payment_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."products" (
    "id" "text" NOT NULL,
    "sku" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "name" "text" NOT NULL,
    "subtitle" "text" DEFAULT ''::"text" NOT NULL,
    "category" "text" NOT NULL,
    "category_label" "text" NOT NULL,
    "collection" "text" NOT NULL,
    "collection_label" "text" NOT NULL,
    "colorway" "text" NOT NULL,
    "color_family" "text" NOT NULL,
    "swatch_primary" "text" NOT NULL,
    "swatch_secondary" "text",
    "base_price_cents" integer NOT NULL,
    "sale_price_cents" integer,
    "cost_price_cents" integer DEFAULT 0 NOT NULL,
    "weight_grams" integer DEFAULT 350 NOT NULL,
    "fabric_spec" "text" NOT NULL,
    "gsm" integer,
    "fit" "text" NOT NULL,
    "badge" "text",
    "is_new" boolean DEFAULT false NOT NULL,
    "is_bestseller" boolean DEFAULT false NOT NULL,
    "popularity_score" integer DEFAULT 50 NOT NULL,
    "release_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "image_src" "text" NOT NULL,
    "hover_image_src" "text",
    "gallery" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "image_alt" "text" NOT NULL,
    "object_position" "text" DEFAULT '50% 50%'::"text" NOT NULL,
    "hover_object_pos" "text",
    "brighten" boolean DEFAULT false NOT NULL,
    "description" "text" NOT NULL,
    "details" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "products_base_price_cents_check" CHECK (("base_price_cents" > 0)),
    CONSTRAINT "products_category_check" CHECK (("category" = ANY (ARRAY['tees'::"text", 'jerseys'::"text", 'headwear'::"text", 'bags'::"text"]))),
    CONSTRAINT "products_check" CHECK ((("sale_price_cents" IS NULL) OR (("sale_price_cents" > 0) AND ("sale_price_cents" < "base_price_cents")))),
    CONSTRAINT "products_collection_check" CHECK (("collection" = ANY (ARRAY['nairobi-edition'::"text", '047-kits'::"text", '047-essentials'::"text"]))),
    CONSTRAINT "products_color_family_check" CHECK (("color_family" = ANY (ARRAY['Black'::"text", 'White'::"text", 'Red'::"text", 'Blue'::"text", 'Gold'::"text", 'Pink'::"text", 'Cream'::"text"]))),
    CONSTRAINT "products_cost_price_cents_check" CHECK (("cost_price_cents" >= 0)),
    CONSTRAINT "products_weight_grams_check" CHECK ((("weight_grams" > 0) AND ("weight_grams" <= 10000)))
);


ALTER TABLE "public"."products" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."shipping_zones" (
    "zone_code" "text" NOT NULL,
    "label" "text" NOT NULL,
    "countries" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "base_fee_cents" integer NOT NULL,
    "extra_half_kg_cents" integer DEFAULT 0 NOT NULL,
    "free_threshold_cents" integer,
    "eta_label" "text" NOT NULL,
    "carrier" "text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    CONSTRAINT "shipping_zones_base_fee_cents_check" CHECK (("base_fee_cents" >= 0)),
    CONSTRAINT "shipping_zones_extra_half_kg_cents_check" CHECK (("extra_half_kg_cents" >= 0)),
    CONSTRAINT "shipping_zones_free_threshold_cents_check" CHECK ((("free_threshold_cents" IS NULL) OR ("free_threshold_cents" > 0)))
);


ALTER TABLE "public"."shipping_zones" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."variants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "product_id" "text" NOT NULL,
    "sku" "text" NOT NULL,
    "size" "text" NOT NULL,
    "color" "text" NOT NULL,
    "price_adjustment_cents" integer DEFAULT 0 NOT NULL,
    "stock_quantity" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "variants_size_check" CHECK (("size" = ANY (ARRAY['XS'::"text", 'S'::"text", 'M'::"text", 'L'::"text", 'XL'::"text", 'XXL'::"text", 'OS'::"text"]))),
    CONSTRAINT "variants_stock_quantity_check" CHECK (("stock_quantity" >= 0))
);


ALTER TABLE "public"."variants" OWNER TO "postgres";


ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."financial_ledger"
    ADD CONSTRAINT "financial_ledger_entry_key_key" UNIQUE ("entry_key");



ALTER TABLE ONLY "public"."financial_ledger"
    ADD CONSTRAINT "financial_ledger_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inventory_ledger"
    ADD CONSTRAINT "inventory_ledger_entry_key_key" UNIQUE ("entry_key");



ALTER TABLE ONLY "public"."inventory_ledger"
    ADD CONSTRAINT "inventory_ledger_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."operating_expenses"
    ADD CONSTRAINT "operating_expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_mpesa_request_id_key" UNIQUE ("mpesa_request_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_number_key" UNIQUE ("order_number");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_payment_reference_key" UNIQUE ("payment_reference");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_tracking_token_key" UNIQUE ("tracking_token");



ALTER TABLE ONLY "public"."payment_events"
    ADD CONSTRAINT "payment_events_event_key_key" UNIQUE ("event_key");



ALTER TABLE ONLY "public"."payment_events"
    ADD CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_sku_key" UNIQUE ("sku");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."shipping_zones"
    ADD CONSTRAINT "shipping_zones_pkey" PRIMARY KEY ("zone_code");



ALTER TABLE ONLY "public"."variants"
    ADD CONSTRAINT "variants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."variants"
    ADD CONSTRAINT "variants_product_id_size_key" UNIQUE ("product_id", "size");



ALTER TABLE ONLY "public"."variants"
    ADD CONSTRAINT "variants_sku_key" UNIQUE ("sku");



CREATE INDEX "idx_fin_ledger_date" ON "public"."financial_ledger" USING "btree" ("entry_date" DESC);



CREATE INDEX "idx_fin_ledger_order" ON "public"."financial_ledger" USING "btree" ("order_id") WHERE ("order_id" IS NOT NULL);



CREATE INDEX "idx_fin_ledger_type_date" ON "public"."financial_ledger" USING "btree" ("entry_type", "entry_date" DESC);



CREATE INDEX "idx_inv_ledger_created" ON "public"."inventory_ledger" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_inv_ledger_variant" ON "public"."inventory_ledger" USING "btree" ("variant_id", "created_at" DESC);



CREATE INDEX "idx_op_expenses_date" ON "public"."operating_expenses" USING "btree" ("expense_date" DESC);



CREATE INDEX "idx_order_items_order" ON "public"."order_items" USING "btree" ("order_id");



CREATE INDEX "idx_orders_mpesa_req" ON "public"."orders" USING "btree" ("mpesa_request_id") WHERE ("mpesa_request_id" IS NOT NULL);



CREATE INDEX "idx_orders_pay_ref" ON "public"."orders" USING "btree" ("payment_reference") WHERE ("payment_reference" IS NOT NULL);



CREATE INDEX "idx_orders_status_created" ON "public"."orders" USING "btree" ("status", "created_at" DESC);



CREATE INDEX "idx_products_active_cat" ON "public"."products" USING "btree" ("is_active", "category", "popularity_score" DESC);



CREATE INDEX "idx_products_collection" ON "public"."products" USING "btree" ("collection", "release_date" DESC);



CREATE INDEX "idx_variants_product" ON "public"."variants" USING "btree" ("product_id", "is_active");



CREATE OR REPLACE TRIGGER "trg_orders_record_ledgers" AFTER INSERT OR UPDATE OF "status" ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."record_paid_order_ledgers"();



CREATE OR REPLACE TRIGGER "trg_orders_updated" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_products_updated" BEFORE UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_variants_updated" BEFORE UPDATE ON "public"."variants" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



ALTER TABLE ONLY "public"."financial_ledger"
    ADD CONSTRAINT "financial_ledger_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "public"."operating_expenses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."financial_ledger"
    ADD CONSTRAINT "financial_ledger_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory_ledger"
    ADD CONSTRAINT "inventory_ledger_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inventory_ledger"
    ADD CONSTRAINT "inventory_ledger_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id");



ALTER TABLE ONLY "public"."payment_events"
    ADD CONSTRAINT "payment_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."variants"
    ADD CONSTRAINT "variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;



CREATE POLICY "Public read active products" ON "public"."products" FOR SELECT TO "authenticated", "anon" USING (("is_active" = true));



CREATE POLICY "Public read active shipping zones" ON "public"."shipping_zones" FOR SELECT TO "authenticated", "anon" USING (("is_active" = true));



CREATE POLICY "Public read active variants" ON "public"."variants" FOR SELECT TO "authenticated", "anon" USING (("is_active" = true));



ALTER TABLE "public"."admin_users" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."financial_ledger" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inventory_ledger" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."operating_expenses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payment_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."products" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."shipping_zones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."variants" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_adjust_stock"("p_variant_id" "uuid", "p_qty_delta" integer, "p_reason" "text", "p_note" "text", "p_actor_email" "text", "p_ref_type" "text", "p_ref_id" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_adjust_stock"("p_variant_id" "uuid", "p_qty_delta" integer, "p_reason" "text", "p_note" "text", "p_actor_email" "text", "p_ref_type" "text", "p_ref_id" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_refund_order"("p_order_id" "uuid", "p_refund_cents" integer, "p_restock" boolean, "p_note" "text", "p_actor_email" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_refund_order"("p_order_id" "uuid", "p_refund_cents" integer, "p_restock" boolean, "p_note" "text", "p_actor_email" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."confirm_order_payment"("p_order_id" "uuid", "p_provider" "text", "p_event_key" "text", "p_receipt" "text", "p_paid_cents" integer, "p_raw_payload" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."confirm_order_payment"("p_order_id" "uuid", "p_provider" "text", "p_event_key" "text", "p_receipt" "text", "p_paid_cents" integer, "p_raw_payload" "jsonb") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_order_by_tracking_token"("p_order_number" "text", "p_token" "text") TO "service_role";



GRANT ALL ON TABLE "public"."admin_users" TO "service_role";



GRANT ALL ON TABLE "public"."financial_ledger" TO "service_role";



GRANT ALL ON TABLE "public"."inventory_ledger" TO "service_role";



GRANT ALL ON TABLE "public"."operating_expenses" TO "service_role";



GRANT ALL ON TABLE "public"."order_items" TO "service_role";



GRANT ALL ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON TABLE "public"."payment_events" TO "service_role";



GRANT ALL ON TABLE "public"."products" TO "service_role";
GRANT SELECT ON TABLE "public"."products" TO "anon";
GRANT SELECT ON TABLE "public"."products" TO "authenticated";



GRANT ALL ON TABLE "public"."shipping_zones" TO "service_role";
GRANT SELECT ON TABLE "public"."shipping_zones" TO "anon";
GRANT SELECT ON TABLE "public"."shipping_zones" TO "authenticated";



GRANT ALL ON TABLE "public"."variants" TO "service_role";
GRANT SELECT ON TABLE "public"."variants" TO "anon";
GRANT SELECT ON TABLE "public"."variants" TO "authenticated";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";







