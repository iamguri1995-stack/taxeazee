import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { Empty } from "@/components/ui/misc";
import { fmtDate } from "@/lib/utils";
export default async function Blog() {
  await requireStaff("content.manage");
  const sb = await createSupabaseServer();
  const { data } = await sb.from("blog_posts").select("id, title, slug, category, status, published_at, updated_at").order("updated_at", { ascending: false });
  return (<><PageTitle title="Knowledge centre" actions={<Link href="/admin/blog/new" className="btn-primary">New article</Link>} />
    {data?.length ? <div className="card overflow-x-auto"><table className="table"><thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Publish date</th><th>Updated</th></tr></thead><tbody>{data.map((p) => <tr key={p.id}><td><Link href={`/admin/blog/${p.id}`} className="font-medium text-brand-700">{p.title}</Link></td><td className="text-sm">{p.category}</td><td><StatusBadge status={p.status} /></td><td className="text-sm">{fmtDate(p.published_at)}</td><td className="text-sm">{fmtDate(p.updated_at)}</td></tr>)}</tbody></table></div> : <Empty title="No articles yet" />}</>);
}
