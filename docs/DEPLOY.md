# Deploying to Cloudflare Workers

The game is a static site (Vite builds it into `dist/`), served by Cloudflare
Workers static assets. Cloudflare builds and deploys it automatically on every
push to `main`. Pushes to other branches get a preview URL.

The repo already contains what Cloudflare needs:
- `wrangler.toml`: Worker name `bladz-i-zgin`, serves `./dist`.
- `.node-version`: pins Node 20.19.5 for the build.
- `npm run check`: runs the tests, then the build. A failing test stops the deploy.

## One-time setup (about 10 minutes)

1. **Create a Cloudflare account** at https://dash.cloudflare.com/sign-up (the free plan is enough),
   or log in to an existing one.
2. **Push the repo to GitHub first**, so `main` on GitHub has `wrangler.toml` in it.
3. In the dashboard, open **Workers & Pages** → **Create application**.
4. Choose **GitHub** (under the option to import a repository), authorise
   the Cloudflare app when asked, and give it access to the
   `bladz-i-zgin` repository. It can stay private.
5. Select the `bladz-i-zgin` repository and fill in the settings:

   | Field | Value |
   |-------|-------|
   | Project / Worker name | `bladz-i-zgin` (must match `name` in `wrangler.toml`) |
   | Build command | `npm run check` |
   | Deploy command | `npx wrangler deploy` (the default) |
   | Root directory | leave empty |
   | Production branch | `main` |

6. Select **Save and Deploy** and watch the build log. It should show the 11 tests
   passing, then `vite build`, then the asset upload.
7. Open the URL shown when it finishes. It looks like
   `https://bladz-i-zgin.<your-subdomain>.workers.dev`.
   Check `/` (quest map) and `/?world` (test map).

The first time you use Workers, Cloudflare asks you to pick your `workers.dev`
subdomain. Choose something neutral; it is part of every URL you share.

## After setup

- **Deploy:** `git push` to `main`. Nothing else is needed.
- **See builds:** Workers & Pages → `bladz-i-zgin` → **Deployments**.
- **Roll back:** in **Deployments**, choose an older version → **Deploy**.
- **Preview a branch:** push any other branch; its preview URL appears under the Worker's builds.
- **Check locally before pushing:** `npm run check`, then `npx wrangler deploy --dry-run`
  (needs no Cloudflare login).

## Things to know

- Saves live in each browser's localStorage, so progress on the deployed site
  is separate from progress on `localhost`, and separate per device.
- The site is public to anyone with the URL. To restrict it later, use
  Cloudflare Access (Zero Trust) on the Worker's route.
- Phase 4 (LLM proxy) adds a Worker script to this same project; see the comment
  in `wrangler.toml`. API keys go in **Settings → Variables and Secrets** as
  secrets, never in the repo.
