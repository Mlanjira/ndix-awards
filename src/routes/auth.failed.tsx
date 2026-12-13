import { createFileRoute, redirect } from "@tanstack/react-router";

// Appwrite sends people here when Facebook sign-in fails or is cancelled. A
// dedicated address means we never have to guess what Appwrite appended to it.
export const Route = createFileRoute("/auth/failed")({
  beforeLoad: () => {
    throw redirect({ to: "/login", search: { auth: "failed" }, replace: true });
  },
});
