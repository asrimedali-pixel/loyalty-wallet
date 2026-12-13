import { MessageCircle } from "lucide-react";

/** Round WhatsApp button in the bottom corner. Only shown when SUPPORT_WHATSAPP is set. */
export function WhatsAppButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
      className="rise-in fixed end-4 bottom-4 z-50 flex items-center gap-2 rounded-full bg-whatsapp p-3.5 font-semibold text-white shadow-[0_12px_30px_-8px_rgba(0,0,0,0.7)] ring-1 ring-white/20 transition hover:scale-105 hover:brightness-105 sm:end-6 sm:bottom-6 sm:px-5"
      style={{ animationDelay: "1200ms" }}
      data-testid="whatsapp-button"
    >
      <MessageCircle className="size-6" aria-hidden />
      <span className="max-sm:sr-only">WhatsApp</span>
    </a>
  );
}
