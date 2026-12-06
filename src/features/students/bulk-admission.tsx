"use client";
import { useMemo, useRef, useState, useTransition, type ClipboardEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Download, FileUp, Loader2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FormAlert } from "@/components/shared/form-alert";
import { selectClass } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import { formatINR, titleCase } from "@/lib/utilities/format";
import { BULK_MAX_ROWS, bulkRowSchema, STUDENT_MEDIUMS, type BulkRow } from "./schema";
import { admitStudentsBulk, type BulkAdmitResult } from "./actions";
import type { AdmissionOptions } from "./admission-wizard";

type Row = Required<{ [K in keyof BulkRow]: string }> & { key: number; serverError?: string };
type Col = { key: keyof BulkRow; label: string; required?: boolean; width: string; placeholder?: string };

/** Column order is also the paste / CSV order. */
const COLS: Col[] = [
  { key: "full_name", label: "Student name", required: true, width: "min-w-44" },
  { key: "guardian_name", label: "Parent name", required: true, width: "min-w-44" },
  { key: "guardian_phone", label: "Parent mobile", required: true, width: "min-w-32", placeholder: "98XXXXXXXX" },
  { key: "date_of_birth", label: "Date of birth", width: "min-w-32", placeholder: "DD/MM/YYYY" },
  { key: "gender", label: "Gender", width: "min-w-24" },
  { key: "medium", label: "Medium", width: "min-w-28" },
  { key: "relationship", label: "Relation", width: "min-w-28" },
  { key: "guardian_email", label: "Parent email", width: "min-w-48" },
  { key: "phone", label: "Student mobile", width: "min-w-32" },
];
const RELATIONS = ["father", "mother", "guardian", "grandparent", "sibling", "other"];

let nextKey = 1;
const emptyRow = (): Row => ({ key: nextKey++, full_name: "", guardian_name: "", guardian_phone: "", date_of_birth: "", gender: "", medium: "", relationship: "father", guardian_email: "", phone: "", email: "" });
const isBlank = (r: Row) => COLS.every((c) => c.key === "relationship" || !r[c.key].trim());

/** Accept DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY or YYYY-MM-DD; return YYYY-MM-DD, "" for empty, null if unreadable. */
function toIsoDate(v: string): string | null {
  const s = v.trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) {
    const [d, mo] = [Number(m[1]), Number(m[2])];
    if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
    return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}
function toGender(v: string): string {
  const s = v.trim().toLowerCase();
  if (["m", "male", "boy"].includes(s)) return "male";
  if (["f", "female", "girl"].includes(s)) return "female";
  if (["o", "other"].includes(s)) return "other";
  return "";
}
function toRelation(v: string): string {
  const s = v.trim().toLowerCase();
  if (!s) return "father";
  if (["dad", "papa"].includes(s)) return "father";
  if (["mom", "mummy", "mum"].includes(s)) return "mother";
  return RELATIONS.includes(s) ? s : "guardian";
}
function toMedium(v: string): string {
  const s = v.trim();
  const hit = STUDENT_MEDIUMS.find((m) => m.toLowerCase() === s.toLowerCase());
  return hit ?? s;
}
/** Clean a pasted/imported cell into the value the column expects. */
function cellValue(col: keyof BulkRow, v: string): string {
  const s = v.trim();
  if (col === "gender") return toGender(s);
  if (col === "medium") return toMedium(s);
  if (col === "relationship") return toRelation(s);
  if (col === "date_of_birth") { const iso = toIsoDate(s); return iso === null ? s : iso; }
  return s;
}

/** Minimal CSV/TSV parser: handles quoted cells with commas, quotes and newlines. */
function parseTable(text: string): string[][] {
  const delim = text.includes("\t") ? "\t" : ",";
  const out: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") q = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); out.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.some((c) => c.trim()));
}
/** A header row is one whose "Parent mobile" cell has no digits. */
const looksLikeHeader = (r: string[]) => !/\d/.test(r[2] ?? "");

export function BulkAdmission({ o }: { o: AdmissionOptions }) {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 5 }, emptyRow));
  const [errors, setErrors] = useState<Record<number, Partial<Record<keyof BulkRow, string>>>>({});
  const [classId, setClassId] = useState("");
  const [yearId, setYearId] = useState(o.currentYear ?? "");
  const [admissionDate, setAdmissionDate] = useState(o.today);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [structureIds, setStructureIds] = useState<string[]>([]);
  const [overrideReason, setOverrideReason] = useState("");
  const [inviteParents, setInviteParents] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [admitted, setAdmitted] = useState<Extract<BulkAdmitResult, { ok: true }>[]>([]);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const inviteMode = o.parentLoginMode === "invite";
  const emailRequired = inviteMode && inviteParents;

  const classBatches = o.batches.filter((b) => b.class_id === classId);
  const classSubjects = o.subjects.filter((s) => !s.class_id || s.class_id === classId);
  const classStructures = o.structures.filter((s) => !s.class_id || s.class_id === classId);
  const filled = rows.filter((r) => !isBlank(r));
  const overfull = classBatches.filter((b) => batchIds.includes(b.id) && b.capacity !== null && b.enrolled + filled.length > b.capacity);
  const feePerStudent = useMemo(() => o.structures.filter((s) => structureIds.includes(s.id)).reduce((a, s) => a + s.total_amount, 0), [o.structures, structureIds]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const update = (key: number, col: keyof BulkRow, value: string) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [col]: value, serverError: undefined } : r)));
    setErrors((e) => (e[key]?.[col] ? { ...e, [key]: { ...e[key], [col]: undefined } } : e));
  };
  const addRows = (n: number) => setRows((rs) => [...rs, ...Array.from({ length: Math.min(n, BULK_MAX_ROWS - rs.length) }, emptyRow)]);
  const removeRow = (key: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [emptyRow()]));

  /** Put a block of cells into the grid starting at (rowIdx, colIdx), adding rows as needed. */
  const fillFrom = (rowIdx: number, colIdx: number, table: string[][]) => {
    setRows((rs) => {
      const next = [...rs];
      table.forEach((cells, i) => {
        const at = rowIdx + i;
        if (at >= BULK_MAX_ROWS) return;
        const base = next[at] ?? emptyRow();
        const r = { ...base, serverError: undefined };
        cells.forEach((v, j) => { const col = COLS[colIdx + j]; if (col) r[col.key] = cellValue(col.key, v); });
        next[at] = r;
      });
      return next;
    });
    setErrors({});
    if (rowIdx + table.length > BULK_MAX_ROWS) toast.warning(`Only the first ${BULK_MAX_ROWS} students were kept.`);
  };

  const onPaste = (rowIdx: number, colIdx: number) => (e: ClipboardEvent<HTMLElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(text.trim())) return; // a single value: let the input handle it
    e.preventDefault();
    const table = parseTable(text);
    fillFrom(rowIdx, colIdx, colIdx === 0 && table.length > 1 && looksLikeHeader(table[0]) ? table.slice(1) : table);
  };

  const importFile = async (file: File) => {
    const table = parseTable(await file.text());
    const data = table.length && looksLikeHeader(table[0]) ? table.slice(1) : table;
    if (!data.length) { toast.error("No student rows found in the file."); return; }
    const keep = rows.filter((r) => !isBlank(r));
    setRows(keep); // fillFrom then appends after the rows that already have data
    fillFrom(keep.length, 0, data);
    toast.success(`${Math.min(data.length, BULK_MAX_ROWS - keep.length)} row(s) imported. Check them before admitting.`);
  };

  const downloadTemplate = () => {
    const csv = [COLS.map((c) => c.label).join(","), "Aarav Patel,Rajesh Patel,9876543210,15/06/2012,Male,English,Father,rajesh@example.com,"].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "bulk-admission-template.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const submit = () => start(async () => {
    setServerError(null);
    if (!classId) { setServerError("Select a class for these students."); return; }
    if (!filled.length) { setServerError("Add at least one student."); return; }
    if (overfull.length && !overrideReason.trim()) { setServerError(`${overfull.map((b) => b.name).join(", ")} will go over capacity. Enter a capacity override reason or choose another batch.`); return; }

    // Validate every row on the client first so all mistakes show at once.
    const errs: typeof errors = {};
    const payload: BulkRow[] = [];
    for (const r of filled) {
      const dob = toIsoDate(r.date_of_birth);
      const candidate = { ...r, date_of_birth: dob ?? r.date_of_birth };
      const res = bulkRowSchema.safeParse(candidate);
      const rowErr: Partial<Record<keyof BulkRow, string>> = {};
      if (dob === null) rowErr.date_of_birth = "Use DD/MM/YYYY";
      if (emailRequired && !r.guardian_email.trim()) rowErr.guardian_email = "Parent email is required for the invitation";
      if (!res.success) for (const i of res.error.issues) rowErr[i.path[0] as keyof BulkRow] ??= i.message;
      if (Object.keys(rowErr).length) errs[r.key] = rowErr;
      else payload.push({ full_name: r.full_name, date_of_birth: candidate.date_of_birth, gender: r.gender as BulkRow["gender"], medium: r.medium, phone: r.phone, email: r.email, guardian_name: r.guardian_name, guardian_phone: r.guardian_phone, guardian_email: r.guardian_email, relationship: r.relationship });
    }
    setErrors(errs);
    const bad = Object.keys(errs).length;
    if (bad) { setServerError(`${bad} row(s) need fixing. The problem cells are highlighted in red.`); return; }

    const res = await admitStudentsBulk(
      { class_id: classId, academic_year_id: yearId, admission_date: admissionDate, batch_ids: batchIds, subject_ids: subjectIds, capacity_override_reason: overrideReason, fee_structure_ids: structureIds, create_parent_login: inviteParents },
      payload,
    );
    if (!res.ok) { setServerError(res.error); return; }
    const results = res.data!.results;
    const ok = results.filter((r): r is Extract<BulkAdmitResult, { ok: true }> => r.ok);
    const failed = new Map(results.filter((r): r is Extract<BulkAdmitResult, { ok: false }> => !r.ok).map((r) => [filled[r.index].key, r.error]));
    setAdmitted((a) => [...ok, ...a]);
    const remaining = filled.filter((r) => failed.has(r.key)).map((r) => ({ ...r, serverError: failed.get(r.key) }));
    setRows(remaining.length ? remaining : Array.from({ length: 5 }, emptyRow));
    if (failed.size) {
      toast.warning(res.message, { description: `${failed.size} row(s) could not be admitted. They are still in the grid with the reason.`, duration: 10000 });
    } else {
      toast.success(res.message, { description: inviteParents ? (inviteMode ? "Parent invitations and welcome emails are being sent." : "Parent logins are being created; parents sign in with their mobile number and the common password.") : undefined, duration: 8000 });
    }
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Common details</CardTitle>
          <CardDescription>Applied to every student below. You can change any student individually later from their profile.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="b_class">Class <span className="text-destructive">*</span></Label>
            <select id="b_class" className={selectClass} value={classId} onChange={(e) => { setClassId(e.target.value); setBatchIds([]); setSubjectIds([]); setStructureIds([]); }}>
              <option value="">Select class</option>
              {o.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b_year">Academic year</Label>
            <select id="b_year" className={selectClass} value={yearId} onChange={(e) => setYearId(e.target.value)}>
              <option value="">—</option>
              {o.years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b_date">Admission date <span className="text-destructive">*</span></Label>
            <DateInput id="b_date" max={o.today} value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} />
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <Label>Batches</Label>
            {!classId ? <p className="text-sm text-muted-foreground">Select a class first.</p> : classBatches.length === 0 ? <p className="text-sm text-muted-foreground">No active batches for this class.</p> : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {classBatches.map((b) => {
                  const over = b.capacity !== null && b.enrolled + (batchIds.includes(b.id) ? filled.length : 0) > b.capacity;
                  return (
                    <label key={b.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
                      <input type="checkbox" checked={batchIds.includes(b.id)} onChange={() => toggle(batchIds, setBatchIds, b.id)} className="accent-primary" />
                      <span className="flex-1">
                        <span className="font-medium">{b.name}</span>
                        <span className={cn("block text-xs", over ? "text-destructive" : "text-muted-foreground")}>
                          {b.enrolled}{b.capacity ? ` / ${b.capacity}` : ""} students{batchIds.includes(b.id) && filled.length ? ` · +${filled.length} new` : ""}{over ? " · Over capacity" : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          {overfull.length > 0 && (
            <div className="space-y-1.5 md:col-span-3">
              <Label htmlFor="b_override">Capacity override reason <span className="text-destructive">*</span></Label>
              <Textarea id="b_override" rows={2} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
            </div>
          )}

          {classSubjects.length > 0 && (
            <div className="space-y-1.5 md:col-span-3">
              <Label>Subjects</Label>
              <div className="flex flex-wrap gap-2">
                {classSubjects.map((s) => (
                  <label key={s.id} className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/5">
                    <input type="checkbox" checked={subjectIds.includes(s.id)} onChange={() => toggle(subjectIds, setSubjectIds, s.id)} className="accent-primary" /> {s.name}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 md:col-span-3">
            <Label>Fees</Label>
            {!classId ? <p className="text-sm text-muted-foreground">Select a class first.</p> : classStructures.length === 0 ? <p className="text-sm text-muted-foreground">No fee structures for this class. You can assign fees later from each student&apos;s profile.</p> : (
              <>
                <div className="flex flex-wrap gap-2">
                  {classStructures.map((s) => (
                    <label key={s.id} className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/5">
                      <input type="checkbox" checked={structureIds.includes(s.id)} onChange={() => toggle(structureIds, setStructureIds, s.id)} className="accent-primary" />
                      {s.name} · {formatINR(s.total_amount)}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {structureIds.length ? `${formatINR(feePerStudent)} per student, installments start from the admission date. ` : ""}
                  Discounts are not applied here; add them from the student profile if needed.
                </p>
              </>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-lg border p-3 text-sm md:col-span-3">
            <input type="checkbox" checked={inviteParents} onChange={(e) => setInviteParents(e.target.checked)} className="mt-0.5 accent-primary" />
            <span>
              <span className="font-medium">Create parent portal logins</span>
              <span className="block text-muted-foreground">
                {inviteMode
                  ? "Each parent gets an email invitation to set a password, so parent email is required for every student."
                  : "Parents sign in with their mobile number and the common password set in Settings → Parent portal. Parent email is optional."}
              </span>
            </span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Students <span className="font-normal text-muted-foreground">({filled.length} / {BULK_MAX_ROWS})</span></CardTitle>
            <CardDescription>Type in the grid, or copy rows from Excel / Google Sheets and paste into the first cell. Columns must be in the order shown.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={downloadTemplate}><Download /> Template</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><FileUp /> Import CSV</Button>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }} />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {serverError && <FormAlert error={serverError} />}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-2 font-medium">#</th>
                  {COLS.map((c) => <th key={c.key} className={cn("px-1 py-2 font-medium", c.width)}>{c.label}{(c.required || (c.key === "guardian_email" && emailRequired)) && <span className="text-destructive"> *</span>}</th>)}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const re = errors[r.key] ?? {};
                  const rowMsgs = [r.serverError, ...Object.values(re)].filter(Boolean);
                  return [
                    <tr key={r.key} className={cn("border-t align-top", (r.serverError || Object.keys(re).length > 0) && "bg-destructive/5")}>
                      <td className="px-2 py-2 text-xs tabular-nums text-muted-foreground">{i + 1}</td>
                      {COLS.map((c, j) => {
                        const invalid = !!re[c.key];
                        const common = { "aria-label": `${c.label}, row ${i + 1}`, "aria-invalid": invalid, onPaste: onPaste(i, j), className: cn(selectClass, "h-8") };
                        return (
                          <td key={c.key} className="px-1 py-1">
                            {c.key === "gender" ? (
                              <select {...common} value={r.gender} onChange={(e) => update(r.key, "gender", e.target.value)}>
                                <option value="">—</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
                              </select>
                            ) : c.key === "medium" ? (
                              <select {...common} value={r.medium} onChange={(e) => update(r.key, "medium", e.target.value)}>
                                <option value="">—</option>{STUDENT_MEDIUMS.map((m) => <option key={m} value={m}>{m}</option>)}
                              </select>
                            ) : c.key === "relationship" ? (
                              <select {...common} value={r.relationship} onChange={(e) => update(r.key, "relationship", e.target.value)}>
                                {RELATIONS.map((x) => <option key={x} value={x}>{titleCase(x)}</option>)}
                              </select>
                            ) : (
                              <Input {...common} className="h-8" type={c.key.includes("phone") ? "tel" : c.key.includes("email") ? "email" : "text"} placeholder={c.placeholder}
                                value={c.key === "date_of_birth" && /^\d{4}-\d{2}-\d{2}$/.test(r.date_of_birth) ? r.date_of_birth.split("-").reverse().join("/") : r[c.key]}
                                onChange={(e) => update(r.key, c.key, e.target.value)} />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-1 py-1">
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeRow(r.key)} aria-label={`Remove row ${i + 1}`}><Trash2 /></Button>
                      </td>
                    </tr>,
                    rowMsgs.length > 0 && (
                      <tr key={`${r.key}-err`} className="bg-destructive/5">
                        <td />
                        <td colSpan={COLS.length + 1} className="px-1 pb-2 text-xs text-destructive">{rowMsgs.join(" · ")}</td>
                      </tr>
                    ),
                  ];
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => addRows(1)} disabled={rows.length >= BULK_MAX_ROWS}><Plus /> Add row</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addRows(10)} disabled={rows.length >= BULK_MAX_ROWS}><Plus /> Add 10 rows</Button>
            </div>
            <Button type="button" onClick={submit} disabled={pending || !filled.length}>
              {pending ? <Loader2 className="animate-spin" /> : <Users />} Admit {filled.length || ""} student{filled.length === 1 ? "" : "s"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {admitted.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-emerald-600" /> Admitted ({admitted.length})</CardTitle>
            <CardDescription>Open a student to add a photo, documents, a second parent or a discount.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {admitted.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/students/${a.id}`} className="flex justify-between gap-3 rounded-md border px-3 py-2 text-sm hover:border-primary">
                    <span className="font-medium">{a.full_name}</span><span className="tabular-nums text-muted-foreground">{a.admission_no}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
