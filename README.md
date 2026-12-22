# Smart Brain 4.0

Mobile-first personal AI workspace PWA with local chat history, personal memory, task planner, device-permission controls, backup/restore, and customizable assistant settings.

## AI engine — Cloudflare Workers AI
Smart Brain now uses Cloudflare Workers AI directly through a Worker binding. No Groq, OpenRouter, or separate model-provider API key is required.

- Worker: `smart-brain-core`
- Model: `@cf/zai-org/glm-4.7-flash`
- Free Workers AI allocation: 10,000 Neurons/day on Workers Free, subject to model-specific availability and daily limits.
- Official pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Official model details: https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/

## Cloudflare setup
1. Open Worker `smart-brain-core` in Cloudflare.
2. Add a Workers AI binding named exactly `AI` in Settings → Bindings → Workers AI.
3. Keep `ALLOWED_ORIGINS=https://sladolen-sketch.github.io`.
4. Keep a long random `APP_ACCESS_TOKEN` secret. This is the private app password, not a model API key.
5. Deploy the updated Worker source. GitHub changes do not automatically deploy the Cloudflare Worker.
6. In Smart Brain, open Connections, use the prefilled Worker URL, enter the same app token, save and test.

The Wrangler config includes `[ai] binding = "AI"` for deployments using Wrangler. For a dashboard-managed Worker, create the binding in the dashboard as well.

## Android device capabilities
The app can request browser-supported camera, microphone, geolocation and notification permissions after a user action. It cannot silently control arbitrary Android apps, tap arbitrary screen controls, read private app data, or bypass Android permission prompts. Broader automation requires a separate native Android app and OS-level permissions.

## Data and privacy
Chats, memory, tasks and settings are stored in the browser on this device. Export backups regularly. The app token is stored locally in the browser; keep this as a private personal installation, not a public shared service.
