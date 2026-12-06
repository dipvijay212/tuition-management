"use client";
import Link from "next/link";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorState
      title="This page couldn't be loaded"
      description={error.message && !error.message.includes("digest") ? error.message : "Please try again. If the problem continues, check the backend connection."}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={reset}>Try again</Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/platform/institutes" />}>Back to institutes</Button>
        </div>
      }
    />
  );
}
