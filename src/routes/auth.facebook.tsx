import { createFileRoute } from "@tanstack/react-router";

// Step 1 of Facebook sign-in: the login page sends the browser here and we hand
// it straight on to Facebook. Server only — there is no page to render.
export const Route = createFileRoute("/auth/facebook")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const facebook = await import("@/lib/server/facebook.server");

        const config = facebook.facebookConfig();
        if (!config) {
          console.error("[facebook-login] FACEBOOK_APP_ID / FACEBOOK_APP_SECRET are not set.");
          return new Response(
            "Facebook sign-in isn't set up on the server yet (FACEBOOK_APP_ID / FACEBOOK_APP_SECRET). See SETUP.md.",
            { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } },
          );
        }

        const origin = facebook.appOrigin(request);
        const clientState = new URL(request.url).searchParams.get("c");
        if (!facebook.isClientState(clientState)) {
          return Response.redirect(`${origin}/auth/failed`, 302);
        }

        const nonce = facebook.newNonce();
        const secure = origin.startsWith("https://");
        return new Response(null, {
          status: 302,
          headers: {
            Location: facebook.buildLoginUrl({
              appId: config.appId,
              redirectUri: facebook.redirectUriFor(origin),
              state: nonce,
              version: config.version,
            }),
            "Set-Cookie": facebook.stateCookie(nonce, clientState, secure),
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
