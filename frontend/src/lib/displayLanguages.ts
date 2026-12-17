/**
 * The languages the app's own interface (buttons, menus, instructions) can be shown in.
 * Lesson content stays in Chinese whatever is chosen here.
 *
 * To add a display language:
 *   1. add an entry below;
 *   2. add its dictionary to `lib/i18n.tsx`, `features/childPortal/uiText.ts`
 *      and `features/onboarding/setupCopy.ts` (TypeScript reports any that are missing).
 */
export const DISPLAY_LANGUAGES = [
  { code: "en", nativeName: "English", htmlLang: "en" },
  { code: "zh-Hant", nativeName: "繁體中文", htmlLang: "zh-TW" },
  { code: "zh-Hans", nativeName: "简体中文", htmlLang: "zh-CN" },
  { code: "es", nativeName: "Español", htmlLang: "es" },
  { code: "ja", nativeName: "日本語", htmlLang: "ja" },
  { code: "ko", nativeName: "한국어", htmlLang: "ko" },
] as const;

export type DisplayLanguageCode = (typeof DISPLAY_LANGUAGES)[number]["code"];

const CODES: ReadonlySet<string> = new Set(DISPLAY_LANGUAGES.map((entry) => entry.code));

export function isDisplayLanguage(value: unknown): value is DisplayLanguageCode {
  return typeof value === "string" && CODES.has(value);
}

export function htmlLangFor(code: DisplayLanguageCode): string {
  return DISPLAY_LANGUAGES.find((entry) => entry.code === code)?.htmlLang ?? "en";
}

/** Best match for a browser language tag such as "zh-TW", "zh-Hans-CN" or "en-GB". English otherwise. */
export function displayLanguageFromBrowser(tag: string | undefined | null): DisplayLanguageCode {
  const lower = (tag || "").toLowerCase();
  if (lower.startsWith("zh")) {
    return lower.includes("hans") || lower === "zh-cn" || lower === "zh-sg" || lower === "zh-my" ? "zh-Hans" : "zh-Hant";
  }
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("es")) return "es";
  return "en";
}
