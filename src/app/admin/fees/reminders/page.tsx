import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { api } from "@/lib/api/server";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { FilterBar, SelectFilter } from "@/components/shared/filters";
import { formatDate, formatINR } from "@/lib/utilities/format";
import { pageParams, str } from "@/lib/utilities/query";
import { feeReminderMessage, toWhatsAppNumber, whatsAppLink, type ReminderItem } from "@/features/fees/whatsapp";
import { WhatsAppButton } from "@/features/fees/whatsapp-button";

export const metadata: Metadata = { title: "WhatsApp Fee Reminders" };

type Guardian = { full_name: string; phone: string; alt_phone: string | null; relationship: string; is_primary: boolean };
type Row = {
  id: string;
  full_name: string;
  admission_no: string;
  phone: string | null;
  classes: { name: string } | null;
  balance: number | string;
  oldest_due: string;
  items: (ReminderItem & { id: string })[];
  guardians: Guardian[];
  pay_link: string | null;
};

const RANGES = [
  { value: "-1", label: "Overdue only" },
  { value: "0", label: "Overdue + due today" },
  { value: "3", label: "Due within 3 days" },
  { value: "15", label: "Due within 15 days" },
  { value: "30", label: "Due within 30 days" },
  { value: "365", label: "All pending (next year)" },
];

export default async function WhatsAppRemindersPage(props: PageProps<"/admin/fees/reminders">) {
  await requireRole("admin");
  const sp = await props.searchParams;
  const { page, pageSize, from, to } = pageParams(sp);
  const days = str(sp.days) ?? "7";
  const { institute, today, portalLink, rows } = await api<{
    institute: { name: string; phone: string | null };
    today: string;
    portalLink: string;
    rows: Row[];
  }>("/fees/whatsapp-reminders", { query: { days } });

  const total = rows.reduce((s, r) => s + Number(r.balance), 0);
  const overdue = rows.filter((r) => r.oldest_due < today).length;

  return (
    <>
      <PageHeader
        title="WhatsApp Fee Reminders"
        description="Tap a button to open WhatsApp with the reminder already typed, then press Send. Email and in-app reminders still go out automatically."
        back={{ href: "/admin/fees", label: "Fees Management" }}
      />
      <FilterBar>
        <SelectFilter param="days" label="Show" allLabel="Due within 7 days" options={RANGES} />
        <span className="text-sm text-muted-foreground sm:ml-auto">
          {rows.length} students • {overdue} overdue • {formatINR(total)} pending
        </span>
      </FilterBar>
      <DataTable
        rows={rows.slice(from, to + 1)}
        rowKey={(r) => r.id}
        total={rows.length}
        page={page}
        pageSize={pageSize}
        empty={{ title: "No pending fees in this range", description: "Choose a wider range above to see more students." }}
        columns={[
          {
            key: "student",
            header: "Student",
            cell: (r) => (
              <div>
                <Link href={`/admin/students/${r.id}?tab=fees`} className="font-medium text-foreground hover:text-primary">
                  {r.full_name}
                </Link>
                <div className="text-xs text-muted-foreground">
                  Adm: {r.admission_no} • {r.classes?.name ?? "General"}
                </div>
              </div>
            ),
          },
          {
            key: "fees",
            header: "Pending fees",
            hideOnMobile: true,
            cell: (r) => (
              <ul className="space-y-0.5 text-xs">
                {r.items.map((i) => (
                  <li key={i.id}>
                    {i.description}: <span className="font-medium">{formatINR(i.balance)}</span>{" "}
                    <span className={i.due_date < today ? "text-destructive" : "text-muted-foreground"}>({formatDate(i.due_date)})</span>
                  </li>
                ))}
              </ul>
            ),
          },
          {
            key: "balance",
            header: "Total",
            cell: (r) => (
              <div className="space-y-1">
                <div className="font-semibold">{formatINR(r.balance)}</div>
                {r.oldest_due < today ? (
                  <StatusBadge status="overdue" label="Overdue" />
                ) : r.oldest_due === today ? (
                  <StatusBadge status="partially_paid" label="Due today" />
                ) : (
                  <span className="text-xs text-muted-foreground">Due {formatDate(r.oldest_due)}</span>
                )}
              </div>
            ),
          },
          {
            key: "send",
            header: "Send on WhatsApp",
            className: "text-right",
            cell: (r) => {
              const targets = contacts(r);
              if (!targets.length) return <span className="text-xs text-muted-foreground">No valid phone number</span>;
              return (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {targets.map((t, idx) => (
                    <WhatsAppButton
                      key={t.number}
                      variant={idx === 0 ? "default" : "outline"}
                      label={t.label}
                      sentKey={`${r.id}:${t.number}:${today}`}
                      href={whatsAppLink(
                        t.number,
                        feeReminderMessage({
                          parentName: t.name,
                          studentName: r.full_name,
                          instituteName: institute.name,
                          institutePhone: institute.phone,
                          items: r.items,
                          today,
                          portalLink,
                          payLink: r.pay_link,
                        }),
                      )}
                    />
                  ))}
                </div>
              );
            },
          },
        ]}
      />
    </>
  );
}

/** Parents first (primary parent first), then the student's own phone; each number once. */
function contacts(r: Row) {
  const out: { number: string; label: string; name: string | null }[] = [];
  const add = (phone: string | null, label: string, name: string | null) => {
    const n = toWhatsAppNumber(phone);
    if (n && !out.some((o) => o.number === n)) out.push({ number: n, label, name });
  };
  for (const g of r.guardians) add(g.phone, firstName(g.full_name), g.full_name);
  for (const g of r.guardians) add(g.alt_phone, `${firstName(g.full_name)} (alt)`, g.full_name);
  add(r.phone, "Student", null);
  return out;
}
const firstName = (n: string) => n.trim().split(/\s+/)[0] || "Parent";
