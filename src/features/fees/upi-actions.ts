"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { api, ApiError } from "@/lib/api/server";
import { assertRole } from "@/lib/auth/session";
import { friendlyError, type ActionResult } from "@/lib/utilities/errors";

const asResult = (e: unknown): ActionResult => {
  if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
  if (e instanceof ApiError) return { ok: false, error: e.message, fieldErrors: e.fieldErrors };
  return { ok: false, error: friendlyError(e) };
};

/** Public (no login): a parent sends the UPI transaction ID from the pay page. The backend checks the signed token. */
export async function submitPayClaim(token: string, _prev: ActionResult<unknown> | undefined, form: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      amount: z.coerce.number({ message: "राशि लिखें" }).positive("राशि लिखें"),
      utr: z.string().trim().min(6, "UPI ऐप में दिखा Transaction ID / UTR लिखें"),
      payer_name: z.string().trim().max(100).optional(),
    })
    .safeParse({ amount: form.get("amount"), utr: form.get("utr"), payer_name: form.get("payer_name") ?? undefined });
  if (!parsed.success) {
    const fe: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (fe[String(i.path[0])] ??= []).push(i.message);
    return { ok: false, error: "कृपया जानकारी ठीक से भरें।", fieldErrors: fe };
  }
  try {
    const res = await api<{ message: string }>(`/pay/${encodeURIComponent(token)}/claims`, { method: "POST", body: parsed.data, token: null });
    revalidatePath(`/pay/${token}`);
    return { ok: true, message: res.message };
  } catch (e) {
    return asResult(e);
  }
}

export async function approveUpiClaim(id: string): Promise<ActionResult> {
  try {
    await assertRole("admin");
    const res = await api<{ message: string }>(`/fees/upi-claims/${id}/approve`, { method: "POST", body: {} });
    for (const p of ["/admin/payments/upi", "/admin/payments", "/admin/fees", "/admin/fees/reminders", "/parent/fees", "/student/fees"]) revalidatePath(p);
    return { ok: true, message: res.message };
  } catch (e) {
    return asResult(e);
  }
}

export async function rejectUpiClaim(id: string, note: string): Promise<ActionResult> {
  try {
    await assertRole("admin");
    const res = await api<{ message: string }>(`/fees/upi-claims/${id}/reject`, { method: "POST", body: { note } });
    revalidatePath("/admin/payments/upi");
    return { ok: true, message: res.message };
  } catch (e) {
    return asResult(e);
  }
}
