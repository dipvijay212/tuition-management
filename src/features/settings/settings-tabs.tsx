"use client";
import { useState, useTransition } from "react";
import { Plus, Trash2, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ActionForm, Field, NativeSelect } from "@/components/shared/form";
import { SubmitButton } from "@/components/shared/submit-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { InstallAppCard } from "@/components/shared/pwa-install";
import { formatDate, DAYS } from "@/lib/utilities/format";
import { saveAcademicYear, saveEmailSettings, saveGradingRules, saveInstituteProfile, savePolicies } from "./actions";
import { TestEmailDialog } from "./test-email-dialog";
import { ParentLoginCard } from "./parent-login-card";
import { BulkParentLoginsCard } from "./bulk-parent-logins-card";
import type { Tables } from "@/types/database";
import type { SmtpStatus } from "./types";

type Props = {
  institute: Tables<"institutes"> & { logo_url: string | null };
  settings: Tables<"institute_settings">;
  years: Tables<"academic_years">[];
  grades: Tables<"grading_rules">[];
  smtpConfig?: SmtpStatus;
  parentPassword: { set: boolean; updated_at: string | null };
};

const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "UTC"];

function Toggle({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked: boolean; hint?: string }) {
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3">
      <Checkbox name={name} defaultChecked={defaultChecked} className="mt-0.5" />
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
    </label>
  );
}

export function SettingsTabs({ institute, settings: s, years, grades, smtpConfig, parentPassword }: Props) {
  return (
    <Tabs defaultValue="profile" className="gap-6">
      <TabsList className="max-w-full justify-start overflow-x-auto [scrollbar-width:none]">
        <TabsTrigger value="profile">Institute profile</TabsTrigger>
        <TabsTrigger value="years">Academic years</TabsTrigger>
        <TabsTrigger value="policies">Fees & policies</TabsTrigger>
        <TabsTrigger value="parents">Parent portal</TabsTrigger>
        <TabsTrigger value="email">Email &amp; SMTP</TabsTrigger>
        <TabsTrigger value="grading">Grading</TabsTrigger>
        <TabsTrigger value="app">App &amp; PWA</TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <Card>
          <CardHeader><CardTitle>Institute profile</CardTitle><CardDescription>Shown on receipts, report cards and the app header.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={saveInstituteProfile}>
              {({ errors }) => (
                <>
                  <div className="flex items-center gap-4">
                    {institute.logo_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={institute.logo_url} alt="Institute logo" className="size-16 rounded-xl border object-cover" />
                      : <div className="grid size-16 place-items-center rounded-xl border bg-muted text-xs text-muted-foreground">No logo</div>}
                    <Field label="Logo (PNG/JPG/WebP, max 2 MB)" name="logo"><Input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></Field>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Institute name" name="name" required error={errors.name}><Input id="name" name="name" defaultValue={institute.name} required /></Field>
                    <Field label="Mobile number" name="phone" error={errors.phone}><Input id="phone" name="phone" type="tel" defaultValue={institute.phone ?? ""} /></Field>
                    <Field label="Email" name="email" error={errors.email}><Input id="email" name="email" type="email" defaultValue={institute.email ?? ""} /></Field>
                    <Field label="Website" name="website" error={errors.website}><Input id="website" name="website" defaultValue={institute.website ?? ""} /></Field>
                    <Field label="Address" name="address" className="md:col-span-2"><Textarea id="address" name="address" defaultValue={institute.address ?? ""} rows={2} /></Field>
                    <Field label="Timezone" name="timezone" error={errors.timezone}>
                      <NativeSelect id="timezone" name="timezone" defaultValue={s.timezone}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</NativeSelect>
                    </Field>
                    <Field label="Working days" name="working_days" error={errors.working_days}>
                      <div className="flex flex-wrap gap-2">
                        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                          <label key={d} className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm">
                            <input type="checkbox" name="working_days" value={d} defaultChecked={s.working_days.includes(d)} className="accent-primary" /> {DAYS[d]}
                          </label>
                        ))}
                      </div>
                    </Field>
                  </div>
                  <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
                </>
              )}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="years">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Academic years</CardTitle><CardDescription>The current year is used as the default for admissions, classes and batches.</CardDescription></div>
            <YearDialog trigger={<Button><Plus /> Add year</Button>} />
          </CardHeader>
          <CardContent>
            {years.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No academic years yet. Add the current year (e.g. 2026-27).</p> : (
              <ul className="divide-y rounded-lg border">
                {years.map((y) => (
                  <li key={y.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div><span className="font-medium">{y.name}</span> <span className="text-sm text-muted-foreground">{formatDate(y.start_date)} – {formatDate(y.end_date)}</span></div>
                    <div className="flex items-center gap-2">{y.is_current && <StatusBadge status="active" label="Current" />}<YearDialog year={y} trigger={<Button variant="outline" size="sm">Edit</Button>} /></div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="policies">
        <ActionForm action={savePolicies} className="space-y-6">
          {({ errors }) => (
            <>
              <Card>
                <CardHeader><CardTitle>Numbering & fees</CardTitle><CardDescription>Currency is INR. Late fees are applied once per overdue fee by the daily job.</CardDescription></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  <Field label="Admission number prefix" name="admission_prefix" error={errors.admission_prefix} hint="e.g. ADM → ADM-2026-0001"><Input id="admission_prefix" name="admission_prefix" defaultValue={s.admission_prefix} /></Field>
                  <Field label="Receipt number prefix" name="receipt_prefix" error={errors.receipt_prefix} hint="e.g. RCPT → RCPT-2026-00001"><Input id="receipt_prefix" name="receipt_prefix" defaultValue={s.receipt_prefix} /></Field>
                  <Field label="Default due day of month" name="default_due_day" error={errors.default_due_day}><Input id="default_due_day" name="default_due_day" type="number" min={1} max={28} defaultValue={s.default_due_day} /></Field>
                  <div className="md:col-span-3"><Toggle name="late_fee_enabled" label="Charge late fees" defaultChecked={s.late_fee_enabled} /></div>
                  <Field label="Late fee type" name="late_fee_type"><NativeSelect id="late_fee_type" name="late_fee_type" defaultValue={s.late_fee_type}><option value="fixed">Fixed amount (₹)</option><option value="percent">Percentage of fee</option></NativeSelect></Field>
                  <Field label="Late fee value" name="late_fee_value" error={errors.late_fee_value}><Input id="late_fee_value" name="late_fee_value" type="number" step="0.01" min={0} defaultValue={s.late_fee_value} /></Field>
                  <Field label="Grace days after due date" name="late_fee_grace_days" error={errors.late_fee_grace_days}><Input id="late_fee_grace_days" name="late_fee_grace_days" type="number" min={0} defaultValue={s.late_fee_grace_days} /></Field>
                  <Field label="Receipt footer note" name="receipt_footer" className="md:col-span-3"><Input id="receipt_footer" name="receipt_footer" defaultValue={s.receipt_footer ?? ""} placeholder="e.g. Fees once paid are non-refundable." /></Field>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Attendance & academics</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <Field label="Excused absences in attendance %" name="excused_attendance_policy" hint="How 'Excused' affects the attendance percentage.">
                    <NativeSelect id="excused_attendance_policy" name="excused_attendance_policy" defaultValue={s.excused_attendance_policy}>
                      <option value="exclude">Exclude from total sessions</option>
                      <option value="count_present">Count as attended</option>
                      <option value="count_absent">Count as not attended</option>
                    </NativeSelect>
                  </Field>
                  <Field label="Teacher correction window (hours after class)" name="attendance_correction_hours" error={errors.attendance_correction_hours}><Input id="attendance_correction_hours" name="attendance_correction_hours" type="number" min={0} defaultValue={s.attendance_correction_hours} /></Field>
                  <Toggle name="late_counts_as_present" label="Late counts as attended" defaultChecked={s.late_counts_as_present} />
                  <Toggle name="notify_parent_on_absence" label="Notify parents when a student is absent" defaultChecked={s.notify_parent_on_absence} />
                  <Toggle name="results_require_approval" label="Results need admin approval before publishing" defaultChecked={s.results_require_approval} />
                  <Toggle name="allow_late_submission" label="Allow late homework submission" defaultChecked={s.allow_late_submission} hint="Late submissions are marked 'Late'." />
                  <Field label="Max upload size (MB)" name="max_upload_mb" error={errors.max_upload_mb}><Input id="max_upload_mb" name="max_upload_mb" type="number" min={1} max={25} defaultValue={s.max_upload_mb} /></Field>
                  <Field label="Minimum password length" name="min_password_length" error={errors.min_password_length}><Input id="min_password_length" name="min_password_length" type="number" min={8} max={64} defaultValue={s.min_password_length} /></Field>
                  <Toggle name="show_birthdays" label="Show upcoming birthdays on the dashboard" defaultChecked={s.show_birthdays} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Fee reminders & notifications</CardTitle><CardDescription>Sent automatically every day after 9 AM to the student and linked parents (in-app, and by email when enabled below). Each fee gets each reminder only once.</CardDescription></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <Field label="Days before due date" name="fee_reminder_days_before" hint="Comma separated, e.g. 7,3" error={errors.fee_reminder_days_before}><Input id="fee_reminder_days_before" name="fee_reminder_days_before" defaultValue={s.fee_reminder_days_before.join(",")} /></Field>
                  <Field label="Days after due date" name="fee_reminder_days_after" hint="Comma separated, e.g. 3,7,15" error={errors.fee_reminder_days_after}><Input id="fee_reminder_days_after" name="fee_reminder_days_after" defaultValue={s.fee_reminder_days_after.join(",")} /></Field>
                  <Toggle name="fee_reminder_on_due" label="Remind on the due date" defaultChecked={s.fee_reminder_on_due} />
                  <Toggle name="email_enabled" label="Also send email notifications" defaultChecked={s.email_enabled} hint="Sent through the SMTP account configured on the server." />
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>UPI payments</CardTitle><CardDescription>With a UPI ID set, WhatsApp fee reminders include a pay link. Parents pay to this UPI ID from any UPI app and send the transaction ID; you confirm it under Payments → UPI payments. A business / merchant UPI ID works best.</CardDescription></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <Field label="Institute UPI ID" name="upi_id" hint="e.g. shreeclasses@okaxis. Leave empty to turn off pay links." error={errors.upi_id}><Input id="upi_id" name="upi_id" defaultValue={s.upi_id ?? ""} placeholder="name@bank" autoComplete="off" /></Field>
                  <Field label="Name shown in the UPI app" name="upi_payee_name" hint="Usually the bank account name. Defaults to the institute name." error={errors.upi_payee_name}><Input id="upi_payee_name" name="upi_payee_name" defaultValue={s.upi_payee_name ?? ""} /></Field>
                </CardContent>
              </Card>
              <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
            </>
          )}
        </ActionForm>
      </TabsContent>

      <TabsContent value="parents">
        <ParentLoginCard
          mode={s.parent_login_mode === "common_password" ? "common_password" : "invite"}
          passwordSet={parentPassword.set}
          passwordUpdatedAt={parentPassword.updated_at}
          minLength={s.min_password_length}
        />
        {/* Remounts (and re-checks) after the login method or common password is saved above. */}
        <div className="mt-6">
          <BulkParentLoginsCard key={`${s.parent_login_mode}-${parentPassword.set}-${parentPassword.updated_at}`} />
        </div>
      </TabsContent>

      <TabsContent value="email">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="size-5 text-primary" />
                  Nodemailer SMTP Email Service
                </CardTitle>
                <CardDescription>
                  Outbound email transport used for sending fee receipts, absence alerts, and admission notifications.
                </CardDescription>
              </div>
              <TestEmailDialog isConfigured={smtpConfig?.configured ?? false} defaultEmail={institute.email ?? ""} />
            </CardHeader>
            <CardContent className="space-y-4 pt-2">
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                <div className="rounded-lg border bg-muted/40 p-3">
                  <div className="text-xs text-muted-foreground">SMTP Status</div>
                  <div className="mt-1 flex items-center gap-1.5 font-medium">
                    {smtpConfig?.configured ? (
                      <>
                        <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-emerald-400">Configured &amp; Active</span>
                      </>
                    ) : (
                      <>
                        <span className="size-2 rounded-full bg-amber-500" />
                        <span className="text-amber-400">Needs .env Credentials</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="rounded-lg border bg-muted/40 p-3">
                  <div className="text-xs text-muted-foreground">Server Host</div>
                  <div className="mt-1 font-mono text-sm font-semibold">{smtpConfig?.host ?? "smtp.gmail.com"}</div>
                </div>
                <div className="rounded-lg border bg-muted/40 p-3">
                  <div className="text-xs text-muted-foreground">Port &amp; Security</div>
                  <div className="mt-1 font-mono text-sm font-semibold">{smtpConfig?.port ?? 587} {smtpConfig?.secure ? "(SSL)" : "(TLS/STARTTLS)"}</div>
                </div>
                <div className="rounded-lg border bg-muted/40 p-3">
                  <div className="text-xs text-muted-foreground">Sender Name</div>
                  <div className="mt-1 text-sm font-medium truncate">{smtpConfig?.fromName ?? institute.name}</div>
                </div>
              </div>

              {smtpConfig?.configured && (
                <div className="rounded-lg border bg-card p-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span>Authenticated as: </span>
                    <strong className="text-foreground">{smtpConfig.user}</strong>
                  </div>
                  <div>
                    <span>From address: </span>
                    <strong className="text-foreground">{smtpConfig.fromEmail}</strong>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-xs text-muted-foreground space-y-2">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  💡 How to configure Gmail SMTP (for tuition owners):
                </div>
                <ol className="list-decimal pl-4 space-y-1.5">
                  <li>Log in to your tuition Gmail account and open <strong>Google Account Settings &rarr; Security</strong>.</li>
                  <li>Ensure <strong>2-Step Verification</strong> is switched ON.</li>
                  <li>In the search bar at the top, type <strong>&ldquo;App passwords&rdquo;</strong>, create a password named &ldquo;Tuition App&rdquo;, and copy the generated 16-letter code.</li>
                  <li>In your server <code className="text-primary font-mono">.env</code> file, set <code className="text-primary font-mono">SMTP_USER=your-email@gmail.com</code> and <code className="text-primary font-mono">SMTP_PASS=your-16-letter-code</code>.</li>
                  <li>Click <strong>&ldquo;Send Test Email&rdquo;</strong> above to verify your setup!</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          <ActionForm action={saveEmailSettings} className="space-y-6">
            {() => (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Email Notification Triggers</CardTitle>
                    <CardDescription>Control which events automatically dispatch emails to students and parents.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-2">
                    <Toggle name="email_enabled" label="Enable all email notifications" defaultChecked={s.email_enabled} hint="When disabled, all outbound automated emails are paused system-wide." />
                    <Toggle name="notify_parent_on_absence" label="Email parents immediately on student absence" defaultChecked={s.notify_parent_on_absence} hint="Sends an immediate alert when attendance is marked absent." />
                    <div className="md:col-span-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                      ℹ️ <strong>Fee Receipts:</strong> When email notifications are enabled, payment receipts with a breakdown and balance snapshot are emailed automatically to students and parents upon fee collection.
                    </div>
                  </CardContent>
                </Card>
                <SubmitButton pendingText="Saving…">Save email preferences</SubmitButton>
              </>
            )}
          </ActionForm>
        </div>
      </TabsContent>

      <TabsContent value="grading"><GradingEditor initial={grades} /></TabsContent>
      <TabsContent value="app">
        <InstallAppCard role="admin" instituteName={institute.name} />
      </TabsContent>
    </Tabs>
  );
}

function YearDialog({ trigger, year }: { trigger: React.ReactElement; year?: Tables<"academic_years"> }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader><DialogTitle>{year ? "Edit academic year" : "Add academic year"}</DialogTitle></DialogHeader>
        <ActionForm action={saveAcademicYear} onSuccess={() => setOpen(false)}>
          {({ errors }) => (
            <>
              {year && <input type="hidden" name="id" value={year.id} />}
              <Field label="Name" name="name" required error={errors.name}><Input id="name" name="name" defaultValue={year?.name} placeholder="2026-27" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start date" name="start_date" required error={errors.start_date}><DateInput id="start_date" name="start_date" defaultValue={year?.start_date} /></Field>
                <Field label="End date" name="end_date" required error={errors.end_date}><DateInput id="end_date" name="end_date" defaultValue={year?.end_date} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="is_current" defaultChecked={year?.is_current ?? true} /> Set as current academic year</label>
              <SubmitButton className="w-full">Save</SubmitButton>
            </>
          )}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

function GradingEditor({ initial }: { initial: Tables<"grading_rules">[] }) {
  const [rows, setRows] = useState(initial.map((g) => ({ grade: g.grade, min: String(g.min_percentage), max: String(g.max_percentage), is_pass: g.is_pass })));
  const [pending, start] = useTransition();
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = () => start(async () => {
    const res = await saveGradingRules(rows.map((r) => ({ grade: r.grade, min: Number(r.min), max: Number(r.max), is_pass: r.is_pass })));
    if (res.ok) toast.success(res.message); else toast.error(res.error);
  });
  return (
    <Card>
      <CardHeader><CardTitle>Grading rules</CardTitle><CardDescription>Applied when results are published. Ranges must not overlap. A student also fails if any subject is below its passing marks.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-2 text-xs font-medium text-muted-foreground"><span>Grade</span><span>Min %</span><span>Max %</span><span>Pass</span><span /></div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-2">
            <Input aria-label="Grade" value={r.grade} onChange={(e) => update(i, { grade: e.target.value })} />
            <Input aria-label="Minimum percentage" type="number" step="0.01" value={r.min} onChange={(e) => update(i, { min: e.target.value })} />
            <Input aria-label="Maximum percentage" type="number" step="0.01" value={r.max} onChange={(e) => update(i, { max: e.target.value })} />
            <Checkbox aria-label="Is pass grade" checked={r.is_pass} onCheckedChange={(v) => update(i, { is_pass: !!v })} />
            <Button variant="ghost" size="icon-sm" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label="Remove grade"><Trash2 /></Button>
          </div>
        ))}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRows((x) => [...x, { grade: "", min: "0", max: "0", is_pass: true }])}><Plus /> Add grade</Button>
          <Button onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save grading rules</Button>
        </div>
      </CardContent>
    </Card>
  );
}
