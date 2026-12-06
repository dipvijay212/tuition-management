import Link from "next/link";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <ErrorState
      title="Page not found"
      description="The requested institute or page doesn't exist or may have been removed."
      action={<Button nativeButton={false} render={<Link href="/platform/institutes" />}>Back to institutes</Button>}
    />
  );
}
