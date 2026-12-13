# Ndirande Awards setup guide

Get Ndirande Awards running on your machine with **Appwrite** (database + sign-in) and **Facebook
login**. Takes about 30–40 minutes the first time, most of it clicking through Facebook's
developer pages.

**Do the steps in order, top to bottom.** Every step only needs things you finished in an earlier
step. Tick each checkpoint before moving on.

> Appwrite's and Facebook's dashboards get redesigned now and then. If a menu name below is
> slightly different on your screen, look for the same word nearby — the settings themselves
> don't change.

---

## The big picture (read once, 1 minute)

Facebook and Appwrite need to know about each other, and each one hands the other something:

```
 Appwrite  ──(redirect URI)──▶  Facebook app   (so Facebook knows where to send people back to)
 Facebook app ──(App ID + Secret)──▶ Appwrite  (so Appwrite is allowed to ask Facebook who someone is)
```

That is why the steps below go back and forth between the two sites in a fixed order.

| You will end up with                              | Comes from  |
| ------------------------------------------------- | ----------- |
| Node.js, the project's packages, the Appwrite CLI | Step 1      |
| An Appwrite project, its Project ID and endpoint  | Step 2      |
| A Web platform so your site may talk to Appwrite  | Step 3      |
| The redirect URI that Facebook needs              | Step 4      |
| A Facebook app with Facebook Login                | Steps 5–7   |
| Facebook login switched on in Appwrite            | Step 8      |
| An API key (`rows.read`, `rows.write`)            | Step 9      |
| A filled-in `.env` and `appwrite.config.json`     | Step 10     |
| The database tables                               | Step 11     |
| The site running, you signed in, you as admin     | Steps 12–15 |
| The ballot filled in and a voting deadline        | Step 16     |
| The site live for everyone                        | Steps 17–20 |

---

## Step 1 — Install the tools

1. Install **Node.js 20 or newer** from [nodejs.org](https://nodejs.org) (the LTS button).
   Check it worked: `node -v` prints a version number.
2. Open a terminal **in this project's folder** and install the project's packages:

   ```sh
   npm install
   ```

3. Install the Appwrite command-line tool (used once, in Step 11, to create the tables):

   ```sh
   npm install -g appwrite-cli
   ```

   Check it worked: `appwrite -v` prints a version number.

**Checkpoint 1:** `node -v`, `npm -v` and `appwrite -v` all print versions, and `npm install`
finished without red errors.

## Step 2 — Create the Appwrite project

1. Go to [cloud.appwrite.io](https://cloud.appwrite.io) and sign in (or self-host Appwrite if you
   prefer).
2. **Create project** → name it `Ndirande Awards` → pick the region closest to your voters.
3. Open the project → **Settings**. Keep this tab open — you need two values from it:
   - **Project ID** → you'll paste it in Step 10 (`VITE_APPWRITE_PROJECT_ID`)
   - **API endpoint** → you'll paste it in Step 10 (`VITE_APPWRITE_ENDPOINT`). Copy it exactly,
     region and all, e.g. `https://fra.cloud.appwrite.io/v1`.

Write both values down somewhere (a note on your phone is fine).

**Checkpoint 2:** you have the Project ID and the endpoint URL written down.

## Step 3 — Add a Web platform for localhost

Without this the browser is blocked with an "Invalid Origin" error, and Appwrite refuses to send
people back to your site after Facebook.

1. In your Appwrite project: **Overview** → **Add platform** → **Web**.
2. Name: `Ndirande local`. Hostname: `localhost`.
3. Save. (You'll add your live domain the same way in Step 18.)

**Checkpoint 3:** the platform list shows `localhost`.

## Step 4 — Copy the redirect URI from Appwrite

This is the address Facebook must send people back to. Appwrite shows it to you; you'll give it
to Facebook in Step 6.

1. In your Appwrite project: **Auth** → **Settings**.
2. Under **OAuth2 Providers**, click **Facebook**.
3. In the form that opens, find the **Redirect URI** and **copy it**. It looks like
   `https://<REGION>.cloud.appwrite.io/v1/account/sessions/oauth2/callback/facebook/<PROJECT_ID>`.
   Always copy the real one from your screen.
4. **Leave this form open in its own browser tab** (don't press Update yet). You'll come back to
   it in Step 8 with two values from Facebook.

**Checkpoint 4:** you have the Redirect URI copied, and the Facebook form is open in a tab.

## Step 5 — Create the Facebook app

1. Go to [developers.facebook.com](https://developers.facebook.com) and log in with a normal
   Facebook account. If it asks you to register as a developer, accept and finish the short
   sign-up.
2. **My Apps** → **Create App**.
3. **App name:** `Ndirande Awards`. **App contact email:** an email you check.
4. When it asks what you want the app to do (the "use case"), choose **Authenticate and request
   data from users with Facebook Login**. Choose **Next**.
5. If it asks about a business portfolio, you can pick the option to skip it ("I don't want to
   connect a business portfolio yet"). Finish with **Create app**.

**Checkpoint 5:** you are looking at your new app's dashboard.

## Step 6 — Set up Facebook Login and give it the redirect URI

1. In the app dashboard, open **Use cases** and click **Customize** next to the Facebook Login
   use case.
2. Under **Permissions and features**, make sure **`email`** is added (click **Add** if it isn't).
   `public_profile` is there by default. Ndirande Awards needs the name (for "Welcome back, Name!")
   and an email (Appwrite signs people in by email).
3. Open the **Facebook Login settings** for the use case (it may be called **Settings** under
   **Facebook Login**). Then:
   - Turn **Client OAuth Login** **on**.
   - Turn **Web OAuth Login** **on**.
   - In **Valid OAuth Redirect URIs**, paste the Redirect URI you copied in Step 4.
   - **Save changes.**

**Checkpoint 6:** the Redirect URI from Step 4 is listed under Valid OAuth Redirect URIs and
saved.

## Step 7 — Copy the Facebook App ID and App Secret

1. In the Facebook dashboard: **App settings** → **Basic**.
2. Copy the **App ID**.
3. Next to **App secret** click **Show** (Facebook may ask for your password), then copy it.
4. While you're on this page, also fill in **App domains**: type `localhost`. (You'll add your
   live domain in Step 18.) Save changes if there's a button.

Keep the App ID and App secret handy for the next step. Treat the secret like a password: never
put it in the code, in chat, or in a git commit.

**Checkpoint 7:** you have the App ID and App secret copied.

## Step 8 — Switch Facebook login on in Appwrite

1. Go back to the Appwrite tab from Step 4 (**Auth** → **Settings** → **Facebook**).
2. Paste the **App ID** and the **App secret**.
3. Turn the provider **on** and press **Update**.
4. Optional but tidy: on the same Auth settings page, switch **off** any sign-in method you don't
   use (email/password, magic URL, anonymous…). Ndirande Awards only uses Facebook.

**Checkpoint 8:** the Facebook provider shows as enabled in Appwrite.

## Step 9 — Create the server API key

The server needs a key to read and write the ballot (categories, nominees, votes). The browser
never sees it.

1. Appwrite: **Overview** → **Integrations** → **API keys** → **Create API key**.
2. Name: `Ndirande server`. Expiration: whatever you're comfortable with (set a reminder to rotate it).
3. Scopes: tick **only** `rows.read` and `rows.write`. Nothing else is needed.
4. **Create**, then copy the secret **immediately** — Appwrite only shows it once.

**Checkpoint 9:** you have the API key secret copied.

## Step 10 — Fill in the project files

Two files need your values.

**a) `.env`** — in the project folder:

```sh
cp .env.example .env
```

(Windows PowerShell: `copy .env.example .env`.) Open `.env` and fill in the three lines:

```env
VITE_APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1   # from Step 2
VITE_APPWRITE_PROJECT_ID=your-project-id                   # from Step 2
APPWRITE_API_KEY=your-secret-key                           # from Step 9
```

Leave the commented-out optional lines alone.

**b) `appwrite.config.json`** — tells the Appwrite CLI which project to create the tables in.
Replace the two placeholders:

```json
{
  "projectId": "your-project-id",
  "endpoint": "https://fra.cloud.appwrite.io/v1",
  "includes": { "tablesDB": "./appwrite/tables-db.json", "tables": "./appwrite/tables.json" }
}
```

(Keep the `includes` part exactly as it is. The Project ID and endpoint are not secret.)

**Checkpoint 10:** `.env` has all three values and `appwrite.config.json` has your Project ID
and endpoint.

## Step 11 — Create the database tables

The whole schema is already written in `appwrite/tables.json`: the database `ndirande-awards` with
four tables — `categories`, `nominees`, `votes` and `settings`. Send it to your project:

```sh
appwrite login
npm run schema:push
```

- `appwrite login` asks for the email and password of your **Appwrite account** (the one you
  use on cloud.appwrite.io) and the endpoint if it asks. This is a different thing from the API
  key.
- `npm run schema:push` creates the database and tables. Say **yes** to anything it asks to
  create.
- Appwrite adds columns in the background. Wait about 10–20 seconds before Step 12.

Check it in the console: **Databases** → **Ndirande Awards** should list the four tables. The
`votes` table has a **unique** index on `userId` + `categoryId`; that is what guarantees one vote
per person per category.

**Checkpoint 11:** the four tables exist in the Appwrite console.

## Step 12 — Run the site

```sh
npm run dev
```

Open <http://localhost:8080>. You should land on the **Welcome** page with a **Continue with
Facebook** button.

(If you see "Sign-in isn't connected yet", `.env` is empty or the dev server needs a restart —
stop it with `Ctrl+C` and run `npm run dev` again.)

**Checkpoint 12:** the Welcome page loads with the Facebook button enabled.

## Step 13 — Sign in with Facebook for the first time

1. Click **Continue with Facebook**.
2. Facebook asks you to approve **Ndirande Awards** seeing your name and email → **Continue**.
3. You're sent back to the site and land on **Welcome back, YourName!**

**Which Facebook accounts work right now?** While the Facebook app is in _Development mode_
(the default), **only people with a role on the app** can sign in: you (the owner) always can;
others must be added under **App roles** → **Roles** → **Add people** (as _Testers_) in the
Facebook dashboard, and they must accept the invitation. Everyone else is let in later, in
Step 19, when you switch the app to Live.

In the Appwrite console, **Auth** → **Users** now lists your account.

**Checkpoint 13:** you reached "Welcome back" and you appear under Auth → Users.

## Step 14 — Make yourself an admin

Admins are accounts with the `admin` **label** in Appwrite. Labels can't be edited from the
browser, so nobody can promote themselves. You can only do this _after_ Step 13, because your
account has to exist first.

1. Appwrite console → **Auth** → **Users** → open your user.
2. Find **Labels**, add `admin`, and save.
3. Back on the site, refresh. An **Admin** button now appears in the header.

(If you'd opened `/admin` before and saw "Access denied", press **I was just given access —
check again**.)

**Checkpoint 14:** you can see the **Admin** button and `/admin` opens.

## Step 15 — Look around the admin panel

Open **Admin**. Tabs: **Overview**, **Categories**, **Nominees**, **Results**. Only accounts with
the `admin` label can open it, and every change is re-checked on the server.

## Step 16 — Fill in the ballot and set the voting deadline

1. **Admin → Overview.** With an empty ballot, click **Load the starter awards**. That adds the
   two example categories (_Best Gospel Group_ and _Best Upcoming Artist_) with four nominees
   each. Skip this if you'd rather type your own with **Add category** / **Add nominee**.
2. Edit, add or delete categories and nominees as you like. Deleting a category or nominee also
   deletes the votes cast for it.
3. In **Voting window**, press **Edit**. Choose when voting closes (your local time) or leave it
   with no closing date. You can also close voting immediately. The pill at the top of every page
   ("Voting open · 25 days left") follows this setting, and the server refuses votes once it is
   closed.
4. Test as a voter: go to **Voting site**, vote in a category, then switch your pick. Your
   results appear only after you vote in that category.

**Checkpoint 16:** you cast a vote, the results bars appeared, and switching your pick didn't
add a second vote.

## Step 17 — Put it online (Vercel)

1. Push the project to GitHub and import it in [Vercel](https://vercel.com). It detects the
   build automatically.
2. **Project Settings → Environment Variables** → add all three from your `.env`
   (`VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`). The `VITE_` ones
   are baked in at build time, so add them **before** the first deploy.
3. Deploy. Note the live address, e.g. `ndirande-awards.vercel.app` (or your own domain).

Not on Vercel? `npm run build` produces a Node server: run `node .output/server/index.mjs`. Set
`NITRO_PRESET` for other hosts (see `.env.example`).

**Checkpoint 17:** you have a live address.

## Step 18 — Tell Appwrite and Facebook about the live address

1. **Appwrite:** **Overview** → **Add platform** → **Web** → name `Ndirande live`, hostname = your
   live address **without** `https://` (e.g. `ndirande-awards.vercel.app`). Without this, sign-in on
   the live site fails with "Invalid Origin" or "Invalid `success` param".
2. **Facebook:** **App settings** → **Basic** → **App domains** → add the same hostname → save.

You do **not** need to change the redirect URI: it points at Appwrite, not at your site.

**Checkpoint 18:** the live hostname is in Appwrite's platforms and Facebook's App domains.

## Step 19 — Switch the Facebook app to Live

Until you do this, only Testers can sign in (Step 13).

1. Facebook dashboard → **App settings** → **Basic**. Fill in what Facebook asks for before an
   app can go public:
   - **Privacy Policy URL** (a page on your site or any public page that explains you use the
     person's name and email only to run the voting)
   - **User data deletion**: a URL or instructions telling people how to have their data
     removed (e.g. "email us at …")
   - **App icon** and **Category**
2. Switch the app mode toggle at the top of the dashboard from **Development** to **Live**
   (it may be under **Publish**).
3. Facebook Login with just `public_profile` and `email` needs no app review.

**Checkpoint 19:** the app shows **Live**.

## Step 20 — Test the live site with an outside account

1. Open the live site in a private window and use a Facebook account that is **not** an admin
   or tester on your Facebook app.
2. Sign in, vote, switch your pick, log out, sign in again. Your pick should still be there.
3. In the Appwrite console, **Auth** → **Users** lists the new voter, and **Databases** →
   **Ndirande Awards** → **votes** shows one row per category they voted in.

**You're done. 🎉**

---

## Day to day

| Task                                   | How                                                                     |
| -------------------------------------- | ----------------------------------------------------------------------- |
| Make someone else an admin             | Appwrite → Auth → Users → their user → Labels → add `admin`             |
| Remove an admin                        | Same place, remove the `admin` label                                    |
| Close voting now / change the deadline | Admin → Overview → Voting window → Edit                                 |
| See live results                       | Admin → Results                                                         |
| Change the tables                      | Edit `appwrite/tables.json`, then `npm run schema:push`                 |
| Rotate the API key                     | Create a new key (Step 9), update `.env` and Vercel, delete the old one |

## How the code fits together

```
src/
  routes/
    index.tsx               home: categories + your ballot
    vote.$categoryId.tsx    one category: vote, switch, results
    login.tsx               "Continue with Facebook"
    auth.callback.tsx       where Facebook sends people back; trades the token for a session
    auth.failed.tsx         where a failed/cancelled sign-in lands (redirects to /login)
    admin.tsx               categories, nominees, results, voting window (admin label only)
  lib/
    appwrite.ts             browser client (public config only)
    session.ts              start Facebook login / finish it / sign out
    use-account-guard.ts    "must be signed in" gate
    roles.ts                admin = account carries the `admin` label
    awards.functions.ts     server functions for voters (ballot, vote, results)
    admin.functions.ts      server functions for admins (all call requireAdmin first)
    server/                 admin Appwrite client + database helpers — server only
appwrite/tables.json        the database schema pushed in Step 11
```

How a vote stays honest: the browser sends a short-lived token (JWT) with every request, the
server asks Appwrite who it belongs to, checks voting is open and the nominee belongs to the
category, and writes one row per person per category. Vote counts are only returned to people
who have voted in that category (admins can always see them).

## If something goes wrong

| What you see                                                                    | What it means / fix                                                                                                                             |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| "Sign-in isn't connected yet" / "Not connected yet"                             | `VITE_APPWRITE_PROJECT_ID` (or the endpoint) is empty. Fill in `.env` and **restart** `npm run dev`. On Vercel, add the variables and redeploy. |
| "Missing Appwrite config…" in the server log                                    | `APPWRITE_API_KEY` is missing. Step 9 and 10.                                                                                                   |
| `Invalid Origin` in the browser console                                         | The site's hostname isn't a Web platform in Appwrite. Redo Step 3 (local) or Step 18 (live).                                                    |
| `Invalid success param` / `Invalid URI. Register your new client…`              | Same cause: add the hostname as a Web platform in Appwrite.                                                                                     |
| Facebook says **URL Blocked** / redirect URI isn't whitelisted                  | The URI in Facebook (Step 6) doesn't exactly match Appwrite's (Step 4). Copy it again, no spaces, and save.                                     |
| Facebook says the app is **not active** / Login is **unavailable for this app** | The app is in Development mode and this account has no role on it. Add them as a Tester (Step 13) or go Live (Step 19).                         |
| Facebook says **Can't load URL** / domain isn't in the app's domains            | Add the hostname to **App domains** (Step 7 / 18).                                                                                              |
| Appwrite error about the **App ID / secret**, or "OAuth2 provider" errors       | Re-paste the App ID and App secret in Appwrite (Step 8) with no extra spaces.                                                                   |
| Sign-in fails for one person only, others are fine                              | Facebook can only share an email the person has on their account. If theirs has none, they should add one in Facebook and try again.            |
| "Let's start that again"                                                        | The sign-in came back to a different browser or tab than it started in. Start again from the login page, in one tab.                            |
| "That sign-in expired"                                                          | Sign-in links work once, for a short time. Start again.                                                                                         |
| Loops back to Welcome / "Not signed in" right after Facebook                    | Check the browser isn't blocking site storage, and that the live hostname is a Web platform (Step 18).                                          |
| "Couldn't load" on the ballot, `401` / "missing scopes" in the server log       | The API key lacks `rows.read` or `rows.write`. Edit it in Appwrite (Step 9).                                                                    |
| `table_not_found` / `database_not_found` in the server log                      | The tables don't exist yet. Run `npm run schema:push` (Step 11) against the right project.                                                      |
| `/admin` says "Access denied"                                                   | Your account has no `admin` label (Step 14). After adding it press **check again**.                                                             |
| "Voting has closed" for everyone                                                | The deadline passed or voting was closed. Admin → Overview → Voting window.                                                                     |
| Changes to `.env` not showing up                                                | Stop and restart `npm run dev`.                                                                                                                 |

## Security checklist

- [ ] `.env` is **not** committed (it's in `.gitignore`).
- [ ] The API key has only `rows.read` and `rows.write`.
- [ ] Only `VITE_APPWRITE_ENDPOINT` and `VITE_APPWRITE_PROJECT_ID` are public. The API key and the
      Facebook App secret never get a `VITE_` prefix and never go in the code.
- [ ] Only the people who run the awards have the `admin` label.
- [ ] If the API key or the Facebook App secret ever leaks: delete the key in Appwrite and create
      a new one, and reset the App secret in Facebook (then paste the new one in Appwrite, Step 8).
