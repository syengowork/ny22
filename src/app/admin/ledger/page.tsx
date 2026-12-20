import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminLedgerData } from "@/lib/admin/queries";
import { AdminShell } from "@/components/admin/admin-shell";
import { LedgerConsole } from "@/components/admin/ledger-console";

async function AdminLedgerContent() {
  const session = await requireAdmin();
  const bundle = await getAdminLedgerData();

  return (
    <AdminShell session={session}>
      <LedgerConsole bundle={bundle} role={session.role} />
    </AdminShell>
  );
}

export default function AdminLedgerPage() {
  return (
    <Suspense
      fallback={
        <div className="ny-section flex min-h-screen items-center justify-center text-xs uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
          Loading Accounting Ledgers...
        </div>
      }
    >
      <AdminLedgerContent />
    </Suspense>
  );
}