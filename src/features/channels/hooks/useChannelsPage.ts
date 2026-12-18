import { useWorkspaceAccess } from "@/lib/workspace/use-workspace-access";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { PlatformId } from "@/components/app/platform-meta";
import { createChannel, deleteChannel, listChannels } from "@/lib/api/channels.functions";
import {
  disconnectChannel,
  getOAuthConfiguration,
  startOAuthConnect,
} from "@/lib/api/oauth.functions";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/lib/query/use-workspace-query";
import type { Channel } from "@/lib/api/_types";
import {
  allowedAuthorizationRedirect,
  canAuthorizeIntent,
  configurationView,
  createAuthorizationIntent,
  oauthReturnNotice,
  type AuthorizationIntent,
  type ConfigurationView,
} from "../domain/connection-readiness";

export function useChannelsPage() {
  const { t } = useTranslation();
  const access = useWorkspaceAccess();
  const qc = useQueryClient();
  const list = useServerFn(listChannels);
  const create = useServerFn(createChannel);
  const remove = useServerFn(deleteChannel);
  const connect = useServerFn(startOAuthConnect);
  const disconnect = useServerFn(disconnectChannel);
  const inspectConfiguration = useServerFn(getOAuthConfiguration);

  const q = useWorkspaceQuery<Channel[]>(
    (wsId) => ["channels", wsId],
    ({ workspaceId }) => list({ data: { workspaceId } }),
  );
  const configurationQuery = useQuery({
    queryKey: ["oauth-configuration", access.userId, q.wsId],
    queryFn: () => inspectConfiguration({ data: { workspaceId: q.wsId! } }),
    enabled: !!q.wsId && !!access.userId && access.canManage && !access.authLoading,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const configuration = configurationView({
    canManage: access.canManage && !access.authLoading,
    actorId: access.userId,
    workspaceId: q.wsId,
    pending: configurationQuery.isPending,
    fetching: configurationQuery.isFetching,
    error: configurationQuery.isError,
    data: configurationQuery.data,
  });
  const invalidateKey = q.wsId ? ["channels", q.wsId] : ["channels"];
  const relatedKeys = [
    invalidateKey,
    ...["scheduler-options", "scheduler", "analytics", "metrics-readiness"].map((key) =>
      q.wsId ? [key, q.wsId] : [key],
    ),
  ];

  useEffect(() => {
    const url = new URL(window.location.href);
    const notice = oauthReturnNotice(url.search);
    if (!notice) return;
    if (notice.kind === "error") toast.error(t(`channels.oauthErrors.${notice.error}`));
    else toast.info(t("channels.oauthReturnNotice"));
    // A query parameter never marks a row connected, creates credentials or proves persistence.
    url.searchParams.delete("oauth_connected");
    url.searchParams.delete("oauth_error");
    window.history.replaceState({}, "", url.toString());
    void qc.invalidateQueries({ queryKey: invalidateKey });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, q.wsId]);

  const [platform, setPlatform] = useState<PlatformId>("instagram");
  const [handle, setHandle] = useState("");
  const [authorizationIntent, setAuthorizationIntent] = useState<AuthorizationIntent | null>(null);
  const inFlight = useRef(false);
  const authorizationTrigger = useRef<HTMLElement | null>(null);
  const active = useRef<{
    actorId: string | null;
    workspaceId: string | null;
    canManage: boolean;
    configuration: ConfigurationView;
  } | null>(null);
  useEffect(() => {
    active.current = {
      actorId: access.userId,
      workspaceId: q.wsId ?? null,
      canManage: access.canManage && !access.authLoading,
      configuration,
    };
    return () => {
      active.current = null;
    };
  }, [access.userId, access.canManage, access.authLoading, q.wsId, configuration]);
  useEffect(() => {
    setAuthorizationIntent(null);
  }, [access.userId, q.wsId]);

  const createMut = useWorkspaceMutation(
    () => create({ data: { workspaceId: q.wsId!, platform, handle: handle.trim() } }),
    {
      invalidate: relatedKeys,
      successMessage: t("channels.registered"),
      onSuccess: () => setHandle(""),
    },
  );

  const delMut = useWorkspaceMutation(
    (id: string) => remove({ data: { id, workspaceId: q.wsId! } }),
    { invalidate: relatedKeys },
  );

  const disconnectMut = useWorkspaceMutation(
    (channelId: string) => disconnect({ data: { channelId } }),
    { invalidate: relatedKeys, successMessage: t("channels.disconnectedNotice") },
  );

  const connectMut = useMutation({
    retry: false,
    mutationFn: async (intent: AuthorizationIntent) => {
      const current = active.current;
      if (
        !current ||
        !canAuthorizeIntent(
          intent,
          current.configuration,
          current.actorId,
          current.workspaceId,
          current.canManage,
        )
      )
        throw new Error("Authorization context changed");
      const response = await connect({
        data: {
          workspaceId: intent.workspaceId,
          provider: intent.provider,
          ...(intent.channelId ? { channelId: intent.channelId } : {}),
        },
      });
      if (!allowedAuthorizationRedirect(intent.provider, response?.url))
        throw new Error("Unconfirmed authorization redirect");
      return { url: response.url, intent };
    },
    onSuccess: ({ url, intent }) => {
      const current = active.current;
      if (
        !current ||
        !canAuthorizeIntent(
          intent,
          current.configuration,
          current.actorId,
          current.workspaceId,
          current.canManage,
        )
      ) {
        if (current) toast.error(t("channels.authorization.blocked"));
        return;
      }
      window.location.assign(url);
    },
    onError: () => {
      if (active.current) toast.error(t("channels.authorization.startFailed"));
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const requestAuthorization = (provider: string, channel?: Channel) => {
    if (inFlight.current || connectMut.isPending) return;
    const intent = createAuthorizationIntent(access.userId, q.wsId ?? null, provider, channel);
    if (
      !canAuthorizeIntent(intent, configuration, access.userId, q.wsId ?? null, access.canManage)
    ) {
      toast.error(t("channels.authorization.blocked"));
      return;
    }
    authorizationTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAuthorizationIntent(intent);
  };
  const authorizationAllowed = canAuthorizeIntent(
    authorizationIntent,
    configuration,
    access.userId,
    q.wsId ?? null,
    access.canManage,
  );
  const confirmAuthorization = () => {
    if (!authorizationAllowed || !authorizationIntent || inFlight.current || connectMut.isPending)
      return;
    // Synchronous latch also blocks double clicks before React renders the pending state.
    inFlight.current = true;
    connectMut.mutate(authorizationIntent);
  };
  const cancelAuthorization = () => {
    if (!inFlight.current && !connectMut.isPending) setAuthorizationIntent(null);
  };

  return {
    access,
    q,
    configuration,
    refreshConfiguration: () => {
      if (access.canManage && !connectMut.isPending) void configurationQuery.refetch();
    },
    authorizationIntent:
      authorizationIntent?.actorId === access.userId && authorizationIntent.workspaceId === q.wsId
        ? authorizationIntent
        : null,
    authorizationAllowed,
    requestAuthorization,
    confirmAuthorization,
    cancelAuthorization,
    restoreAuthorizationFocus: () => {
      if (authorizationTrigger.current?.isConnected) authorizationTrigger.current.focus();
    },
    platform,
    setPlatform,
    handle,
    setHandle,
    createMut,
    delMut,
    disconnectMut,
    connectMut,
  };
}
