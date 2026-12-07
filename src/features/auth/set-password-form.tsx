"use client";
import { useActionState, useEffect } from "react";
import Link from "next/link";
import { setPasswordByLinkAction, type SetPasswordState } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/shared/submit-button";
import { FormAlert } from "@/components/shared/form-alert";

/** Form for /set-password (link from the platform portal). Sets the password only; it signs no one in. */
export function SetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<SetPasswordState, FormData>(setPasswordByLinkAction, undefined);

  // Keep the token out of the address bar and history.
  useEffect(() => window.history.replaceState(null, "", window.location.pathname), []);

  if (state?.done) {
    const login = state.done.institute_code ? `/login?code=${encodeURIComponent(state.done.institute_code)}` : "/login";
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">Password changed</h2>
          <p className="text-sm text-muted-foreground">
            {state.done.email ? <>Sign in as <span className="font-medium text-foreground">{state.done.email}</span>{state.done.institute_code ? <> with institute code <span className="font-mono font-medium text-foreground">{state.done.institute_code}</span></> : null} and the new password.</> : state.done.message}
          </p>
        </div>
        <Button nativeButton={false} className="h-11 w-full" render={<Link href={login} />}>Go to sign in</Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">Set a new password</h2>
        <p className="text-sm text-muted-foreground">Use at least 8 characters with a letter and a number. This link works once.</p>
      </div>
      {token === "" ? (
        <FormAlert error="This link is invalid. Ask for a new one." />
      ) : (
        <form action={action} className="space-y-4">
          <FormAlert error={state?.error} />
          <input type="hidden" name="token" value={token} />
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="h-11" />
          </div>
          <SubmitButton className="h-11 w-full" pendingText="Saving…">Save password</SubmitButton>
        </form>
      )}
    </div>
  );
}
