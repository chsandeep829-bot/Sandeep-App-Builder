# Sandeep App Builder

An AI-assisted web app builder by **Sandeep Developments**.

## First version includes
- Responsive dark developer workspace
- AI chat connected to the Sandeep AI Gateway (OpenAI-compatible Chat Completions)
- Multi-file HTML/CSS/JavaScript workspace, editor and live preview
- Browser-side project persistence and project export
- Configurable gateway endpoint and optional bearer key
- GitHub Actions APK workflow scaffold for a future Capacitor Android project

## Run locally
```bash
npm install
npm run dev
```

## Connect Sandeep AI
The default endpoint is:
`https://sandeep-ai-gateway.fancy-sunset-3893.workers.dev/v1/chat/completions`

Open Settings in the app to change the endpoint or provide an optional API key. Do not commit API keys or share them in public issues. For a public production app, AI credentials should be proxied through a protected backend rather than embedded in frontend code.

## Single-URL Cloudflare deployment

The frontend and backend are deployed together as one Cloudflare Worker at:

`https://app-build.s-d.us.ci`

- `/` serves the React/Vite frontend from Worker static assets.
- `/health` reports Worker status.
- `/auth/login`, `/auth/callback`, `/auth/status`, and `/auth/logout` handle GitHub OAuth.
- `/api/repos`, `/api/file`, and `/api/commit` provide GitHub repository operations.

The Worker stores GitHub OAuth access tokens in a KV namespace and keeps the browser session in an HttpOnly cookie. The frontend must call these routes on the same origin; this deployment layout does not require a separate API hostname.

### Required GitHub Actions secrets

Add these under **Repository → Settings → Secrets and variables → Actions → New repository secret**:

- `CF_API_TOKEN`: Cloudflare API token with permission to deploy Workers and edit Worker KV.
- `CF_ACCOUNT_ID`: Cloudflare account ID.
- `CF_KV_NAMESPACE_ID`: ID of a KV namespace created for OAuth sessions.
- `GH_CLIENT_ID`: GitHub OAuth App Client ID.
- `GH_CLIENT_SECRET`: GitHub OAuth App Client Secret.
- `GH_APP_ORIGIN`: exactly `https://app-build.s-d.us.ci`.

Create a KV namespace in Cloudflare named `sandeep-app-builder-sessions` and put its ID in `CF_KV_NAMESPACE_ID`.

### GitHub OAuth App

Create an OAuth App at `https://github.com/settings/developers` with this Authorization callback URL:

`https://app-build.s-d.us.ci/auth/callback`

The app requests `repo` and `read:user` scopes so it can access repositories and create commits on the authorized account. Review the requested permissions before authorizing. Never place the OAuth client secret or a GitHub token in frontend code or chat.

### Custom domain prerequisite

In Cloudflare, add `app-build.s-d.us.ci` as a custom domain on the Worker named `sandeep-app-builder`. Ensure the domain's DNS is managed by the same Cloudflare account used by the deployment token. The workflow deploys the Worker; domain binding and OAuth App creation are one-time dashboard steps.

Pushes to `main` run the deployment workflow. A successful GitHub Actions run is required before treating the live domain as deployed.

## Build
```bash
npm run build
```

## Current limitations
The GitHub OAuth backend endpoints are implemented, but the React interface still needs its GitHub connect/repository/editor controls wired to these same-origin endpoints and end-to-end testing. The Android workflow is only a scaffold until a Capacitor `android/` project exists; signed APK publishing is not yet configured.
