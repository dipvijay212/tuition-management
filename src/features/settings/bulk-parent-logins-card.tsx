"use client";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/shared/form";
import { FormAlert } from "@/components/shared/form-alert";
import { createParentLoginsBatch, getParentLoginSummary, type ParentLoginBatch, type ParentLoginSummary } from "./actions";

/** Common-password mode: create logins for every parent (of active students) who has none yet, in one go. */
export function BulkParentLoginsCard() {
  const [summary, setSummary] = useState<ParentLoginSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [classId, setClassId] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ created: number; linked: number; failed: ParentLoginBatch["failed"] } | null>(null);
  const [pending, start] = useTransition();

  const load = () => getParentLoginSummary().then((r) => (r.ok ? setSummary(r.data) : setError(r.error)));
  useEffect(() => { void load(); }, []);

  const missing = summary ? (classId ? (summary.classes.find((c) => c.id === classId)?.missing ?? 0) : summary.total_missing) : 0;
  const ready = summary?.mode === "common_password" && summary.password_set;

  const run = () => start(async () => {
    setError(null);
    setResult(null);
    const total = missing;
    const sum = { created: 0, linked: 0, failed: [] as ParentLoginBatch["failed"] };
    let after: string | null = null;
    setProgress({ done: 0, total });
    do {
      const r = await createParentLoginsBatch({ class_id: classId || null, after });
      if (!r.ok) { setError(r.error); break; }
      sum.created += r.data.created;
      sum.linked += r.data.linked;
      sum.failed.push(...r.data.failed);
      setProgress({ done: Math.min(total, sum.created + sum.linked + sum.failed.length), total });
      after = r.data.next;
    } while (after);
    setProgress(null);
    setResult(sum);
    if (sum.created + sum.linked) toast.success(`${sum.created + sum.linked} parent login(s) ready`);
    await load();
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="size-5 text-primary" /> Create parent logins</CardTitle>
        <CardDescription>
          Create logins in one go for every parent who doesn&apos;t have one yet. Parents then sign in with {summary?.institute_code ? <>institute code <span className="font-mono font-medium text-foreground">{summary.institute_code}</span>, </> : "the institute code, "}their mobile number and the common password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormAlert error={error ?? undefined} />
        {!summary ? (
          !error && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Checking parents…</div>
        ) : !ready ? (
          <p className="text-sm text-muted-foreground">
            {summary.mode !== "common_password" ? "Choose the 'Common password' method above and save it to use this." : "Set the common password above and save it first."}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-56 space-y-1.5">
                <Label htmlFor="bulk_parent_class">Class</Label>
                <NativeSelect id="bulk_parent_class" value={classId} onChange={(e) => { setClassId(e.target.value); setResult(null); }} disabled={pending}>
                  <option value="">All classes ({summary.total_missing})</option>
                  {summary.classes.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.missing})</option>)}
                </NativeSelect>
              </div>
              <Button type="button" onClick={run} disabled={pending || missing === 0}>
                {pending && <Loader2 className="animate-spin" />}
                {pending && progress ? `Creating… ${progress.done} / ${progress.total}` : missing ? `Create ${missing} parent login${missing === 1 ? "" : "s"}` : "All parents have a login"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Only parents of active students are included. Parents who already have a login are not changed, and a parent shared by brothers or sisters gets one login that shows all their children.
            </p>
            {result && (
              <div className="space-y-2 rounded-lg border p-3 text-sm">
                <p>
                  <span className="font-medium">{result.created}</span> login(s) created
                  {result.linked ? <>, <span className="font-medium">{result.linked}</span> linked to an existing login</> : null}
                  {result.failed.length ? <>, <span className="font-medium text-destructive">{result.failed.length}</span> failed</> : null}.
                </p>
                {result.failed.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5 text-destructive">
                    {result.failed.map((f, i) => <li key={i}>{f.name} ({f.phone}): {f.error}</li>)}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
