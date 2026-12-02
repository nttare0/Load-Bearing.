"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "arena-clone:cookie-choice";

type Choice = "accepted" | "rejected";

/**
 * The cookie notice.
 *
 * This site sets no analytics or advertising cookies, so there is nothing to
 * gate: both buttons record the visitor's choice and dismiss the notice. The
 * mechanism is here because the launch checklist asks for it; the wording and
 * the policy links need a legal review before a real deployment.
 *
 * The choice is kept in `localStorage`, which is why nothing is rendered until
 * the component has mounted on the client.
 */
export function CookieNotice({ raised = false }: { raised?: boolean }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "accepted" || stored === "rejected") setChoice(stored);
    } catch {
      // Storage can be unavailable (private mode, blocked cookies). The notice
      // then simply shows on every visit.
    }
    setReady(true);
  }, []);

  function decide(value: Choice) {
    setChoice(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // See above.
    }
  }

  if (!ready || choice) return null;

  return (
    <section
      aria-label="Cookie notice"
      // `raised` lifts the notice clear of the sticky call to action on phones.
      className={cn(
        "fixed inset-x-0 z-50 border-t border-line bg-surface shadow-lg md:inset-x-auto md:right-4 md:bottom-4 md:max-w-md md:rounded-lg md:border",
        raised ? "bottom-16" : "bottom-0"
      )}
    >
      <div className="p-4">
        <p className="text-sm text-ink-2">
          This site uses no analytics or advertising cookies. Your choice is remembered in this browser so this notice does
          not appear again.{" "}
          <Link href="/cookie-policy" className="text-ink underline underline-offset-4">
            Cookie Policy
          </Link>
        </p>
        <div className="mt-3 flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => decide("accepted")}>
            Accept
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={() => decide("rejected")}>
            Reject
          </Button>
        </div>
      </div>
    </section>
  );
}
