"use client";
import { ActionForm, Field } from "@/components/shared/form";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/shared/submit-button";
import { submitPayClaim } from "./upi-actions";

/** "I have paid" form on the public pay page: the parent sends the UPI transaction ID (UTR). */
export function PayClaimForm({ token, defaultAmount }: { token: string; defaultAmount: number }) {
  return (
    <ActionForm action={submitPayClaim.bind(null, token)} resetOnSuccess>
      {({ errors }) => (
        <>
          <Field label="कितने रुपये भेजे (Amount ₹)" name="amount" error={errors.amount} required>
            <Input id="amount" name="amount" type="number" inputMode="decimal" step="0.01" min={1} defaultValue={defaultAmount} />
          </Field>
          <Field
            label="UPI Transaction ID / UTR"
            name="utr"
            error={errors.utr}
            required
            hint="UPI ऐप में पेमेंट की डिटेल खोलें, वहाँ 12 अंकों का UTR / Reference नंबर दिखेगा।"
          >
            <Input id="utr" name="utr" autoComplete="off" placeholder="जैसे 401234567890" />
          </Field>
          <Field label="पेमेंट करने वाले का नाम (Payer name)" name="payer_name" error={errors.payer_name}>
            <Input id="payer_name" name="payer_name" autoComplete="name" />
          </Field>
          <SubmitButton pendingText="भेज रहे हैं…" className="w-full">
            जानकारी भेजें (Submit)
          </SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
