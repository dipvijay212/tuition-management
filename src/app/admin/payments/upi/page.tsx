import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { api } from "@/lib/api/server";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { FilterBar, SelectFilter } from "@/components/shared/filters";
import { formatDateTime, formatINR } from "@/lib/utilities/format";
import { pageParams, str } from "@/lib/utilities/query";
import { UpiClaimActions } from "@/features/fees/upi-claim-actions";

export const metadata: Metadata = { title: "UPI Payments to Confirm" };

type Row = {
  id: string;
  amount: number;
  utr: string;
  payer_name: string | null;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  receipt: { receipt_no: string } | null;
  outstanding: number;
  students: { id: string; full_name: string; admission_no: string; classes: { name: string } | null } | null;
};

export default async function UpiClaimsPage(props: PageProps<"/admin/payments/upi">) {
  await requireRole("admin");
  const sp = await props.searchParams;
  const { page, pageSize } = pageParams(sp);
  const status = str(sp.status) ?? "pending";
  const { rows, count, pending } = await api<{ rows: Row[]; count: number; pending: number }>("/fees/upi-claims", { query: { page, pageSize, status } });

  return (
    <>
      <PageHeader
        title="UPI Payments to Confirm"
        description="Parents who paid from the WhatsApp pay link sent their UPI transaction ID (UTR). Check it in your bank / UPI app, then confirm to record the payment and send the receipt."
        back={{ href: "/admin/payments", label: "Payments" }}
      />
      <FilterBar>
        <SelectFilter
          param="status"
          label="Show"
          allLabel={`Waiting (${pending})`}
          options={[
            { value: "approved", label: "Confirmed" },
            { value: "rejected", label: "Not received" },
            { value: "all", label: "All" },
          ]}
        />
      </FilterBar>
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        total={count}
        page={page}
        pageSize={pageSize}
        empty={{
          title: status === "pending" ? "Nothing waiting for confirmation" : "No UPI payments here",
          description: "When a parent pays from the pay link and sends the UTR, it shows up here.",
        }}
        columns={[
          {
            key: "student",
            header: "Student",
            cell: (r) =>
              r.students ? (
                <div>
                  <Link href={`/admin/students/${r.students.id}?tab=fees`} className="font-medium text-foreground hover:text-primary">
                    {r.students.full_name}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    Adm: {r.students.admission_no} • {r.students.classes?.name ?? "General"}
                  </div>
                </div>
              ) : (
                "—"
              ),
          },
          {
            key: "amount",
            header: "Amount",
            cell: (r) => (
              <div>
                <div className="font-semibold">{formatINR(r.amount)}</div>
                {r.status === "pending" && <div className="text-xs text-muted-foreground">Pending fees: {formatINR(r.outstanding)}</div>}
              </div>
            ),
          },
          {
            key: "utr",
            header: "UTR / Paid by",
            cell: (r) => (
              <div>
                <div className="font-mono text-sm select-all">{r.utr}</div>
                <div className="text-xs text-muted-foreground">{r.payer_name ?? "—"}</div>
              </div>
            ),
          },
          { key: "when", header: "Sent", hideOnMobile: true, cell: (r) => <span className="text-sm">{formatDateTime(r.created_at)}</span> },
          {
            key: "status",
            header: "Status",
            cell: (r) =>
              r.status === "pending" ? (
                <StatusBadge status="pending" label="Waiting" />
              ) : r.status === "approved" ? (
                <div>
                  <StatusBadge status="active" label="Confirmed" />
                  {r.receipt && <div className="mt-1 text-xs text-muted-foreground">{r.receipt.receipt_no}</div>}
                </div>
              ) : (
                <div>
                  <StatusBadge status="reversed" label="Not received" />
                  {r.review_note && <div className="mt-1 max-w-48 text-xs text-muted-foreground">{r.review_note}</div>}
                </div>
              ),
          },
          {
            key: "actions",
            header: "",
            className: "text-right",
            cell: (r) =>
              r.status === "pending" ? <UpiClaimActions id={r.id} amount={r.amount} utr={r.utr} studentName={r.students?.full_name ?? "student"} /> : null,
          },
        ]}
      />
    </>
  );
}
