"use client";
import { useState, useTransition } from "react";
import { Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/shared/form-alert";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utilities/format";
import { saveParentLogin } from "./actions";

type Mode = "invite" | "common_password";
type Props = { mode: Mode; passwordSet: boolean; passwordUpdatedAt: string | null; minLength: number };

const OPTIONS: { value: Mode; icon: typeof Mail; title: string; text: string }[] = [
  { value: "invite", icon: Mail, title: "Send email invitation", text: "Each parent gets an email link and sets their own password. Parent email is required at admission." },
  { value: "common_password", icon: KeyRound, title: "Common password", text: "Parents sign in with their mobile number and one password you choose. No email needed; parent email is optional at admission." },
];

export function ParentLoginCard({ mode: initialMode, passwordSet, passwordUpdatedAt, minLength }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const min = Math.max(6, minLength);
  const needsPassword = mode === "common_password" && !passwordSet;

  const save = () => start(async () => {
    setError(null);
    if (needsPassword && !password) { setError("Enter the common password parents will use."); return; }
    if (password && password.length < min) { setError(`The common password must be at least ${min} characters.`); return; }
    const r = await saveParentLogin({ mode, password: password || undefined });
    if (!r.ok) { setError(r.error); return; }
    setPassword("");
    toast.success(r.message ?? "Saved");
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Parent portal login</CardTitle>
        <CardDescription>How parents get their login when a student is admitted. You can also create or reset a parent&apos;s login from the student profile, or create them all at once below.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <FormAlert error={error} />}
        <div role="radiogroup" aria-label="Parent login method" className="grid gap-3 md:grid-cols-2">
          {OPTIONS.map((o) => (
            <label key={o.value} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm", mode === o.value && "border-primary bg-primary/5")}>
              <input type="radio" name="parent_login_mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="mt-1 accent-primary" />
              <span>
                <span className="flex items-center gap-2 font-medium"><o.icon className="size-4 text-primary" /> {o.title}</span>
                <span className="mt-1 block text-muted-foreground">{o.text}</span>
              </span>
            </label>
          ))}
        </div>

        {mode === "common_password" && (
          <div className="max-w-md space-y-1.5">
            <Label htmlFor="parent_common_password">
              {passwordSet ? "Change common password" : "Common password"} {!passwordSet && <span className="text-destructive">*</span>}
            </Label>
            <div className="relative">
              <Input id="parent_common_password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={passwordSet ? "Leave blank to keep the current password" : `At least ${min} characters`} className="pr-10" />
              <Button type="button" variant="ghost" size="icon-sm" className="absolute right-1 top-1/2 -translate-y-1/2" onClick={() => setShow((x) => !x)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff /> : <Eye />}</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {passwordSet ? `A common password is set${passwordUpdatedAt ? ` (changed ${formatDate(passwordUpdatedAt)})` : ""}. ` : ""}
              It is stored encrypted and can&apos;t be viewed later, so note it down. Changing it also updates parents who are still using the old common password; parents who set their own password keep theirs.
            </p>
          </div>
        )}

        <Button type="button" onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>
      </CardContent>
    </Card>
  );
}
