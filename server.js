/**
 * Smart Brain API gateway for Render + Google Gemini Developer API.
 * Secrets are read only from environment variables; never expose them to the browser.
 */
const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);
const MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
const ALLOWED_ORIGINS = [...new Set([
  ...(process.env.ALLOWED_ORIGINS || "https://sladolen-sketch.github.io").split(",").map(x => x.trim()).filter(Boolean),
  "https://localhost"
])];
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 6000;

function send(res, status, data, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
    headers["Access-Control-Allow-Headers"] = "authorization, content-type";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Max-Age"] = "86400";
  }
  res.writeHead(status, headers);
  res.end(data === null ? "" : JSON.stringify(data));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("Request too large"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}

async function handle(req, res) {
  const origin = req.headers.origin || "";
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return send(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") {
    if (!origin || !ALLOWED_ORIGINS.includes(origin)) return send(res, 403, { error: "Origin not allowed" });
    return send(res, 204, null, origin);
  }

  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/" && req.method === "GET") {
    return send(res, 200, { ok: true, service: "Smart Brain API", model: MODEL }, origin);
  }
  if (url.pathname === "/api/health" && req.method === "GET") {
    const configured = Boolean(process.env.APP_ACCESS_TOKEN && process.env.GEMINI_API_KEY);
    return send(res, 200, { ok: true, modelConfigured: configured, model: MODEL }, origin);
  }
  if (url.pathname === "/api/verify" && req.method === "GET") {
    if (!process.env.APP_ACCESS_TOKEN || !process.env.GEMINI_API_KEY) {
      return send(res, 503, { error: "Server is not configured. Add APP_ACCESS_TOKEN and GEMINI_API_KEY in Render." }, origin);
    }
    const auth = req.headers.authorization || "";
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!safeEqual(supplied, process.env.APP_ACCESS_TOKEN)) {
      return send(res, 401, { error: "App token does not match the Render APP_ACCESS_TOKEN value." }, origin);
    }
    return send(res, 200, { ok: true, modelConfigured: true, model: MODEL }, origin);
  }
  if (url.pathname !== "/api/chat" || req.method !== "POST") {
    return send(res, 404, { error: "Not found" }, origin);
  }
  if (!process.env.APP_ACCESS_TOKEN || !process.env.GEMINI_API_KEY) {
    return send(res, 503, { error: "Server is not configured. Add APP_ACCESS_TOKEN and GEMINI_API_KEY in Render." }, origin);
  }
  const auth = req.headers.authorization || "";
  const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!safeEqual(supplied, process.env.APP_ACCESS_TOKEN)) {
    return send(res, 401, { error: "Unauthorized: app token does not match" }, origin);
  }

  let body;
  try { body = await readJson(req); }
  catch (error) { return send(res, error.status || 400, { error: error.message }, origin); }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
    return send(res, 400, { error: "messages must contain between 1 and 30 items" }, origin);
  }

  const messages = [];
  let systemText = "";
  for (const item of body.messages) {
    if (!item || !["system", "user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return send(res, 400, { error: "Invalid message format" }, origin);
    }
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) return send(res, 400, { error: "Message is empty or too long" }, origin);
    if (item.role === "system") systemText += (systemText ? "\n\n" : "") + content;
    else messages.push({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: content }] });
  }
  if (!messages.length) return send(res, 400, { error: "At least one user message is required" }, origin);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);
  try {
    const payload = {
      contents: messages,
      generationConfig: {
        temperature: Number.isFinite(body.temperature) ? Math.min(1.5, Math.max(0.1, body.temperature)) : 0.7,
        maxOutputTokens: 2048
      }
    };
    if (systemText) payload.systemInstruction = { parts: [{ text: systemText }] };

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(MODEL) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify(payload),
        signal: controller.signal
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMessage = result?.error?.message;
      const message = typeof providerMessage === "string" ? providerMessage.slice(0, 500) : "Gemini API request failed";
      return send(res, response.status === 429 ? 429 : 502, { error: "Gemini API: " + message }, origin);
    }
    const answer = (result?.candidates?.[0]?.content?.parts || [])
      .map(part => typeof part.text === "string" ? part.text : "")
      .join("").trim();
    if (!answer) return send(res, 502, { error: "Gemini returned an empty response" }, origin);
    return send(res, 200, { answer, model: result.modelVersion || MODEL }, origin);
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return send(res, timedOut ? 504 : 502, { error: timedOut ? "Model request timed out" : "Could not reach Gemini API" }, origin);
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => send(res, 500, { error: "Internal server error" }, req.headers.origin || ""));
});
server.listen(PORT, "0.0.0.0", () => console.log("Smart Brain API listening on " + PORT));
