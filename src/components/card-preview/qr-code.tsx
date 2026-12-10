import QRCode from "qrcode";

/** Draws a real, scannable QR code as crisp SVG (no image file needed). */
export function QrCode({ value, size = 120, className }: { value: string; size?: number; className?: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  let path = "";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return (
    <svg
      viewBox={`0 0 ${modules.size} ${modules.size}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden
    >
      <path d={path} fill="#000000" />
    </svg>
  );
}
