# Sandeep App Builder

An AI-assisted web app builder by **Sandeep Developments**.

## First version includes
- Responsive dark developer workspace
- AI chat connected to the Sandeep AI Gateway (OpenAI-compatible Chat Completions)
- Prompt-to-app generation and chat-based edits through Sandeep AI Gateway
- Multi-file HTML/CSS/JavaScript workspace, editor and live preview
- AI image studio powered by Cloudflare Workers AI Flux Schnell, with generated-image gallery, downloads and insert-into-app action
- Project details dashboard with file sizes, line counts, generated image inventory and workspace actions
- Browser-side multi-project workspace: create, switch, rename and automatically save separate projects
- Conversation-aware AI edits that retain recent chat context
- Project export
- GitHub OAuth, repository listing/creation, and multi-file push
- Publish project files to an account-verified `*.app-build.s-d.us.ci` subdomain
- Capacitor Android wrapper generated in GitHub Actions with downloadable debug APK artifact

## Run locally
```bash
npm install
npm run dev
```

## Connect Sandeep AI
The default endpoint is:
`https://sandeep-ai-gateway.fancy-sunset-3893.workers.dev/v1/chat/completions`

The app sends requests to the same-origin `/api/ai` Worker route. The Worker forwards them to the gateway using the `SANDEEP_AI_GATEWAY_API_KEY` secret. The browser never receives the key.

## Single-URL Cloudflare deployment

The frontend and backend are deployed together as one Cloudflare Worker at:

`https://app-build.s-d.us.ci`

- `/` serves the React/Vite frontend from Worker static assets.
- `/health` reports Worker status.
- `/auth/login`, `/auth/callback`, `/auth/status`, and `/auth/logout` handle GitHub OAuth.
- `/api/repos`, `/api/file`, `/api/commit`, and `/api/push` provide GitHub repository operations.
- `/api/publish` verifies the connected GitHub account and stores the project for its own subdomain.
- `*.app-build.s-d.us.ci` serves published project files from the Worker KV namespace.

The Worker stores GitHub OAuth access tokens in a KV namespace and keeps the browser session in an HttpOnly cookie. The frontend must call these routes on the same origin; this deployment layout does not require a separate API hostname.

### Required GitHub Actions secrets

Add these under **Repository → Settings → Secrets and variables → Actions → New repository secret**:

- `CF_API_TOKEN`: Cloudflare API token with permission to deploy Workers, edit Worker KV, manage DNS records, and manage Worker routes.
- `CF_ACCOUNT_ID`: Cloudflare account ID.
- `CF_KV_NAMESPACE_ID`: ID of a KV namespace created for OAuth sessions.
- `GH_CLIENT_ID`: GitHub OAuth App Client ID.
- `GH_CLIENT_SECRET`: GitHub OAuth App Client Secret.
- `GH_APP_ORIGIN`: exactly `https://app-build.s-d.us.ci`.
- `CF_ZONE_ID`: Cloudflare Zone ID for the `s-d.us.ci` DNS zone. The deploy workflow uses it to create the wildcard CNAME and Worker route for project subdomains.
- `SANDEEP_AI_GATEWAY_API_KEY`: the API key for your Sandeep AI Gateway. The deploy workflow stores it as a Cloudflare Worker secret; it is never embedded in frontend files.

Create a KV namespace in Cloudflare named `sandeep-app-builder-sessions` and put its ID in `CF_KV_NAMESPACE_ID`.

### GitHub OAuth App

Create an OAuth App at `https://github.com/settings/developers` with this Authorization callback URL:

`https://app-build.s-d.us.ci/auth/callback`

The app requests `repo` and `read:user` scopes so it can access repositories and create commits on the authorized account. Review the requested permissions before authorizing. Never place the OAuth client secret or a GitHub token in frontend code or chat.

### Custom domain prerequisite

In Cloudflare, add `app-build.s-d.us.ci` as a custom domain on the Worker named `sandeep-app-builder`. Ensure the `s-d.us.ci` zone is in the same Cloudflare account used by the deployment token. The workflow configures the wildcard CNAME and Worker route for `*.app-build.s-d.us.ci`; the root custom-domain binding remains a one-time dashboard step. After the wildcard DNS record is active, each published project receives a subdomain automatically. GitHub login is used to reserve a subdomain to one account.

Pushes to `main` run the deployment workflow. A successful GitHub Actions run is required before treating the live domain as deployed.

## Build
```bash
npm run build
```

## Android APK builds

GitHub Actions creates the Capacitor Android project during each APK workflow run, builds a debug APK, and uploads it as the `sandeep-app-builder-debug-apk` artifact. Download it from the completed **Build Android APK** run under Actions → Artifacts. This is an installable debug APK, not a Play Store release-signed APK. A production signing key and release signing setup are separate steps.

## Current limitations

The subdomain publishing service stores project source files in the configured Worker KV namespace. It is intended for small static HTML/CSS/JavaScript projects (up to 4 MB and 60 files per project). Projects that need server-side APIs, databases, npm package builds, or backend services need a separate deployment target. The browser editor and preview are optimized for static web apps. Image generation uses the Cloudflare Workers AI binding (`AI`) and the Flux Schnell model; the Worker enforces a limit of five image requests per IP per day. Cloudflare Workers AI availability and usage are subject to the Cloudflare account's current AI allowance and billing settings. Generated images are saved in the current browser project and can be inserted into the HTML as embedded data URLs; download important images because browser storage is limited.
