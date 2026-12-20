import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminInventoryData } from "@/lib/admin/queries";
import { AdminShell } from "@/components/admin/admin-shell";
import { InventoryStudio } from "@/components/admin/inventory-studio";

async function AdminInventoryContent() {
  const session = await requireAdmin();
  const products = await getAdminInventoryData();

  return (
    <AdminShell session={session}>
      <InventoryStudio products={products} role={session.role} />
    </AdminShell>
  );
}

export default function AdminInventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="ny-section flex min-h-screen items-center justify-center text-xs uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
          Loading Inventory Studio...
        </div>
      }
    >
      <AdminInventoryContent />
    </Suspense>
  );
}