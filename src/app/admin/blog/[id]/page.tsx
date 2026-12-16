import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle } from "@/components/app/shell";
import { ActionForm, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { deleteRow, savePost } from "@/lib/actions/admin";
import { BLOG_CATEGORIES } from "@/lib/constants";
export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; await requireStaff("content.manage");
  const isNew = id === "new";
  const sb = await createSupabaseServer();
  const { data: p } = isNew ? { data: null } : await sb.from("blog_posts").select("*").eq("id", id).maybeSingle();
  if (!isNew && !p) notFound();
  const v = (p ?? {}) as Record<string, string | null>;
  const local = v.published_at ? new Date(v.published_at).toISOString().slice(0, 16) : "";
  return (
    <>
      <PageTitle title={isNew ? "New article" : "Edit article"} actions={!isNew && <ActionButton className="btn-ghost btn-sm text-red-600" confirmText="Delete article?" action={deleteRow.bind(null, "blog_posts", id)}>Delete</ActionButton>} />
      <ActionForm action={savePost.bind(null, isNew ? null : id)} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" submit="Save article">
        <div className="card space-y-4 p-5"><Field label="Title" name="title" defaultValue={v.title} required /><Field label="Excerpt" name="excerpt" defaultValue={v.excerpt} /><Field label="Content (Markdown – ## headings create the table of contents; link internally with [text](/services/itr-1-filing))" name="content" textarea rows={24} defaultValue={v.content} /></div>
        <div className="card h-fit space-y-4 p-5">
          <div><label className="label" htmlFor="st">Status</label><select id="st" name="status" defaultValue={v.status ?? "draft"} className="input"><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option></select></div>
          <Field label="Publish date/time (for scheduling)" name="published_at" type="datetime-local" defaultValue={local} />
          <div><label className="label" htmlFor="cat">Category</label><select id="cat" name="category" defaultValue={v.category ?? BLOG_CATEGORIES[0]} className="input">{BLOG_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <Field label="Applicable financial year" name="applicable_fy" defaultValue={v.applicable_fy} help="e.g. 2025-26" />
          <Field label="URL slug" name="slug" defaultValue={v.slug} /><Field label="Author" name="author" defaultValue={v.author} /><Field label="Featured image URL" name="featured_image" defaultValue={v.featured_image} />
          <Field label="SEO title" name="seo_title" defaultValue={v.seo_title} maxLength={70} /><Field label="Meta description" name="seo_description" defaultValue={v.seo_description} maxLength={160} />
        </div>
      </ActionForm>
    </>
  );
}
