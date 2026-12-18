import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TwinSnapshot } from "@/lib/digital-twin/contracts";
import { twinReadState } from "../presentation";

export function TwinReadState({
  data,
  isError,
  isFetching,
  busy,
  onRead,
  children,
}: {
  data: TwinSnapshot | undefined;
  isError: boolean;
  isFetching: boolean;
  busy: boolean;
  onRead: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation(),
    state = twinReadState({ data, isError });
  if (state === "loading")
    return (
      <p role="status" className="rounded-xl border border-border p-5 text-sm">
        {t("digitalTwinNative.loading")}
      </p>
    );
  const readButton = (
    <button
      type="button"
      disabled={busy || isFetching}
      onClick={onRead}
      className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
    >
      {t("digitalTwinNative.refresh")}
    </button>
  );
  if (state === "error")
    return (
      <section role="alert" className="space-y-3 rounded-xl border border-border p-5">
        <h3 className="font-semibold">{t("digitalTwinNative.readError")}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("digitalTwinNative.readErrorHint")}
        </p>
        {readButton}
      </section>
    );
  return (
    <div className="min-w-0 space-y-4">
      {state === "stale" && (
        <section role="alert" className="space-y-3 rounded-xl border border-border p-4">
          <h3 className="font-semibold">{t("digitalTwinNative.stale")}</h3>
          <p className="text-sm leading-relaxed">{t("digitalTwinNative.staleHint")}</p>
          {readButton}
        </section>
      )}
      {isFetching && (
        <p role="status" className="text-sm">
          {t("digitalTwinNative.reading")}
        </p>
      )}
      {children}
    </div>
  );
}
