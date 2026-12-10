"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** For when there is no camera: type the phone number or the card number. */
export function ManualLookup({ onSearch, pending }: { onSearch: (text: string) => void; pending: boolean }) {
  const t = useTranslations("Scan");
  const [text, setText] = useState("");

  return (
    <form
      noValidate
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSearch(text);
      }}
    >
      <Label htmlFor="card-search">{t("orType")}</Label>
      <div className="flex gap-2">
        <Input
          id="card-search"
          dir="ltr"
          autoComplete="off"
          inputMode="text"
          placeholder="06 12 34 56 78 / 0A1B-2C3D"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="flex-1"
          data-testid="card-search"
        />
        <Button type="submit" disabled={pending || !text.trim()} data-testid="card-search-submit">
          <Search aria-hidden />
          {pending ? t("searching") : t("search")}
        </Button>
      </div>
    </form>
  );
}
