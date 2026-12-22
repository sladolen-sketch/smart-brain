/**
 * Smart Brain secure model gateway.
 * Deploy as a Cloudflare Worker. Provider credentials belong in Worker secrets,
 * never in the browser or this repository.
 */
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 6000;

function response(data, status = 200, origin = "") {
  const headers = new Headers(JSON_HEADERS);
  headers.set("cache-control", "no-store");
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("vary", "Origin");
    headers.set("access-control-allow-headers", "authorization, content-type");
    headers.set("access-control-allow-methods", "POST, GET, OPTIONS");
    headers.set("access-control-max-age", "86400");
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  return allowed.includes(origin) ? origin : "";
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const modelApiUrl = env.MODEL_API_URL || "https://api.groq.com/openai/v1/chat/completions";
    const modelName = env.MODEL_NAME || "openai/gpt-oss-120b";
    const origin = allowedOrigin(request, env);
    if (request.method === "OPTIONS") {
      if (!origin) return response({ error: "Origin not allowed" }, 403);
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-headers": "authorization, content-type",
        "access-control-allow-methods": "POST, GET, OPTIONS",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }

    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      if (!origin) return response({ error: "Origin not allowed" }, 403);
      return response({ ok: true, modelConfigured: Boolean(modelApiUrl && env.MODEL_API_KEY && modelName) }, 200, origin);
    }
    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return response({ error: "Not found" }, 404, origin);
    }
    if (!origin) return response({ error: "Origin not allowed" }, 403);
    if (!env.APP_ACCESS_TOKEN || !modelApiUrl || !env.MODEL_API_KEY || !modelName) {
      return response({ error: "Gateway is not configured. Add the required Worker secrets and variables." }, 503, origin);
    }

    const auth = request.headers.get("Authorization") || "";
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!constantTimeEqual(supplied, env.APP_ACCESS_TOKEN)) {
      return response({ error: "Unauthorized" }, 401, origin);
    }

    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > MAX_BODY_BYTES) return response({ error: "Request too large" }, 413, origin);

    let body;
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
        return response({ error: "Request too large" }, 413, origin);
      }
      body = JSON.parse(raw);
    } catch {
      return response({ error: "Invalid JSON" }, 400, origin);
    }

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
      return response({ error: "messages must contain between 1 and 30 items" }, 400, origin);
    }
    const messages = body.messages.map(item => {
      if (!item || !["system", "user", "assistant"].includes(item.role) || typeof item.content !== "string") return null;
      const content = item.content.trim();
      if (!content || content.length > MAX_MESSAGE_CHARS) return null;
      return { role: item.role, content };
    });
    if (messages.some(x => x === null)) return response({ error: "Invalid message format or message too long" }, 400, origin);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const upstream = await fetch(modelApiUrl, {
        method: "POST",
        headers: {
          "authorization": `Bearer ${env.MODEL_API_KEY}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: modelName,
          messages,
          temperature: Number.isFinite(body.temperature) ? Math.min(2, Math.max(0.1, body.temperature)) : 0.7,
          stream: false
        }),
        signal: controller.signal
      });
      const payload = await upstream.json().catch(() => null);
      if (!upstream.ok) {
        // Do not forward provider response bodies; they can contain sensitive diagnostics.
        return response({ error: "The model provider returned an error", providerStatus: upstream.status }, 502, origin);
      }
      const answer = payload?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) {
        return response({ error: "The model provider returned an empty response" }, 502, origin);
      }
      return response({ answer: answer.trim(), model: modelName }, 200, origin);
    } catch (error) {
      const timedOut = error?.name === "AbortError";
      return response({ error: timedOut ? "Model request timed out" : "Could not reach the model provider" }, timedOut ? 504 : 502, origin);
    } finally {
      clearTimeout(timeout);
    }
  }
};
