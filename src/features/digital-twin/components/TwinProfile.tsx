import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { TWIN_FIELDS, type TwinSnapshot } from "@/lib/digital-twin/contracts";
import { twinDate } from "../presentation";
import { TwinValue } from "./TwinValue";

export function TwinProfile({
  snapshot,
  canEdit,
  onEdit,
  editRef,
}: {
  snapshot: TwinSnapshot;
  canEdit: boolean;
  onEdit: () => void;
  editRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { t, i18n } = useTranslation(),
    row = snapshot.twin;
  return (
    <section
      aria-labelledby="personal-twin-saved-title"
      className="min-w-0 space-y-5 rounded-xl border border-border bg-card/60 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 id="personal-twin-saved-title" className="text-lg font-semibold">
            {t("digitalTwinNative.savedTitle")}
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("digitalTwinNative.checkedAt")}{" "}
            <time dateTime={snapshot.checkedAt}>{twinDate(snapshot.checkedAt, i18n.language)}</time>
          </p>
        </div>
        {row && (
          <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">
            {t("digitalTwinNative.version", { version: row.version })}
          </span>
        )}
      </div>
      {row ? (
        <>
          <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
            {TWIN_FIELDS.map((field) => (
              <div
                key={field}
                className="min-w-0 space-y-1 rounded-lg border border-border/70 p-3 text-sm"
              >
                <dt className="font-semibold">{t(`digitalTwinNative.fields.${field}`)}</dt>
                <dd className="min-w-0 leading-relaxed">
                  <TwinValue value={row[field]} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("digitalTwinNative.updatedAt")}{" "}
            <time dateTime={row.updated_at}>{twinDate(row.updated_at, i18n.language)}</time>
          </p>
          <details className="min-w-0 rounded-lg border border-border p-3 text-sm">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              {t("digitalTwinNative.technicalTitle")}
            </summary>
            <p className="my-3 leading-relaxed text-muted-foreground">
              {t("digitalTwinNative.technicalHint")}
            </p>
            <dl className="space-y-4 [overflow-wrap:anywhere]">
              <div>
                <dt className="font-semibold">{t("digitalTwinNative.recordId")}</dt>
                <dd className="font-mono text-xs">{row.id}</dd>
              </div>
              <div>
                <dt className="font-semibold">{t("digitalTwinNative.createdAt")}</dt>
                <dd>
                  <time dateTime={row.created_at}>{twinDate(row.created_at, i18n.language)}</time>
                </dd>
              </div>
              {(["inferred", "observations"] as const).map((field) => (
                <div key={field}>
                  <dt className="font-semibold">{t(`digitalTwinNative.${field}`)}</dt>
                  <dd>
                    <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-secondary/60 p-3 text-xs [overflow-wrap:anywhere]">
                      {JSON.stringify(row[field], null, 2)}
                    </pre>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      ) : (
        <div className="space-y-2 py-3">
          <p className="font-semibold">{t("digitalTwinNative.empty")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("digitalTwinNative.emptyHint")}
          </p>
        </div>
      )}
      <button
        ref={editRef}
        type="button"
        disabled={!canEdit}
        onClick={onEdit}
        className="min-h-11 w-full rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto"
      >
        {t(row ? "digitalTwinNative.edit" : "digitalTwinNative.start")}
      </button>
    </section>
  );
}
