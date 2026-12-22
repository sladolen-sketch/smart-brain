# Smart Brain Core — secure model gateway

This folder contains the first server-side layer for connecting Smart Brain to a real language model. It is intentionally provider-agnostic and uses the OpenAI Chat Completions request/response format.

## What this adds
- Provider API key stays in a server-side Worker secret.
- Separate app access token protects the chat endpoint.
- Exact CORS origin allowlist.
- Request-size, message-count and message-length validation.
- 45-second upstream timeout.
- No chat-body logging and no provider error-body forwarding.
- Health endpoint reveals only whether provider configuration exists.

This is a gateway foundation, not a complete production security system. The app access token is stored on the user's device by the PWA; anyone who obtains that token can use the gateway. Add provider-side spending limits and a stronger per-user identity/rate-limit layer before public distribution. The simple in-memory edge runtime is not used as a durable rate limiter.

## Deploy (Cloudflare Workers)

The Worker defaults to Groq (`https://api.groq.com/openai/v1/chat/completions`, model `openai/gpt-oss-120b`) when `MODEL_API_URL` and `MODEL_NAME` are omitted. You can override them with Worker variables.

1. Use the existing Cloudflare Worker named `smart-brain-core`, or deploy this folder with Wrangler. The entry file is `core/worker.js`. Updating this GitHub file does not automatically deploy the Worker.
2. Set these **non-secret variables** in Worker settings:
   - `ALLOWED_ORIGINS`: exact origin(s), comma-separated. For GitHub Pages use `https://sladolen-sketch.github.io` (no path or trailing slash).
3. Add these as **Worker secrets**, not plain text variables:
   - `MODEL_API_KEY`: API key issued by the model provider.
   - `APP_ACCESS_TOKEN`: a long random token used by your Smart Brain app.
4. Deploy the Worker and copy its HTTPS URL.

Never commit either secret to GitHub. Do not paste the provider key into the PWA.

## Connect the PWA

Open Smart Brain → Settings → AI connection. Paste the Worker URL and the app access token, then save and test the connection. The app sends recent messages to this Worker only after this connection is configured. The local memory-save command remains local.

## API

- `GET /api/health` — CORS-protected configuration check; no secrets or personal data returned.
- `POST /api/chat` — requires `Authorization: Bearer <APP_ACCESS_TOKEN>`.

Request:
```json
{
  "messages": [
    { "role": "user", "content": "Привет!" }
  ]
}
```

Response:
```json
{
  "answer": "Привет! Чем могу помочь?",
  "model": "provider-model-id"
}
```

The provider endpoint must accept the OpenAI-compatible `messages` payload and return `choices[0].message.content`. Providers with a different API format need a small adapter in `worker.js`.

## Important limitations
- The gateway currently does not implement durable per-user rate limiting, account management, streaming, or payment controls.
- The PWA stores its app access token in local browser storage. Treat it as a private personal installation, not a public multi-user app.
- A successful health check means the gateway is configured; it does not guarantee that the provider account has credits or that the selected model is available.
- Provider prices, free tiers, supported models, and data-retention terms vary. Review the chosen provider's current terms before sending private data.
