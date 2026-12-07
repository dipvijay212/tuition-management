/**
 * UPI intent link (NPCI "upi://pay"): opens GPay / PhonePe / Paytm / any UPI app with the payee, amount and note filled in.
 * Money goes straight to the institute's UPI ID; there is no gateway, so the app learns about the payment only
 * when the parent sends the UTR and an admin confirms it.
 */
export function upiUri(p: { upiId: string; payee: string; amount: number; note: string }) {
  const enc = (s: string) => encodeURIComponent(s).replace(/%40/g, "@");
  const parts = [
    `pa=${enc(p.upiId)}`,
    `pn=${enc(p.payee.slice(0, 50))}`,
    `am=${p.amount.toFixed(2)}`,
    "cu=INR",
    `tn=${enc(p.note.replace(/[^\p{L}\p{N} ._-]/gu, " ").slice(0, 50).trim())}`,
  ];
  return `upi://pay?${parts.join("&")}`;
}
