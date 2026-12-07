"use client";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { formatINR } from "@/lib/utilities/format";
import { approveUpiClaim, rejectUpiClaim } from "./upi-actions";

export function UpiClaimActions({ id, amount, utr, studentName }: { id: string; amount: number; utr: string; studentName: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <ConfirmDialog
        trigger={
          <Button size="sm">
            <Check /> Confirm
          </Button>
        }
        title={`Confirm ${formatINR(amount)} from ${studentName}?`}
        description={
          <>
            First check that <b>{formatINR(amount)}</b> with UTR <b className="font-mono">{utr}</b> has reached your bank / UPI account. Confirming records the
            payment (method UPI), issues the receipt and emails it to the parents.
          </>
        }
        confirmLabel="Yes, payment received"
        onConfirm={() => approveUpiClaim(id)}
      />
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="outline">
            <X /> Not received
          </Button>
        }
        title="Mark this payment as not received?"
        description="The parent will see this reason on their pay page. Nothing is recorded."
        confirmLabel="Mark as not received"
        destructive
        requireReason
        reasonLabel="Reason (shown to the parent)"
        onConfirm={(reason) => rejectUpiClaim(id, reason)}
      />
    </div>
  );
}
