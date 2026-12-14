# Ndirande Awards setup guide

Get Ndirande Awards running on your machine with **Appwrite** (database + accounts) and **Facebook
login**. Takes about 30 minutes the first time, most of it clicking through Facebook's developer
pages.

**Do the steps in order, top to bottom.** Every step only needs things you finished in an earlier
step. Tick each checkpoint before moving on.

> Appwrite's and Facebook's dashboards get redesigned now and then. If a menu name below is
> slightly different on your screen, look for the same word nearby — the settings themselves
> don't change.

---

## The big picture (read once, 1 minute)

Sign-in works like this:

1. A voter taps **Continue with Facebook**. Our site sends them to Facebook.
2. Facebook asks them to approve Ndirande Awards, then sends them back to **our own server**
   (`/auth/facebook/callback`) with a one-time code.
3. Our server swaps the code for the person's Facebook profile (ID, name, photo, and an email
   **if they have one**), creates or finds their account in Appwrite, saves their profile in the
   database, and signs them in.

**Email is optional.** Many Facebook accounts have no email (people who signed up with a phone
number, or who decline to share it). They can vote like everyone else: the Facebook account ID is
what identifies a person, not an email.

That means you set Facebook up **once, on its own**: Appwrite doesn't need to know anything about
Facebook. Only our server holds the Facebook App Secret.

| You will end up with                                                | Comes from  |
| ------------------------------------------------------------------- | ----------- |
| Node.js, the project's packages, the Appwrite CLI                   | Step 1      |
| An Appwrite project, its Project ID and endpoint                    | Step 2      |
| A Web platform so your site may talk to Appwrite                    | Step 3      |
| A Facebook app with Facebook Login                                  | Steps 4–6   |
| An API key (`rows.read`, `rows.write`, `users.read`, `users.write`) | Step 7      |
| A filled-in `.env` and `appwrite.config.json`                       | Step 8      |
| The database tables                                                 | Step 9      |
| The site running, you signed in, you as admin                       | Steps 10–12 |
| The ballot filled in and a voting deadline                          | Step 13     |
| The site live for everyone                                          | Steps 14–17 |

---

## Step 1 — Install the tools

1. Install **Node.js 20 or newer** from [nodejs.org](https://nodejs.org) (the LTS button).
   Check it worked: `node -v` prints a version number.
2. Open a terminal **in this project's folder** and install the project's packages:

   ```sh
   npm install
   ```

3. Install the Appwrite command-line tool (used once, in Step 9, to create the tables):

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
   - **Project ID** → you'll paste it in Step 8 (`VITE_APPWRITE_PROJECT_ID`)
   - **API endpoint** → you'll paste it in Step 8 (`VITE_APPWRITE_ENDPOINT`). Copy it exactly,
     region and all, e.g. `https://fra.cloud.appwrite.io/v1`.

Write both values down somewhere (a note on your phone is fine).

**Checkpoint 2:** you have the Project ID and the endpoint URL written down.

## Step 3 — Add a Web platform for localhost

Without this the browser is blocked with an "Invalid Origin" error when the site talks to
Appwrite.

1. In your Appwrite project: **Overview** → **Add platform** → **Web**.
2. Name: `Ndirande local`. Hostname: `localhost`.
3. Save. (You'll add your live domain the same way in Step 15.)

You do **not** need to switch on any sign-in method in Appwrite's **Auth** settings. Facebook
sign-in is handled by our own server, not by Appwrite's built-in providers.

**Checkpoint 3:** the platform list shows `localhost`.

## Step 4 — Create the Facebook app

1. Go to [developers.facebook.com](https://developers.facebook.com) and log in with a normal
   Facebook account. If it asks you to register as a developer, accept and finish the short
   sign-up.
2. **My Apps** → **Create App**.
3. **App name:** `Ndirande Awards`. **App contact email:** an email you check.
4. When it asks what you want the app to do (the "use case"), choose **Authenticate and request
   data from users with Facebook Login**. Choose **Next**.
5. If it asks about a business portfolio, you can pick the option to skip it ("I don't want to
   connect a business portfolio yet"). Finish with **Create app**.

**Checkpoint 4:** you are looking at your new app's dashboard.

## Step 5 — Set up Facebook Login and give it your site's address

1. In the app dashboard, open **Use cases** and click **Customize** next to the Facebook Login
   use case.
2. Under **Permissions and features**, make sure **`email`** is added (click **Add** if it isn't).
   `public_profile` is there by default. The site only _needs_ the name; the email is saved when a
   person has one and is happy to share it, and sign-in works fine without it.
3. Open the **Facebook Login settings** for the use case (it may be called **Settings** under
   **Facebook Login**). Then:
   - Turn **Client OAuth Login** **on**.
   - Turn **Web OAuth Login** **on**.
   - In **Valid OAuth Redirect URIs**, add exactly this (copy it character for character):

     ```
     http://localhost:8080/auth/facebook/callback
     ```

     Facebook matches this **exactly**, so no extra slash at the end and no spaces. (`http` is
     fine for `localhost`. You'll add the live `https://…` address in Step 15.)

   - **Save changes.**

**Checkpoint 5:** the callback address is listed under Valid OAuth Redirect URIs and saved.

## Step 6 — Copy the Facebook App ID and App Secret

1. In the Facebook dashboard: **App settings** → **Basic**.
2. Copy the **App ID**.
3. Next to **App secret** click **Show** (Facebook may ask for your password), then copy it.
4. While you're on this page, also fill in **App domains**: type `localhost`. Save changes if
   there's a button. (You'll add your live domain in Step 15.)

Keep the App ID and App secret handy for Step 8. Treat the secret like a password: never put it
in the code, in chat, or in a git commit.

**Checkpoint 6:** you have the App ID and App secret copied.

## Step 7 — Create the server API key

The server needs a key to read and write the ballot and to create voters' accounts. The browser
never sees it.

1. Appwrite: **Overview** → **Integrations** → **API keys** → **Create API key**.
2. Name: `Ndirande server`. Expiration: whatever you're comfortable with (set a reminder to
   rotate it).
3. Scopes: tick **only** these four and nothing else:
   - `rows.read`
   - `rows.write`
   - `users.read`
   - `users.write`
4. **Create**, then copy the secret **immediately** — Appwrite only shows it once.

**Checkpoint 7:** you have the API key secret copied.

## Step 8 — Fill in the project files

Two files need your values.

**a) `.env`** — in the project folder:

```sh
cp .env.example .env
```

(Windows PowerShell: `copy .env.example .env`.) Open `.env` and fill in these five lines:

```env
VITE_APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1   # from Step 2
VITE_APPWRITE_PROJECT_ID=your-project-id                   # from Step 2
APPWRITE_API_KEY=your-appwrite-secret-key                  # from Step 7
FACEBOOK_APP_ID=your-facebook-app-id                       # from Step 6
FACEBOOK_APP_SECRET=your-facebook-app-secret               # from Step 6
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

**Checkpoint 8:** `.env` has all five values and `appwrite.config.json` has your Project ID and
endpoint.

## Step 9 — Create the database tables

The whole schema is already written in `appwrite/tables.json`: the database `ndirande-awards`
with five tables:

| Table        | What it holds                                                                 |
| ------------ | ----------------------------------------------------------------------------- |
| `categories` | the award categories                                                          |
| `nominees`   | who is nominated in each category                                             |
| `votes`      | one row per person per category (a **unique** index guarantees one vote each) |
| `settings`   | the voting window (open/closed and the deadline)                              |
| `profiles`   | each voter's Facebook details: Facebook ID, name, photo, and email if shared  |

Send it to your project:

```sh
appwrite login
npm run schema:push
```

- `appwrite login` asks for the email and password of your **Appwrite account** (the one you
  use on cloud.appwrite.io) and the endpoint if it asks. This is a different thing from the API
  key.
- `npm run schema:push` creates the database and tables. Say **yes** to anything it asks to
  create.
- Appwrite adds columns in the background. Wait about 10–20 seconds before Step 10.

Check it in the console: **Databases** → **Ndirande Awards** should list the five tables.

**Checkpoint 9:** the five tables exist in the Appwrite console.

## Step 10 — Run the site

```sh
npm run dev
```

Open <http://localhost:8080>. You should land on the **Welcome** page with a **Continue with
Facebook** button.

(If you see "Sign-in isn't connected yet", `.env` is empty or the dev server needs a restart —
stop it with `Ctrl+C` and run `npm run dev` again.)

**Checkpoint 10:** the Welcome page loads with the Facebook button enabled.

## Step 11 — Sign in with Facebook for the first time

1. Click **Continue with Facebook**.
2. Facebook asks you to approve **Ndirande Awards** → **Continue**.
3. You're sent back to the site and land on **Welcome back, YourName!**

**Which Facebook accounts work right now?** While the Facebook app is in _Development mode_ (the
default), **only people with a role on the app** can sign in: you (the owner) always can; others
must be added under **App roles** → **Roles** → **Add people** (as _Testers_) in the Facebook
dashboard, and they must accept the invitation. Everyone else is let in later, in Step 16, when
you switch the app to Live.

Check that it all worked in the Appwrite console:

- **Auth** → **Users** lists your account (its ID starts with `fb`, followed by your Facebook ID).
- **Databases** → **Ndirande Awards** → **profiles** has a row with your Facebook ID and name.

**Checkpoint 11:** you reached "Welcome back", and you appear under Auth → Users and in the
`profiles` table.

## Step 12 — Make yourself an admin

Admins are accounts with the `admin` **label** in Appwrite. Labels can't be edited from the
browser, so nobody can promote themselves. You can only do this _after_ Step 11, because your
account has to exist first.

1. Appwrite console → **Auth** → **Users** → open your user.
2. Find **Labels**, add `admin`, and save.
3. Back on the site, refresh. An **Admin** button now appears in the header.

(If you'd opened `/admin` before and saw "Access denied", press **I was just given access —
check again**.)

**Checkpoint 12:** you can see the **Admin** button and `/admin` opens.

## Step 13 — Fill in the ballot and set the voting deadline

Open **Admin**. Tabs: **Overview**, **Categories**, **Nominees**, **Results**. Only accounts with
the `admin` label can open it, and every change is re-checked on the server.

1. **Admin → Overview.** With an empty ballot, click **Load the starter awards**. That adds the
   two example categories (_Best Gospel Group_ and _Best Upcoming Artist_) with four nominees
   each. Skip this if you'd rather type your own with **Add category** / **Add nominee**.
2. Edit, add or delete categories and nominees as you like. Deleting a category or nominee also
   deletes the votes cast for it.
3. In **Voting window**, press **Edit**. Choose when voting closes (your local time) or leave it
   with no closing date. You can also close voting immediately. The pill at the top of every page
   ("Voting open · 25 days left") follows this setting, and the server refuses votes once it is
   closed.
4. Test as a voter: go to **Voting site**, vote in a category, then switch your pick. Results
   appear only after you vote in that category.

**Checkpoint 13:** you cast a vote, the results bars appeared, and switching your pick didn't add
a second vote.

## Step 14 — Put it online (Vercel)

1. Push the project to GitHub and import it in [Vercel](https://vercel.com). It detects the
   build automatically.
2. **Project Settings → Environment Variables** → add all five from your `.env`
   (`VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`, `FACEBOOK_APP_ID`,
   `FACEBOOK_APP_SECRET`). The `VITE_` ones are baked in at build time, so add them **before**
   the first deploy.
3. Deploy. Note the live address, e.g. `ndirande-awards.vercel.app` (or your own domain).

Not on Vercel? `npm run build` produces a Node server: run `node .output/server/index.mjs`. Set
`NITRO_PRESET` for other hosts (see `.env.example`).

**Checkpoint 14:** you have a live address.

## Step 15 — Tell Appwrite and Facebook about the live address

1. **Appwrite:** **Overview** → **Add platform** → **Web** → name `Ndirande live`, hostname = your
   live address **without** `https://` (e.g. `ndirande-awards.vercel.app`). Without this, the live
   site is blocked with "Invalid Origin".
2. **Facebook → Valid OAuth Redirect URIs** (Step 5's screen): add the live callback address,
   with your real hostname and `https://`:

   ```
   https://ndirande-awards.vercel.app/auth/facebook/callback
   ```

   Keep the `localhost` one too if you still develop locally. Save changes.

3. **Facebook → App settings → Basic → App domains:** add the live hostname (no `https://`) and
   save.

**Checkpoint 15:** the live hostname is in Appwrite's platforms and Facebook's App domains, and
the live callback address is in Valid OAuth Redirect URIs.

## Step 16 — Switch the Facebook app to Live

Until you do this, only Testers can sign in (Step 11).

1. Facebook dashboard → **App settings** → **Basic**. Fill in what Facebook asks for before an app
   can go public:
   - **Privacy Policy URL** (a page on your site or any public page that explains you use the
     person's name, photo and email, if shared, only to run the voting)
   - **User data deletion**: a URL or instructions telling people how to have their data removed
     (e.g. "email us at …")
   - **App icon** and **Category**
2. Switch the app mode toggle at the top of the dashboard from **Development** to **Live** (it
   may be under **Publish**).
3. Facebook Login with just `public_profile` and `email` needs no app review.

**Checkpoint 16:** the app shows **Live**.

## Step 17 — Test the live site with an outside account

1. Open the live site in a private window and use a Facebook account that is **not** an admin or
   tester on your Facebook app. If you can, also try one that signed up with a **phone number**
   and has no email — it should work exactly the same.
2. Sign in, vote, switch your pick, log out, sign in again. Your pick should still be there.
3. In the Appwrite console, **Auth** → **Users** lists the new voter, **profiles** has their row,
   and **votes** shows one row per category they voted in.

**You're done. 🎉**

---

## Day to day

| Task                                   | How                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| Make someone else an admin             | Appwrite → Auth → Users → their user → Labels → add `admin`                           |
| Remove an admin                        | Same place, remove the `admin` label                                                  |
| Block a voter                          | Appwrite → Auth → Users → their user → **Block account** (they can no longer sign in) |
| Close voting now / change the deadline | Admin → Overview → Voting window → Edit                                               |
| See live results                       | Admin → Results                                                                       |
| See who signed up                      | Appwrite → Databases → Ndirande Awards → `profiles`                                   |
| Change the tables                      | Edit `appwrite/tables.json`, then `npm run schema:push`                               |
| Rotate the Appwrite API key            | Create a new key (Step 7), update `.env` and Vercel, delete the old one               |
| Rotate the Facebook App secret         | Facebook → App settings → Basic → reset; update `.env` and Vercel                     |

## How the code fits together

```
src/
  routes/
    index.tsx                  home: categories + your ballot
    vote.$categoryId.tsx       one category: vote, switch, results
    login.tsx                  "Continue with Facebook"
    auth.facebook.tsx          server route: sends the browser on to Facebook
    auth.facebook.callback.tsx server route: Facebook returns here; account created, token minted
    auth.callback.tsx          trades the one-time token for a session
    auth.failed.tsx            where a failed/cancelled sign-in lands (redirects to /login)
    admin.tsx                  categories, nominees, results, voting window (admin label only)
  lib/
    appwrite.ts                browser client (public config only)
    session.ts                 start Facebook login / finish it / sign out
    use-account-guard.ts       "must be signed in" gate
    roles.ts                   admin = account carries the `admin` label
    awards.functions.ts        server functions for voters (ballot, vote, results)
    admin.functions.ts         server functions for admins (all call requireAdmin first)
    server/                    Appwrite admin client, database helpers, Facebook sign-in — server only
appwrite/tables.json           the database schema pushed in Step 9
```

How the sign-in stays safe: the server sets a one-time `state` cookie before sending anyone to
Facebook and refuses any answer that doesn't carry it back; the page adds a second check for the
final hop; the one-time token expires after a minute; and the Facebook App Secret is only ever read
on the server.

How a vote stays honest: the browser sends a short-lived token (JWT) with every request, the
server asks Appwrite who it belongs to, checks voting is open and the nominee belongs to the
category, and writes one row per person per category. Vote counts are only returned to people who
have voted in that category (admins can always see them).

## If something goes wrong

| What you see                                                                     | What it means / fix                                                                                                                                                                                       |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Sign-in isn't connected yet" / "Not connected yet"                              | `VITE_APPWRITE_PROJECT_ID` (or the endpoint) is empty. Fill in `.env` and **restart** `npm run dev`. On Vercel, add the variables and redeploy.                                                           |
| The Continue button shows a plain-text page saying Facebook sign-in isn't set up | `FACEBOOK_APP_ID` or `FACEBOOK_APP_SECRET` is missing from `.env` (or Vercel). Step 8, then restart.                                                                                                      |
| Facebook says **URL Blocked** / redirect URI isn't whitelisted                   | The address in **Valid OAuth Redirect URIs** doesn't exactly match. It must be `…/auth/facebook/callback` with your real host, `http` for localhost and `https` for live, no trailing slash. Step 5 / 15. |
| Facebook says **Can't load URL** / the domain isn't in the app's domains         | Add the hostname to **App domains** (Step 6 / 15).                                                                                                                                                        |
| Facebook says the app is **not active** / Login is **unavailable for this app**  | The app is in Development mode and this account has no role on it. Add them as a Tester (Step 11) or go Live (Step 16).                                                                                   |
| Sent back to the Welcome page with "Facebook sign-in didn't finish"              | Either the person cancelled, or the server refused something. **Look at the server log** (the terminal running `npm run dev`, or Vercel → Logs): the line starts with `[facebook-login]` and says why.    |
| Log says `Facebook said no: … redirect_uri …`                                    | The address Facebook was sent to and the address it was asked to confirm differ. If the site sits behind a proxy, set `APP_URL` to the real public address (see `.env.example`).                          |
| Log says `Facebook said no: … client secret …`                                   | `FACEBOOK_APP_SECRET` is wrong or was reset. Re-copy it (Step 6).                                                                                                                                         |
| Log says `state check failed`                                                    | The sign-in came back in a different browser or tab, or the person waited over 10 minutes. Start again from the login page.                                                                               |
| Log says `missing scopes` / `401` when creating a user                           | The Appwrite API key lacks `users.read` or `users.write`. Edit it (Step 7).                                                                                                                               |
| Log says `table_not_found` / `database_not_found`                                | The tables don't exist yet, or you pushed them to a different project. Run `npm run schema:push` (Step 9).                                                                                                |
| "This account has been blocked" in the log                                       | You blocked that user in Appwrite. Unblock them under Auth → Users.                                                                                                                                       |
| "Let's start that again" on the page                                             | The final hop didn't come back to the tab it started in. Start again from the login page, in one tab.                                                                                                     |
| "That sign-in expired"                                                           | Sign-in links work once, for about a minute. Start again.                                                                                                                                                 |
| Loops back to Welcome right after Facebook                                       | Check the browser isn't blocking site storage, and that the live hostname is a Web platform in Appwrite (Step 15).                                                                                        |
| "Couldn't load" on the ballot, `401` / "missing scopes" in the server log        | The API key lacks `rows.read` or `rows.write`. Edit it (Step 7).                                                                                                                                          |
| `/admin` says "Access denied"                                                    | Your account has no `admin` label (Step 12). After adding it press **check again**.                                                                                                                       |
| "Voting has closed" for everyone                                                 | The deadline passed or voting was closed. Admin → Overview → Voting window.                                                                                                                               |
| Changes to `.env` not showing up                                                 | Stop and restart `npm run dev`.                                                                                                                                                                           |

## Security checklist

- [ ] `.env` is **not** committed (it's in `.gitignore`).
- [ ] The Appwrite API key has only `rows.read`, `rows.write`, `users.read` and `users.write`.
- [ ] Only `VITE_APPWRITE_ENDPOINT` and `VITE_APPWRITE_PROJECT_ID` are public. The Appwrite API key
      and the Facebook App secret never get a `VITE_` prefix and never go in the code.
- [ ] Only the people who run the awards have the `admin` label.
- [ ] If the Appwrite API key or the Facebook App secret ever leaks: delete the key in Appwrite and
      create a new one, and/or reset the App secret in Facebook, then update `.env` and Vercel.
