/** Color helpers for the loyalty card. */

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_CARD_COLOR = "#0F766E";

/** Ready-made colors the owner can tap. They can also pick any other color. */
export const CARD_COLOR_PRESETS = [
  "#0F766E", // teal
  "#15803D", // green
  "#1D4ED8", // blue
  "#4F46E5", // indigo
  "#7C3AED", // violet
  "#DB2777", // pink
  "#DC2626", // red
  "#EA580C", // orange
  "#B45309", // amber
  "#6F4E37", // coffee
  "#1F2937", // charcoal
  "#000000", // black
] as const;

export function isHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value);
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** How bright a color looks to the human eye (WCAG formula), from 0 to 1. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast between two colors, from 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export const LIGHT_TEXT = "#FFFFFF";
export const DARK_TEXT = "#111827";

/** White or dark text: whichever is easier to read on the given background. */
export function readableTextColor(background: string): typeof LIGHT_TEXT | typeof DARK_TEXT {
  if (!isHexColor(background)) return LIGHT_TEXT;
  return contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

/** The card's background and text colors (falls back to the default color). */
export function cardColors(brandColor: string) {
  const background = isHexColor(brandColor) ? brandColor.toUpperCase() : DEFAULT_CARD_COLOR;
  return { background, foreground: readableTextColor(background) };
}

/** Mixes two #RRGGBB colors: amount 0 = only `a`, 1 = only `b`. */
export function mixColors(a: string, b: string, amount: number): string {
  const channel = (hex: string, index: number) => Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  const mixed = [0, 1, 2].map((index) =>
    Math.round(channel(a, index) * (1 - amount) + channel(b, index) * amount)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${mixed.join("")}`.toUpperCase();
}
