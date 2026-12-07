import { formatDate, formatINR } from "@/lib/utilities/format";

/**
 * WhatsApp click-to-chat (https://wa.me/<number>?text=...). No WhatsApp Business API: the link opens WhatsApp
 * (app or WhatsApp Web) with the message typed in, and the admin presses Send from the institute's own number.
 */

/** Turns a phone as typed ("098765 43210", "+91 98765-43210") into wa.me form ("919876543210"). Null if unusable. */
export function toWhatsAppNumber(phone: string | null | undefined, countryCode = "91"): string | null {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = countryCode + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export function whatsAppLink(phone: string, text: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export type ReminderItem = { description: string; due_date: string; balance: number | string };

export function feeReminderMessage(p: {
  parentName?: string | null;
  studentName: string;
  instituteName: string;
  institutePhone?: string | null;
  items: ReminderItem[];
  today: string;
  portalLink: string;
  /** UPI pay page for this student (when the institute has a UPI ID). */
  payLink?: string | null;
}) {
  // Message in simple, everyday Hindi. Dates as DD/MM/YYYY so they read the same for everyone.
  const total = p.items.reduce((s, i) => s + Number(i.balance), 0);
  const date = (d: string) => formatDate(d, { day: "2-digit", month: "2-digit", year: "numeric" });
  const lines = p.items.map((i) => {
    const when =
      i.due_date < p.today ? `${date(i.due_date)} से बाकी` : i.due_date === p.today ? `आज जमा करनी है` : `${date(i.due_date)} तक जमा करें`;
    return `• ${i.description}: ${formatINR(i.balance)} (${when})`;
  });
  return [
    `नमस्ते ${p.parentName?.trim() || "माता-पिता"} जी,`,
    "",
    `${p.instituteName} की तरफ से याद दिलाना है कि ${p.studentName} की यह फीस अभी बाकी है:`,
    ...lines,
    "",
    `*कुल बाकी फीस: ${formatINR(total)}*`,
    "",
    ...(p.payLink
      ? ["कृपया जल्दी फीस जमा कर दें। इस लिंक से GPay, PhonePe या किसी भी UPI ऐप से आसानी से पेमेंट करें:", p.payLink]
      : [`कृपया जल्दी फीस जमा कर दें। पूरी जानकारी यहाँ देखें: ${p.portalLink}`]),
    ...(p.institutePhone ? [`कोई सवाल हो तो इस नंबर पर फोन करें: ${p.institutePhone}`] : []),
    "",
    "अगर आपने फीस जमा कर दी है, तो इस मैसेज पर ध्यान न दें।",
    `धन्यवाद,\n${p.instituteName}`,
  ].join("\n");
}
