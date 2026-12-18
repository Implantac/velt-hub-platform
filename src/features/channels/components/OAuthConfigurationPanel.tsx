import { AlertTriangle, RefreshCw, Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PLATFORM_LABELS } from "@/lib/platforms";
import type { ConfigurationView } from "../domain/connection-readiness";

/** Administrative, non-secret diagnostics. Configuration is not a connection or a provider test. */
export function OAuthConfigurationPanel({
  view,
  busy,
  onRefresh,
}: {
  view: ConfigurationView;
  busy: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  if (view.state === "restricted") return null;
  return (
    <section
      className="section-card min-w-0 space-y-4 p-5 sm:p-6"
      aria-labelledby="oauth-configuration-heading"
      aria-busy={view.state === "checking"}
    >
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <h2
            id="oauth-configuration-heading"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Settings2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
            {t("channels.configuration.title")}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("channels.configuration.description")}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy || view.state === "checking"}
          className="inline-flex min-h-11 max-w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("channels.configuration.refresh")}
        </button>
      </div>

      <div role="status" className="text-sm leading-relaxed">
        {view.state === "checking" && t("channels.configuration.checking")}
        {view.state === "unavailable" && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-500" />
            <div>
              <p className="font-medium">{t("channels.configuration.unavailable")}</p>
              <p className="mt-1 text-muted-foreground">
                {t("channels.configuration.unavailableHint")}
              </p>
            </div>
          </div>
        )}
        {view.state === "checked" &&
          t("channels.configuration.summary", {
            configured: view.snapshot.providers.filter((item) => item.status === "configured")
              .length,
            total: view.snapshot.providers.length,
          })}
      </div>

      {view.state === "checked" && (
        <details className="min-w-0 rounded-xl border border-border px-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
            {t("channels.configuration.details")}
          </summary>
          <div className="grid min-w-0 gap-3 pb-3 md:grid-cols-2">
            {view.snapshot.providers.map((item) => (
              <div
                key={item.provider}
                className="min-w-0 space-y-2 rounded-xl border border-border bg-background/50 p-3 text-sm"
              >
                <p className="font-semibold">{PLATFORM_LABELS[item.platform]}</p>
                <p className="text-muted-foreground">
                  {t(`channels.configuration.status.${item.status}`)}
                </p>
                {item.missing.length > 0 && (
                  <div>
                    <p>{t("channels.configuration.missing")}</p>
                    <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
                      {item.missing.map((name) => (
                        <li key={name} className="break-all">
                          <code>{name}</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.invalid.length > 0 && (
                  <div>
                    <p>{t("channels.configuration.invalid")}</p>
                    <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
                      {item.invalid.map((name) => (
                        <li key={name} className="break-all">
                          <code>{name}</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.callbackUri && (
                  <div className="space-y-1">
                    <p>{t("channels.configuration.callback")}</p>
                    <code className="block break-all text-xs text-muted-foreground">
                      {item.callbackUri}
                    </code>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="border-t border-border py-3 text-xs leading-relaxed text-muted-foreground">
            {t("channels.configuration.privateSetup")}
          </p>
        </details>
      )}
    </section>
  );
}
