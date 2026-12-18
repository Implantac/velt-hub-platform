import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PLATFORM_LABELS } from "@/lib/platforms";
import type { AuthorizationIntent } from "../domain/connection-readiness";

/** This review never replaces the provider's own login, account selection and consent. */
export function ChannelAuthorizationDialog({
  intent,
  pending,
  blocked,
  onCancel,
  onConfirm,
  onRestoreFocus,
}: {
  intent: AuthorizationIntent;
  pending: boolean;
  blocked: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onRestoreFocus?: () => void;
}) {
  const { t } = useTranslation();
  const [acknowledged, setAcknowledged] = useState(false);
  const checkboxId = useId();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onCancel();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] min-w-0 overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus?.();
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-5 leading-snug">
            {t("channels.authorization.title", { platform: PLATFORM_LABELS[intent.platform] })}
          </DialogTitle>
          <DialogDescription>{t("channels.authorization.description")}</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (acknowledged && !blocked && !pending) onConfirm();
          }}
        >
          {intent.displayName && (
            <p className="break-words text-sm">
              <span className="font-medium">{t("channels.authorization.profile")} </span>
              {intent.displayName}
            </p>
          )}
          {intent.externalId && (
            <div className="space-y-1 text-sm">
              <p>{t("channels.authorization.sameIdentity")}</p>
              <code className="block break-all text-xs text-muted-foreground">
                {intent.externalId}
              </code>
            </div>
          )}
          {intent.manualProfile && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-relaxed">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <p>{t("channels.authorization.manualWarning")}</p>
            </div>
          )}
          <div className="space-y-2 rounded-xl border border-border bg-secondary/30 p-3 text-sm leading-relaxed">
            <p className="font-medium">{t("channels.authorization.permissionsTitle")}</p>
            <p>
              {t(
                intent.platform === "youtube"
                  ? "channels.authorization.youtubePermissions"
                  : "channels.authorization.providerPermissions",
              )}
            </p>
            <p className="text-muted-foreground">{t("channels.authorization.noPublication")}</p>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t(
              intent.platform === "youtube"
                ? "channels.authorization.youtubeAccount"
                : "channels.authorization.account",
            )}
          </p>
          {blocked && (
            <p role="status" className="text-sm text-amber-500">
              {t("channels.authorization.blocked")}
            </p>
          )}
          <label
            htmlFor={checkboxId}
            className="flex min-h-11 cursor-pointer items-start gap-3 py-2"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={acknowledged}
              disabled={blocked || pending}
              onChange={(event) => setAcknowledged(event.target.checked)}
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <span className="text-sm leading-relaxed">
              {t("channels.authorization.acknowledge")}
            </span>
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={onCancel}
              className="min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {t("channels.authorization.cancel")}
            </button>
            <button
              type="submit"
              disabled={!acknowledged || blocked || pending}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
              {t(pending ? "channels.authorization.preparing" : "channels.authorization.continue")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
