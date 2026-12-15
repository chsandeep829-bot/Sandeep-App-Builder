# Sandeep App Builder

An AI-assisted web app builder by **Sandeep Developments**.

## First version includes
- Responsive dark developer workspace
- AI chat connected to the Sandeep AI Gateway (OpenAI-compatible Chat Completions)
- Single-file HTML/CSS/JavaScript editor
- Sandboxed live preview
- Export the current project as an HTML file
- Configurable gateway endpoint and optional bearer key
- GitHub Actions APK workflow scaffold for a future Capacitor Android project

## Run locally
```bash
npm install
npm run dev
```
Then open the local Vite URL printed in the terminal.

## Connect Sandeep AI
The default endpoint is:
`https://sandeep-ai-gateway.fancy-sunset-3893.workers.dev/v1/chat/completions`

Open Settings in the app to change the endpoint or provide an optional API key. The app expects an OpenAI-compatible response containing `choices[0].message.content`. Do not commit API keys or share them in public issues.

## Current limitations
This is the initial working frontend foundation, not yet a complete cloud IDE. GitHub OAuth and repository sync, multi-file projects, secure server-side secret storage, cloud publishing/deployment, Capacitor project generation, and signed release APKs are not implemented yet. The APK workflow requires an `android/` Capacitor project and intentionally stops if it is missing.

## Build
```bash
npm run build
```


## GitHub integration backend (Cloudflare Worker)

A secure OAuth bridge starter is in `github-bridge/`. GitHub access tokens are stored in a Cloudflare KV namespace and are never returned to the browser.

### Cloudflare setup

1. Create a Cloudflare Worker named `sandeep-app-builder-github` and deploy `github-bridge/worker.js`.
2. Create a KV namespace and bind it to the Worker as `SESSIONS`. Replace the placeholder namespace ID in `github-bridge/wrangler.toml` if deploying with Wrangler.
3. Set these Worker secrets/variables:
   - `GITHUB_CLIENT_ID` (secret or non-secret variable from your GitHub OAuth App)
   - `GITHUB_CLIENT_SECRET` (secret)
   - `GITHUB_CALLBACK_URL` (for example, `https://YOUR-WORKER.workers.dev/auth/callback`)
   - `APP_ORIGIN` (the exact deployed frontend origin, including https and without a trailing slash)
4. Create a GitHub OAuth App. Set its Authorization callback URL to exactly the same `GITHUB_CALLBACK_URL`.
5. Keep the OAuth client secret only in Cloudflare Worker secrets. Never put it in Vite variables or frontend code.

### Bridge endpoints

- `GET /auth/login` — begins GitHub OAuth.
- `GET /auth/callback` — validates OAuth state and creates an HttpOnly session.
- `GET /auth/status` — returns the connected GitHub account summary.
- `POST /auth/logout` — ends the session.
- `GET /api/repos` — lists repositories visible to the authorized account.
- `GET /api/file?owner=...&repo=...&path=...&ref=...` — reads a repository file.
- `POST /api/commit` — creates or updates a repository file.

The OAuth App currently requests `repo` and `read:user` scopes so private repositories can be accessed and commits can be written. Users should authorize only an account they control. This is a backend starter; the React interface is not yet wired to these endpoints, and the Worker has not been deployed or live-tested. Add rate limits and production monitoring before public launch.


## Cloudflare deployment with GitHub Actions

The `.github/workflows/deploy-cloudflare.yml` workflow builds the Vite frontend, deploys it to Cloudflare Pages (project name `sandeep-app-builder`), and deploys the GitHub OAuth bridge Worker (name `sandeep-app-builder-github`). It runs on pushes to `main` and can also be started manually from Actions.

### Required GitHub Actions secrets

- `CF_API_TOKEN`: Cloudflare API token with Account permissions for Workers Scripts (Edit), Cloudflare Pages (Edit), Workers KV Storage (Edit), and Account Settings (Read).
- `CF_ACCOUNT_ID`: Cloudflare account ID.
- `CF_KV_NAMESPACE_ID`: ID of a KV namespace created for the OAuth bridge sessions.
- `GH_CLIENT_ID`: GitHub OAuth App Client ID.
- `GH_CLIENT_SECRET`: GitHub OAuth App Client Secret.
- `GH_APP_ORIGIN`: exact frontend origin, initially `https://sandeep-app-builder.pages.dev` unless a custom domain is configured.

Create a Cloudflare KV namespace (for example, `sandeep-app-builder-sessions`) and save its namespace ID as `CF_KV_NAMESPACE_ID`. Do not commit credentials or the namespace ID to source control.

After the first successful deployment, the backend URL is `https://sandeep-app-builder-github.<your-workers-subdomain>.workers.dev`. Set the GitHub OAuth App's Authorization callback URL to that URL plus `/auth/callback`. The Worker derives this callback URL from its own request origin unless `GH_CALLBACK_URL` is configured.

The deployment workflow does not make the React frontend's GitHub controls live by itself; frontend-to-Worker integration and end-to-end OAuth testing are a separate step.
