import { auth, defineMcp } from "@lovable.dev/mcp-js";
import whoami from "./tools/whoami";
import getMyProfile from "./tools/get-my-profile";
import listMyNotifications from "./tools/list-my-notifications";
import getMyProgress from "./tools/get-my-progress";
import getMyWeakSubjects from "./tools/get-my-weak-subjects";
import getMyRecentActivity from "./tools/get-my-recent-activity";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "provaz-mcp",
  title: "PROVAZ",
  version: "0.1.0",
  instructions:
    "Read-only tools for the signed-in PROVAZ student. Every query is scoped to the OAuth token identity and enforced by row-level access policies.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
    requiredScopes: ["openid"],
  }),
  tools: [whoami, getMyProfile, listMyNotifications, getMyProgress, getMyWeakSubjects, getMyRecentActivity],
});
