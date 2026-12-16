"use client";
import { useOptimistic, useTransition } from "react";
import { toggleRolePermission } from "@/lib/actions/admin";
export function PermToggle({ role, perm, on, locked }: { role: string; perm: string; on: boolean; locked?: boolean }) {
  const [v, setV] = useOptimistic(on);
  const [, start] = useTransition();
  return <input type="checkbox" aria-label={`${perm} for ${role}`} className="h-4 w-4" checked={v} disabled={locked} onChange={(e) => { const next = e.target.checked; start(async () => { setV(next); await toggleRolePermission(role, perm, next); }); }} />;
}
