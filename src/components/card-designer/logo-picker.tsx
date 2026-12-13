"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { checkImageFile, resizeImageToPng } from "@/lib/images/resize-image";
import { logoPreviewUrl, type LogoState } from "./types";

/** Pick a logo from the phone; it is resized right away and shown on the card. */
export function LogoPicker({
  id,
  logo,
  onChange,
  onError,
}: {
  id: string;
  logo: LogoState;
  onChange: (logo: LogoState) => void;
  onError: (errorKey: string | undefined) => void;
}) {
  const t = useTranslations("CardForm");
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const preview = logoPreviewUrl(logo);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) {
      onError(problem);
      return;
    }
    setProcessing(true);
    try {
      const blob = await resizeImageToPng(file);
      if (logo.kind === "new") URL.revokeObjectURL(logo.previewUrl);
      onChange({ kind: "new", blob, previewUrl: URL.createObjectURL(blob) });
      onError(undefined);
    } catch {
      onError("logoType");
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-input bg-background/50">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file
          <img src={preview} alt="" className="size-full object-contain" />
        ) : (
          <ImagePlus className="size-7 text-muted-foreground" aria-hidden />
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={processing}
        >
          <ImagePlus aria-hidden />
          {processing ? t("logoProcessing") : preview ? t("logoChange") : t("logoChoose")}
        </Button>
        {preview && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={() => {
              if (logo.kind === "new") URL.revokeObjectURL(logo.previewUrl);
              onChange({ kind: "none" });
            }}
          >
            <Trash2 aria-hidden />
            {t("logoRemove")}
          </Button>
        )}
      </div>
    </div>
  );
}
