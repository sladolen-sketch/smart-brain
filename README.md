# Smart Brain 3.0

Smart Brain is a mobile-first personal AI workspace PWA.

## Version 3.0
- Redesigned responsive dashboard and mobile navigation.
- Chat history, local personal memory, task planner, backup export/import.
- Personalization: theme, assistant name, response style, model temperature, optional speech output.
- Android browser capabilities with explicit user-triggered permission requests: microphone, camera preview, geolocation, notifications and vibration.
- Quick links to supported external apps/sites.
- Secure Cloudflare Worker gateway for connecting an OpenAI-compatible model provider.

## AI provider status
The app does not include a model API key and does not connect directly to a provider from browser JavaScript. The recommended next provider is Groq. Its API is OpenAI-compatible:
- Endpoint: https://api.groq.com/openai/v1/chat/completions
- Model: openai/gpt-oss-120b

Free access is subject to Groq's current organization-level rate limits and model availability. Check your Groq console before relying on a quota. The provider key must be stored as a Cloudflare Worker secret named MODEL_API_KEY.

## Cloudflare Worker
The source is in `core/worker.js`. The deployed Worker is expected to be named `smart-brain-core`.
Set these production variables:
- `ALLOWED_ORIGINS`: `https://sladolen-sketch.github.io`
- `MODEL_API_URL` and `MODEL_NAME` default to Groq (`https://api.groq.com/openai/v1/chat/completions`, `openai/gpt-oss-120b`) if omitted.

Set these production secrets:
- `MODEL_API_KEY`: Groq API key
- `APP_ACCESS_TOKEN`: a separate long random app token

Never commit either secret to GitHub or paste it into the chat. Deploy the updated Worker source separately in Cloudflare; updating GitHub does not automatically redeploy the Worker.

## Android capabilities and limits
The PWA can request browser-supported capabilities only after a user action and, where required, browser permission. Camera and microphone use browser media APIs; geolocation uses the browser location permission; notifications depend on browser/platform support; vibration depends on device/browser support. A website cannot silently control arbitrary Android apps, tap arbitrary screen controls, read private app data, or bypass Android permission prompts. Deeper automation would require a separate native Android app and explicit OS-level permissions.

## Local data
Chats, memory, tasks and preferences are stored in the browser's local storage. Clearing site data can erase them. Export a backup regularly. The app-token is stored on this device only; keep this as a private personal installation, not a public multi-user service.

## GitHub Pages
Published app:
https://sladolen-sketch.github.io/smart-brain/

After GitHub Pages updates, close and reopen the installed PWA or refresh the site to load the new service-worker cache.

## Files
- `index.html` — app structure
- `styles.css` — responsive visual design
- `app.js` — application logic, local state, chat and device APIs
- `sw.js` — offline cache
- `manifest.webmanifest` — PWA metadata
- `core/worker.js` — secure provider gateway
