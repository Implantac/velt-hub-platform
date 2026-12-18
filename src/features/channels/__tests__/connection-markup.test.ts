import { createElement, type PropsWithChildren, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
vi.mock("../components/BusinessLocationPicker", () => ({ BusinessLocationPicker: () => null }));
// Static copy checks only. The real portal/focus trap/checkbox/actions are exercised in browser QA.
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: PropsWithChildren) => createElement("div", null, children),
  DialogContent: ({ children }: PropsWithChildren) =>
    createElement("div", { role: "dialog" }, children),
  DialogHeader: ({ children }: PropsWithChildren) => createElement("div", null, children),
  DialogTitle: ({ children }: PropsWithChildren) => createElement("h2", null, children),
  DialogDescription: ({ children }: PropsWithChildren) => createElement("p", null, children),
}));
import { createI18nInstance, type LanguageCode } from "@/lib/i18n";
import { ChannelCard } from "../components/ChannelCard";
import { ChannelAuthorizationDialog } from "../components/ChannelAuthorizationDialog";
import { ConnectPlatformGrid } from "../components/ConnectPlatformGrid";
import { ManualRegisterForm } from "../components/ManualRegisterForm";
import { OAuthConfigurationPanel } from "../components/OAuthConfigurationPanel";
import {
  createAuthorizationIntent,
  type ConfigurationView,
  type ConnectionAvailability,
} from "../domain/connection-readiness";
import { actorId, workspaceId, channel, snapshot } from "./configuration-fixtures";

const noop = () => {};
function render(node: ReactNode, language: LanguageCode = "pt-BR") {
  return renderToStaticMarkup(
    createElement(I18nextProvider, { i18n: createI18nInstance(language) }, node),
  );
}
function grid(view: ConfigurationView, disabled = false, language: LanguageCode = "pt-BR") {
  return render(
    createElement(ConnectPlatformGrid, { configuration: view, disabled, onConnect: noop }),
    language,
  );
}
function panel(view: ConfigurationView, language: LanguageCode = "pt-BR") {
  return render(
    createElement(OAuthConfigurationPanel, { view, busy: false, onRefresh: noop }),
    language,
  );
}
function card(availability: ConnectionAvailability, patch: Partial<typeof channel> = {}) {
  return render(
    createElement(ChannelCard, {
      channel: { ...channel, ...patch },
      workspaceId,
      disabled: false,
      connectAvailability: availability,
      onConnect: noop,
      onDisconnect: noop,
      onDelete: noop,
    }),
  );
}

describe("honest configuration controls and non-secret diagnostic presentation", () => {
  it.each(["restricted", "checking", "unavailable"] as const)(
    "%s never enables a connection action",
    (state) => {
      const html = grid({ state });
      expect(html.match(/<button/g)).toHaveLength(6);
      expect(html.match(/disabled=""/g)).toHaveLength(6);
      expect(html).not.toContain('"connected"');
      expect(html).not.toContain("GOOGLE_CLIENT_SECRET");
    },
  );
  it("only disables the incomplete provider, not other configured platforms", () => {
    const html = grid({ state: "checked", snapshot: snapshot("google") });
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    expect(html).toContain("Configuração necessária");
    expect(html).not.toContain("Conectado");
  });
  it("all controls stay disabled for a restricted/busy manager even with complete diagnostic data", () => {
    expect(
      grid({ state: "checked", snapshot: snapshot() }, true).match(/disabled=""/g),
    ).toHaveLength(6);
  });
  it("a permitted and fully configured grid does not itself claim the channels are connected", () => {
    const html = grid({ state: "checked", snapshot: snapshot() });
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain("Conectado");
    expect(html).toContain("YouTube");
  });
  it("does not render diagnostics for a non-manager", () => {
    expect(panel({ state: "restricted" })).toBe("");
  });
  it.each(["pt-BR", "en-US"] as const)(
    "explains configuration versus authorization in %s",
    (language) => {
      const html = panel({ state: "checked", snapshot: snapshot("google") }, language);
      expect(html).toContain("GOOGLE_CLIENT_SECRET");
      expect(html).toContain("https://velt.example.invalid/api/public/oauth/callback/google");
      expect(html).not.toContain("/callback/youtube");
      expect(html).not.toContain("channels.configuration.");
      expect(html).toContain(language === "pt-BR" ? "Isso não significa" : "does not mean");
      expect(html).toContain(language === "pt-BR" ? "URLs públicas" : "public URLs");
    },
  );
  it("a checking panel has accessible busy/status text and cannot reissue the check", () => {
    const html = panel({ state: "checking" });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
    expect(html).toContain('disabled=""');
    expect(html).not.toContain("GOOGLE_CLIENT_SECRET");
  });
  it("a failed check has a recovery action but not a successful setup summary", () => {
    const html = panel({ state: "unavailable" });
    expect(html).toContain("Não foi possível verificar");
    expect(html).toContain("Reverificar configuração");
    expect(html).not.toContain("Configuração detectada em");
  });
});

describe("identity and per-card connection honesty", () => {
  it("a manual record remains disconnected and states that a name gives no publishing access", () => {
    const html = card("configured");
    expect(html).toContain("Desconectado");
    expect(html).toContain("não autoriza métricas ou publicações");
    expect(html).not.toContain("bg-success/20");
    expect(html).not.toContain("Reconectar a mesma conta");
  });
  it("a connected badge without an external identity is not rendered as authorized", () => {
    const html = card("configured", { status: "connected" });
    expect(html).toContain("Identidade não confirmada");
    expect(html).not.toContain(">Conectado<");
    expect(html).not.toContain("bg-success/20");
    expect(html).toContain("Desconectar");
  });
  it.each([null, "", " \n "])(
    "empty identity %j never becomes a valid connected badge",
    (external_id) => {
      expect(card("configured", { status: "connected", external_id })).not.toContain(
        "bg-success/20",
      );
    },
  );
  it("shows the actual external ID for an established connected identity", () => {
    const html = card("configured", { status: "connected", external_id: "UC_QA_ID" });
    expect(html).toContain("bg-success/20");
    expect(html).toContain("Identidade da conta no provedor");
    expect(html).toContain("UC_QA_ID");
    expect(html).not.toContain("Sem identidade do provedor");
  });
  it.each(["restricted", "checking", "unavailable", "incomplete"] as const)(
    "%s blocks Connect but not Delete",
    (availability) => {
      const html = card(availability);
      expect(html.match(/disabled=""/g)).toHaveLength(1);
      expect(html).toContain("Excluir canal YouTube");
    },
  );
  it("missing provider setup does not prevent disconnecting an existing expired identity", () => {
    const html = card("incomplete", { status: "expired", external_id: "UC_QA_ID" });
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    expect(html).toContain("Reconectar a mesma conta");
    expect(html).toContain("Desconectar");
  });
});

describe("authorization review is not a simulated connection", () => {
  it.each(["pt-BR", "en-US"] as const)(
    "discloses both YouTube scopes and manual-record uncertainty in %s",
    (language) => {
      const intent = createAuthorizationIntent(actorId, workspaceId, "google", channel)!;
      const html = render(
        createElement(ChannelAuthorizationDialog, {
          intent,
          pending: false,
          blocked: false,
          onCancel: noop,
          onConfirm: noop,
        }),
        language,
      );
      expect(html).toContain("youtube.readonly");
      expect(html).toContain("youtube.upload");
      expect(html).toContain(
        language === "pt-BR"
          ? "Não é um consentimento de somente leitura"
          : "not read-only consent",
      );
      expect(html).toContain(language === "pt-BR" ? "registro separado" : "separate record");
      expect(html).toContain(
        language === "pt-BR" ? "agendamentos existentes" : "existing scheduled posts",
      );
      expect(html).toMatch(/type="submit"[^>]*disabled=""/);
      expect(html).not.toContain('type="password"');
      expect(html).not.toContain("https://accounts.google.com");
    },
  );
  it("a reconnect review displays the exact pinned external ID, not the manual warning", () => {
    const intent = createAuthorizationIntent(actorId, workspaceId, "google", {
      ...channel,
      external_id: "UC_QA_PINNED",
    })!;
    const html = render(
      createElement(ChannelAuthorizationDialog, {
        intent,
        pending: false,
        blocked: false,
        onCancel: noop,
        onConfirm: noop,
      }),
    );
    expect(html).toContain("UC_QA_PINNED");
    expect(html).toContain("restrita à identidade já vinculada");
    expect(html).not.toContain("pode gerar um registro separado");
  });
  it("revoked readiness blocks both acknowledgment and continuation in an open review", () => {
    const intent = createAuthorizationIntent(actorId, workspaceId, "google")!;
    const html = render(
      createElement(ChannelAuthorizationDialog, {
        intent,
        pending: false,
        blocked: true,
        onCancel: noop,
        onConfirm: noop,
      }),
    );
    expect(html).toContain("configuração ou o acesso mudou");
    expect(html).toMatch(/type="checkbox"[^>]*disabled=""/);
    expect(html).toMatch(/type="submit"[^>]*disabled=""/);
  });
  it("other providers use their own permission review, without claiming YouTube scopes", () => {
    const intent = createAuthorizationIntent(actorId, workspaceId, "linkedin")!;
    const html = render(
      createElement(ChannelAuthorizationDialog, {
        intent,
        pending: false,
        blocked: false,
        onCancel: noop,
        onConfirm: noop,
      }),
    );
    expect(html).toContain("LinkedIn");
    expect(html).not.toContain("youtube.upload");
  });
});

describe("manual registration matches the existing server contract", () => {
  it.each(["pt-BR", "en-US"] as const)(
    "does not offer the unsupported manual Google Business flow in %s",
    (language) => {
      const html = render(
        createElement(ManualRegisterForm, {
          platform: "youtube",
          setPlatform: noop,
          handle: "@QA",
          setHandle: noop,
          onSubmit: noop,
          isPending: false,
        }),
        language,
      );
      expect(html.match(/<option /g)).toHaveLength(5);
      expect(html).not.toContain('<option value="google_business"');
      expect(html).toContain("Google Business");
      expect(html).toContain(
        language === "pt-BR" ? "não o cadastro manual" : "not manual registration",
      );
    },
  );
  it("cannot submit an unsupported programmatic manual platform", () => {
    const html = render(
      createElement(ManualRegisterForm, {
        platform: "google_business",
        setPlatform: noop,
        handle: "QA",
        setHandle: noop,
        onSubmit: noop,
        isPending: false,
      }),
    );
    expect(html).toMatch(/type="submit"[^>]*disabled=""/);
  });
});
