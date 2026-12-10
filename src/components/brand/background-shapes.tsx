/** Soft, blurred color blobs behind the page (decoration only). */
export function BackgroundShapes() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-32 -start-24 size-96 rounded-full bg-brand/20 blur-3xl" />
      <div className="absolute top-1/3 -end-32 size-[28rem] rounded-full bg-amber-300/25 blur-3xl" />
      <div className="absolute -bottom-40 start-1/4 size-96 rounded-full bg-pink-300/20 blur-3xl" />
    </div>
  );
}
