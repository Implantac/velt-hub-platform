#!/usr/bin/env node
/** Creates a disposable Auth user only in an isolated local Supabase stack. */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const githubEnv = process.env.GITHUB_ENV;
if (!url || !serviceKey || !githubEnv) {
  console.error("Local E2E seeding requires the ephemeral Supabase URL/key and GITHUB_ENV.");
  process.exit(2);
}

const id = randomUUID();
const workspaceId = randomUUID();
const email = `velt-ci-${id}@example.invalid`;
const password = `CI-${randomUUID()}-aA9!`;
const slug = `ci-${id.replaceAll("-", "").slice(0, 20)}`;
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
let userCreated = false;
let workspaceAttempted = false;

async function cleanup() {
  const failures = [];
  let workspaceRemoved = !workspaceAttempted;

  if (workspaceAttempted) {
    // Clear the profile pointer first, then remove the owned workspace. The
    // owner_id FK is ON DELETE RESTRICT, so deleting Auth first can strand it.
    try {
      const { error: profileError } = await admin
        .from("profiles")
        .update({ default_workspace_id: null, onboarding_completed: false })
        .eq("id", id)
        .eq("default_workspace_id", workspaceId);
      if (profileError) failures.push(`profile reset: ${profileError.message}`);
    } catch (error) {
      failures.push(`profile reset: ${error instanceof Error ? error.message : "request failed"}`);
    }

    try {
      const { error: workspaceError } = await admin
        .from("workspaces")
        .delete()
        .eq("id", workspaceId);
      if (workspaceError) {
        failures.push(`workspace delete: ${workspaceError.message}`);
      } else {
        workspaceRemoved = true;
      }
    } catch (error) {
      failures.push(
        `workspace delete: ${error instanceof Error ? error.message : "request failed"}`,
      );
    }
  }

  if (userCreated && workspaceRemoved) {
    try {
      const { error: userError } = await admin.auth.admin.deleteUser(id);
      if (userError) failures.push(`Auth user delete: ${userError.message}`);
    } catch (error) {
      failures.push(
        `Auth user delete: ${error instanceof Error ? error.message : "request failed"}`,
      );
    }
  } else if (userCreated && !workspaceRemoved) {
    failures.push("Auth user retained because its owned workspace could not be deleted safely.");
  }
  return failures;
}

try {
  const { error: userError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "VELT CI" },
  });
  if (userError) throw new Error(`Could not create isolated local E2E user: ${userError.message}`);
  userCreated = true;

  // Use a known UUID so cleanup can find the row even if the insert commits but
  // its response is lost or the returning/select step fails.
  workspaceAttempted = true;
  const workspaceResult = await admin
    .from("workspaces")
    .insert({
      id: workspaceId,
      slug,
      name: "VELT CI workspace",
      owner_id: id,
    })
    .select("id")
    .single();
  if (workspaceResult.error || !workspaceResult.data) {
    throw new Error("Could not create a disposable workspace in the isolated local database.");
  }

  const profileResult = await admin
    .from("profiles")
    .update({ default_workspace_id: workspaceId, onboarding_completed: true })
    .eq("id", id);
  if (profileResult.error) {
    throw new Error("Could not prepare the disposable profile in the isolated local database.");
  }

  appendFileSync(githubEnv, `VELT_QA_EMAIL=${email}\nVELT_QA_PASSWORD=${password}\n`);
  console.log("Created one disposable confirmed user and workspace in the local Supabase stack.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Local E2E seeding failed.");
  const cleanupFailures = await cleanup();
  if (cleanupFailures.length > 0) {
    console.error(`Cleanup incomplete: ${cleanupFailures.join("; ")}`);
  }
  process.exitCode = 1;
}
