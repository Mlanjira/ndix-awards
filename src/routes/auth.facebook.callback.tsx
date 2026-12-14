import { createFileRoute } from "@tanstack/react-router";

// Step 2 of Facebook sign-in: Facebook sends people back here with a one-time
// `code`. We trade it for their profile, find or create their account, and send
// them on to /auth/callback with a one-time token. Server only.
export const Route = createFileRoute("/auth/facebook/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const facebook = await import("@/lib/server/facebook.server");
        const origin = facebook.appOrigin(request);
        const secure = origin.startsWith("https://");

        const redirect = (location: string) =>
          new Response(null, {
            status: 302,
            headers: {
              Location: location,
              "Set-Cookie": facebook.clearedStateCookie(secure),
              "Cache-Control": "no-store",
            },
          });
        const fail = (reason: string) => {
          // The reason goes to the server log only, never into the page.
          console.error(`[facebook-login] ${reason}`);
          return redirect(`${origin}/auth/failed`);
        };

        const config = facebook.facebookConfig();
        if (!config) return fail("FACEBOOK_APP_ID / FACEBOOK_APP_SECRET are not set.");

        const url = new URL(request.url);
        const denied = url.searchParams.get("error");
        if (denied) return fail(`Facebook sent the person back with: ${denied}`);

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const saved = facebook.readStateCookie(request.headers.get("cookie"));
        if (!code || !state || !saved || !facebook.statesMatch(state, saved.nonce)) {
          return fail("The sign-in did not start in this browser (state check failed).");
        }

        try {
          const { createAdminClient } = await import("@/lib/server/appwrite.server");
          const { tablesDB, users } = createAdminClient();
          const profile = await facebook.fetchFacebookProfile({
            ...config,
            code,
            redirectUri: facebook.redirectUriFor(origin),
          });
          const { userId, secret } = await facebook.signInFacebookProfile(profile, {
            users,
            db: tablesDB,
          });

          const next = new URL("/auth/callback", origin);
          next.searchParams.set("userId", userId);
          next.searchParams.set("secret", secret);
          next.searchParams.set("state", saved.clientState);
          return redirect(next.toString());
        } catch (err) {
          return fail(err instanceof Error ? err.message : "Unknown error.");
        }
      },
    },
  },
});
