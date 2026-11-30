import { Compass } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      className="mx-auto mt-24 max-w-md bg-surface"
      icon={<Compass className="h-5 w-5" />}
      title="We couldn't find that page"
      description="It may have moved. Everything is reachable from the menu, or start from Home."
      action={<LinkButton href="/">Back to Home</LinkButton>}
    />
  );
}
