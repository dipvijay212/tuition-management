import type { Metadata } from "next";
import QRCode from "qrcode";
import { CheckCircle2, Clock, Phone, Smartphone, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, formatINR } from "@/lib/utilities/format";
import { upiUri } from "@/features/fees/upi";
import { PayClaimForm } from "@/features/fees/pay-claim-form";

export const metadata: Metadata = { title: "फीस पेमेंट (Fee Payment)", robots: { index: false, follow: false } };

type PayInfo = {
  institute: { name: string; phone: string | null };
  upi: { id: string; payee: string } | null;
  student: { name: string; admission_no: string | null; class_name: string | null };
  today: string;
  items: { id: string; description: string; due_date: string; balance: number }[];
  total: number;
  claims: { amount: number; utr: string; status: "pending" | "approved" | "rejected"; review_note: string | null; created_at: string }[];
};

/** Public pay page for parents, opened from the WhatsApp reminder. No login: the signed token identifies the student. */
export default async function PayPage(props: PageProps<"/pay/[token]">) {
  const { token } = await props.params;
  let info: PayInfo;
  try {
    info = await api<PayInfo>(`/pay/${encodeURIComponent(token)}`, { token: null });
  } catch (e) {
    const msg = e instanceof ApiError && e.status === 404 ? e.message : "पेज अभी नहीं खुल पा रहा है। कृपया थोड़ी देर बाद फिर कोशिश करें।";
    return (
      <Shell>
        <Card>
          <CardHeader>
            <CardTitle>लिंक नहीं खुल सका</CardTitle>
            <CardDescription>{msg}</CardDescription>
          </CardHeader>
        </Card>
      </Shell>
    );
  }

  const { institute, upi, student, today, items, total, claims } = info;
  const uri = upi && total > 0 ? upiUri({ upiId: upi.id, payee: upi.payee, amount: total, note: `${student.name} ${student.admission_no ?? ""} fee` }) : null;
  const qr = uri ? await QRCode.toString(uri, { type: "svg", margin: 1, width: 220, errorCorrectionLevel: "M" }) : null;
  const waiting = claims.some((c) => c.status === "pending");

  return (
    <Shell>
      <div className="space-y-1 text-center">
        <p className="text-sm text-muted-foreground">{institute.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">फीस पेमेंट</h1>
        <p className="text-sm">
          {student.name}
          {student.class_name ? ` • ${student.class_name}` : ""}
          {student.admission_no ? ` • Adm: ${student.admission_no}` : ""}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>बाकी फीस</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-600">
              <CheckCircle2 className="size-4" /> कोई फीस बाकी नहीं है। धन्यवाद!
            </p>
          ) : (
            <>
              <ul className="divide-y text-sm">
                {items.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-3 py-2">
                    <div>
                      <div className="font-medium">{i.description}</div>
                      <div className={i.due_date < today ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                        {i.due_date < today ? `${formatDate(i.due_date)} से बाकी` : i.due_date === today ? "आज जमा करनी है" : `${formatDate(i.due_date)} तक जमा करें`}
                      </div>
                    </div>
                    <span className="font-semibold whitespace-nowrap">{formatINR(i.balance)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 font-semibold">
                <span>कुल बाकी फीस</span>
                <span>{formatINR(total)}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {items.length > 0 && !upi && (
        <Card>
          <CardHeader>
            <CardTitle>ऑनलाइन पेमेंट अभी चालू नहीं है</CardTitle>
            <CardDescription>फीस जमा करने के लिए कृपया संस्थान से संपर्क करें।</CardDescription>
          </CardHeader>
        </Card>
      )}

      {uri && upi && (
        <Card>
          <CardHeader>
            <CardTitle>स्टेप 1: UPI से पेमेंट करें</CardTitle>
            <CardDescription>नीचे बटन दबाएँ। GPay, PhonePe, Paytm या कोई भी UPI ऐप खुलेगा, उसमें पेमेंट पूरा करें।</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button nativeButton={false} render={<a href={uri} />} className="h-12 w-full bg-emerald-600 text-base text-white hover:bg-emerald-700">
              <Smartphone /> UPI ऐप से {formatINR(total)} भेजें
            </Button>
            {qr && (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-muted-foreground">कंप्यूटर पर हैं? फोन के UPI ऐप से यह QR स्कैन करें</p>
                <div className="rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: qr }} />
              </div>
            )}
            <div className="rounded-lg border p-3 text-sm">
              <div className="text-xs text-muted-foreground">UPI ID</div>
              <div className="font-mono font-medium select-all">{upi.id}</div>
              <div className="text-xs text-muted-foreground">{upi.payee}</div>
            </div>
          </CardContent>
        </Card>
      )}

      {upi && items.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>स्टेप 2: पेमेंट के बाद यह फॉर्म भरें</CardTitle>
            <CardDescription>संस्थान आपकी पेमेंट जाँच कर के फीस जमा कर देगा और रसीद भेज देगा।</CardDescription>
          </CardHeader>
          <CardContent>
            <PayClaimForm token={token} defaultAmount={total} />
          </CardContent>
        </Card>
      )}

      {claims.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>आपकी भेजी हुई पेमेंट</CardTitle>
            {waiting && <CardDescription>जाँच होने में थोड़ा समय लग सकता है।</CardDescription>}
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {claims.map((c) => (
                <li key={c.utr + c.created_at} className="flex items-start justify-between gap-3 py-2">
                  <div>
                    <div className="font-medium">{formatINR(c.amount)}</div>
                    <div className="text-xs text-muted-foreground">
                      UTR {c.utr} • {formatDateTime(c.created_at)}
                    </div>
                    {c.status === "rejected" && c.review_note && <div className="text-xs text-destructive">कारण: {c.review_note}</div>}
                  </div>
                  <ClaimStatus status={c.status} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {institute.phone && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Phone className="size-4" /> कोई सवाल हो तो फोन करें:{" "}
          <a href={`tel:${institute.phone}`} className="font-medium text-foreground underline">
            {institute.phone}
          </a>
        </p>
      )}
    </Shell>
  );
}

function ClaimStatus({ status }: { status: "pending" | "approved" | "rejected" }) {
  if (status === "approved")
    return (
      <span className="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-emerald-600">
        <CheckCircle2 className="size-4" /> पेमेंट मिल गया
      </span>
    );
  if (status === "rejected")
    return (
      <span className="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-destructive">
        <XCircle className="size-4" /> पेमेंट नहीं मिला
      </span>
    );
  return (
    <span className="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-amber-600">
      <Clock className="size-4" /> जाँच हो रही है
    </span>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md space-y-4 px-4 py-8" lang="hi">
      {children}
    </main>
  );
}
