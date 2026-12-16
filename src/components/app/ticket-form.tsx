"use client";
import { useActionState } from "react";
import { createTicket } from "@/lib/actions/customer";
import { Msg, Submit } from "@/components/forms/auth-forms";
export function TicketForm({ orders }: { orders: { id: string; order_number: string; title: string }[] }) {
  const [s, act] = useActionState(createTicket, undefined);
  return (
    <form action={act} className="space-y-4">
      <div><label className="label" htmlFor="t-sub">Subject</label><input id="t-sub" name="subject" required maxLength={150} className="input" /></div>
      <div><label className="label" htmlFor="t-ord">Related order (optional)</label><select id="t-ord" name="order_id" className="input"><option value="">—</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.order_number} · {o.title}</option>)}</select></div>
      <div><label className="label" htmlFor="t-body">Message</label><textarea id="t-body" name="body" required rows={5} maxLength={4000} className="input" /></div>
      <Msg s={s} /><Submit>Submit ticket</Submit>
    </form>
  );
}
