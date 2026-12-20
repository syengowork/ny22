"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatKesCents } from "@/lib/shipping";
import {
  deleteOperatingExpenseAction,
  recordOperatingExpenseAction,
} from "@/app/admin/actions";
import type { AdminRole } from "@/lib/admin/auth";
import type { AdminLedgerBundle } from "@/lib/admin/queries";

type LedgerTab = "financial" | "inventory" | "expenses" | "events";

const EXPENSE_CATEGORIES = [
  { id: "marketing_ads", label: "Marketing & Paid Ads (IG/TikTok)" },
  { id: "packaging", label: "Packaging & Carrier Bags" },
  { id: "production_shoot", label: "Lookbook & Studio Shoots" },
  { id: "studio_rent", label: "Studio Rent & Utilities" },
  { id: "logistics_subsidy", label: "Rider / Free Shipping Subsidy" },
  { id: "software_infra", label: "Software, Hosting & Domains" },
  { id: "salaries_stipends", label: "Team Stipends & Payroll" },
  { id: "other", label: "Other Operating Cost" },
] as const;

function csvEscape(val: unknown): string {
  const str = String(val ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function LedgerConsole({
  bundle,
  role,
}: {
  bundle: AdminLedgerBundle;
  role: AdminRole;
}) {
  const router = useRouter();
  const canRecordExpense = role === "owner" || role === "manager";
  const canDeleteExpense = role === "owner";

  const [tab, setTab] = useState<LedgerTab>("financial");
  const [search, setSearch] = useState("");
  const [finTypeFilter, setFinTypeFilter] = useState("all");
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  // Record Operating Expense Form State
  const [expDate, setExpDate] = useState(bundle.todayEatIso);
  const [expCat, setExpCat] = useState<(typeof EXPENSE_CATEGORIES)[number]["id"]>(
    "marketing_ads"
  );
  const [expTitle, setExpTitle] = useState("");
  const [expVendor, setExpVendor] = useState("");
  const [expAmountKes, setExpAmountKes] = useState("");
  const [expRef, setExpRef] = useState("");
  const [savingExp, setSavingExp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const filteredFinancial = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.financialEntries.filter((r) => {
      if (finTypeFilter !== "all" && r.entryType !== finTypeFilter) return false;
      if (!q) return true;
      return (
        r.description.toLowerCase().includes(q) ||
        r.entryType.toLowerCase().includes(q) ||
        (r.provider ?? "").toLowerCase().includes(q) ||
        r.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [bundle.financialEntries, finTypeFilter, search]);

  const financialTotals = useMemo(() => {
    let inflows = 0;
    let outflows = 0;
    for (const r of filteredFinancial) {
      if (r.amountCents >= 0) inflows += r.amountCents;
      else outflows += Math.abs(r.amountCents);
    }
    return { inflows, outflows, net: inflows - outflows };
  }, [filteredFinancial]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.inventoryEntries.filter((r) => {
      if (!q) return true;
      return (
        r.sku.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.note ?? "").toLowerCase().includes(q) ||
        (r.referenceId ?? "").toLowerCase().includes(q)
      );
    });
  }, [bundle.inventoryEntries, search]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.paymentEvents.filter((r) => {
      if (!q) return true;
      return (
        r.provider.toLowerCase().includes(q) ||
        r.eventKey.toLowerCase().includes(q) ||
        r.eventType.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [bundle.paymentEvents, search]);

  const handleExportCsv = () => {
    const stamp = bundle.todayEatIso;
    if (tab === "financial") {
      downloadCsv(
        `nairobiyetu-financial-ledger-${stamp}.csv`,
        ["Date", "Entry Key", "Type", "Provider", "Amount (KES)", "Description", "Actor"],
        filteredFinancial.map((r) => [
          r.entryDate,
          r.entryKey,
          r.entryType,
          r.provider ?? "",
          (r.amountCents / 100).toFixed(2),
          r.description,
          r.actorEmail,
        ])
      );
    } else if (tab === "inventory") {
      downloadCsv(
        `nairobiyetu-inventory-ledger-${stamp}.csv`,
        ["Date", "SKU", "Reason", "Qty Before", "Delta", "Qty After", "Unit Cost (KES)", "Ref", "Note", "Actor"],
        filteredInventory.map((r) => [
          r.createdAt,
          r.sku,
          r.reason,
          r.qtyBefore,
          r.qtyDelta,
          r.qtyAfter,
          (r.unitCostCents / 100).toFixed(2),
          r.referenceId ?? "",
          r.note ?? "",
          r.actorEmail,
        ])
      );
    } else if (tab === "expenses") {
      downloadCsv(
        `nairobiyetu-expenses-${stamp}.csv`,
        ["Date", "Category", "Title", "Vendor", "Amount (KES)", "Payment Ref", "Actor"],
        bundle.expenses.map((r) => [
          r.expenseDate,
          r.category,
          r.title,
          r.vendor ?? "",
          (r.amountCents / 100).toFixed(2),
          r.paymentRef ?? "",
          r.actorEmail,
        ])
      );
    } else {
      downloadCsv(
        `nairobiyetu-payment-events-${stamp}.csv`,
        ["Date", "Provider", "Event Key", "Event Type", "Amount (KES)", "Status"],
        filteredEvents.map((r) => [
          r.createdAt,
          r.provider,
          r.eventKey,
          r.eventType,
          r.amountCents !== null ? (r.amountCents / 100).toFixed(2) : "",
          r.status,
        ])
      );
    }
  };

  const handleRecordExpense = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setNotice(null);
    setSavingExp(true);

    const res = await recordOperatingExpenseAction({
      expenseDate: expDate,
      category: expCat,
      title: expTitle,
      vendor: expVendor,
      amountKes: Number(expAmountKes),
      paymentRef: expRef,
    });

    setSavingExp(false);
    if (!res.ok) {
      setErrMsg(res.error || "Failed to log expense.");
      return;
    }

    setExpTitle("");
    setExpVendor("");
    setExpAmountKes("");
    setExpRef("");
    setNotice("Operating expense recorded and synced to Financial P&L Ledger.");
    router.refresh();
  };

  const handleDeleteExpense = async (id: string) => {
    const res = await deleteOperatingExpenseAction(id);
    if (!res.ok) {
      setErrMsg(res.error || "Could not delete expense.");
      return;
    }
    setNotice("Expense removed from ledger.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--ny-line)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
            Immutable Accounting · Stock Movements · Webhook Forensics
          </p>
          <h1 className="ny-display mt-1.5 text-2xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-3xl">
            Ledgers &amp; Expenses
          </h1>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="ny-pill h-10 px-5"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Current Tab CSV</span>
        </button>
      </div>

      {/* Ledger Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Filtered Ledger Inflows
          </p>
          <p className="ny-display ny-tnum mt-1.5 text-xl font-semibold text-emerald-500">
            +{formatKesCents(financialTotals.inflows)}
          </p>
        </div>
        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Filtered Ledger Outflows
          </p>
          <p className="ny-display ny-tnum mt-1.5 text-xl font-semibold text-[#e55c54]">
            −{formatKesCents(financialTotals.outflows)}
          </p>
        </div>
        <div className="ny-doc-card p-4">
          <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
            Net Ledger Position
          </p>
          <p
            className={`ny-display ny-tnum mt-1.5 text-xl font-semibold ${
              financialTotals.net >= 0 ? "text-[var(--fg-strong)]" : "text-[#e55c54]"
            }`}
          >
            {financialTotals.net < 0 ? "−" : ""}
            {formatKesCents(Math.abs(financialTotals.net))}
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {errMsg && (
        <div className="border border-[#c93b32]/40 bg-[#c93b32]/10 px-4 py-3 text-xs text-[#e55c54]">
          {errMsg}
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "financial", label: `Financial P&L (${bundle.financialEntries.length})` },
              { id: "inventory", label: `Stock Movements (${bundle.inventoryEntries.length})` },
              { id: "expenses", label: `Operating Expenses (${bundle.expenses.length})` },
              { id: "events", label: `Payment Webhooks (${bundle.paymentEvents.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 border px-3.5 text-[10px] font-medium uppercase tracking-[0.16em] transition-colors ${
                tab === t.id
                  ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                  : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {tab === "financial" && (
            <select
              aria-label="Filter financial entry type"
              value={finTypeFilter}
              onChange={(e) => setFinTypeFilter(e.target.value)}
              className="h-9 border border-[var(--ny-line-strong)] bg-[var(--bg)] px-2.5 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-strong)]"
            >
              <option value="all">All Types</option>
              <option value="sale_revenue">Sale Revenue</option>
              <option value="shipping_collected">Shipping Collected</option>
              <option value="cogs_expense">COGS Expense</option>
              <option value="gateway_fee">Gateway Fee</option>
              <option value="courier_cost">Courier Cost</option>
              <option value="operating_expense">Operating Expense</option>
              <option value="refund_outflow">Refund Outflow</option>
            </select>
          )}

          {tab !== "expenses" && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter entries..."
                className="h-9 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 pl-8 pr-3 text-xs text-[var(--fg-strong)]"
              />
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: FINANCIAL P&L LEDGER */}
      {tab === "financial" && (
        <div className="overflow-x-auto border border-[var(--ny-line)]">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>Date (EAT)</th>
                <th>Type</th>
                <th>Description</th>
                <th>Provider / Source</th>
                <th>Actor</th>
                <th className="text-right">Signed Amount</th>
              </tr>
            </thead>
            <tbody className="ny-tnum">
              {filteredFinancial.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[var(--fg-subtle)]">
                    No financial ledger entries yet.
                  </td>
                </tr>
              ) : (
                filteredFinancial.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap text-[11px]">
                      {new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Africa/Nairobi",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(r.entryDate))}
                    </td>
                    <td>
                      <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-[var(--fg-strong)]">
                        {r.entryType.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="text-[var(--fg-strong)]">{r.description}</td>
                    <td className="uppercase text-[11px]">{r.provider || "—"}</td>
                    <td className="text-[11px]">{r.actorEmail}</td>
                    <td
                      className={`text-right font-semibold ${
                        r.amountCents >= 0 ? "text-emerald-500" : "text-[#e55c54]"
                      }`}
                    >
                      {r.amountCents >= 0 ? "+" : "−"}
                      {formatKesCents(Math.abs(r.amountCents))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: IMMUTABLE INVENTORY LEDGER */}
      {tab === "inventory" && (
        <div className="overflow-x-auto border border-[var(--ny-line)]">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>SKU</th>
                <th>Reason</th>
                <th>Before → After</th>
                <th>Delta</th>
                <th>Note / Ref</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody className="ny-tnum">
              {filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[var(--fg-subtle)]">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                filteredInventory.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap text-[11px]">
                      {new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Africa/Nairobi",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(r.createdAt))}
                    </td>
                    <td className="font-semibold text-[var(--fg-strong)]">{r.sku}</td>
                    <td>
                      <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-[var(--fg-strong)]">
                        {r.reason.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td>
                      {r.qtyBefore} → <strong className="text-[var(--fg-strong)]">{r.qtyAfter}</strong>
                    </td>
                    <td
                      className={`font-semibold ${
                        r.qtyDelta >= 0 ? "text-emerald-500" : "text-[#e55c54]"
                      }`}
                    >
                      {r.qtyDelta >= 0 ? `+${r.qtyDelta}` : r.qtyDelta}
                    </td>
                    <td className="text-xs">
                      {r.note || r.referenceId || "—"}
                    </td>
                    <td className="text-[11px]">{r.actorEmail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: OPERATING EXPENSES RECORDER & LEDGER */}
      {tab === "expenses" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canRecordExpense && (
            <form
              onSubmit={handleRecordExpense}
              className="ny-doc-card space-y-3.5 p-5 lg:col-span-4 lg:self-start"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
                Log Operating Expense
              </p>
              <div>
                <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                  Category
                </label>
                <select
                  value={expCat}
                  onChange={(e) =>
                    setExpCat(e.target.value as (typeof EXPENSE_CATEGORIES)[number]["id"])
                  }
                  className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                  Description *
                </label>
                <input
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. Drop 01 TikTok & IG Reels Boost"
                  className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                    Amount (KES) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={expAmountKes}
                    onChange={(e) => setExpAmountKes(e.target.value)}
                    placeholder="15000"
                    className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                    Vendor
                  </label>
                  <input
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                    placeholder="Meta / Studio"
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                  Receipt / M-Pesa Ref
                </label>
                <input
                  value={expRef}
                  onChange={(e) => setExpRef(e.target.value)}
                  placeholder="Optional receipt code"
                  className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                />
              </div>
              <button
                type="submit"
                disabled={savingExp}
                className="ny-pill h-10 w-full"
              >
                {savingExp ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Post Expense to P&amp;L</span>
              </button>
            </form>
          )}

          <div
            className={`overflow-x-auto border border-[var(--ny-line)] ${
              canRecordExpense ? "lg:col-span-8" : "lg:col-span-12"
            }`}
          >
            <table className="ny-doc-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Title &amp; Vendor</th>
                  <th>Ref</th>
                  <th className="text-right">Amount</th>
                  {canDeleteExpense && <th />}
                </tr>
              </thead>
              <tbody className="ny-tnum">
                {bundle.expenses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canDeleteExpense ? 6 : 5}
                      className="py-10 text-center text-xs text-[var(--fg-subtle)]"
                    >
                      No operating expenses logged yet.
                    </td>
                  </tr>
                ) : (
                  bundle.expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="whitespace-nowrap">{exp.expenseDate}</td>
                      <td>
                        <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-[var(--fg-strong)]">
                          {exp.category.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td>
                        <p className="font-medium text-[var(--fg-strong)]">
                          {exp.title}
                        </p>
                        {exp.vendor && (
                          <p className="text-[10px] text-[var(--fg-subtle)]">
                            {exp.vendor}
                          </p>
                        )}
                      </td>
                      <td className="text-[11px]">{exp.paymentRef || "—"}</td>
                      <td className="text-right font-semibold text-[#e55c54]">
                        −{formatKesCents(exp.amountCents)}
                      </td>
                      {canDeleteExpense && (
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(exp.id)}
                            aria-label={`Delete ${exp.title}`}
                            className="p-1 text-[var(--fg-subtle)] hover:text-[#e55c54]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT EVENTS FORENSIC AUDIT */}
      {tab === "events" && (
        <div className="overflow-x-auto border border-[var(--ny-line)]">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>Time (EAT)</th>
                <th>Provider</th>
                <th>Event Type</th>
                <th>Event Key</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Payload</th>
              </tr>
            </thead>
            <tbody className="ny-tnum">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[var(--fg-subtle)]">
                    No webhook or query events recorded yet.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <>
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap text-[11px]">
                        {new Intl.DateTimeFormat("en-GB", {
                          timeZone: "Africa/Nairobi",
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(new Date(ev.createdAt))}
                      </td>
                      <td className="uppercase font-medium text-[var(--fg-strong)]">
                        {ev.provider}
                      </td>
                      <td>{ev.eventType}</td>
                      <td className="max-w-[200px] truncate text-[11px]">
                        {ev.eventKey}
                      </td>
                      <td>
                        {ev.amountCents !== null
                          ? formatKesCents(ev.amountCents)
                          : "—"}
                      </td>
                      <td>
                        <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] uppercase text-[var(--fg-strong)]">
                          {ev.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEventId(expandedEventId === ev.id ? null : ev.id)
                          }
                          className="text-[10px] uppercase tracking-[0.16em] text-[var(--fg-strong)] underline"
                        >
                          {expandedEventId === ev.id ? "Hide JSON" : "Inspect"}
                        </button>
                      </td>
                    </tr>
                    {expandedEventId === ev.id && (
                      <tr key={`${ev.id}-json`}>
                        <td colSpan={7} className="bg-[var(--bg)] p-4">
                          <pre className="max-h-64 overflow-auto text-[11px] leading-relaxed text-[var(--fg-soft)]">
                            {JSON.stringify(ev.rawPayload, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}