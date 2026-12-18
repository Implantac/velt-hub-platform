import { useCurrentWorkspaceId } from "@/lib/workspace/use-workspace";
import { WorkspaceAccessNotice } from "@/features/shell/components/WorkspaceAccessNotice";
import { QueryErrorState } from "@/features/shell/components/QueryErrorState";
import { modulePageHead } from "@/lib/page-head";
import { useTranslation } from "react-i18next";
import { createFileRoute } from "@tanstack/react-router";
import { Radio } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { PageTransition } from "@/components/app/Motion";
import { ConnectPlatformGrid } from "@/features/channels/components/ConnectPlatformGrid";
import { ManualRegisterForm } from "@/features/channels/components/ManualRegisterForm";
import { ChannelCard } from "@/features/channels/components/ChannelCard";
import { useChannelsPage } from "@/features/channels/hooks/useChannelsPage";
import { OAuthConfigurationPanel } from "@/features/channels/components/OAuthConfigurationPanel";
import { ChannelAuthorizationDialog } from "@/features/channels/components/ChannelAuthorizationDialog";
import { providerAvailability } from "@/features/channels/domain/connection-readiness";
import { getPlatformMeta } from "@/components/app/platform-meta";

export const Route = createFileRoute("/_authenticated/app/channels")({
  head: () => modulePageHead("channels"),
  component: ChannelsPage,
});

function ChannelsPage() {
  const [workspaceId] = useCurrentWorkspaceId();
  return <ChannelsPageWorkspace key={workspaceId ?? "no-workspace"} />;
}

function ChannelsPageWorkspace() {
  const { t } = useTranslation();
  const {
    q,
    access,
    configuration,
    refreshConfiguration,
    authorizationIntent,
    authorizationAllowed,
    requestAuthorization,
    confirmAuthorization,
    cancelAuthorization,
    restoreAuthorizationFocus,
    platform,
    setPlatform,
    handle,
    setHandle,
    createMut,
    delMut,
    disconnectMut,
    connectMut,
  } = useChannelsPage();

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader icon={Radio} title={t("channels.title")} subtitle={t("channels.subtitle")} />

        <WorkspaceAccessNotice access={access} manage />

        <OAuthConfigurationPanel
          view={configuration}
          busy={connectMut.isPending}
          onRefresh={refreshConfiguration}
        />

        <ConnectPlatformGrid
          configuration={configuration}
          disabled={!access.canManage || !q.wsId || connectMut.isPending}
          onConnect={(oauth) => requestAuthorization(oauth)}
        />

        {authorizationIntent && (
          <ChannelAuthorizationDialog
            key={`${authorizationIntent.actorId}:${authorizationIntent.workspaceId}:${authorizationIntent.provider}:${authorizationIntent.channelId ?? "new"}`}
            intent={authorizationIntent}
            pending={connectMut.isPending}
            blocked={!authorizationAllowed}
            onCancel={cancelAuthorization}
            onConfirm={confirmAuthorization}
            onRestoreFocus={restoreAuthorizationFocus}
          />
        )}

        <ManualRegisterForm
          disabled={!access.canManage || !q.wsId}
          platform={platform}
          setPlatform={setPlatform}
          handle={handle}
          setHandle={setHandle}
          onSubmit={() => createMut.mutate()}
          isPending={createMut.isPending}
        />

        {q.isError ? (
          <QueryErrorState onRetry={() => void q.refetch()} pending={q.isFetching} />
        ) : (
          <section
            aria-label={t("channels.listRegion")}
            tabIndex={0}
            className="grid gap-3 rounded-xl outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary md:grid-cols-2 lg:grid-cols-3"
          >
            {(q.data ?? []).map((c) => (
              <ChannelCard
                key={c.id}
                channel={c}
                workspaceId={q.wsId}
                connectAvailability={providerAvailability(
                  configuration,
                  getPlatformMeta(c.platform)?.oauth ?? "",
                )}
                disabled={
                  !access.canManage ||
                  !q.wsId ||
                  delMut.isPending ||
                  disconnectMut.isPending ||
                  connectMut.isPending
                }
                onDelete={() => delMut.mutate(c.id)}
                onDisconnect={() => disconnectMut.mutate(c.id)}
                onConnect={(oauth) => requestAuthorization(oauth, c)}
              />
            ))}
            {q.data?.length === 0 && (
              <EmptyState
                variant="card"
                icon={Radio}
                title={t("channels.emptyTitle")}
                text={t("channels.emptyText")}
              />
            )}
          </section>
        )}
      </div>
    </PageTransition>
  );
}
