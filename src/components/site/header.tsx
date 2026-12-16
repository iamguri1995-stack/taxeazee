import { getCategories, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { HeaderClient } from "./header-client";
export async function SiteHeader() {
  const [cats, settings, user] = await Promise.all([getCategories(), getSettings(), getSessionUser().catch(() => null)]);
  return <HeaderClient name={settings.business.name} categories={cats.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, description: c.description }))} user={user ? { name: user.full_name, staff: user.is_staff } : null} />;
}
