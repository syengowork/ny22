"use client";

import { Download } from "lucide-react";

export interface ReceiptLineItem {
  product_name: string;
  variant_label: string;
  quantity: number;
  unit_price_cents: number;
}

export interface ReceiptOrderData {
  order_number: string;
  status: string;
  customer_name: string;
  recipient_name: string;
  delivery_method: string;
  shipping_zone: string;
  shipping_carrier: string;
  country_code: string;
  country_name: string;
  city: string;
  street_address: string;
  parcel_weight_grams: number;
  subtotal_cents: number;
  delivery_fee_cents: number;
  total_amount_cents: number;
  payment_method: string;
  payment_receipt?: string | null;
  created_at: string;
  order_items: ReceiptLineItem[];
}

function escapeHTML(str: string): string {
  return String(str || "").replace(/[&<>'"]/g, (tag) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return map[tag] || tag;
  });
}

function fmtKes(cents: number): string {
  return `KES ${Math.round(cents / 100).toLocaleString("en-KE")}`;
}

export function ReceiptDownloader({ order }: { order: ReceiptOrderData }) {
  const handleDownload = () => {
    const win = window.open("", "_blank");
    if (!win) {
      window.alert("Please allow pop-ups in your browser to print or save your receipt.");
      return;
    }

    const isIntl = order.country_code !== "KE" && order.delivery_method === "delivery";
    const includedVat = !isIntl
      ? Math.round((order.subtotal_cents * 0.16) / 1.16)
      : 0;

    const eatDate = new Intl.DateTimeFormat("en-KE", {
      timeZone: "Africa/Nairobi",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(order.created_at));

    const logoUrl = `${window.location.origin}/logo.svg`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>NAIROBI YETU — Invoice ${escapeHTML(order.order_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; max-width: 520px; margin: 0 auto; padding: 36px 24px; color: #111; background: #fff; font-size: 12px; line-height: 1.55; }
    .head { text-align: center; border-bottom: 2px solid #111; padding-bottom: 18px; margin-bottom: 18px; }
    .logo { height: 38px; width: auto; filter: brightness(0); display: block; margin: 0 auto 10px; }
    .sub { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #555; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; border-bottom: 1px dashed #999; padding-bottom: 14px; margin-bottom: 16px; }
    .label { font-size: 9px; letter-spacing: 0.16em; text-transform: uppercase; color: #666; }
    .val { font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th { text-align: left; font-size: 9px; letter-spacing: 0.16em; text-transform: uppercase; color: #666; border-bottom: 1px solid #111; padding-bottom: 6px; }
    td { padding: 8px 0; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .totals { border-top: 2px solid #111; padding-top: 10px; }
    .trow { display: flex; justify-content: space-between; margin-bottom: 5px; }
    .grand { font-size: 15px; font-weight: 800; border-top: 1px dashed #111; padding-top: 8px; margin-top: 8px; }
    .legal { margin-top: 20px; padding: 10px; background: #f6f5f2; border: 1px solid #ddd; font-size: 10px; color: #444; }
    .foot { text-align: center; margin-top: 24px; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #555; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <div class="head">
    <img src="${logoUrl}" alt="Nairobi Yetu" class="logo" onload="window.print()" onerror="window.print()" />
    <div class="sub">${isIntl ? "Commercial Export Invoice · 047 Nairobi" : "Official Order Receipt · 047 Nairobi"}</div>
    <div class="sub" style="margin-top:4px;">${escapeHTML(eatDate)} (EAT)</div>
  </div>

  <div class="grid">
    <div>
      <div class="label">Order Number</div>
      <div class="val">${escapeHTML(order.order_number)}</div>
      <div class="label" style="margin-top:8px;">Payment Receipt</div>
      <div class="val">${escapeHTML(order.payment_receipt || order.status.toUpperCase())}</div>
    </div>
    <div>
      <div class="label">Recipient</div>
      <div class="val">${escapeHTML(order.recipient_name || order.customer_name)}</div>
      <div class="label" style="margin-top:8px;">Destination (${escapeHTML(order.shipping_carrier)})</div>
      <div class="val">${escapeHTML(order.street_address)}, ${escapeHTML(order.city)}, ${escapeHTML(order.country_name)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="num">Qty</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${order.order_items
        .map(
          (item) => `<tr>
            <td><strong>${escapeHTML(item.product_name)}</strong><br/><span style="color:#555;font-size:10px;">${escapeHTML(item.variant_label)}</span></td>
            <td class="num">${item.quantity}</td>
            <td class="num">${fmtKes(item.unit_price_cents * item.quantity)}</td>
          </tr>`
        )
        .join("")}
    </tbody>
  </table>

  <div class="totals">
    <div class="trow"><span>Subtotal</span><span>${fmtKes(order.subtotal_cents)}</span></div>
    <div class="trow"><span>Shipping (${escapeHTML(order.shipping_zone)} · ${(order.parcel_weight_grams / 1000).toFixed(2)} kg)</span><span>${order.delivery_fee_cents === 0 ? "FREE" : fmtKes(order.delivery_fee_cents)}</span></div>
    <div class="trow" style="color:#555;font-size:11px;"><span>${isIntl ? "Kenya Export VAT (Zero-Rated)" : "Included Kenya VAT (16%)"}</span><span>${isIntl ? "KES 0" : fmtKes(includedVat)}</span></div>
    <div class="trow grand"><span>TOTAL (${escapeHTML(order.payment_method.toUpperCase())})</span><span>${fmtKes(order.total_amount_cents)}</span></div>
  </div>

  <div class="legal">
    ${
      isIntl
        ? "<strong>INCOTERMS® 2020 — DAP (Delivered At Place):</strong> Exported from Nairobi, Kenya (0% KE VAT). HS Codes: 6109.10 (Cotton Apparel) / 6505.00 (Headwear) / 4202.92 (Canvas Bags). Destination duties &amp; local taxes payable by recipient."
        : "<strong>KENYA DOMESTIC TAX NOTICE:</strong> All prices include 16% VAT. Retain this receipt for exchanges or studio pickup verification."
    }
  </div>

  <div class="foot">
    NAIROBI YETU · @nairobiyetu_brand · +254 704 372 003
  </div>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="ny-pill h-11 w-full"
    >
      <Download className="h-4 w-4" />
      <span>Download Official Invoice / Receipt</span>
    </button>
  );
}