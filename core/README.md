# Smart Brain Worker

Secure personal gateway for Cloudflare Workers AI.

## Configuration
- Worker name: `smart-brain-core`
- Entry point: `worker.js`
- AI binding: `AI` (Workers AI)
- Variable: `ALLOWED_ORIGINS=https://sladolen-sketch.github.io`
- Secret: `APP_ACCESS_TOKEN` (long random private app token)
- Default model: `@cf/zai-org/glm-4.7-flash`

No external model-provider API key is required. The model runs through the Cloudflare Workers AI binding.

## Dashboard deployment
In Cloudflare Dashboard → Workers & Pages → smart-brain-core → Settings → Bindings, add a Workers AI binding with variable name exactly `AI`. Save and deploy the Worker. GitHub updates do not deploy the Worker automatically.

## Wrangler
The adjacent `wrangler.toml` includes:
```toml
[ai]
binding = "AI"
```
Deploy from this folder with Wrangler if you use that workflow.

## API
- `GET /api/health`: checks origin and whether AI binding is present.
- `POST /api/chat`: requires `Authorization: Bearer <APP_ACCESS_TOKEN>` and a JSON body containing `messages` and optional `temperature`.

Keep the app token secret. CORS is not authentication. Do not publish a personal shared-token installation for multiple users.
