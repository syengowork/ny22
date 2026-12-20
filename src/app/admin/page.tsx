import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminOverviewAnalytics } from "@/lib/admin/analytics";
import { AdminShell } from "@/components/admin/admin-shell";
import { OverviewDashboard } from "@/components/admin/overview-dashboard";

async function AdminOverviewContent() {
  const session = await requireAdmin();
  const analytics = await getAdminOverviewAnalytics();

  return (
    <AdminShell session={session}>
      <OverviewDashboard data={analytics} />
    </AdminShell>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="ny-section flex min-h-screen items-center justify-center text-xs uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
          Loading 047 Command Center...
        </div>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}