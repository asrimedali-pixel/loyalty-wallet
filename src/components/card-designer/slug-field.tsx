"use client";

import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { slugSchema } from "@/lib/validation/merchant";

export type SlugStatus = "idle" | "checking" | "available" | "taken" | "invalid";

/**
 * Asks the database whether an address is free, 400 ms after the owner stops
 * typing. Returns "taken" / "available" / "invalid" for the UI.
 */
export function useSlugAvailability(slug: string): SlugStatus {
  const [result, setResult] = useState<{ slug: string; status: SlugStatus } | null>(null);
  const parsed = slugSchema.safeParse(slug);

  useEffect(() => {
    if (!parsed.success) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc("is_slug_available", { p_slug: slug });
      if (cancelled) return;
      // If the check itself fails, don't block the owner: the server checks again on save.
      setResult({ slug, status: error ? "idle" : data ? "available" : "taken" });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, parsed.success]);

  if (!slug) return "idle";
  if (!parsed.success) return "invalid";
  return result?.slug === slug ? result.status : "checking";
}

/** "yoursite.ma/ [salon-yasmine]" with a live free/taken indicator. */
export function SlugField({
  id,
  value,
  onChange,
  siteHost,
  status,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  siteHost: string;
  status: SlugStatus;
  invalid?: boolean;
}) {
  const t = useTranslations("CardForm");
  const tValidation = useTranslations("Validation");

  return (
    <div className="space-y-2">
      <div
        dir="ltr"
        className="flex h-12 items-center overflow-hidden rounded-xl border border-input bg-background/60 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40 aria-invalid:border-destructive"
        aria-invalid={invalid || undefined}
      >
        <span className="shrink-0 ps-4 text-sm text-muted-foreground">{siteHost}/</span>
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase().replace(/\s+/g, "-"))}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="h-full rounded-none border-0 bg-transparent ps-0.5 shadow-none focus-visible:ring-0"
          placeholder="salon-yasmine"
          aria-invalid={invalid || undefined}
        />
        <span className="shrink-0 pe-3" aria-hidden>
          {status === "checking" && <LoaderCircle className="size-5 animate-spin text-muted-foreground" />}
          {status === "available" && <CircleCheck className="size-5 text-success" />}
          {status === "taken" && <CircleX className="size-5 text-destructive" />}
        </span>
      </div>
      <p aria-live="polite" className="text-sm">
        {status === "checking" && <span className="text-muted-foreground">{t("slugChecking")}</span>}
        {status === "available" && <span className="font-medium text-success">{t("slugAvailable")}</span>}
        {status === "taken" && <span className="font-medium text-destructive">{tValidation("slugTaken")}</span>}
      </p>
    </div>
  );
}
