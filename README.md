# Smart Brain 2.1

Smart Brain is an evolving personal AI workspace. This repository currently contains a mobile-first Progressive Web App (PWA) prototype.

## Available now
- Separate conversations with local history and titles.
- Local personal memory with categories and keyword search.
- Simple task list with completion states.
- Dark, light, and device-based themes.
- Export and import of a JSON backup.
- Responsive mobile interface and offline app shell.

## Important: current intelligence level
The chat currently uses a small local rule-based responder and keyword retrieval from saved memory. It is **not** a trained neural network and is **not connected** to a cloud language model. The interface does not send chat data to an AI provider.

## Data and privacy
- Conversations, memory, tasks, and settings are stored in the browser's localStorage on the device.
- Clearing browser/site data can erase this information. Export a backup regularly.
- Importing a backup replaces the current local data after confirmation.
- Do not put secret API keys in this public repository or in browser JavaScript.

## Smart Brain Core gateway
A first provider-agnostic Cloudflare Worker gateway is now in `core/`. It validates requests, checks an app token, restricts browser origins, and keeps the model provider key server-side. The PWA has Settings → AI connection fields for the Worker URL and app token. See [`core/README.md`](core/README.md) for deployment steps. The app remains local until a Worker and provider are configured.

## Next engineering stages
1. Add model selection, streaming responses, usage/error handling, and privacy controls.
3. Add optional speech and image/file workflows.
4. Add integrations only through supported APIs and with user authorization.
5. Research small local models that can realistically run on Android hardware.

## GitHub Pages deployment
In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose branch **main** and folder **/(root)**, then save. GitHub Pages will publish the static PWA at:

`https://sladolen-sketch.github.io/smart-brain/`

After the deployment finishes, open the URL in Chrome on Android and use the browser menu to install/add the app to the home screen.

## Files
- `index.html` — app structure
- `styles.css` — responsive visual design and themes
- `app.js` — local app state, memory, tasks, chat and backup logic
- `manifest.webmanifest` — PWA metadata
- `sw.js` — offline cache
- `icons/` — app icons
