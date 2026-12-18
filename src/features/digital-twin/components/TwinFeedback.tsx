import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { TwinReceipt } from "@/lib/digital-twin/contracts";
import type { TwinOperation } from "../operation-store";
import { twinDate } from "../presentation";

export function TwinFeedback({
  operation,
  receipt,
  readReady,
  confirmed,
  busy,
  onConfirm,
  onRead,
  onResume,
}: {
  operation: TwinOperation;
  receipt: TwinReceipt | null;
  readReady: boolean;
  confirmed: boolean;
  busy: boolean;
  onConfirm: (value: boolean) => void;
  onRead: () => void;
  onResume: () => void;
}) {
  const { t, i18n } = useTranslation(),
    heading = useRef<HTMLHeadingElement>(null),
    feedback = operation.feedback;
  useEffect(() => {
    if (feedback) heading.current?.focus();
  }, [feedback]);
  if (operation.pending)
    return (
      <p role="status" className="rounded-xl border border-border p-4 text-sm">
        {t("digitalTwinNative.savingHint")}
      </p>
    );
  if (!feedback) return null;
  return (
    <section
      role={feedback.kind === "unconfirmed" ? "alert" : "status"}
      className="min-w-0 space-y-3 rounded-xl border border-border p-4"
    >
      <h3
        ref={heading}
        tabIndex={-1}
        className="rounded font-semibold focus:outline-2 focus:outline-offset-4 focus:outline-primary"
      >
        {t(`digitalTwinNative.feedback.${feedback.kind}`)}
      </h3>
      <p className="text-sm leading-relaxed">
        {t(
          feedback.kind === "unconfirmed"
            ? "digitalTwinNative.uncertainHint"
            : "digitalTwinNative.savedHint",
        )}
      </p>
      {receipt && (
        <p className="text-sm">
          {t("digitalTwinNative.receiptSummary", {
            version: receipt.twin.version,
            date: twinDate(receipt.twin.updated_at, i18n.language),
            count: receipt.changedFields.length,
          })}
        </p>
      )}
      <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
        {t("digitalTwinNative.reference")} <code>{feedback.reference}</code>
      </p>
      {feedback.kind !== "unconfirmed" && feedback.readFailed && (
        <p className="text-sm">{t("digitalTwinNative.savedReadWarning")}</p>
      )}
      {operation.review && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={onRead}
            disabled={busy}
            className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {t("digitalTwinNative.refresh")}
          </button>
          <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border p-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => onConfirm(event.target.checked)}
              disabled={busy || !readReady || !operation.review.refreshed}
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <span>{t("digitalTwinNative.recoveryConsent")}</span>
          </label>
          <button
            type="button"
            onClick={onResume}
            disabled={busy || !confirmed || !readReady || !operation.review.refreshed}
            className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {t("digitalTwinNative.resume")}
          </button>
        </div>
      )}
    </section>
  );
}
