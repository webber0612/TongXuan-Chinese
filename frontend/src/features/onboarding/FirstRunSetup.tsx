import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import bearGuide from "../../assets/moon-bear-guide.webp";
import { DISPLAY_LANGUAGES, type DisplayLanguageCode } from "../../lib/displayLanguages";
import type { HandMode, ScriptMode } from "../childPortal/types";
import { SETUP_COPY, fillCopy } from "./setupCopy";

/** Set once the family has picked the app's display language themselves. */
export const DISPLAY_LANGUAGE_CONFIRMED_KEY = "tongxuan_display_lang_confirmed";

export type FirstRunProfile = {
  name: string;
  age?: number;
  avatar: string;
  handMode: HandMode;
  scriptMode: ScriptMode;
};

export type FirstRunResult = { displayLang: DisplayLanguageCode; profile?: FirstRunProfile };

const AVATARS = ["🐼", "🐯", "🐰", "🦁", "🐨", "🦊", "🐶", "🦄"];
const AGES = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const SCRIPTS: Array<{ mode: ScriptMode; title: "dualTitle" | "zhuyinTitle" | "pinyinTitle"; desc: "dualDesc" | "zhuyinDesc" | "pinyinDesc"; sample: string }> = [
  { mode: "dual", title: "dualTitle", desc: "dualDesc", sample: "學 / 学" },
  { mode: "zhuyin", title: "zhuyinTitle", desc: "zhuyinDesc", sample: "學 ㄒㄩㄝˊ" },
  { mode: "pinyin", title: "pinyinTitle", desc: "pinyinDesc", sample: "学 xué" },
];

/**
 * Full-screen first-run setup. A family that has never set up sees three steps:
 * display language, who is learning, and how Chinese is written. A family that set up
 * before the language step existed ("language" mode) sees the language step only.
 */
export function FirstRunSetup({
  mode,
  language,
  onLanguage,
  initialProfile,
  onComplete,
}: {
  mode: "full" | "language";
  language: DisplayLanguageCode;
  onLanguage: (language: DisplayLanguageCode) => void;
  initialProfile?: Partial<FirstRunProfile>;
  onComplete: (result: FirstRunResult) => void;
}) {
  const copy = SETUP_COPY[language];
  const total = mode === "full" ? 3 : 1;
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [age, setAge] = useState<number | undefined>(initialProfile?.age);
  const [avatar, setAvatar] = useState(initialProfile?.avatar ?? AVATARS[0]);
  const [handMode, setHandMode] = useState<HandMode>(initialProfile?.handMode ?? "right");
  const [scriptMode, setScriptMode] = useState<ScriptMode>(initialProfile?.scriptMode ?? "dual");
  const [nameTouched, setNameTouched] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Each step starts at its heading, except the profile step, which starts in the name field.
  useEffect(() => { (step === 2 ? nameRef.current : headingRef.current)?.focus(); }, [step]);

  // The app behind setup cannot be reached by keyboard, pointer or screen reader until setup ends.
  useEffect(() => {
    const root = document.getElementById("root");
    if (!root) return;
    root.inert = true;
    document.body.style.overflow = "hidden";
    return () => { root.inert = false; document.body.style.overflow = ""; };
  }, []);

  const trimmedName = name.trim();
  const isLast = step === total;

  function next() {
    if (step === 2 && !trimmedName) { setNameTouched(true); return; }
    if (!isLast) { setStep(step + 1); return; }
    onComplete(mode === "full"
      ? { displayLang: language, profile: { name: trimmedName, age, avatar, handMode, scriptMode } }
      : { displayLang: language });
  }

  const primaryLabel = isLast ? (mode === "full" ? copy.finish : copy.languageDone) : copy.next;
  const nameMissing = step === 2 && !trimmedName;

  return createPortal(
    <div className="tx-scope tx-setup" role="dialog" aria-modal="true" aria-labelledby="tx-setup-title">
      <div className="tx-setup-frame">
        <header className="tx-setup-top">
          {total > 1 && (
            <>
              <p className="tx-setup-step">{fillCopy(copy.stepOf, { step, total })}</p>
              <div className="tx-setup-dots" aria-hidden="true">
                {Array.from({ length: total }, (_, index) => (
                  <span key={index} className={index + 1 <= step ? "is-on" : ""} />
                ))}
              </div>
            </>
          )}
        </header>

        <main className="tx-setup-body">
          {step === 1 && (
            <section className="tx-setup-section">
              <img className="tx-setup-mascot" src={bearGuide} alt="" width={120} height={120} />
              <h1 id="tx-setup-title" ref={headingRef} tabIndex={-1} className="tx-setup-title">{copy.languageTitle}</h1>
              <p className="tx-setup-sub">{copy.languageSub}</p>
              <div className="tx-setup-langs" role="radiogroup" aria-labelledby="tx-setup-title">
                {DISPLAY_LANGUAGES.map((entry) => {
                  const selected = entry.code === language;
                  return (
                    <button
                      key={entry.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      lang={entry.htmlLang}
                      className={`tx-setup-option tx-setup-lang ${selected ? "is-selected" : ""}`}
                      onClick={() => onLanguage(entry.code)}
                    >
                      <span>{entry.nativeName}</span>
                      {selected && <Check size={22} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="tx-setup-section">
              <div className="tx-setup-avatar-hero" aria-hidden="true">{avatar}</div>
              <h1 id="tx-setup-title" ref={headingRef} tabIndex={-1} className="tx-setup-title">{copy.childTitle}</h1>
              <p className="tx-setup-sub">{copy.childSub}</p>

              <div className="tx-setup-fields">
                <label className="tx-setup-field">
                  <span className="tx-setup-label">{copy.nameLabel}</span>
                  <input
                    ref={nameRef}
                    className="tx-setup-input"
                    value={name}
                    maxLength={12}
                    placeholder={copy.namePlaceholder}
                    aria-invalid={nameTouched && !trimmedName}
                    aria-describedby="tx-setup-name-hint"
                    onChange={(event) => setName(event.target.value)}
                    onBlur={() => setNameTouched(true)}
                    onKeyDown={(event) => { if (event.key === "Enter") next(); }}
                  />
                  <span id="tx-setup-name-hint" className={`tx-setup-hint ${nameTouched && !trimmedName ? "is-error" : ""}`}>
                    {nameTouched && !trimmedName ? copy.nameRequired : "\u00a0"}
                  </span>
                </label>

                <fieldset className="tx-setup-field">
                  <legend className="tx-setup-label">{copy.ageLabel} <span className="tx-setup-optional">({copy.ageOptional})</span></legend>
                  <div className="tx-setup-chips">
                    {AGES.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={age === value}
                        className={`tx-setup-chip ${age === value ? "is-selected" : ""}`}
                        onClick={() => setAge(age === value ? undefined : value)}
                      >
                        {value === 13 ? copy.agePlus : value}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="tx-setup-field">
                  <legend className="tx-setup-label">{copy.avatarLabel}</legend>
                  <div className="tx-setup-chips">
                    {AVATARS.map((value, index) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={avatar === value}
                        aria-label={`${copy.avatarOption} ${index + 1}`}
                        className={`tx-setup-chip tx-setup-avatar ${avatar === value ? "is-selected" : ""}`}
                        onClick={() => setAvatar(value)}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="tx-setup-field">
                  <legend className="tx-setup-label">{copy.handLabel}</legend>
                  <div className="tx-setup-chips">
                    {(["right", "left"] as HandMode[]).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={handMode === value}
                        className={`tx-setup-chip tx-setup-chip-wide ${handMode === value ? "is-selected" : ""}`}
                        onClick={() => setHandMode(value)}
                      >
                        {value === "right" ? copy.handRight : copy.handLeft}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="tx-setup-section">
              <h1 id="tx-setup-title" ref={headingRef} tabIndex={-1} className="tx-setup-title">{copy.scriptTitle}</h1>
              <p className="tx-setup-sub">{copy.scriptSub}</p>
              <div className="tx-setup-scripts" role="radiogroup" aria-labelledby="tx-setup-title">
                {SCRIPTS.map((option) => {
                  const selected = scriptMode === option.mode;
                  return (
                    <button
                      key={option.mode}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`tx-setup-option tx-setup-script ${selected ? "is-selected" : ""}`}
                      onClick={() => setScriptMode(option.mode)}
                    >
                      <span className="tx-setup-script-sample" lang="zh" aria-hidden="true">{option.sample}</span>
                      <span className="tx-setup-script-text">
                        {option.mode === "dual" && <span className="tx-setup-badge">{copy.recommended}</span>}
                        <span className="tx-setup-script-title">{copy[option.title]}</span>
                        <span className="tx-setup-script-desc">{copy[option.desc]}</span>
                      </span>
                      {selected && <Check size={22} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        <footer className="tx-setup-actions">
          {step > 1 ? (
            <button type="button" className="tx-button-quiet tx-setup-back" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={18} aria-hidden="true" />{copy.back}
            </button>
          ) : <span />}
          <button type="button" className="tx-button-primary tx-setup-next" aria-disabled={nameMissing} onClick={next}>
            {primaryLabel}
            {!isLast && <ArrowRight size={22} aria-hidden="true" />}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
