import Link from "next/link";

import { Button } from "@/components/ui/button";

/**
 * A sticky call to action on small screens, where the header's button is
 * behind the menu. Hidden from 768px up, where the header already shows it.
 */
export function MobileCta() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur-sm md:hidden">
      <div className="flex gap-2">
        <Button asChild className="flex-1">
          <Link href="/chat">Compare models</Link>
        </Button>
        <Button asChild variant="outline" className="flex-1">
          <Link href="/leaderboard">Leaderboards</Link>
        </Button>
      </div>
    </div>
  );
}
