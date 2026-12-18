import { z } from "zod";
import type { Platform } from "@/lib/platforms";

/** Browser-safe configuration contract. No environment values or tokens belong here. */
export const OAUTH_PROVIDER_PLATFORMS = {
  instagram: "instagram",
  facebook: "facebook",
  google: "youtube",
  tiktok: "tiktok",
  linkedin: "linkedin",
  google_business: "google_business",
} as const satisfies Record<string, Platform>;

export const OAuthConfigurationProviderSchema = z.enum([
  "instagram",
  "facebook",
  "google",
  "tiktok",
  "linkedin",
  "google_business",
]);
export type OAuthConfigurationProvider = z.infer<typeof OAuthConfigurationProviderSchema>;

const EnvironmentNameSchema = z.enum([
  "APP_ORIGIN",
  "OAUTH_TOKEN_ENC_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "META_APP_ID",
  "META_APP_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  "TIKTOK_CLIENT_KEY",
  "TIKTOK_CLIENT_SECRET",
]);
export type OAuthEnvironmentName = z.infer<typeof EnvironmentNameSchema>;

export const OAuthProviderConfigurationSchema = z
  .object({
    provider: OAuthConfigurationProviderSchema,
    platform: z.enum(["instagram", "facebook", "youtube", "tiktok", "linkedin", "google_business"]),
    status: z.enum(["configured", "incomplete"]),
    missing: z.array(EnvironmentNameSchema),
    invalid: z.array(EnvironmentNameSchema),
    callbackUri: z.string().max(2048).nullable(),
  })
  .strict()
  .superRefine((value, context) => {
    const problems = [...value.missing, ...value.invalid];
    if (
      OAUTH_PROVIDER_PLATFORMS[value.provider] !== value.platform ||
      new Set(problems).size !== problems.length ||
      (value.status === "configured") !== (problems.length === 0 && value.callbackUri !== null)
    ) {
      context.addIssue({ code: "custom", message: "Inconsistent provider configuration" });
    }
    if (value.callbackUri !== null) {
      try {
        const url = new URL(value.callbackUri);
        if (
          !["https:", "http:"].includes(url.protocol) ||
          url.username ||
          url.password ||
          url.search ||
          url.hash ||
          url.pathname !== `/api/public/oauth/callback/${value.provider}`
        )
          throw new Error("invalid callback");
      } catch {
        context.addIssue({ code: "custom", message: "Invalid callback address" });
      }
    }
  });
export type OAuthProviderConfiguration = z.infer<typeof OAuthProviderConfigurationSchema>;

/** A response from another actor/workspace must never unlock the current screen. */
export const OAuthConfigurationSnapshotSchema = z
  .object({
    workspaceId: z.string().uuid(),
    actorId: z.string().uuid(),
    providers: z.array(OAuthProviderConfigurationSchema).length(6),
  })
  .strict()
  .refine(
    (value) => new Set(value.providers.map((item) => item.provider)).size === 6,
    "Expected exactly the six supported connection providers",
  );
export type OAuthConfigurationSnapshot = z.infer<typeof OAuthConfigurationSnapshotSchema>;
