import { useLocale } from "../../lib/i18n";
import { translateUi } from "./uiText";

/** Portal text in the app's current display language, for components that are not handed a `t`. */
export function useUiText() {
  const { language } = useLocale();
  return (key: string, values?: Record<string, string | number>) => translateUi(language, key, values);
}
