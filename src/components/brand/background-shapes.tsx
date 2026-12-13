/**
 * Soft glows behind the page (decoration only): gold on top, a touch of the
 * brand color (a business's own color on its customer page) at the bottom.
 */
export function BackgroundShapes() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
      <div className="absolute -top-48 start-1/2 h-[30rem] w-[52rem] -translate-x-1/2 rounded-full bg-gold/[0.09] blur-3xl rtl:translate-x-1/2" />
      <div className="absolute top-1/3 -end-40 size-[26rem] rounded-full bg-[#2B3A7A]/30 blur-3xl" />
      <div className="absolute -bottom-48 -start-32 size-[28rem] rounded-full bg-brand/[0.08] blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,var(--background)_75%)] opacity-60" />
    </div>
  );
}
