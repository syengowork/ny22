import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminOrdersData } from "@/lib/admin/queries";
import { AdminShell } from "@/components/admin/admin-shell";
import { OrdersConsole } from "@/components/admin/orders-console";

async function AdminOrdersContent() {
  const session = await requireAdmin();
  const orders = await getAdminOrdersData();

  return (
    <AdminShell session={session}>
      <OrdersConsole orders={orders} role={session.role} />
    </AdminShell>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="ny-section flex min-h-screen items-center justify-center text-xs uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
          Loading Orders Console...
        </div>
      }
    >
      <AdminOrdersContent />
    </Suspense>
  );
}