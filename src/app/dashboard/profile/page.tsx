import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle } from "@/components/app/shell";
import { ProfileForm } from "@/components/app/profile-form";
import { ResetForm } from "@/components/forms/auth-forms";
import { ActionButton } from "@/components/app/widgets";
import { requestAccountDeletion } from "@/lib/actions/customer";
import { fmtDate, maskPan } from "@/lib/utils";
export default async function Profile() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const { data: p } = await sb.from("profiles").select("*").eq("id", u.id).single();
  return (
    <>
      <PageTitle title="My profile" sub="We only collect what is needed for the services you book." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card p-6"><ProfileForm p={{ ...p, pan_masked: maskPan(p.pan), pan: undefined }} /></section>
        <div className="space-y-6">
          <section className="card p-6"><h2 className="mb-4 font-semibold">Change password</h2><ResetForm /></section>
          <section className="card p-6"><h2 className="font-semibold">Your data & privacy</h2>
            <p className="mt-2 text-sm text-slate-600">Account email: {u.email}. Consent recorded: {fmtDate(p.privacy_consent_at)}.</p>
            {p.deletion_requested_at ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Deletion requested on {fmtDate(p.deletion_requested_at)}. Our team will process it; records we must legally retain will be kept for the required period.</p>
              : <div className="mt-4"><ActionButton className="btn-outline btn-sm text-red-600" confirmText="Request deletion of your account and personal data?" action={requestAccountDeletion}>Request account deletion</ActionButton></div>}
          </section>
        </div>
      </div>
    </>
  );
}
