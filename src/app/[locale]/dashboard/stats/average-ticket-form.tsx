"use client";

import { Check, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/card-designer/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { averageTicketSchema } from "@/lib/validation/billing";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { saveAverageTicket } from "./actions";

/** The owner types how much a customer spends on average (DH). */
export function AverageTicketForm({ current }: { current: number | null }) {
  const t = useTranslations("Stats");
  const [open, setOpen] = useState(current === null);
  const [value, setValue] = useState(current === null ? "" : String(current));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} data-testid="edit-ticket">
        <Pencil aria-hidden />
        {t("editTicket")}
      </Button>
    );
  }

  function submit() {
    const input = { averageTicket: value };
    const check = averageTicketSchema.safeParse(input);
    if (!check.success) {
      setErrors(toFieldErrors(check.error));
      return;
    }
    startTransition(async () => {
      const result = await saveAverageTicket(input);
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(t("ticketError"));
        return;
      }
      toast.success(t("ticketSaved"));
      setErrors({});
      if (check.data.averageTicket !== null) setOpen(false);
    });
  }

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="min-w-40 flex-1">
        <FormField id="average-ticket" label={t("ticketLabel")} error={errors.averageTicket}>
          <div className="relative">
            <Input
              id="average-ticket"
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder="50"
              className="pe-14"
              value={value}
              aria-invalid={Boolean(errors.averageTicket)}
              onChange={(event) => {
                setValue(event.target.value);
                setErrors({});
              }}
              data-testid="ticket-input"
            />
            <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm text-muted-foreground">
              {t("dh")}
            </span>
          </div>
        </FormField>
      </div>
      <Button type="submit" disabled={pending} data-testid="ticket-save">
        <Check aria-hidden />
        {pending ? t("saving") : t("saveTicket")}
      </Button>
    </form>
  );
}
