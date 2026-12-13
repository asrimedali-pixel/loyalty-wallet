/*
 * ─── YAMOURI THEME: every color and font of the app, in this one file ───────
 *
 * Change a value, save, and the whole app follows: the home page, login,
 * onboarding, dashboard, scan screen, offers, admin and the customer page.
 *
 * Colors are written #RRGGBB. #RRGGBBAA adds transparency (the last 2
 * characters: 00 = invisible, FF = solid; 14 ≈ 8%, 24 ≈ 14%).
 *
 * Not here on purpose: each business's own card color (chosen by the owner
 * in the card designer) and the printable QR poster (always white for paper).
 */

// ── Fonts ────────────────────────────────────────────────────────────────────
// Served from our own site (no request to Google). To use another font:
// `npm install @fontsource/<font-name>`, replace the import line below,
// then put the font's name in `fonts`.
import "@fontsource-variable/inter";
import "@fontsource-variable/playfair-display";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";

export const fonts = {
  /** Normal text. Inter has no Arabic letters: Arabic falls back to IBM Plex Sans Arabic. */
  body: '"Inter Variable", "IBM Plex Sans Arabic", ui-sans-serif, system-ui, sans-serif',
  /** Titles on French pages (elegant serif). */
  headingFrench: '"Playfair Display Variable", "IBM Plex Sans Arabic", Georgia, serif',
  /** Titles on Darija pages. */
  headingArabic: '"IBM Plex Sans Arabic", "Playfair Display Variable", ui-sans-serif, sans-serif',
};

// ── Colors ───────────────────────────────────────────────────────────────────
export const colors = {
  /** Page background: deep midnight navy. */
  background: "#0A0F24",
  /** Cards and panels, a little lighter than the background. */
  surface: "#11183A",
  /** Things raised above a card (menus, hover, skeletons). */
  surfaceRaised: "#1A2347",

  /** Main text: silver-white. */
  text: "#F2F3F7",
  /** Secondary text (hints, labels). */
  textMuted: "#A0A8C0",
  /** Silver, for icons and the "Y" mark's left stroke. */
  silver: "#CDD2DE",

  /** The accent: warm metallic gold (main buttons, highlights). */
  gold: "#D4AF37",
  goldLight: "#F4DE8E",
  goldDark: "#A47E1B",
  /** Text written on a gold button. */
  textOnGold: "#0A0F24",

  /** Thin borders and separators. */
  line: "#FFFFFF17",
  /** Borders of text fields. */
  lineStrong: "#FFFFFF2B",

  /** Messages: success (green), warning (amber), error (red). */
  success: "#5FD6A0",
  warning: "#F3C552",
  danger: "#F7777C",
  /** Background of "delete" buttons (white text on it). */
  dangerButton: "#C93441",

  /** The WhatsApp contact button on the home page. */
  whatsapp: "#25D366",
};

/** The gold shine used on main buttons and big titles. */
export const goldGradient = `linear-gradient(135deg, ${colors.goldLight} 0%, ${colors.gold} 45%, ${colors.goldDark} 100%)`;

/** Corner roundness of cards, buttons and fields. */
export const radius = "1.125rem";

// ── Below: turns the values above into CSS for the app. No need to edit. ───

/** Mixes a color into transparency, e.g. a soft gold background. */
const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`;

const cssVariables: Record<string, string> = {
  // Values used by the building blocks (buttons, cards, fields...).
  "--background": colors.background,
  "--foreground": colors.text,
  "--card": colors.surface,
  "--card-foreground": colors.text,
  "--popover": colors.surfaceRaised,
  "--popover-foreground": colors.text,
  "--primary": colors.gold,
  "--primary-foreground": colors.textOnGold,
  "--secondary": tint(colors.gold, 13),
  "--secondary-foreground": colors.goldLight,
  "--muted": colors.surfaceRaised,
  "--muted-foreground": colors.textMuted,
  "--accent": "#FFFFFF0F",
  "--accent-foreground": colors.text,
  "--destructive": colors.danger,
  "--destructive-button": colors.dangerButton,
  "--border": colors.line,
  "--input": colors.lineStrong,
  "--ring": tint(colors.gold, 70),
  "--radius": radius,
  // The app's own brand color (a business's page replaces it with theirs).
  "--brand": colors.gold,
  "--brand-foreground": colors.textOnGold,
  // Brand palette.
  "--gold": colors.gold,
  "--gold-light": colors.goldLight,
  "--gold-dark": colors.goldDark,
  "--silver": colors.silver,
  "--surface-raised": colors.surfaceRaised,
  "--gradient-gold": goldGradient,
  // Messages.
  "--success": colors.success,
  "--success-soft": tint(colors.success, 12),
  "--warning": colors.warning,
  "--warning-soft": tint(colors.warning, 12),
  "--danger": colors.danger,
  "--danger-soft": tint(colors.danger, 12),
  "--whatsapp": colors.whatsapp,
  // Fonts.
  "--font-body": fonts.body,
  "--font-display": fonts.headingFrench,
  "--font-display-french": fonts.headingFrench,
  "--font-display-arabic": fonts.headingArabic,
};

/** The CSS placed in every page's <head>. */
export const themeCss = `:root{${Object.entries(cssVariables)
  .map(([name, value]) => `${name}:${value}`)
  .join(";")}}:lang(ar){--font-display:var(--font-display-arabic)}:lang(fr){--font-display:var(--font-display-french)}`;
