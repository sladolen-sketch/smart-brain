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
- The app token is stored locally in the browser. Keep this as a personal installation, not a public multi-user service.

## Hosting notes

The Render Blueprint uses the free web-service plan in Frankfurt. Free services can spin down after inactivity and take time to wake up. This affects first-response latency; it does not affect local chats, memory, or tasks.

## Android device capabilities

The app can request browser-supported camera, microphone, geolocation and notification permissions after a user action. It cannot silently control arbitrary Android apps, tap arbitrary screen controls, read private app data, or bypass Android permission prompts. Broader automation requires a separate native Android app and OS-level permissions.

## Data and privacy

Chats, memory, tasks and settings are stored in the browser on this device. Export backups regularly. The app token is stored locally in the browser; keep it private.
