import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getPersonalDigitalTwin, savePersonalDigitalTwin } from "@/lib/api/digital-twin.functions";
import {
  confirmTwinReceipt,
  confirmTwinSnapshot,
  twinEqual,
  type TwinReceipt,
} from "@/lib/digital-twin/contracts";
import { twinAccountRequest } from "../account-guard";
import { twinOperations } from "../operation-store";
import {
  parseTwinDraft,
  twinEditor,
  twinEditorMatches,
  twinOperationScope,
  twinQueryKey,
  twinViewKey,
  type TwinDraft,
  type TwinView,
} from "../presentation";

const initialView: TwinView = { editor: null, receipt: null };
/** Personal state by account AND workspace; disabled view query has no network or browser persistence. */
export function useDigitalTwin(userId: string, workspaceId: string) {
  const qc = useQueryClient(),
    get = useServerFn(getPersonalDigitalTwin),
    saveTwin = useServerFn(savePersonalDigitalTwin),
    inputScope = { accountId: userId, workspaceId },
    scope = twinOperationScope(userId, workspaceId);
  const forAccount = <T>(call: () => Promise<T>) =>
    twinAccountRequest(userId, () => supabase.auth.getSession(), call);
  const options = {
    queryKey: twinQueryKey(userId, workspaceId),
    queryFn: async () =>
      confirmTwinSnapshot(await forAccount(() => get({ data: inputScope })), inputScope, userId),
    staleTime: 0,
    retry: 1,
    refetchOnWindowFocus: false,
  };
  const query = useQuery(options),
    viewQuery = useQuery<TwinView>({
      queryKey: twinViewKey(userId, workspaceId),
      queryFn: async () => initialView,
      enabled: false,
      initialData: initialView,
      staleTime: Infinity,
      gcTime: 5 * 60 * 1000,
    });
  const view = viewQuery.data ?? initialView;
  const setView = (update: (current: TwinView) => TwinView) =>
    qc.setQueryData<TwinView>(twinViewKey(userId, workspaceId), (current) =>
      update(current ?? initialView),
    );
  const operation = useSyncExternalStore(
    (listener) => twinOperations.subscribe(scope, listener),
    () => twinOperations.snapshot(scope),
    twinOperations.serverSnapshot,
  );
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [saveAck, setSaveAck] = useState<string | null>(null),
    [reviewAck, setReviewAck] = useState<string | null>(null);
  const busy = operation.pending || operation.reading,
    readReady = query.data !== undefined && !query.isError && !query.isFetching,
    readToken = readReady && !busy ? `${query.dataUpdatedAt}:${query.errorUpdatedAt}` : null,
    acknowledged = readToken !== null && saveAck === readToken,
    reviewConfirmed = readToken !== null && reviewAck === readToken;
  const editor = view.editor,
    parsed = editor ? parseTwinDraft(editor) : null,
    matches = !!editor && twinEditorMatches(editor, query.data),
    needsSave = !!(parsed?.success && parsed.needsSave),
    canEdit = readReady && !busy && !operation.review && !editor,
    canReview = !!editor && !!parsed?.success && matches && readReady && !busy && !operation.review,
    canSave = canReview && editor?.step === "review" && acknowledged && needsSave;
  const resetAcks = () => {
    setSaveAck(null);
    setReviewAck(null);
  };
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: twinQueryKey(userId, workspaceId), refetchType: "none" });
  };
  const read = async (receipt?: TwinReceipt) => {
    try {
      const snapshot = await qc.fetchQuery(options);
      return mounted.current && (!receipt || twinEqual(snapshot.twin, receipt.twin));
    } catch {
      return false;
    }
  };
  const refresh = async () => {
    if (query.isFetching || !twinOperations.startRead(scope)) return;
    resetAcks();
    const fresh = await read();
    if (fresh) setView((current) => ({ ...current, receipt: null }));
    twinOperations.endRead(scope, fresh);
  };
  const beginEdit = () => {
    const current = twinOperations.snapshot(scope);
    if (!canEdit || current.pending || current.reading || current.review || !query.data) return;
    setView(() => ({ editor: twinEditor(query.data!.twin), receipt: null }));
    resetAcks();
  };
  const changeDraft = (draft: TwinDraft) => {
    const current = twinOperations.snapshot(scope);
    if (current.pending || current.reading || current.review) return;
    setView((previous) => ({
      ...previous,
      editor: previous.editor ? { ...previous.editor, draft, step: "edit" } : null,
    }));
    resetAcks();
  };
  const setStep = (step: "edit" | "review") => {
    const current = twinOperations.snapshot(scope);
    if (current.pending || current.reading || current.review || (step === "review" && !canReview))
      return;
    setView((previous) => ({
      ...previous,
      editor: previous.editor ? { ...previous.editor, step } : null,
    }));
    resetAcks();
  };
  const cancel = () => {
    const current = twinOperations.snapshot(scope);
    if (current.pending || current.reading || current.review) return;
    setView((previous) => ({ ...previous, editor: null }));
    resetAcks();
  };
  const loadLatest = () => {
    const current = twinOperations.snapshot(scope);
    if (
      !editor ||
      !readReady ||
      !query.data ||
      current.pending ||
      current.reading ||
      current.review
    )
      return;
    setView((previous) => ({ ...previous, editor: twinEditor(query.data!.twin) }));
    resetAcks();
  };
  const save = async () => {
    if (!canSave || !editor || !parsed?.success) return;
    const reference = crypto.randomUUID();
    if (!twinOperations.begin(scope, reference)) return;
    const input = {
      ...inputScope,
      changes: parsed.changes,
      expected: editor.expected,
      operationId: reference,
    };
    let receipt: TwinReceipt;
    try {
      receipt = confirmTwinReceipt(
        await forAccount(() => saveTwin({ data: input })),
        input,
        userId,
      );
    } catch {
      invalidate();
      twinOperations.finish(scope, reference, { kind: "unconfirmed", reference, readFailed: true });
      if (mounted.current) resetAcks();
      return;
    }
    // A confirmed write remains successful if read-back fails or this observer has unmounted.
    invalidate();
    setView((current) => ({ ...current, editor: null, receipt }));
    if (mounted.current) resetAcks();
    const fresh = mounted.current ? await read(receipt) : false;
    twinOperations.finish(scope, reference, {
      kind: receipt.mode === "unchanged" ? "unchanged" : "saved",
      reference,
      readFailed: !fresh,
    });
  };
  const resume = () => {
    if (!twinOperations.resume(scope, reviewConfirmed, readReady)) return;
    // Deliberate GET + human review abandons the old intent. No replay or silent rebase.
    setView((current) => ({ ...current, editor: null }));
    resetAcks();
  };
  return {
    query,
    view,
    editor,
    parsed,
    matches,
    operation,
    busy,
    readReady,
    needsSave,
    canEdit,
    canReview,
    canSave,
    acknowledged,
    reviewConfirmed,
    setAcknowledged: (value: boolean) => setSaveAck(value ? readToken : null),
    setReviewConfirmed: (value: boolean) => setReviewAck(value ? readToken : null),
    refresh,
    beginEdit,
    changeDraft,
    setStep,
    cancel,
    loadLatest,
    save,
    resume,
  };
}
