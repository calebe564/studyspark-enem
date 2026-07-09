import { auth, defineMcp } from "@lovable.dev/mcp-js";
import whoami from "./tools/whoami";
import getMyProfile from "./tools/get-my-profile";
import listMyNotifications from "./tools/list-my-notifications";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "provaz-mcp",
  title: "PROVAZ",
  version: "0.1.0",
  instructions:
    "Tools for PROVAZ (ENEM study platform). Use `whoami` to verify connectivity, `get_my_profile` to read the signed-in student's profile, and `list_my_notifications` to fetch recent notifications.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [whoami, getMyProfile, listMyNotifications],
});
