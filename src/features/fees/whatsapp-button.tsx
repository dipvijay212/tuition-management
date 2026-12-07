"use client";
import { useSyncExternalStore } from "react";
import { Check, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Opens WhatsApp with the reminder typed in. Remembers on this device that it was opened today
 * (sentKey), so the admin can see who they have already messaged.
 */
export function WhatsAppButton({ href, label, sentKey, variant = "default" }: { href: string; label: string; sentKey: string; variant?: "default" | "outline" }) {
  const key = `wa-reminder:${sentKey}`;
  const sent = useSyncExternalStore(subscribe, () => read(key), () => false);

  return (
    <Button
      size="sm"
      variant={sent ? "outline" : variant}
      nativeButton={false}
      render={<a href={href} target="_blank" rel="noopener noreferrer" />}
      onClick={() => {
        try {
          localStorage.setItem(key, "1");
        } catch {}
        window.dispatchEvent(new Event(EVENT));
      }}
      className={sent ? "" : variant === "default" ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}
    >
      {sent ? <Check className="text-emerald-600" /> : <MessageCircle />}
      {label}
    </Button>
  );
}

const EVENT = "wa-reminder-sent";
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function read(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
