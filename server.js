/**
 * Smart Brain multi-provider API gateway.
 * Provider credentials stay on Render and are never sent to the browser.
 */
const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);
const DEFAULT_PROVIDER = process.env.DEFAULT_AI_PROVIDER || "gemini";
const ALLOWED_ORIGINS = [...new Set([
  ...(process.env.ALLOWED_ORIGINS || "https://sladolen-sketch.github.io").split(",").map(x => x.trim()).filter(Boolean),
  "https://localhost"
])];
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 12000;

const PROVIDERS = {
  gemini: {
    name: "Google Gemini",
    key: "GEMINI_API_KEY",
    model: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
    models: [process.env.GEMINI_MODEL || "gemini-4-hydrogen"],
    kind: "gemini"
  },
  openai: {
    name: "OpenAI",
    key: "OPENAI_API_KEY",
    model: process.env.OPENAI_MODEL || "gpt-4.1",
    models: [process.env.OPENAI_MODEL || "gpt-4.1", "gpt-4.1-mini"],
    url: "https://api.openai.com/v1/chat/completions"
  },
  anthropic: {
    name: "Anthropic Claude",
    key: "ANTHROPIC_API_KEY",
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
    models: [process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5", "claude-haiku-4-5"],
    kind: "anthropic"
  },
  deepseek: {
    name: "DeepSeek",
    key: "DEEPSEEK_API_KEY",
    model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    models: [process.env.DEEPSEEK_MODEL || "deepseek-chat", "deepseek-reasoner"],
    url: "https://api.deepseek.com/chat/completions"
  },
  mistral: {
    name: "Mistral",
    key: "MISTRAL_API_KEY",
    model: process.env.MISTRAL_MODEL || "mistral-large-latest",
    models: [process.env.MISTRAL_MODEL || "mistral-large-latest", "mistral-small-latest"],
    url: "https://api.mistral.ai/v1/chat/completions"
  },
  groq: {
    name: "Groq",
    key: "GROQ_API_KEY",
    model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    models: [process.env.GROQ_MODEL || "llama-3.3-70b-versatile"],
    url: "https://api.groq.com/openai/v1/chat/completions"
  },
  xai: {
    name: "xAI Grok",
    key: "XAI_API_KEY",
    model: process.env.XAI_MODEL || "grok-3-mini",
    models: [process.env.XAI_MODEL || "grok-3-mini"],
    url: "https://api.x.ai/v1/chat/completions"
  },
  openrouter: {
    name: "OpenRouter",
    key: "OPENROUTER_API_KEY",
    model: process.env.OPENROUTER_MODEL || "openrouter/auto",
    models: [process.env.OPENROUTER_MODEL || "openrouter/auto"],
    url: "https://openrouter.ai/api/v1/chat/completions"
  }
};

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

function configuredProviders() {
  return Object.entries(PROVIDERS)
    .filter(([id, p]) => Boolean(process.env[p.key]))
    .map(([id, p]) => ({ id, name: p.name, model: p.model, models: p.models }));
}

function authOk(req) {
  const auth = req.headers.authorization || "";
  const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return safeEqual(supplied, process.env.APP_ACCESS_TOKEN);
}

function normalizeMessages(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_MESSAGES) {
    throw Object.assign(new Error("messages must contain between 1 and 40 items"), { status: 400 });
  }
  const messages = [];
  let system = "";
  for (const item of input) {
    if (!item || !["system", "user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      throw Object.assign(new Error("Invalid message format"), { status: 400 });
    }
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) {
      throw Object.assign(new Error("Message is empty or too long"), { status: 400 });
    }
    if (item.role === "system") system += (system ? "\n\n" : "") + content;
    else messages.push({ role: item.role, content });
  }
  if (!messages.some(m => m.role === "user")) {
    throw Object.assign(new Error("At least one user message is required"), { status: 400 });
  }
  return { messages, system };
}

async function callProvider(providerId, provider, model, messages, system, temperature, signal) {
  const apiKey = process.env[provider.key];
  if (!apiKey) throw Object.assign(new Error(provider.name + " API key is not configured in Render (" + provider.key + ")."), { status: 503 });

  if (provider.kind === "gemini") {
    const contents = messages.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));
    const payload = {
      contents,
      generationConfig: { temperature, maxOutputTokens: 4096 }
    };
    if (system) payload.systemInstruction = { parts: [{ text: system }] };
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(payload), signal }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error("Gemini API: " + (data?.error?.message || "request failed"));
    return {
      answer: (data?.candidates?.[0]?.content?.parts || []).map(p => typeof p.text === "string" ? p.text : "").join("").trim(),
      model: data.modelVersion || model
    };
  }

  if (provider.kind === "anthropic") {
    const payload = {
      model, max_tokens: 4096, temperature,
      system: system || undefined,
      messages: messages.map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }))
    };
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(payload), signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error("Claude API: " + (data?.error?.message || "request failed"));
    return {
      answer: (data?.content || []).filter(p => p.type === "text").map(p => p.text || "").join("\n").trim(),
      model: data.model || model
    };
  }

  const chatMessages = system ? [{ role: "system", content: system }, ...messages] : messages;
  const response = await fetch(provider.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
    body: JSON.stringify({
      model, messages: chatMessages, temperature,
      max_tokens: 4096
    }),
    signal
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(provider.name + " API: " + (data?.error?.message || data?.message || "request failed"));
  return {
    answer: data?.choices?.[0]?.message?.content?.trim() || "",
    model: data?.model || model
  };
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
    return send(res, 200, { ok: true, service: "Smart Brain API", providers: configuredProviders().map(p => p.id) }, origin);
  }
  if (url.pathname === "/api/health" && req.method === "GET") {
    return send(res, 200, { ok: true, modelConfigured: configuredProviders().length > 0, providers: configuredProviders().map(p => p.id) }, origin);
  }
  if (url.pathname === "/api/verify" && req.method === "GET") {
    if (!process.env.APP_ACCESS_TOKEN || configuredProviders().length === 0) {
      return send(res, 503, { error: "Server is not configured. Add APP_ACCESS_TOKEN and at least one provider API key in Render." }, origin);
    }
    if (!authOk(req)) return send(res, 401, { error: "App token does not match the Render APP_ACCESS_TOKEN value." }, origin);
    return send(res, 200, { ok: true, providers: configuredProviders(), defaultProvider: DEFAULT_PROVIDER }, origin);
  }
  if (url.pathname === "/api/models" && req.method === "GET") {
    if (!authOk(req)) return send(res, 401, { error: "Unauthorized" }, origin);
    return send(res, 200, { providers: configuredProviders(), defaultProvider: DEFAULT_PROVIDER }, origin);
  }
  if (url.pathname !== "/api/chat" || req.method !== "POST") return send(res, 404, { error: "Not found" }, origin);
  if (!process.env.APP_ACCESS_TOKEN) return send(res, 503, { error: "APP_ACCESS_TOKEN is not configured in Render." }, origin);
  if (!authOk(req)) return send(res, 401, { error: "Unauthorized: app token does not match" }, origin);

  let body;
  try { body = await readJson(req); }
  catch (error) { return send(res, error.status || 400, { error: error.message }, origin); }

  let normalized;
  try { normalized = normalizeMessages(body.messages); }
  catch (error) { return send(res, error.status || 400, { error: error.message }, origin); }

  const providerId = typeof body.provider === "string" && PROVIDERS[body.provider] ? body.provider : DEFAULT_PROVIDER;
  const provider = PROVIDERS[providerId];
  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim().slice(0, 160) : provider.model;
  if (!provider || !process.env[provider.key]) {
    return send(res, 503, { error: provider ? provider.name + " is not configured. Add " + provider.key + " in Render Environment." : "Selected AI provider is unavailable." }, origin);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 65000);
  try {
    const temperature = Number.isFinite(body.temperature) ? Math.min(1.5, Math.max(0, body.temperature)) : 0.7;
    const result = await callProvider(providerId, provider, model, normalized.messages, normalized.system, temperature, controller.signal);
    if (!result.answer) return send(res, 502, { error: provider.name + " returned an empty response." }, origin);
    return send(res, 200, { answer: result.answer, provider: providerId, providerName: provider.name, model: result.model }, origin);
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    const message = timedOut ? "Model request timed out" : String(error?.message || "Provider request failed").slice(0, 600);
    return send(res, timedOut ? 504 : 502, { error: message }, origin);
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => send(res, 500, { error: "Internal server error" }, req.headers.origin || ""));
});
server.listen(PORT, "0.0.0.0", () => console.log("Smart Brain multi-provider API listening on " + PORT));
