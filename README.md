# Smart Brain 4.1

Mobile-first personal AI workspace PWA with local chat history, personal memory, task planner, device-permission controls, backup/restore, and customizable assistant settings.

## AI engine — Render + Google Gemini

The PWA calls a private Node.js API gateway hosted on Render. The gateway calls the Google Gemini Developer API. Provider credentials stay on the server and are never sent to the browser.

- Render Blueprint: `render.yaml`
- Server entry point: `server.js`
- Default model: `gemini-4-hydrogen`
- API routes: `GET /api/health`, `POST /api/chat`
- Required Render secrets: `APP_ACCESS_TOKEN`, `GEMINI_API_KEY`
- Allowed browser origin: `https://sladolen-sketch.github.io`

## Deploy on Render

1. Open https://render.com/ and sign in with GitHub.
2. Choose **New → Blueprint** and select `sladolen-sketch/smart-brain`.
3. Render detects the root `render.yaml` and proposes the `smart-brain-api-sladolen` web service.
4. During setup, enter `GEMINI_API_KEY` from https://aistudio.google.com/apikey.
5. For `APP_ACCESS_TOKEN`, generate a 64-character token in Smart Brain → Connections and paste it into the Render Blueprint setup. Keep it private.
6. Create the Blueprint and wait for the service deploy to finish.
7. In Smart Brain → Connections, use `https://smart-brain-api-sladolen.onrender.com`, enter the same app token, save, then test the connection.

If the Blueprint has already been created and a secret must be changed later, edit it under the Render service's Environment page and redeploy.

## Security

- Never commit `GEMINI_API_KEY` or `APP_ACCESS_TOKEN`.
- Never put the Gemini API key into the PWA.
- The API gateway validates the app token, restricts CORS to the GitHub Pages origin, limits request size and message count, and applies an upstream timeout.
- In the Android APK, the app token is migrated into AES-GCM encrypted Android Keystore-backed storage; the plaintext is removed from the app's persistent WebView storage after successful migration. The PWA/browser fallback still stores the token in browser local storage, so keep it on a trusted personal device.

## Cloud execution boundary

A durable cloud-side agent queue is not enabled yet. The current Render API is a free web service and can spin down while idle; it is not a persistent worker. A free Render Key Value instance loses all queued data on restart, and a free Render Postgres database expires after 30 days, so neither is suitable as the long-term source of truth for unattended tasks. Render Workflows provides managed durable orchestration, but its task compute and temporary run-data retention are billed per use. Do not provision or invoke billable cloud workflows without explicit cost approval. Until then, the cloud API can answer requests when available, but Android app interaction still requires the phone to be powered on, unlocked where needed, connected, and permitted by Android.

## Hosting notes

The Render Blueprint uses the free web-service plan in Frankfurt. Free services can spin down after inactivity and take time to wake up. This affects first-response latency; it does not affect local chats, memory, or tasks.

## Android device capabilities

The app can request browser-supported camera, microphone, geolocation and notification permissions after a user action. The Android APK includes an opt-in AccessibilityService bridge for visible UI inspection and interaction, plus Android intents for launching apps and opening ordinary web URLs. Users must explicitly enable the service in Android settings. It cannot bypass app logins, protected screens, OS permission prompts, or private app sandboxes. Website interaction uses the browser visible accessibility tree; sites that block automation or expose no accessible controls may require manual interaction. A system share-sheet action can hand text to any installed app, but the user chooses the destination app and recipient in Android's own chooser.

The native agent supports user-started, bounded task sessions. Keep the service visible and cancellable; do not use AccessibilityService to bypass platform security or hide activity. Google Play restricts autonomous decision-making through AccessibilityService for apps that are not qualifying assistive technologies, so distribution and intended-use disclosures must be reviewed before Play publication.

## Data and privacy

Chats, memory, tasks and settings are stored in the browser on this device. Export backups regularly. Android APK builds store the API token encrypted with Android Keystore; browser/PWA builds use local storage as a compatibility fallback.


## Multiple AI providers

The Render API gateway supports these providers. Add only the provider keys you want to enable under the Render service's **Environment** page; keys remain on the server:

- `GEMINI_API_KEY` — Google Gemini (required for the current default)
- `OPENAI_API_KEY` — OpenAI
- `ANTHROPIC_API_KEY` — Claude
- `DEEPSEEK_API_KEY` — DeepSeek
- `MISTRAL_API_KEY` — Mistral
- `XAI_API_KEY` — xAI Grok
- `OPENROUTER_API_KEY` — OpenRouter; Smart Auto uses only the free `openrouter/free` route and fails closed if it is unavailable; it never falls back to a metered provider

Optional model overrides: `GEMINI_MODEL`, `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `DEEPSEEK_MODEL`, `MISTRAL_MODEL`, `XAI_MODEL`, `OPENROUTER_MODEL`. The app discovers configured providers from the authenticated `GET /api/models` endpoint. Provider API keys must never be placed in frontend code or sent in chat.

## Offline knowledge and local inference — planned

The PWA caches its application shell and keeps chat history and personal memory on-device. It also has an IndexedDB-backed offline document library for TXT, Markdown, JSON, CSV, and HTML files (up to 10 MB per imported file). Relevant passages can be retrieved locally and added as context to online AI requests; with no network, Smart Brain can show matching excerpts but cannot yet generate a full model answer. A downloadable local language model and a larger curated reference library are still planned. Full offline answers require a local inference runtime/model compatible with the Android device plus offline reference documents/indexes. Model assets can be large, so device compatibility, free storage, model licensing, and download controls must be handled before enabling local model downloads.


## Image and video creation

The Creative Studio includes Meta Muse Image 2 and Muse Video 2 request flows. To enable them, add `META_API_KEY` to the Render service Environment and wait for the service to become LIVE. The browser never receives the provider key; it calls the authenticated Smart Brain API. Image generation returns a WebP preview. Video generation is asynchronous and the app polls the job before downloading its MP4. Usage is subject to Meta API access, pricing, rate limits, and content policies.

## Smart Brain Core model experiments

See [model-lab/README.md](model-lab/README.md). The starter experiment fine-tunes an open Qwen3 base with LoRA using manually curated JSONL examples. It does not train a foundation model from scratch and does not run training on the phone. The app's Model Lab collects only examples explicitly added by the user and exports them as JSONL.


## Smart Auto routing

For new installations, the model selector starts in **Smart Auto** mode. The Render gateway routes requests by task type (general, coding, reasoning, creative) to the highest-priority provider whose API key is configured. You can still select a provider/model manually. Auto routing does not activate providers without their own keys; add provider secrets only in Render Environment.

## Local model target

The confirmed device target is **Samsung Galaxy A52 4G (SM-A525F/DS, Snapdragon 720G, 8 GB RAM)**. The first native smoke-test target is **Qwen3-0.6B Q4_0 GGUF** (about 429 MB) to validate the native bridge and end-to-end inference. After that works on the phone, test a stronger **1–2B Q4** model, then consider 2–3B only if measured memory, speed and thermal behavior allow it. A 4B model is an experiment only, not the baseline. The Android build now includes an integration path for the @cantoo/capacitor-llama bridge (llama.cpp), Capacitor Filesystem and File Transfer. The Device page offers an explicit download/load/test flow for the first 429 MB Qwen3-0.6B Q4_0 GGUF model. This is a small runtime smoke-test model, not the final intelligence target. The integration must still pass the Android CI build and be tested on the physical SM-A525F/DS before claiming working offline inference. The PWA browser build does not receive the native engine.


### Native Android local inference

The APK workflow installs the Capacitor 7-compatible @cantoo/capacitor-llama 0.1.x bridge (llama.cpp), @capacitor/filesystem 7 and @capacitor/file-transfer 1.x. It bundles the native engine adapter into the APK only; the hosted PWA remains independent. In Device → Local Engine, the user explicitly downloads the Qwen3 0.6B Q4_0 GGUF file from the official ggml-org Hugging Face repository (about 429 MB), loads it into RAM, and can run a short local test. The chat path uses the local model when offline and falls back to it if an online request fails. The model file is stored in the app-private data directory and can be unloaded or deleted. Physical-device validation is still required: Android CI success alone does not prove runtime compatibility, speed or thermal stability on Snapdragon 720G.


## Native Android automation bridge — first milestone

The Android APK includes a native Capacitor plugin, `smart-brain-android-automation`, registering an Android AccessibilityService. On the Device page, the user can open Android Accessibility settings and enable the Smart Brain service. The bridge exposes service status, a privacy-filtered UI-node snapshot, exact-text click (only when the selector matches exactly one node), text entry into a uniquely identified editable non-password field, scrolling, global Back/Home, and launching an installed app by package name.

The AccessibilityService is an Android system capability: the user must enable it in Settings; the app cannot silently grant itself that access. The native foreground agent stores its task configuration in the encrypted Android Keystore-backed session store, can continue independently of the WebView, waits for the device to be unlocked, and uses an Android recovery receiver to retry a saved session after eligible process/service interruptions. Android still controls whether a foreground service or alarm may run: force-stop, reboot timing, OEM battery policies, missing Accessibility permission, and restricted screens can prevent or delay recovery. The agent now stops and clears a session after five consecutive failures instead of retrying a permanently broken task forever. Password fields and their contents are excluded from screen snapshots. High-risk payment, purchase, deletion, uninstall, reset, and security-change actions are blocked in the native executor. Telegram send-like buttons still require an exact recipient and an explicit final-send flag, but the recipient visibility check is a conservative heuristic, not a guarantee of identity. A successful UI click is not proof that a remote action completed; verify the resulting screen state.


## Autonomous UI task runner and Android credential vault

The Device page starts a native foreground agent that asks the configured AI gateway for one action at a time and observes the accessibility tree after each action. The session is time-bounded (1–720 minutes) and stops on ambiguous selectors, unavailable UI access, user cancellation, deadline expiry, or five consecutive failures. Actions include launching apps, inspecting, exact-selector tapping, entering ordinary text, scrolling, Back/Home, waiting, and filling a password field from the encrypted native vault. High-risk payment, purchase, deletion, uninstall, reset, and security-change actions are blocked by the native executor. Telegram send-like buttons require an explicit final-send flag and an exact recipient visible in the current screen snapshot. This is a conservative heuristic, not a guarantee of correct identity or remote delivery.

Vault secrets and the API access token are encrypted with AES-GCM using a non-exportable Android Keystore AES key and stored in app-private SharedPreferences. Vault secret values are never returned to JavaScript or included in the model prompt. The API token is decrypted into app memory only when the app needs to authenticate requests; after migration, its plaintext copy is removed from persistent WebView storage. The browser/PWA fallback still uses browser local storage. The native foreground agent can run independently of the WebView and attempt OS-managed recovery after eligible service/process interruptions; it is not guaranteed to survive force-stop, reboot restrictions, OEM battery killing, or Android policy limits. Telegram user-account authorization, Telegram API credentials, and site-specific login flows still require their respective account/session setup.


## Offline power tools — 25 utilities

The Tools page includes a mobile-friendly offline workshop with 25 utilities: text cleanup, line sorting/deduplication, case conversion, text statistics, email/link/hashtag extraction, keyword frequency, URL slugs, JSON formatting/minification, UTF-8 Base64, URL encoding, CSV/JSON conversion, checklists, and numbered lists. Processing is local in the browser; text is not uploaded. Results can be copied or downloaded as TXT.

## Samsung Galaxy A52: расширенный режим управления

The Android device panel reads the actual manufacturer, model, Android API level, security patch and build fingerprint from the handset. This avoids assuming that every Galaxy A52 regional variant has the same firmware.

Optional Shizuku companion support:
- Includes the official Shizuku API 13.1.5 and provider dependency.
- Detects whether the Shizuku manager is installed, whether its Binder server is alive, whether Smart Brain has been granted permission, and whether the backend is ADB (UID 2000) or root (UID 0).
- Can open the manager and request Shizuku permission through its official permission dialog; this is always user-approved.
- Provides links to the official setup guide and API documentation.
- Opens Android Developer Options so the owner can enable Wireless debugging and pair Shizuku.
- Does **not** silently enable debugging, start an ADB server, root the phone, grant Shizuku permissions, or execute arbitrary shell commands. Shizuku's ADB identity is limited and its server must be started by the owner; on non-rooted devices it generally needs restarting after reboot.
- Samsung Auto Blocker can restrict USB/Wi-Fi debugging on supported firmware. The app explains this possibility but never disables it automatically.

The Galaxy A52 family is documented for Android 14. Samsung's published security-patch support dates vary by model and region, so the in-app device profile is the source of truth for an individual handset. Samsung DeX is not listed for the A52 in Samsung's current compatibility FAQ; do not assume wired DeX is available. Good Lock modules are optional and region/model dependent, not a prerequisite for automation.

References:
- https://doc.samsungmobile.com/SM-A525F/018189210320/eng.html
- https://www.samsungknox.com/en/knox-platform/supported-devices/2.4%2B%2B
- https://shizuku.rikka.app/
- https://github.com/RikkaApps/Shizuku-API
- https://developer.android.com/guide/components/activities/secure-bal
- https://www.samsung.com/us/support/answer/ANS10001972/

Android APK minimum supported version is API 24 (Android 7.0) because the optional Shizuku API integration requires API 24. Galaxy A52 on Android 14 is within the supported range. The PWA/web build is unaffected.

The CI debug APK uses the package ID `com.smartbrain.personal.beta` so it can be installed alongside an existing Smart Brain app without replacing its private data. It is a test build, not an in-place update. In-place updates require the original app signing key and matching application ID.
