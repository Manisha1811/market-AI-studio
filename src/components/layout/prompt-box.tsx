"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_REQUEST_LENGTH, validateRequest } from "@/lib/requests";
import { cn } from "@/lib/utils";

/** The one prompt box used on Home, in the assistant dock and on the Assistant page. */
export function PromptBox({
  placeholder = "Tell MarketAI what you want to promote...",
  size = "lg",
  value: controlled,
  onChange,
  onSubmitted,
  onSubmit,
  autoFocus,
}: {
  placeholder?: string;
  size?: "md" | "lg";
  value?: string;
  onChange?: (v: string) => void;
  /** Called after navigation to the Assistant page is triggered. */
  onSubmitted?: () => void;
  /** Override: handle the text yourself instead of navigating. */
  onSubmit?: (text: string) => void;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const [internal, setInternal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const value = controlled ?? internal;
  const setValue = onChange ?? setInternal;
  const errorId = useId();

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const problem = validateRequest(value);
    if (problem) return setError(problem);
    setError(null);
    const text = value.trim();
    if (onSubmit) {
      onSubmit(text);
    } else {
      router.push(`/assistant?q=${encodeURIComponent(text)}`);
      onSubmitted?.();
    }
    setValue("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div
        className={cn(
          "flex items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-card transition-shadow focus-within:border-brand focus-within:shadow-glow",
          error && "border-danger",
        )}
      >
        <label htmlFor={errorId + "-input"} className="sr-only">Your marketing request</label>
        <textarea
          id={errorId + "-input"}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={onKeyDown}
          rows={size === "lg" ? 2 : 1}
          maxLength={MAX_REQUEST_LENGTH + 50}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "max-h-48 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-ink placeholder:text-subtle focus:outline-none",
            size === "lg" ? "text-base sm:text-lg" : "text-sm",
          )}
        />
        <Button type="submit" size="icon" aria-label="Send to MarketAI" className="h-11 w-11 shrink-0 rounded-xl">
          <ArrowUp className="h-5 w-5" />
        </Button>
      </div>
      {error && <p id={errorId} role="alert" className="mt-2 px-1 text-sm text-danger">{error}</p>}
    </form>
  );
}
