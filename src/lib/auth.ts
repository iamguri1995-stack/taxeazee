import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/config";

export interface SessionUser {
  id: string; email: string | null; full_name: string; phone: string | null; role: string; is_staff: boolean; permissions: string[];
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null;
  const sb = await createSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: p } = await sb.from("profiles").select("full_name, phone, role, is_active, roles(is_staff)").eq("id", user.id).single();
  if (!p || !p.is_active) return null;
  const { data: perms } = await sb.from("role_permissions").select("permission").eq("role", p.role);
  const isStaff = Boolean((p as unknown as { roles: { is_staff: boolean } | null }).roles?.is_staff);
  return { id: user.id, email: user.email ?? null, full_name: p.full_name, phone: p.phone, role: p.role, is_staff: isStaff, permissions: (perms ?? []).map((x) => x.permission) };
}

export async function requireUser(next = "/dashboard") {
  const u = await getSessionUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireStaff(perm?: string) {
  const u = await requireUser("/admin");
  if (!u.is_staff) redirect("/dashboard");
  if (perm && !u.permissions.includes(perm)) redirect("/admin?denied=" + encodeURIComponent(perm));
  return u;
}

export const can = (u: SessionUser | null, perm: string) => Boolean(u?.permissions.includes(perm));
