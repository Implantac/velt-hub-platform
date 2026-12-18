import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { TWIN_TEXT_LIMITS, TWIN_LIST_LIMITS } from "@/lib/digital-twin/contracts";
import {
  parseTwinDraft,
  twinDate,
  type TwinDraft,
  type TwinEditor as Editor,
} from "../presentation";
import { TwinValue } from "./TwinValue";

export type TwinEditorProps = {
  editor: Editor;
  readReady: boolean;
  matches: boolean;
  busy: boolean;
  blocked: boolean;
  canReview: boolean;
  canSave: boolean;
  acknowledged: boolean;
  onAcknowledge: (value: boolean) => void;
  onChange: (draft: TwinDraft) => void;
  onStep: (step: "edit" | "review") => void;
  onSave: () => void;
  onCancel: () => void;
  onLoadLatest: () => void;
};
const inputClass =
  "min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base disabled:opacity-50";
const buttonClass =
  "min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50";

export function TwinEditor({
  editor,
  readReady,
  matches,
  busy,
  blocked,
  canReview,
  canSave,
  acknowledged,
  onAcknowledge,
  onChange,
  onStep,
  onSave,
  onCancel,
  onLoadLatest,
}: TwinEditorProps) {
  const { t, i18n } = useTranslation(),
    id = useId(),
    heading = useRef<HTMLHeadingElement>(null),
    review = editor.step === "review",
    parsed = parseTwinDraft(editor),
    disabled = busy || blocked,
    before = editor.expected;
  useEffect(() => {
    heading.current?.focus();
  }, [editor.step]);
  const invalid = (field: keyof TwinDraft) =>
    !parsed.success && parsed.invalidFields.includes(field);
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 space-y-4 rounded-xl border border-primary/60 bg-card/40 p-4 sm:p-5"
    >
      <h3
        id={`${id}-title`}
        ref={heading}
        tabIndex={-1}
        className="rounded text-lg font-semibold focus:outline-2 focus:outline-offset-4 focus:outline-primary"
      >
        {t(review ? "digitalTwinNative.reviewTitle" : "digitalTwinNative.editTitle")}
      </h3>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t("digitalTwinNative.editorHint")}
      </p>
      {!readReady && (
        <p role="status" className="text-sm">
          {t("digitalTwinNative.readRequired")}
        </p>
      )}
      {readReady && !matches && (
        <div role="alert" className="space-y-3 rounded-lg border border-border p-3 text-sm">
          <p>{t("digitalTwinNative.baseChanged")}</p>
          <button type="button" onClick={onLoadLatest} disabled={disabled} className={buttonClass}>
            {t("digitalTwinNative.loadLatest")}
          </button>
        </div>
      )}
      <form
        key={editor.step}
        data-twin-step={editor.step}
        className="min-w-0 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (review) {
            if (canSave) onSave();
          } else if (canReview) onStep("review");
        }}
      >
        {!review ? (
          <>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("digitalTwinNative.legacyHint")}
            </p>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              {(Object.keys(TWIN_TEXT_LIMITS) as (keyof typeof TWIN_TEXT_LIMITS)[]).map((field) => (
                <div key={field} className="min-w-0 space-y-2">
                  <label htmlFor={`${id}-${field}`} className="block text-sm font-semibold">
                    {t(`digitalTwinNative.fields.${field}`)}
                  </label>
                  <input
                    id={`${id}-${field}`}
                    type="text"
                    value={editor.draft[field]}
                    disabled={disabled}
                    maxLength={TWIN_TEXT_LIMITS[field]}
                    onChange={(event) => onChange({ ...editor.draft, [field]: event.target.value })}
                    aria-invalid={invalid(field)}
                    aria-describedby={`${id}-${field}-help`}
                    className={inputClass}
                  />
                  <p
                    id={`${id}-${field}-help`}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {t("digitalTwinNative.textHelp", { max: TWIN_TEXT_LIMITS[field] })}
                  </p>
                </div>
              ))}
              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-daily_hours`} className="block text-sm font-semibold">
                  {t("digitalTwinNative.fields.daily_hours")}
                </label>
                <input
                  id={`${id}-daily_hours`}
                  type="text"
                  inputMode="decimal"
                  value={editor.draft.daily_hours}
                  disabled={disabled}
                  maxLength={30}
                  onChange={(event) =>
                    onChange({ ...editor.draft, daily_hours: event.target.value })
                  }
                  aria-invalid={invalid("daily_hours")}
                  aria-describedby={`${id}-daily_hours-help`}
                  className={inputClass}
                />
                <p
                  id={`${id}-daily_hours-help`}
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  {t("digitalTwinNative.hoursHelp")}
                </p>
              </div>
            </div>
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {(Object.keys(TWIN_LIST_LIMITS) as (keyof typeof TWIN_LIST_LIMITS)[]).map((field) => {
                const items = editor.draft[field],
                  label = t(`digitalTwinNative.fields.${field}`);
                return (
                  <fieldset
                    key={field}
                    aria-describedby={`${id}-${field}-help`}
                    className="min-w-0 space-y-3 rounded-lg border border-border p-3"
                  >
                    <legend className="px-1 text-sm font-semibold">{label}</legend>
                    <p
                      id={`${id}-${field}-help`}
                      className="text-xs leading-relaxed text-muted-foreground"
                    >
                      {t("digitalTwinNative.listHelp", { max: TWIN_LIST_LIMITS[field] })}
                    </p>
                    {items === null && (
                      <p className="text-sm text-muted-foreground">
                        {t("digitalTwinNative.notProvided")}
                      </p>
                    )}
                    {items?.length === 0 && (
                      <p className="text-sm">{t("digitalTwinNative.emptyList")}</p>
                    )}
                    {items?.map((item, index) => (
                      <div
                        key={index}
                        className="min-w-0 space-y-2 rounded-lg border border-border/70 p-2"
                      >
                        <label htmlFor={`${id}-${field}-${index}`} className="block text-sm">
                          {t("digitalTwinNative.itemLabel", { field: label, index: index + 1 })}
                        </label>
                        <textarea
                          id={`${id}-${field}-${index}`}
                          rows={2}
                          value={item}
                          maxLength={TWIN_LIST_LIMITS[field]}
                          disabled={disabled}
                          onChange={(event) =>
                            onChange({
                              ...editor.draft,
                              [field]: items.map((entry, n) =>
                                n === index ? event.target.value : entry,
                              ),
                            })
                          }
                          aria-invalid={invalid(field)}
                          aria-describedby={`${id}-${field}-help`}
                          className={`${inputClass} resize-y text-sm`}
                        />
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onChange({
                              ...editor.draft,
                              [field]: items.filter((_, n) => n !== index),
                            })
                          }
                          className={buttonClass}
                        >
                          {t("digitalTwinNative.removeItem", { field: label, index: index + 1 })}
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-col flex-wrap gap-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={disabled || (items?.length ?? 0) >= 20}
                        onClick={() =>
                          onChange({ ...editor.draft, [field]: [...(items ?? []), ""] })
                        }
                        className={buttonClass}
                      >
                        {t("digitalTwinNative.addItem", { field: label })}
                      </button>
                      {items === null ? (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onChange({ ...editor.draft, [field]: [] })}
                          className={buttonClass}
                        >
                          {t("digitalTwinNative.declareEmpty", { field: label })}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onChange({ ...editor.draft, [field]: null })}
                          className={buttonClass}
                        >
                          {t("digitalTwinNative.clearList", { field: label })}
                        </button>
                      )}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            {!parsed.success && (
              <div role="status" className="rounded-lg border border-border p-3 text-sm">
                <p>{t("digitalTwinNative.invalidDraft")}</p>
                <ul className="mt-2 list-disc pl-5">
                  {parsed.invalidFields.map((field) => (
                    <li key={field}>{t(`digitalTwinNative.fields.${field}`)}</li>
                  ))}
                </ul>
              </div>
            )}
            <button
              type="submit"
              disabled={!canReview || disabled}
              className="min-h-11 w-full rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {t("digitalTwinNative.review")}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed">{t("digitalTwinNative.replacementHint")}</p>
            {before && (
              <p className="text-xs text-muted-foreground">
                {t("digitalTwinNative.reviewBase", {
                  version: before.version,
                  date: twinDate(before.updated_at, i18n.language),
                })}
              </p>
            )}
            {parsed.success && (
              <>
                <p className="text-sm font-semibold">
                  {t("digitalTwinNative.changeCount", { count: parsed.changedFields.length })}
                </p>
                <div className="min-w-0 space-y-3">
                  {parsed.changedFields.map((field) => (
                    <fieldset key={field} className="min-w-0 rounded-lg border border-border p-3">
                      <legend className="px-1 text-sm font-semibold">
                        {t(`digitalTwinNative.fields.${field}`)}
                      </legend>
                      <dl className="grid min-w-0 gap-4 text-sm sm:grid-cols-2">
                        <div className="min-w-0 space-y-1">
                          <dt className="font-semibold">{t("digitalTwinNative.before")}</dt>
                          <dd>
                            <TwinValue value={before?.[field] ?? null} />
                          </dd>
                        </div>
                        <div className="min-w-0 space-y-1">
                          <dt className="font-semibold">{t("digitalTwinNative.after")}</dt>
                          <dd>
                            <TwinValue value={parsed.desired[field]} />
                          </dd>
                        </div>
                      </dl>
                    </fieldset>
                  ))}
                </div>
                {!parsed.needsSave && (
                  <p role="status" className="text-sm">
                    {t(before ? "digitalTwinNative.noChange" : "digitalTwinNative.noNewData")}
                  </p>
                )}
              </>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t(before ? "digitalTwinNative.preservedHint" : "digitalTwinNative.newDefaultsHint")}
            </p>
            <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border p-3 text-sm leading-relaxed">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => onAcknowledge(event.target.checked)}
                disabled={
                  disabled || !readReady || !matches || !parsed.success || !parsed.needsSave
                }
                className="mt-1 size-4 shrink-0 accent-primary"
              />
              <span>{t("digitalTwinNative.consent")}</span>
            </label>
            <button
              type="submit"
              disabled={!canSave || disabled}
              className="min-h-11 w-full rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {t(busy ? "digitalTwinNative.saving" : "digitalTwinNative.save")}
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                onStep("edit");
              }}
              disabled={disabled}
              className={`${buttonClass} w-full`}
            >
              {t("digitalTwinNative.backToEdit")}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className={`${buttonClass} w-full`}
        >
          {t("digitalTwinNative.discard")}
        </button>
      </form>
    </section>
  );
}
