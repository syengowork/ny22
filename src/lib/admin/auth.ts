import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export type AdminRole = "owner" | "manager" | "fulfillment";

export interface AdminSession {
  userId: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  // Explicitly opt into request-time rendering before Supabase Auth or Date.now() executes
  await connection();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user?.email) return null;

    const adminDb = createSupabaseAdminClient();
    const normalizedEmail = user.email.toLowerCase();

    const { data: record } = await adminDb
      .from("admin_users")
      .select("id, user_id, email, full_name, role, is_active")
      .eq("email", normalizedEmail)
      .eq("is_active", true)
      .maybeSingle();

    if (!record) return null;

    if (!record.user_id) {
      await adminDb
        .from("admin_users")
        .update({ user_id: user.id })
        .eq("id", record.id);
    }

    return {
      userId: user.id,
      email: record.email,
      fullName: record.full_name,
      role: record.role as AdminRole,
    };
  } catch (err) {
    console.error("[ADMIN_AUTH_CHECK_ERROR]", err);
    return null;
  }
}

export async function requireAdmin(
  allowedRoles: AdminRole[] = ["owner", "manager", "fulfillment"]
): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (!allowedRoles.includes(session.role)) {
    throw new Error("Insufficient admin role permissions for this operation.");
  }
  return session;
}