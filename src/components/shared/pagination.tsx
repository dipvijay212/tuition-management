"use client";
import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Pagination({ total, page, pageSize }: { total: number; page: number; pageSize: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const go = (p: number) => {
    const next = new URLSearchParams(sp);
    if (p <= 1) next.delete("page"); else next.set("page", String(p));
    start(() => router.push(next.size ? `${pathname}?${next}` : pathname));
  };
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{from}–{to} of {total}</span>
      <div className="flex items-center gap-1" aria-busy={pending}>
        {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        <Button variant="outline" size="icon-sm" disabled={pending || page <= 1} onClick={() => go(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
        <span className="px-2 tabular-nums">{page} / {pages}</span>
        <Button variant="outline" size="icon-sm" disabled={pending || page >= pages} onClick={() => go(page + 1)} aria-label="Next page"><ChevronRight /></Button>
      </div>
    </div>
  );
}
