"use client";
import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/shared/form-alert";
import { formatDateTime } from "@/lib/utilities/format";
import { createAdminPasswordLink } from "./actions";

/** Platform admin: make a one-hour link where a new password for this institute admin can be set. The link is shown here, never emailed. */
export function PasswordLinkDialog({ instituteId, userId, name }: { instituteId: string; userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ link: string; expires_at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) {
      // Never keep a link around after the dialog closes.
      setResult(null);
      setError(null);
      setCopied(false);
    }
  };
  const generate = () =>
    start(async () => {
      setError(null);
      const r = await createAdminPasswordLink(instituteId, userId);
      if (r.ok) setResult({ link: r.link, expires_at: r.expires_at });
      else setError(r.error);
    });
  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy. Please copy it manually.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" size="xs"><KeyRound /> Reset password</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset password for {name || "this admin"}</DialogTitle>
          <DialogDescription>
            Generate a link, open it (or send it to the admin), and set the new password there. The link works once and expires in 1 hour. Nothing is emailed.
          </DialogDescription>
        </DialogHeader>
        <FormAlert error={error ?? undefined} />
        {result ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={result.link} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" aria-label="Password reset link" />
              <Button type="button" variant="outline" onClick={copy}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Valid until {formatDateTime(result.expires_at)}. Opening it does not sign you out of this portal. When the new password is saved, the admin is signed out on every device. Any older reset link for this admin no longer works.
            </p>
            <Button type="button" variant="ghost" className="w-full" disabled={pending} onClick={generate}>
              {pending && <Loader2 className="animate-spin" />} Generate a new link
            </Button>
          </div>
        ) : (
          <Button type="button" className="w-full" disabled={pending} onClick={generate}>
            {pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Generate reset link
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
