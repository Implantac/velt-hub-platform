import { createElement, type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { createI18nInstance } from "@/lib/i18n";
import { TWIN_FIELDS } from "@/lib/digital-twin/contracts";
import { twin, snapshot, input, receipt, operationId } from "@/lib/digital-twin/__tests__/fixtures";
import { twinEditor } from "../presentation";
import { TwinValue } from "../components/TwinValue";
import { TwinProfile } from "../components/TwinProfile";
import { TwinReadState } from "../components/TwinReadState";
import { TwinEditor } from "../components/TwinEditor";
import { TwinFeedback } from "../components/TwinFeedback";

const editorProps: ComponentProps<typeof TwinEditor> = {
  editor: twinEditor(twin()),
  readReady: true,
  matches: true,
  busy: false,
  blocked: false,
  canReview: true,
  canSave: false,
  acknowledged: false,
  onAcknowledge: vi.fn(),
  onChange: vi.fn(),
  onStep: vi.fn(),
  onSave: vi.fn(),
  onCancel: vi.fn(),
  onLoadLatest: vi.fn(),
};
const feedbackProps: ComponentProps<typeof TwinFeedback> = {
  operation: { pending: false, reading: false, reference: null, feedback: null, review: null },
  receipt: null,
  readReady: true,
  confirmed: false,
  busy: false,
  onConfirm: vi.fn(),
  onRead: vi.fn(),
  onResume: vi.fn(),
};
const readProps: ComponentProps<typeof TwinReadState> = {
  data: undefined,
  isError: false,
  isFetching: true,
  busy: false,
  onRead: vi.fn(),
  children: createElement("p", null, "PRIVATE-PROFILE"),
};
const render = (language: "pt-BR" | "en-US", node: ReactNode) =>
  renderToStaticMarkup(
    createElement(I18nextProvider, { i18n: createI18nInstance(language) }, node),
  );
const disabledButton = (html: string, label: string) =>
  [...html.matchAll(/<button\b[^>]*>[^<]*<\/button>/g)].some(
    (match) => match[0].includes(`>${label}</button>`) && /\sdisabled(?:=|\s|>)/.test(match[0]),
  );

describe.each(["pt-BR", "en-US"] as const)(
  "Digital Twin accessible honest presentation %s",
  (language) => {
    const t = createI18nInstance(language).t;
    it("initial loading does not expose private children or a fabricated empty profile", () => {
      const html = render(language, createElement(TwinReadState, readProps));
      expect(html).toContain('role="status"');
      expect(html).toContain(t("digitalTwinNative.loading"));
      expect(html).not.toContain("PRIVATE-PROFILE");
      expect(html).not.toContain(t("digitalTwinNative.empty"));
    });
    it("initial failure offers read retry without empty state, a second h1 or editable private children", () => {
      const html = render(
        language,
        createElement(TwinReadState, { ...readProps, isError: true, isFetching: false }),
      );
      expect(html).toContain('role="alert"');
      expect(html).toContain("<h3");
      expect(html).not.toContain("<h1");
      expect(html).toContain(t("digitalTwinNative.refresh"));
      expect(html).not.toContain("PRIVATE-PROFILE");
    });
    it("stale cached data and read-in-progress warning remain independent", () => {
      const html = render(
        language,
        createElement(TwinReadState, { ...readProps, data: snapshot(), isError: true }),
      );
      expect(html).toContain("PRIVATE-PROFILE");
      expect(html).toContain(t("digitalTwinNative.stale"));
      expect(html).toContain(t("digitalTwinNative.reading"));
      expect(disabledButton(html, t("digitalTwinNative.refresh"))).toBe(true);
    });
    it("confirmed absence has no invented daily-hours value or technical version", () => {
      const html = render(
        language,
        createElement(TwinProfile, {
          snapshot: snapshot({ twin: null }),
          canEdit: true,
          onEdit: vi.fn(),
        }),
      );
      expect(html).toContain(t("digitalTwinNative.empty"));
      expect(html).toContain(t("digitalTwinNative.start"));
      expect(html).not.toContain(t("digitalTwinNative.version", { version: 1 }));
      expect(html).not.toContain("<input");
    });
    it("a saved profile displays all nine field labels, version and Sao Paulo timestamps", () => {
      const html = render(
        language,
        createElement(TwinProfile, { snapshot: snapshot(), canEdit: true, onEdit: vi.fn() }),
      );
      for (const field of TWIN_FIELDS)
        expect(html).toContain(t(`digitalTwinNative.fields.${field}`));
      expect(html).toContain(t("digitalTwinNative.version", { version: 3 }));
      expect(html).toContain(language === "pt-BR" ? "20:30" : "8:30");
      expect(html).toContain('type="button"');
    });
    it.each([null, [] as string[], "", 0])(
      "keeps unknown, no items, original empty text and zero distinct: %j",
      (value) => {
        const html = render(language, createElement(TwinValue, { value }));
        const expected =
          value === null
            ? t("digitalTwinNative.notProvided")
            : Array.isArray(value)
              ? t("digitalTwinNative.emptyList")
              : value === ""
                ? t("digitalTwinNative.originalEmpty")
                : "0";
        expect(html).toContain(expected);
      },
    );
    it("original strings/technical JSON are escaped text, never markup or executable links", () => {
      const row = twin({
        work_style: "<img src=x onerror=not-code>",
        strengths: ["one,two", "one,two", "line\nbreak"],
        inferred: { text: "<script>not-code</script>", url: "javascript:not-code" },
        observations: ["<svg onload=not-code>"],
      });
      const html = render(
        language,
        createElement(TwinProfile, {
          snapshot: snapshot({ twin: row }),
          canEdit: false,
          onEdit: vi.fn(),
        }),
      );
      expect(html).toContain("&lt;img");
      expect(html).toContain("&lt;script&gt;");
      expect(html).toContain("&lt;svg");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("<svg");
      expect(html).not.toContain('href="javascript:');
      expect(html.match(/one,two/g)).toHaveLength(2);
      expect(html).toContain("line\nbreak");
      expect(disabledButton(html, t("digitalTwinNative.edit"))).toBe(true);
      expect(html).toContain(t("digitalTwinNative.technicalHint"));
    });
    it("editor has only an explicit review action, no save on change/blur or invented numeric default", () => {
      const html = render(
        language,
        createElement(TwinEditor, { ...editorProps, editor: twinEditor(null) }),
      );
      expect(html).toContain('data-twin-step="edit"');
      expect(html).toContain('inputMode="decimal"');
      expect(html).toContain("aria-describedby=");
      expect(html).toContain("<fieldset");
      expect(html).toContain("<legend");
      expect(html).toContain(t("digitalTwinNative.review"));
      expect(html).not.toContain(t("digitalTwinNative.save"));
      expect(html).not.toContain('value="2"');
    });
    it("preserves a full old prefill independently of work_style and allows an unrelated edit without truncation", () => {
      const row = twin({ work_style: null, audience_type: "LongOriginal".repeat(40) }),
        editor = twinEditor(row);
      editor.draft.best_channel = "email";
      const html = render(language, createElement(TwinEditor, { ...editorProps, editor }));
      expect(html).toContain(row.audience_type!);
      expect(html).toContain('value="1.234567"');
      expect(html).toContain("texto, com vírgula");
      expect(html).toContain("linha\nnova");
      expect(disabledButton(html, t("digitalTwinNative.review"))).toBe(false);
    });
    it("lists are individual labeled inputs, not comma-split text; every add/remove action is non-submit", () => {
      const html = render(language, createElement(TwinEditor, editorProps));
      expect(html).toContain(
        t("digitalTwinNative.itemLabel", {
          field: t("digitalTwinNative.fields.preferred_formats"),
          index: 1,
        }),
      );
      expect(html).toContain(
        t("digitalTwinNative.declareEmpty", {
          field: t("digitalTwinNative.fields.avoided_formats"),
        }),
      );
      const buttons = [...html.matchAll(/<button\b[^>]*>[^<]*<\/button>/g)].map(
        (match) => match[0],
      );
      expect(buttons.filter((button) => button.includes('type="submit"'))).toHaveLength(1);
    });
    it("review separates before/after, preserves unknown versus zero and starts with unchecked explicit consent", () => {
      const editor = twinEditor(twin());
      editor.draft.daily_hours = "0";
      editor.step = "review";
      const html = render(language, createElement(TwinEditor, { ...editorProps, editor }));
      expect(html).toContain('data-twin-step="review"');
      expect(html).toContain(t("digitalTwinNative.before"));
      expect(html).toContain(t("digitalTwinNative.after"));
      expect(html).toContain(t("digitalTwinNative.preservedHint"));
      expect(html).toContain('type="checkbox"');
      expect(html).not.toContain('checked=""');
      expect(disabledButton(html, t("digitalTwinNative.save"))).toBe(true);
    });
    it("a no-change review does not invite a version/date rewrite", () => {
      const editor = { ...twinEditor(twin()), step: "review" as const },
        html = render(language, createElement(TwinEditor, { ...editorProps, editor }));
      expect(html).toContain(t("digitalTwinNative.noChange"));
      expect(disabledButton(html, t("digitalTwinNative.save"))).toBe(true);
    });
    it("a new empty profile cannot be saved through a default state", () => {
      const editor = { ...twinEditor(null), step: "review" as const },
        html = render(language, createElement(TwinEditor, { ...editorProps, editor }));
      expect(html).toContain(t("digitalTwinNative.noNewData"));
      expect(html).toContain(t("digitalTwinNative.newDefaultsHint"));
      expect(disabledButton(html, t("digitalTwinNative.save"))).toBe(true);
    });
    it("a changed base requires explicit discard/load instead of silent rebase", () => {
      const html = render(
        language,
        createElement(TwinEditor, { ...editorProps, matches: false, canReview: false }),
      );
      expect(html).toContain(t("digitalTwinNative.baseChanged"));
      expect(html).toContain(t("digitalTwinNative.loadLatest"));
      expect(disabledButton(html, t("digitalTwinNative.review"))).toBe(true);
    });
    it("an invalid changed field is labeled without dropping the original draft", () => {
      const editor = twinEditor(twin());
      editor.draft.daily_hours = "25";
      const html = render(
        language,
        createElement(TwinEditor, { ...editorProps, editor, canReview: false }),
      );
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('value="25"');
      expect(html).toContain(t("digitalTwinNative.invalidDraft"));
    });
    it.each(["busy", "blocked"] as const)(
      "disables editing/discard during %s without removing the draft",
      (property) => {
        const html = render(
          language,
          createElement(TwinEditor, { ...editorProps, [property]: true }),
        );
        expect(html).toContain('value="1.234567"');
        expect(disabledButton(html, t("digitalTwinNative.discard"))).toBe(true);
      },
    );
    it("pending feedback is status only, never success or retry", () => {
      const html = render(
        language,
        createElement(TwinFeedback, {
          ...feedbackProps,
          operation: { ...feedbackProps.operation, pending: true },
        }),
      );
      expect(html).toContain(t("digitalTwinNative.savingHint"));
      expect(html).not.toContain("<button");
    });
    it("confirmed receipt stays primary success with a separate failed reread warning", () => {
      const html = render(
        language,
        createElement(TwinFeedback, {
          ...feedbackProps,
          receipt: receipt(input()),
          operation: {
            ...feedbackProps.operation,
            feedback: { kind: "saved", reference: operationId, readFailed: true },
          },
        }),
      );
      expect(html).toContain(t("digitalTwinNative.feedback.saved"));
      expect(html).toContain(t("digitalTwinNative.savedReadWarning"));
      expect(html).toContain(operationId);
      expect(html).not.toContain(t("digitalTwinNative.feedback.unconfirmed"));
    });
    it("uncertainty requires a deliberate valid read plus renewed human review, never a resend action", () => {
      const html = render(
        language,
        createElement(TwinFeedback, {
          ...feedbackProps,
          operation: {
            ...feedbackProps.operation,
            feedback: { kind: "unconfirmed", reference: operationId, readFailed: true },
            review: { refreshed: false },
          },
        }),
      );
      expect(html).toContain('role="alert"');
      expect(html).toContain(t("digitalTwinNative.uncertainHint"));
      expect(html).toContain(t("digitalTwinNative.recoveryConsent"));
      expect(disabledButton(html, t("digitalTwinNative.resume"))).toBe(true);
      expect(html).not.toContain(t("digitalTwinNative.save"));
    });
  },
);
