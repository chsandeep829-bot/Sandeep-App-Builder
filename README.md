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
