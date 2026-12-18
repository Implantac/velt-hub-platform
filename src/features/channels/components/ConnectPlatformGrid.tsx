import { useTranslation } from "react-i18next";
import { Link2 } from "lucide-react";
import { PLATFORMS } from "@/components/app/platform-meta";
import { providerAvailability, type ConfigurationView } from "../domain/connection-readiness";

type Props = {
  disabled: boolean;
  configuration: ConfigurationView;
  onConnect: (oauthProvider: string) => void;
};

export function ConnectPlatformGrid({ disabled, configuration, onConnect }: Props) {
  const { t } = useTranslation();
  return (
    <section className="section-card min-w-0 p-5 sm:p-6" aria-labelledby="connect-platform-heading">
      <h2
        id="connect-platform-heading"
        className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground"
      >
        {t("channels.connectTitle")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PLATFORMS.map((p) => {
          const availability = providerAvailability(configuration, p.oauth);
          const canConnect = availability === "configured";
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (!disabled && canConnect) onConnect(p.oauth);
              }}
              disabled={disabled || !canConnect}
              className="group hover-lift flex min-w-0 items-center gap-3 rounded-2xl border border-border/50 bg-card/50 px-3 py-4 text-left transition-all duration-300 enabled:hover:border-primary/50 enabled:hover:bg-card enabled:hover:shadow-soft disabled:opacity-60"
            >
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary group-hover:bg-primary/10">
                <p.Icon aria-hidden="true" className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm font-medium">{p.label}</div>
                <div className="mt-1 flex items-start gap-1 text-xs leading-relaxed text-muted-foreground">
                  <Link2 aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                  <span>
                    {t(
                      canConnect
                        ? "channels.connect"
                        : `channels.configuration.status.${availability}`,
                    )}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
