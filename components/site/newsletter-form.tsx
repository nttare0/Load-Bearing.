"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * The newsletter form.
 *
 * It validates the address in the browser, shows the error next to the field,
 * and sends the visitor to the confirmation page. This clone has no mailing
 * list behind it, and says so, rather than pretending an address was stored.
 */
export function NewsletterForm() {
  const router = useRouter();
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!value) {
      setError("Enter an email address.");
      return;
    }
    // Deliberately loose: the point is to catch typos, not to judge the address.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter an email address in the form name@example.com.");
      return;
    }
    setError(null);
    router.push("/thank-you?from=newsletter");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full max-w-md">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink">
        Email address
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <Input
          id={inputId}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@domain.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="flex-1 bg-surface"
        />
        <Button type="submit">Subscribe</Button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-ink-3">This clone stores no addresses and sends no email.</p>
      )}
    </form>
  );
}
