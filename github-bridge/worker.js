const GITHUB_API = "https://api.github.com";
const SESSION_TTL = 60 * 60 * 24 * 7;
const GENERATED_ANDROID_WORKFLOW = [
  "name: Build Android APK",
  "",
  "on:",
  "  push:",
  "    branches: [main]",
  "  workflow_dispatch:",
  "",
  "permissions:",
  "  contents: read",
  "",
  "concurrency:",
  "  group: generated-apk-\u0024{{ github.ref }}",
  "  cancel-in-progress: true",
  "",
  "jobs:",
  "  build:",
  "    runs-on: ubuntu-latest",
  "    steps:",
  "      - uses: actions/checkout@v4",
  "      - uses: actions/setup-node@v4",
  "        with:",
  "          node-version: 20",
  "      - uses: actions/setup-java@v4",
  "        with:",
  "          distribution: temurin",
  "          java-version: '17'",
  "      - uses: android-actions/setup-android@v3",
  "        with:",
  "          cmdline-tools-version: latest",
  "          packages: 'platform-tools platforms;android-35 build-tools;35.0.0'",
  "      - name: Prepare web app and Capacitor config",
  "        run: |",
  "          test -f index.html || (echo 'index.html is required to build an APK' && exit 1)",
  "          mkdir -p www",
  "          find . -mindepth 1 -maxdepth 1 ! -name '.git' ! -name '.github' ! -name 'android' ! -name 'node_modules' ! -name 'www' ! -name 'package.json' ! -name 'package-lock.json' ! -name 'capacitor.config.*' -exec cp -R {} www/ \\;",
  "          APP_NAME=\u0024{GITHUB_REPOSITORY#*/}",
  "          APP_SUFFIX=\u0024(echo \u0024APP_NAME | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')",
  "          printf '{\"name\":\"generated-app\",\"version\":\"1.0.0\",\"private\":true}\\n' > package.json",
  "          printf '{\"appId\":\"com.sandeep.app%s\",\"appName\":\"%s\",\"webDir\":\"www\"}\\n' \u0024APP_SUFFIX \u0024APP_NAME > capacitor.config.json",
  "      - name: Install Capacitor",
  "        run: npm install @capacitor/core@6.2.0 @capacitor/cli@6.2.0 @capacitor/android@6.2.0",
  "      - name: Create and sync Android project",
  "        run: |",
  "          npx cap add android",
  "          npx cap sync android",
  "      - name: Build debug APK",
  "        working-directory: android",
  "        run: |",
  "          chmod +x ./gradlew",
  "          ./gradlew assembleDebug",
  "      - uses: actions/upload-artifact@v4",
  "        with:",
  "          name: generated-app-debug-apk",
  "          path: android/app/build/outputs/apk/debug/*.apk",
  "          if-no-files-found: error",
  "          retention-days: 14"
].join("\n");

function headers(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function response(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers(origin) }
  });
}
function cookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const item = raw.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : "";
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
async function github(path, token, init = {}) {
  const res = await fetch(GITHUB_API + path, {
    ...init,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: data.message || "GitHub request failed", status: res.status };
  return data;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = env.GH_APP_ORIGIN || env.APP_ORIGIN || url.origin;

    // Same-origin browser navigation can omit Origin. If a browser supplies it,
    // require an exact match; state-changing requests must always include it.
    if (origin && origin !== allowed) return new Response("Origin not allowed", { status: 403 });
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && origin !== allowed) {
      return new Response("Origin not allowed", { status: 403 });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: headers(allowed) });
    }

    // Wildcard project hosting: each published app lives on its own isolated subdomain.
    const publishSuffix = ".app-build.s-d.us.ci";
    if (url.hostname.endsWith(publishSuffix)) {
      const slug = url.hostname.slice(0, -publishSuffix.length);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return new Response("Invalid project subdomain", { status: 404 });
      let assetPath;
      try { assetPath = decodeURIComponent(url.pathname.slice(1)); } catch { return new Response("Invalid path", { status: 400 }); }
      assetPath = assetPath || "index.html";
      if (assetPath.split("/").includes("..") || assetPath.startsWith("/")) return new Response("Invalid path", { status: 400 });
      let asset = await env.SESSIONS.get("published:" + slug + ":" + assetPath);
      if (asset === null && !assetPath.includes(".")) {
        assetPath = "index.html";
        asset = await env.SESSIONS.get("published:" + slug + ":index.html");
      }
      if (asset === null) return new Response("This project has not been published.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      const ext = assetPath.split(".").pop().toLowerCase();
      const mime = ({ html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", ico: "image/x-icon", txt: "text/plain; charset=utf-8", xml: "application/xml; charset=utf-8", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", webmanifest: "application/manifest+json", mp4: "video/mp4" })[ext] || "application/octet-stream";
      return new Response(asset, { headers: { "Content-Type": mime, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "Cache-Control": assetPath === "index.html" ? "no-cache" : "public, max-age=300" } });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return response({ ok: true, service: "Sandeep App Builder" }, 200, allowed);
    }

    if (url.pathname === "/auth/login" && request.method === "GET") {
      const clientId = env.GH_CLIENT_ID || env.GITHUB_CLIENT_ID;
      if (!clientId) return response({ error: "GitHub OAuth Client ID is not configured" }, 500, allowed);
      const state = randomToken();
      const authorize = new URL("https://github.com/login/oauth/authorize");
      authorize.searchParams.set("client_id", clientId);
      authorize.searchParams.set("redirect_uri", url.origin + "/auth/callback");
      authorize.searchParams.set("scope", "repo read:user");
      authorize.searchParams.set("state", state);
      return new Response(null, {
        status: 302,
        headers: {
          "Location": authorize.toString(),
          "Set-Cookie": "github_oauth_state=" + state + "; HttpOnly; Secure; SameSite=Lax; Path=/auth/callback; Max-Age=600"
        }
      });
    }

    if (url.pathname === "/auth/callback" && request.method === "GET") {
      const state = url.searchParams.get("state") || "";
      const code = url.searchParams.get("code") || "";
      if (!state || state !== cookie(request, "github_oauth_state") || !code) {
        return response({ error: "Invalid OAuth state or missing code" }, 400, allowed);
      }
      const clientId = env.GH_CLIENT_ID || env.GITHUB_CLIENT_ID;
      const clientSecret = env.GH_CLIENT_SECRET || env.GITHUB_CLIENT_SECRET;
      if (!clientId || !clientSecret) return response({ error: "GitHub OAuth is not configured" }, 500, allowed);
      const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code })
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenData.access_token) return response({ error: "GitHub authorization failed" }, 401, allowed);
      const session = randomToken();
      await env.SESSIONS.put("session:" + session, tokenData.access_token, { expirationTtl: SESSION_TTL });
      return new Response(null, {
        status: 302,
        headers: {
          "Location": allowed + "/?github=connected",
          "Set-Cookie": "sandeep_github_session=" + session + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" + SESSION_TTL
        }
      });
    }

    const session = cookie(request, "sandeep_github_session");
    const token = session ? await env.SESSIONS.get("session:" + session) : null;

    if (url.pathname === "/auth/status" && request.method === "GET") {
      if (!token) return response({ connected: false }, 200, allowed);
      const user = await github("/user", token);
      if (user.error) return response({ connected: false }, 200, allowed);
      return response({ connected: true, user: { login: user.login, name: user.name, avatar_url: user.avatar_url } }, 200, allowed);
    }

    if (url.pathname === "/auth/logout" && request.method === "POST") {
      if (session) await env.SESSIONS.delete("session:" + session);
      return new Response(JSON.stringify({ connected: false }), {
        headers: { "Content-Type": "application/json", ...headers(allowed), "Set-Cookie": "sandeep_github_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" }
      });
    }

    // Image generation uses the Cloudflare Workers AI binding; no browser API key is exposed.
    if (url.pathname === "/api/images" && request.method === "POST") {
      if (!env.AI || typeof env.AI.run !== "function") {
        return response({ error: "Image generation is not enabled on this Worker yet. Redeploy with the Workers AI binding." }, 503, allowed);
      }
      const body = await request.json().catch(() => null);
      const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
      if (prompt.length < 4 || prompt.length > 600) {
        return response({ error: "Enter an image prompt between 4 and 600 characters." }, 400, allowed);
      }
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const day = Math.floor(Date.now() / 86400000);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":" + day));
      const ipHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      const rateKey = "image-rate:" + ipHash;
      const used = Number(await env.SESSIONS.get(rateKey) || "0");
      if (used >= 5) return response({ error: "Daily image limit reached for this network. Try again tomorrow." }, 429, allowed);
      await env.SESSIONS.put(rateKey, String(used + 1), { expirationTtl: 86400 });
      try {
        const generated = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, num_steps: 4 });
        const image = typeof generated?.image === "string" ? generated.image : "";
        if (!image) return response({ error: "The image model did not return image data. Please try another prompt." }, 502, allowed);
        return response({ image, mimeType: "image/png", model: "@cf/black-forest-labs/flux-1-schnell" }, 200, allowed);
      } catch (error) {
        return response({ error: "Image generation failed: " + String(error?.message || "Workers AI error").slice(0, 220) }, 502, allowed);
      }
    }

    // Secure server-side proxy for the Sandeep AI Gateway. The API key is a Worker secret.
    if (url.pathname === "/api/ai" && request.method === "POST") {
      const gatewayKey = env.SANDEEP_AI_GATEWAY_API_KEY;
      if (!gatewayKey) return response({ error: "Sandeep AI Gateway key is not configured on the server" }, 503, allowed);
      const body = await request.json().catch(() => null);
      if (!body || !Array.isArray(body.messages) || !body.messages.length) {
        return response({ error: "A valid messages array is required" }, 400, allowed);
      }
      const upstream = await fetch(env.SANDEEP_AI_GATEWAY_URL || "https://sandeep-ai-gateway.fancy-sunset-3893.workers.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + gatewayKey },
        body: JSON.stringify({ model: body.model || "auto", messages: body.messages, temperature: body.temperature ?? 0.2, ...(body.max_tokens ? { max_tokens: body.max_tokens } : {}), ...(body.stream ? { stream: true } : {}) })
      });
      return new Response(upstream.body, { status: upstream.status, headers: { "Content-Type": upstream.headers.get("Content-Type") || "application/json", ...headers(allowed), "Cache-Control": "no-store" } });
    }

    if (url.pathname.startsWith("/api/")) {
      if (!token) return response({ error: "GitHub account is not connected" }, 401, allowed);

      if (url.pathname === "/api/publish" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        const slug = typeof body?.slug === "string" ? body.slug.toLowerCase() : "";
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 40 || ["www", "api", "auth", "admin", "app"].includes(slug)) {
          return response({ error: "Choose a valid project subdomain (letters, numbers and hyphens)" }, 400, allowed);
        }
        if (!body || !body.files || typeof body.files !== "object" || Array.isArray(body.files) || typeof body.files["index.html"] !== "string") {
          return response({ error: "Project must include index.html and a files object" }, 400, allowed);
        }
        const entries = Object.entries(body.files);
        if (!entries.length || entries.length > 60) return response({ error: "Publish between 1 and 60 files" }, 400, allowed);
        let totalBytes = 0;
        for (const [path, content] of entries) {
          if (typeof path !== "string" || !path || path.startsWith("/") || path.split("/").includes("..") ||
              typeof content !== "string" || content.length > 700000) return response({ error: "Invalid path or file content is too large" }, 400, allowed);
          totalBytes += new TextEncoder().encode(content).length;
        }
        if (totalBytes > 4_000_000) return response({ error: "Project exceeds the 4 MB publish limit" }, 413, allowed);
        const user = await github("/user", token);
        if (user.error) return response({ error: "Could not verify your GitHub account" }, 401, allowed);
        const metaKey = "published-meta:" + slug;
        const previous = await env.SESSIONS.get(metaKey, "json");
        if (previous && previous.owner !== user.login) return response({ error: "That subdomain is already in use. Choose another one." }, 409, allowed);
        const nextPaths = entries.map(([path]) => path);
        if (previous?.paths) {
          for (const oldPath of previous.paths) if (!nextPaths.includes(oldPath)) await env.SESSIONS.delete("published:" + slug + ":" + oldPath);
        }
        for (const [path, content] of entries) await env.SESSIONS.put("published:" + slug + ":" + path, content);
        await env.SESSIONS.put(metaKey, JSON.stringify({ owner: user.login, project: String(body.project || slug).slice(0, 80), paths: nextPaths, updated_at: new Date().toISOString() }));
        return response({ ok: true, slug, url: "https://" + slug + ".app-build.s-d.us.ci", files_published: entries.length }, 200, allowed);
      }

      if (url.pathname === "/api/repos" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || typeof body.name !== "string" || !/^[A-Za-z0-9._-]{1,100}$/.test(body.name)) {
          return response({ error: "A valid repository name is required" }, 400, allowed);
        }
        const created = await github("/user/repos", token, {
          method: "POST",
          body: JSON.stringify({
            name: body.name,
            description: typeof body.description === "string" ? body.description.slice(0, 300) : "Built with Sandeep App Builder",
            private: body.private !== false,
            auto_init: true
          })
        });
        return response(created.error ? created : {
          id: created.id, full_name: created.full_name, name: created.name,
          private: created.private, default_branch: created.default_branch, html_url: created.html_url
        }, created.error ? created.status : 201, allowed);
      }

      if (url.pathname === "/api/push" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || !/^[\\w.-]+$/.test(body.owner || "") || !/^[\\w.-]+$/.test(body.repo || "") ||
            !body.files || typeof body.files !== "object" || Array.isArray(body.files)) {
          return response({ error: "owner, repo and a files object are required" }, 400, allowed);
        }
        const filesToPush = { ...body.files, ".github/workflows/build-android.yml": GENERATED_ANDROID_WORKFLOW };
        const entries = Object.entries(filesToPush);
        if (!entries.length || entries.length > 60) return response({ error: "Push up to 59 project files at a time; the Android build workflow is added automatically" }, 400, allowed);
        let totalBytes = 0;
        for (const [path, content] of entries) {
          if (typeof path !== "string" || !path || path.startsWith("/") || path.split("/").includes("..") ||
              typeof content !== "string" || content.length > 700000) {
            return response({ error: "Invalid path or file content is too large" }, 400, allowed);
          }
          totalBytes += new TextEncoder().encode(content).length;
        }
        if (totalBytes > 4_000_000) return response({ error: "Project exceeds the 4 MB push limit" }, 413, allowed);
        const committed = [];
        for (const [path, content] of entries) {
          const encodedPath = path.split("/").map(encodeURIComponent).join("/");
          const base = "/repos/" + body.owner + "/" + body.repo + "/contents/" + encodedPath;
          const current = await github(base, token);
          if (current.error && current.status !== 404) return response({ error: "Could not read " + path + ": " + current.error }, current.status, allowed);
          const payload = {
            message: (typeof body.message === "string" && body.message.trim() ? body.message.trim() : "Update from Sandeep App Builder").slice(0, 120),
            content: btoa(unescape(encodeURIComponent(content)))
          };
          if (body.branch) payload.branch = body.branch;
          if (!current.error && current.sha) payload.sha = current.sha;
          const result = await github(base, token, { method: "PUT", body: JSON.stringify(payload) });
          if (result.error) return response({ error: "GitHub rejected " + path + ": " + result.error, committed: committed.length, files: committed }, result.status, allowed);
          committed.push({ path, sha: result.content?.sha, html_url: result.content?.html_url });
        }
        const repoInfo = await github("/repos/" + body.owner + "/" + body.repo, token);
        const branch = body.branch || repoInfo.default_branch || "main";
        const apkDispatch = await github("/repos/" + body.owner + "/" + body.repo + "/actions/workflows/build-android.yml/dispatches", token, {
          method: "POST", body: JSON.stringify({ ref: branch })
        });
        return response({ ok: true, files_committed: committed.length, files: committed, apk_workflow_triggered: !apkDispatch.error, apk_workflow_message: apkDispatch.error || "Android APK workflow dispatched" }, 200, allowed);
      }

      if (url.pathname === "/api/repos" && request.method === "GET") {
        const page = Math.max(1, Math.min(10, Number(url.searchParams.get("page") || 1)));
        const result = await github("/user/repos?sort=updated&per_page=100&page=" + page, token);
        return response(result.error ? result : result.map(r => ({
          id: r.id, full_name: r.full_name, name: r.name, private: r.private,
          default_branch: r.default_branch, html_url: r.html_url, updated_at: r.updated_at
        })), result.error ? result.status : 200, allowed);
      }

      if (url.pathname === "/api/file" && request.method === "GET") {
        const owner = url.searchParams.get("owner"), repo = url.searchParams.get("repo");
        const path = url.searchParams.get("path") || "";
        const ref = url.searchParams.get("ref") || "";
        if (!owner || !repo || !path || path.includes("..")) return response({ error: "owner, repo and safe path are required" }, 400, allowed);
        const q = new URLSearchParams();
        if (ref) q.set("ref", ref);
        const result = await github("/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo) + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + (q.size ? "?" + q : ""), token);
        return response(result, result.error ? result.status : 200, allowed);
      }

      if (url.pathname === "/api/commit" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || !/^[\w.-]+$/.test(body.owner || "") || !/^[\w.-]+$/.test(body.repo || "") ||
            typeof body.path !== "string" || !body.path || body.path.startsWith("/") || body.path.split("/").includes("..") ||
            typeof body.content !== "string" || typeof body.message !== "string" || !body.message.trim()) {
          return response({ error: "Invalid commit request" }, 400, allowed);
        }
        const payload = { message: body.message, content: btoa(unescape(encodeURIComponent(body.content))) };
        if (body.branch) payload.branch = body.branch;
        if (body.sha) payload.sha = body.sha;
        const result = await github("/repos/" + body.owner + "/" + body.repo + "/contents/" + body.path.split("/").map(encodeURIComponent).join("/"), token, {
          method: "PUT", body: JSON.stringify(payload)
        });
        return response(result.error ? result : { commit: result.commit, content: result.content }, result.error ? result.status : 200, allowed);
      }

      return response({ error: "API route not found" }, 404, allowed);
    }

    // All non-API routes are served by the same Worker as static frontend assets.
    return env.ASSETS.fetch(request);
  }
};
