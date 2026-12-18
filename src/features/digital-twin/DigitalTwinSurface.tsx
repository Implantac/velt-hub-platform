import { useRef } from "react";
import { RefreshCw, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageSkeleton } from "@/components/app/Skeletons";
import { useWorkspaceAccess } from "@/lib/workspace/use-workspace-access";
import { useCurrentWorkspaceId } from "@/lib/workspace/use-workspace";
import { TWIN_METHOD } from "@/lib/digital-twin/contracts";
import { canReadTwin } from "./presentation";
import { useDigitalTwin } from "./hooks/use-digital-twin";
import { TwinReadState } from "./components/TwinReadState";
import { TwinProfile } from "./components/TwinProfile";
import { TwinEditor } from "./components/TwinEditor";
import { TwinFeedback } from "./components/TwinFeedback";

export function DigitalTwinSurface() {
  const { t } = useTranslation(),
    [workspaceId] = useCurrentWorkspaceId(),
    access = useWorkspaceAccess();
  if (access.authLoading || (access.userId && workspaceId && access.isPending))
    return (
      <div role="status" aria-label={t("access.checking")}>
        <PageSkeleton stats={0} rows={4} />
      </div>
    );
  if (!workspaceId || !access.userId)
    return (
      <p role="status" className="p-6 text-sm">
        {t("common.noWorkspace")}
      </p>
    );
  if (access.isError || !canReadTwin(access.role))
    return (
      <section role="alert" className="space-y-3 rounded-xl border border-border p-5">
        <h2 className="text-xl font-semibold">{t("digitalTwinNative.accessUnavailable")}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("digitalTwinNative.accessHint")}
        </p>
        <button
          type="button"
          onClick={access.retry}
          disabled={access.isFetching}
          className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {t("common.tryAgain")}
        </button>
      </section>
    );
  return (
    <PersonalDigitalTwin
      key={`${access.userId}:${workspaceId}`}
      userId={access.userId}
      workspaceId={workspaceId}
    />
  );
}
function PersonalDigitalTwin({ userId, workspaceId }: { userId: string; workspaceId: string }) {
  const { t } = useTranslation(),
    model = useDigitalTwin(userId, workspaceId),
    edit = useRef<HTMLButtonElement>(null),
    refresh = useRef<HTMLButtonElement>(null);
  const focusBack = () =>
    queueMicrotask(() => (edit.current?.isConnected ? edit.current : refresh.current)?.focus());
  return (
    <div data-digital-twin="personal" className="mx-auto min-w-0 max-w-5xl space-y-5">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="w-full min-w-0 space-y-2 sm:flex-1">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <User aria-hidden="true" className="size-4" />
            {t("digitalTwinNative.eyebrow")}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">{t("digitalTwinNative.title")}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("digitalTwinNative.subtitle")}
          </p>
        </div>
        <button
          ref={refresh}
          type="button"
          onClick={() => void model.refresh()}
          disabled={model.busy || model.query.isFetching}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-4 ${model.operation.reading ? "animate-spin" : ""}`}
          />
          {t("digitalTwinNative.refresh")}
        </button>
      </div>
      <p className="rounded-xl border border-border p-4 text-sm leading-relaxed">
        {t("digitalTwinNative.scopeHint")}
      </p>
      <TwinFeedback
        operation={model.operation}
        receipt={model.view.receipt}
        readReady={model.readReady}
        confirmed={model.reviewConfirmed}
        busy={model.busy || model.query.isFetching}
        onConfirm={model.setReviewConfirmed}
        onRead={() => void model.refresh()}
        onResume={() => {
          model.resume();
          focusBack();
        }}
      />
      {model.editor && (
        <TwinEditor
          editor={model.editor}
          readReady={model.readReady}
          matches={model.matches}
          busy={model.busy}
          blocked={!!model.operation.review}
          canReview={model.canReview}
          canSave={model.canSave}
          acknowledged={model.acknowledged}
          onAcknowledge={model.setAcknowledged}
          onChange={model.changeDraft}
          onStep={model.setStep}
          onSave={() => void model.save()}
          onCancel={() => {
            model.cancel();
            focusBack();
          }}
          onLoadLatest={model.loadLatest}
        />
      )}
      <TwinReadState
        data={model.query.data}
        isError={model.query.isError}
        isFetching={model.query.isFetching}
        busy={model.busy}
        onRead={() => void model.refresh()}
      >
        {model.query.data && (
          <TwinProfile
            snapshot={model.query.data}
            canEdit={model.canEdit}
            onEdit={model.beginEdit}
            editRef={edit}
          />
        )}
      </TwinReadState>
      <details className="rounded-xl border border-border p-4 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          {t("digitalTwinNative.methodTitle")}
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          <code>{TWIN_METHOD}</code>
        </p>
        <ul className="mt-3 list-disc space-y-3 pl-5 leading-relaxed text-muted-foreground">
          {(["methodSelf", "methodPrivacy", "methodVersion", "methodLimits"] as const).map(
            (key) => (
              <li key={key}>{t(`digitalTwinNative.${key}`)}</li>
            ),
          )}
        </ul>
      </details>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("digitalTwinNative.runtimeHint")}
      </p>
    </div>
  );
}
