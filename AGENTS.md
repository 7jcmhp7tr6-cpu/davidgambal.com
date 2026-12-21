# davidgambal.com: deployment and maintenance guide (for AI coding agents)

This folder is the complete website for David ("Dave") Gambal, percussionist, ready to put online at
**https://davidgambal.com**. You are working on Dave's computer, with Dave. Your job is to deploy it by following the
steps below, then hand the editor over to Dave.

Steps marked **Dave:** need Dave himself (signing in to accounts, creating the GitHub App, pasting secrets).
Tell him exactly what to click, wait for him to say it's done, then check the result.
Never ask Dave to paste a password, token or client secret into the chat, and never write the client secret into any file.

## What this is

- A static site (plain HTML, CSS and JavaScript; **no build step, no npm packages**), hosted free on **GitHub Pages**.
- The domain **davidgambal.com** is registered with **Cloudflare**, which also runs its DNS.
- The **site editor** is at **https://davidgambal.com/admin/**. There is no link to it on the site.
  Dave signs in with his GitHub account. Edits are saved as a draft in his browser; pressing **Publish** commits the
  content (and any new photos) to this repository, and GitHub Actions puts the site online in a minute or two.
- Sign-in goes through a tiny **Cloudflare Worker** (`auth-worker/`) that swaps GitHub's one-time code for a token.
  The client secret lives only in Cloudflare. The token can only touch this one repository, and only Dave's GitHub
  account is accepted.
- The **contact form** sends email through **Web3Forms** (free; the access key is public by design).

### Layout

```
AGENTS.md                  this guide
README.md                  short overview for people
.github/workflows/pages.yml  publishes site/ to GitHub Pages on every push to main that touches site/
site/                      THE WEBSITE (only this folder is served)
  index.html               the public site (pages are hash routes: /#/media, /#/contact, ...)
  admin/index.html         the site editor (same code, opens on the editor)
  404.html                 sends /media to /#/media etc.
  CNAME, robots.txt
  assets/config.js         <- settings you fill in (GitHub owner/repo, sign-in URL, Web3Forms key)
  assets/content.js        built-in starting content (used until the first Publish)
  assets/theme.js/.css     the design ("Stage"); also content migrations (THEME.migrate)
  assets/core.js, site.js  engine: content loading, images, rendering, routing
  assets/admin.js/.css     the editor, including GitHub sign-in and Publish
  assets/img, brand, logo  images that ship with the design
  data/content.json        created by the editor's first Publish (published content)
  media/                   created by Publish (Dave's uploaded photos: <id>.jpg and <id>-thumb.jpg)
auth-worker/               Cloudflare Worker for GitHub sign-in (src/index.js, wrangler.toml)
tools/serve.ps1            local test server for Windows (http://localhost:8410)
```

## Before you start

Check and install what's missing (ask Dave before installing anything):

- **Git**, and a **GitHub account** for Dave (create one at github.com if he has none). Note his username: it's
  `OWNER` below.
- **GitHub CLI** (`gh`) is optional but makes steps 2-4 easier. Windows: `winget install GitHub.cli`. Mac: `brew install gh`.
  Then **Dave:** `gh auth login` (GitHub.com, HTTPS, sign in with a browser).
- **Node.js LTS** (for `npx wrangler`, the Cloudflare tool). Windows: `winget install OpenJS.NodeJS.LTS`. Mac: `brew install node`.
- **Dave's Cloudflare login** (the account where davidgambal.com is registered).

## Step 1: test it locally

Windows: `powershell -ExecutionPolicy Bypass -File tools/serve.ps1`
Mac/Linux: `python3 -m http.server 8410 --directory site`

- http://localhost:8410/ shows the site. Click through the menu; the homepage logo is **not** a link (by design).
- http://localhost:8410/admin/ shows the editor's sign-in screen. It will say sign-in isn't set up yet; that's
  expected until step 6. **Practice without signing in** opens the editor in a practice mode that saves only in that
  browser and never publishes (only offered on localhost).
- The browser console shows one 404 for `data/content.json`. That is expected until the first Publish.

## Step 2: put it on GitHub

The repository must be **public**: GitHub Pages on a free account only works with public repositories. Nothing in
it is secret.

From this folder (the one containing AGENTS.md):

```
git init -b main
git add -A
git commit -m "David Gambal website"
gh repo create davidgambal.com --public --source . --push
```

(Without `gh`: **Dave:** create an empty public repository named `davidgambal.com` at github.com/new, then
`git remote add origin https://github.com/OWNER/davidgambal.com.git` and `git push -u origin main`.)

## Step 3: turn on GitHub Pages

The site is published by the workflow in `.github/workflows/pages.yml`, so the Pages source must be **GitHub Actions**:

```
gh api -X POST repos/OWNER/davidgambal.com/pages -f build_type=workflow
gh workflow run pages.yml
```

(Or **Dave:** repository Settings > Pages > Build and deployment > Source: **GitHub Actions**, then Actions tab >
Publish website > Run workflow.)

Watch it with `gh run watch`. When it succeeds the site is at `https://OWNER.github.io/davidgambal.com/`. Check it loads.
If an action version in pages.yml is reported as deprecated, bump it to the current major version.

## Step 4: connect davidgambal.com

**4a. DNS at Cloudflare. Dave:** dash.cloudflare.com > davidgambal.com > **DNS > Records**.
First delete any existing A, AAAA or CNAME records for `davidgambal.com` (shown as `@`) and `www`
(for example parking records). Keep MX and TXT records (email). Then add these, all with
**Proxy status: DNS only (grey cloud)**:

| Type  | Name | Content              |
|-------|------|----------------------|
| A     | @    | 185.199.108.153      |
| A     | @    | 185.199.109.153      |
| A     | @    | 185.199.110.153      |
| A     | @    | 185.199.111.153      |
| AAAA  | @    | 2606:50c0:8000::153  |
| AAAA  | @    | 2606:50c0:8001::153  |
| AAAA  | @    | 2606:50c0:8002::153  |
| AAAA  | @    | 2606:50c0:8003::153  |
| CNAME | www  | OWNER.github.io      |

Keep them grey (DNS only). GitHub provides the HTTPS certificate; Cloudflare's proxy would get in the way of that.

**4b. Recommended: verify the domain with GitHub** (stops anyone else from claiming it for their Pages site).
**Dave:** github.com > profile picture > Settings > Pages > **Add a domain** > `davidgambal.com`. GitHub shows a TXT
record; add it in Cloudflare DNS (DNS only), then press Verify.

**4c. Set the custom domain:**

```
gh api -X PUT repos/OWNER/davidgambal.com/pages -f cname=davidgambal.com
```

(Or Settings > Pages > Custom domain.) The `site/CNAME` file is kept for reference; with Actions publishing, this
setting is what counts. GitHub checks DNS and issues a certificate: from a few minutes to about an hour. Then:

```
gh api -X PUT repos/OWNER/davidgambal.com/pages -F https_enforced=true
```

Check https://davidgambal.com and https://www.davidgambal.com (www redirects to the main address).

## Step 5: deploy the sign-in helper (Cloudflare Worker)

In `auth-worker/wrangler.toml` set `ALLOWED_LOGIN` to Dave's GitHub username (OWNER). Leave `GITHUB_CLIENT_ID` for now.

```
cd auth-worker
npx wrangler login        # Dave: approve in the browser with his Cloudflare account
npx wrangler deploy
```

If wrangler asks to register a workers.dev subdomain, pick something like `davidgambal`. Note the URL it prints,
for example `https://gambal-auth.davidgambal.workers.dev`. That's `WORKER_URL` below. Opening `WORKER_URL/` in a
browser should say "Nothing here."

## Step 6: create the GitHub App for sign-in

**Dave:** open https://github.com/settings/apps/new and fill in:

- **GitHub App name:** `David Gambal site editor` (must be unique on GitHub; add a word if it's taken)
- **Homepage URL:** `https://davidgambal.com`
- **Callback URL:** `WORKER_URL/callback` (exactly, e.g. `https://gambal-auth.davidgambal.workers.dev/callback`)
- **Expire user authorization tokens:** leave ticked
- **Request user authorization (OAuth) during installation:** leave unticked
- **Enable Device Flow:** leave unticked
- **Webhook > Active:** **untick**
- **Permissions > Repository permissions > Contents:** **Read and write** (nothing else; Metadata read-only is automatic)
- **Where can this GitHub App be installed?** Only on this account

Press **Create GitHub App**. Then on the app's page:

1. Copy the **Client ID** (starts with `Iv`). Put it in `auth-worker/wrangler.toml` as `GITHUB_CLIENT_ID`.
2. **Generate a new client secret**. Keep it on screen for the next command; don't paste it into the chat.
3. Left menu **Install App** > Install on Dave's account > **Only select repositories** > `davidgambal.com` > Install.

Store the secret in Cloudflare and redeploy (from `auth-worker/`):

```
npx wrangler secret put GITHUB_CLIENT_SECRET    # Dave pastes the client secret at the prompt
npx wrangler deploy
```

Delete `auth-worker/.wrangler/` afterwards if it was created (it's in .gitignore anyway).

## Step 7: fill in the site settings and the contact form

**Dave:** go to https://web3forms.com, enter the email address where contact-form messages should arrive, and
get the **access key** (it's emailed to him). He can read it out or paste it: it isn't secret.

Edit `site/assets/config.js`:

```js
owner: 'OWNER',
repo: 'davidgambal.com',
branch: 'main',
siteDir: 'site',
authUrl: 'WORKER_URL',          // no trailing slash
web3formsKey: 'THE-ACCESS-KEY'
```

Commit and push. Wait for the workflow (`gh run watch`), about a minute.

## Step 8: first sign-in and publish (with Dave)

1. Open **https://davidgambal.com/admin/** > **Sign in with GitHub** > GitHub asks Dave to authorize the app (first
   time only) > back in the editor.
2. Make a small visible change (for example add a word to the Contact page text) and press **Publish**. It says
   "Published. The website updates in a minute or two."
3. Check the result: a new commit "Publish from the site editor" in the repository, with `site/data/content.json`;
   a successful Actions run; the change on https://davidgambal.com (refresh after a minute or two).
4. Undo the change in the editor and Publish again.
5. Send a test message from https://davidgambal.com/#/contact and check it arrives at Dave's email.

If you were given a file named `gambal-site-content-*.json` (a copy of edits made in the old demo editor):
editor > **Site settings** > **Load a copy…**, check it looks right, then **Publish**.

## Step 9: hand over to Dave

Tell Dave, in plain words:

- The editor is at **davidgambal.com/admin** (bookmark it). Sign in with GitHub. A sign-in lasts up to 8 hours and
  only for that browser tab; after that he just signs in again. Nothing he typed is lost.
- Changes save automatically as a draft on that computer. **Preview** shows them; **Publish** puts them online (a
  minute or two). **Discard changes** goes back to what's online.
- Drafts belong to one browser on one computer. If he publishes from another device, the older draft on the first
  device is replaced by the live version the next time he opens the editor there.
- **Site settings > Download a copy** saves everything (text and photos) to one file: a good backup.
- Contact-form messages arrive by email from Web3Forms; reply to them normally.

## Maintaining the site later (rules for agents)

- **Pull before you change code:** the editor commits to `main`, so always `git pull --rebase` first.
- No build step. Edit the files in `site/` directly and test with the local server. Pushes to `main` that touch
  `site/` publish automatically.
- **Don't change `GAMBAL_DEFAULTS.version`** in `site/assets/content.js`. The live site only uses
  `data/content.json` when its `version` matches; changing it would make the site ignore everything Dave published.
- Content written by the editor is in `site/data/content.json`. Prefer letting Dave change content in the editor.
  If you must reshape stored content, add an idempotent step to `THEME.migrate` in `theme.js` (gated by
  `stageStep`, like the existing steps), because it runs on every load for both published content and drafts.
- Photos Dave uploads are referenced as `img:<id>` in the content and stored as `site/media/<id>.<ext>` and
  `<id>-thumb.<ext>`, listed in `content.json` under `media`. Publish deletes photos that are no longer used.
- Never commit secrets. The only secret is the GitHub App client secret, and it lives in Cloudflare
  (`wrangler secret put`). `site/assets/config.js` holds only public values.
- GitHub Pages caches files for up to 10 minutes; `data/content.json` is always re-checked, so published content
  shows promptly.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Sign-in page says "That return address is not allowed." | The editor must be opened at exactly `https://davidgambal.com/admin/` (or `http://localhost:8410/admin/`). Those are listed in `ALLOWED_RETURN` in wrangler.toml; redeploy the worker after changing it. |
| GitHub says the redirect_uri is not associated with the app | The app's Callback URL must be exactly `WORKER_URL/callback`. |
| Editor: "That GitHub account isn't allowed to edit this site." | `ALLOWED_LOGIN` in wrangler.toml must be Dave's GitHub username. |
| Editor: "GitHub couldn't find the site's repository." | Check `owner`/`repo` in config.js, and that the GitHub App is installed on the repository (Install App). |
| Publish: "this GitHub account can't change the site." | The app needs Contents: Read and write. After changing app permissions, Dave must accept the new permissions (github.com/settings/installations). |
| Published, but the site didn't change | Check the Actions tab. Pages source must be "GitHub Actions". Then wait, and refresh. |
| Custom domain stuck on "DNS check in progress" / no HTTPS | Records exactly as in step 4a, all grey (DNS only); wait up to an hour; remove and re-add the custom domain if needed. |
| Contact form: "Sorry, your message didn't go through." | `web3formsKey` missing or wrong in config.js. |
