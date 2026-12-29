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
    model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
    models: [process.env.DEEPSEEK_MODEL || "deepseek-flash", "deepseek-v4-pro"],
    url: "https://api.deepseek.com/chat/completions"
  },
  mistral: {
    name: "Mistral",
    key: "MISTRAL_API_KEY",
    model: process.env.MISTRAL_MODEL || "mistral-large-latest",
    models: [process.env.MISTRAL_MODEL || "mistral-large-latest", "mistral-small-latest"],
    url: "https://api.mistral.ai/v1/chat/completions"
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
    model: process.env.OPENROUTER_MODEL || "openrouter/free",
    models: [process.env.OPENROUTER_MODEL || "openrouter/free"],
    url: "https://openrouter.ai/api/v1/chat/completions"
  },
  together: {
    name: "Together AI",
    key: "TOGETHER_API_KEY",
    model: process.env.TOGETHER_MODEL || "Qwen/Qwen3.5-9B",
    models: [process.env.TOGETHER_MODEL || "Qwen/Qwen3.5-9B"],
    url: "https://api.together.ai/v1/chat/completions"
  },
  fireworks: {
    name: "Fireworks AI",
    key: "FIREWORKS_API_KEY",
    model: process.env.FIREWORKS_MODEL || "accounts/fireworks/models/llama-v3p3-70b-instruct",
    models: [process.env.FIREWORKS_MODEL || "accounts/fireworks/models/llama-v3p3-70b-instruct"],
    url: "https://api.fireworks.ai/inference/v1/chat/completions"
  },
  cerebras: {
    name: "Cerebras",
    key: "CEREBRAS_API_KEY",
    model: process.env.CEREBRAS_MODEL || "qwen-3.8-27b",
    models: [process.env.CEREBRAS_MODEL || "qwen-3.8-27b"],
    url: "https://api.cerebras.ai/v1/chat/completions"
  },
  huggingface: {
    name: "Hugging Face Inference",
    key: "HF_TOKEN",
    model: process.env.HF_MODEL || "deepseek-ai/DeepSeek-V4.1-Flash",
    models: [process.env.HF_MODEL || "deepseek-ai/DeepSeek-V4.1-Flash"],
    url: "https://router.huggingface.co/v1/chat/completions"
  },
  nebius: {
    name: "Nebius AI",
    key: "NEBIUS_API_KEY",
    model: process.env.NEBIUS_MODEL || "meta-llama/Meta-Llama-3.1-70B-Instruct",
    models: [process.env.NEBIUS_MODEL || "meta-llama/Meta-Llama-3.1-70B-Instruct"],
    url: "https://api.tokenfactory.nebius.com/v1/chat/completions"
  },
  zai: {
    name: "Z.ai · GLM",
    key: "ZAI_API_KEY",
    model: process.env.ZAI_MODEL || "glm-5.3",
    models: [process.env.ZAI_MODEL || "glm-5.3"],
    url: "https://open.bigmodel.cn/api/paas/v4/chat/completions"
  },
  siliconflow: {
    name: "SiliconFlow",
    key: "SILICONFLOW_API_KEY",
    model: process.env.SILICONFLOW_MODEL || "deepseek-ai/DeepSeek-V3",
    models: [process.env.SILICONFLOW_MODEL || "deepseek-ai/DeepSeek-V3"],
    url: "https://api.siliconflow.cn/v1/chat/completions"
  },
  cohere: {
    name: "Cohere",
    key: "COHERE_API_KEY",
    model: process.env.COHERE_MODEL || "command-a-03-2025",
    models: [process.env.COHERE_MODEL || "command-a-03-2025"],
    url: "https://api.cohere.com/compatibility/v1/chat/completions"
  },
  minimax: {
    name: "MiniMax",
    key: "MINIMAX_API_KEY",
    model: process.env.MINIMAX_MODEL || "MiniMax-M2.1",
    models: [process.env.MINIMAX_MODEL || "MiniMax-M2.1"],
    url: "https://api.minimax.io/v1/chat/completions"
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
function chooseAutoProvider(messages) {
  const prompt = [...messages].reverse().find(m => m.role === "user")?.content || "";
  const text = prompt.toLowerCase();
  let task = "general";
  let priorities = ["openrouter", "gemini", "anthropic", "openai", "deepseek", "mistral", "xai", "together", "fireworks", "cerebras", "huggingface", "nebius", "zai", "siliconflow", "cohere", "minimax"];
  if (/(код|программ|javascript|python|typescript|sql|debug|отлад|алгоритм|функци[яи]|скрипт|разработ)/i.test(text)) {
    task = "coding";
    priorities = ["openrouter", "deepseek", "anthropic", "openai", "gemini", "cerebras", "together", "fireworks", "mistral", "xai", "nebius", "zai"];
  } else if (/(докажи|доказательств|логик|математ|уравнен|рассужд|сравни варианты|сложн(ая|ую) задач|проанализируй)/i.test(text)) {
    task = "reasoning";
    priorities = ["openrouter", "deepseek", "gemini", "anthropic", "openai", "cerebras", "mistral", "together", "fireworks", "xai", "zai"];
  } else if (/(придумай|истори[яю]|сценари|стих|рекламн|креатив|слоган|дизайн|иде[яи])/i.test(text)) {
    task = "creative";
    priorities = ["openrouter", "gemini", "openai", "anthropic", "xai", "mistral", "deepseek", "together", "fireworks", "minimax", "zai"];
  }
  // Smart Auto is deliberately free-only: never silently fall back to a metered provider.
  const available = new Set(configuredProviders().map(p => p.id));
  const providerId = available.has("openrouter") ? "openrouter" : "";
  if (!providerId) return { providerId: "", model: "", task, reason: "Для Smart Auto нужен настроенный OpenRouter free route; платного fallback нет." };
  const provider = PROVIDERS[providerId];
  // Prefer a known low-latency free model for agent planning; the dynamic free router
  // can select slower reasoning/VL models and exceed Android task time budgets.
  let model = process.env.SMART_AUTO_MODEL || "nvidia/nemotron-3.5-lightning:free";
  if (task === "reasoning" && providerId === "deepseek" && provider.models.includes("deepseek-v4-pro")) model = "deepseek-v4-pro";
  return { providerId, model, task, reason: "Smart Auto использует только бесплатный OpenRouter free route; платного fallback нет." };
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
  const choice = data?.choices?.[0];
  const rawContent = choice?.message?.content;
  const answer = typeof rawContent === "string"
    ? rawContent.trim()
    : Array.isArray(rawContent)
      ? rawContent.map(part => typeof part === "string" ? part : (typeof part?.text === "string" ? part.text : "")).join("").trim()
      : "";
  if (!answer) {
    const diagnostic = " (model=" + String(data?.model || model).slice(0, 100)
      + ", choices=" + (Array.isArray(data?.choices) ? data.choices.length : 0)
      + ", finish_reason=" + String(choice?.finish_reason || "none").slice(0, 40)
      + ", content_type=" + (Array.isArray(rawContent) ? "array" : rawContent === null ? "null" : typeof rawContent) + ")";
    throw new Error(provider.name + " returned an empty response" + diagnostic + ".");
  }
  return { answer, model: data?.model || model };
}


async function metaRequest(path, options = {}) {
  const key = process.env.META_API_KEY;
  if (!key) throw Object.assign(new Error("Добавь META_API_KEY в Render Environment."), { status: 503 });
  return fetch("https://api.meta.ai/v1" + path, {
    ...options,
    headers: { "Authorization": "Bearer " + key, ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) }
  });
}
function mediaSend(res, status, data, origin, contentType) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin; headers["Vary"] = "Origin";
    headers["Access-Control-Allow-Headers"] = "authorization, content-type";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
  }
  headers["Content-Type"] = contentType || "application/json; charset=utf-8";
  res.writeHead(status, headers); res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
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
    return send(res, 200, { providers: [{ id: "auto", name: "Smart Auto · выбор модели под задачу", model: "auto", models: ["auto"] }, ...configuredProviders()], catalog: Object.entries(PROVIDERS).map(([id, p]) => ({ id, name: p.name, key: p.key, configured: Boolean(process.env[p.key]) })), defaultProvider: "auto" }, origin);
  }
  if (url.pathname.startsWith("/api/media/")) {
    if (!authOk(req)) return send(res, 401, { error: "Unauthorized" }, origin);
    if (!process.env.META_API_KEY) return send(res, 503, { error: "Добавь META_API_KEY в Render Environment для генерации изображений и видео." }, origin);
    if (url.pathname === "/api/media/image" && req.method === "POST") {
      let body; try { body = await readJson(req); } catch (error) { return send(res, error.status || 400, { error: error.message }, origin); }
      const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 5000) : "";
      const size = ["1024x1024", "1280x720", "720x1280", "1536x1024", "1024x1536"].includes(body.size) ? body.size : "1024x1024";
      if (!prompt) return send(res, 400, { error: "Опиши изображение." }, origin);
      try {
        const upstream = await metaRequest("/images/generations", { method: "POST", body: JSON.stringify({ model: "muse-image-2.0", prompt, size, n: 1, output_format: "webp" }) });
        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) return send(res, upstream.status, { error: data?.error?.message || data?.message || "Image generation failed" }, origin);
        const image = data?.data?.[0]?.b64_json;
        if (!image) return send(res, 502, { error: "Провайдер не вернул изображение." }, origin);
        return send(res, 200, { image, mimeType: "image/webp", model: "muse-image-2.0" }, origin);
      } catch (error) { return send(res, error.status || 502, { error: error.message || "Image generation failed" }, origin); }
    }
    if (url.pathname === "/api/media/video" && req.method === "POST") {
      let body; try { body = await readJson(req); } catch (error) { return send(res, error.status || 400, { error: error.message }, origin); }
      const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 5000) : "";
      const duration = Number.isInteger(body.duration) ? Math.min(30, Math.max(4, body.duration)) : 8;
      const ratio = ["16:9", "9:16", "4:3", "3:4", "1:1", "21:9"].includes(body.ratio) ? body.ratio : "9:16";
      if (!prompt) return send(res, 400, { error: "Опиши видео." }, origin);
      try {
        const upstream = await metaRequest("/videos", { method: "POST", body: JSON.stringify({ model: "muse-video-2.0", prompt, duration, ratio, resolution: "720p" }) });
        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) return send(res, upstream.status, { error: data?.error?.message || data?.message || "Video generation failed" }, origin);
        return send(res, 202, { id: data.id || data.video_id, status: data.status || "queued", model: "muse-video-2.0" }, origin);
      } catch (error) { return send(res, error.status || 502, { error: error.message || "Video generation failed" }, origin); }
    }
    const videoMatch = url.pathname.match(/^\/api\/media\/video\/([A-Za-z0-9_-]+)(\/content)?$/);
    if (videoMatch && req.method === "GET") {
      try {
        const upstream = await metaRequest("/videos/" + encodeURIComponent(videoMatch[1]) + (videoMatch[2] || ""));
        if (!upstream.ok) { const data = await upstream.json().catch(() => ({})); return send(res, upstream.status, { error: data?.error?.message || data?.message || "Video job request failed" }, origin); }
        if (videoMatch[2]) {
          const contentType = upstream.headers.get("content-type") || "video/mp4";
          const buffer = Buffer.from(await upstream.arrayBuffer());
          if (buffer.length > 100 * 1024 * 1024) return send(res, 413, { error: "Видео больше 100 МБ." }, origin);
          return mediaSend(res, 200, buffer, origin, contentType);
        }
        return send(res, 200, await upstream.json().catch(() => ({})), origin);
      } catch (error) { return send(res, error.status || 502, { error: error.message || "Video job request failed" }, origin); }
    }
    return send(res, 404, { error: "Media endpoint not found" }, origin);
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

  const requestedProvider = typeof body.provider === "string" ? body.provider : DEFAULT_PROVIDER;
  const routing = requestedProvider === "auto" ? chooseAutoProvider(normalized.messages) : null;
  const providerId = routing ? routing.providerId : (PROVIDERS[requestedProvider] ? requestedProvider : DEFAULT_PROVIDER);
  const provider = PROVIDERS[providerId];
  const model = routing ? routing.model : (typeof body.model === "string" && body.model.trim() ? body.model.trim().slice(0, 160) : provider.model);
  if (!provider || !process.env[provider.key]) {
    const error = routing && !providerId ? "Smart Auto доступен только при настроенном OPENROUTER_API_KEY и использует openrouter/free. Платного fallback нет." : (provider ? provider.name + " is not configured. Add " + provider.key + " in Render Environment." : "Selected AI provider is unavailable.");
    return send(res, 503, { error }, origin);
  }

  const requestId = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const requestStartedAt = Date.now();
  const modelTimeoutMs = Math.max(30000, Math.min(45000, Number(process.env.MODEL_REQUEST_TIMEOUT_MS) || 45000));
  console.log(JSON.stringify({ event: "model_request_started", requestId, provider: providerId, model, requestedProvider }));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), modelTimeoutMs);
  try {
    const temperature = Number.isFinite(body.temperature) ? Math.min(1.5, Math.max(0, body.temperature)) : 0.7;
    let result;
    const attempts = providerId === "openrouter" ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        result = await callProvider(providerId, provider, model, normalized.messages, normalized.system, temperature, controller.signal);
        break;
      } catch (error) {
        const isEmpty = /returned an empty response/i.test(String(error?.message || ""));
        if (!isEmpty || attempt + 1 >= attempts) throw error;
        await new Promise(resolve => setTimeout(resolve, 900));
      }
    }
    if (!result?.answer) throw new Error(provider.name + " returned an empty response.");
    console.log(JSON.stringify({ event: "model_request_succeeded", requestId, provider: providerId, model: result.model, durationMs: Date.now() - requestStartedAt }));
    return send(res, 200, { answer: result.answer, provider: providerId, providerName: provider.name, model: result.model, requestedProvider, requestId, durationMs: Date.now() - requestStartedAt, routing: routing ? { task: routing.task, reason: routing.reason } : null }, origin);
  } catch (error) {
    const timedOutAtPrimary = error?.name === "AbortError";
    const primaryMessage = timedOutAtPrimary ? "Model request timed out after " + modelTimeoutMs + " ms" : String(error?.message || "Provider request failed").slice(0, 400);
    console.error(JSON.stringify({ event: "model_request_failed", requestId, provider: providerId, model, durationMs: Date.now() - requestStartedAt, timedOut: timedOutAtPrimary, error: primaryMessage }));

    // Free-only resilience: if the selected provider fails (for example Gemini quota 429),
    // retry through OpenRouter's free-model router. Never add paid models to this fallback.
    if (providerId !== "openrouter" && process.env.OPENROUTER_API_KEY) {
      const fallbackController = new AbortController();
      const fallbackTimeout = setTimeout(() => fallbackController.abort(), 40000);
      try {
        const fallback = await callProvider(
          "openrouter",
          PROVIDERS.openrouter,
          "openrouter/free",
          normalized.messages,
          normalized.system,
          Number.isFinite(body.temperature) ? Math.min(1.5, Math.max(0, body.temperature)) : 0.7,
          fallbackController.signal
        );
        if (fallback.answer) {
          console.log(JSON.stringify({ event: "model_fallback_succeeded", requestId, from: providerId, provider: "openrouter", durationMs: Date.now() - requestStartedAt }));
          return send(res, 200, {
            answer: fallback.answer,
            provider: "openrouter",
            providerName: "OpenRouter · бесплатный резерв",
            model: fallback.model,
            requestedProvider,
            fallback: { from: providerId, reason: primaryMessage },
            requestId,
            durationMs: Date.now() - requestStartedAt,
            routing: { task: "fallback", reason: "Основной провайдер недоступен; использован только бесплатный маршрут OpenRouter." }
          }, origin);
        }
      } catch (fallbackError) {
        const fallbackMessage = fallbackError?.name === "AbortError" ? "OpenRouter free route timed out" : String(fallbackError?.message || "OpenRouter free route failed").slice(0, 300);
        return send(res, 503, { error: primaryMessage + "; бесплатный резерв тоже недоступен: " + fallbackMessage, fallbackAttempted: true, requestId, durationMs: Date.now() - requestStartedAt }, origin);
      } finally {
        clearTimeout(fallbackTimeout);
      }
    }
    const timedOut = error?.name === "AbortError";
    console.error(JSON.stringify({ event: "model_request_finished_with_error", requestId, provider: providerId, durationMs: Date.now() - requestStartedAt, status: timedOut ? 504 : 502 }));
    return send(res, timedOut ? 504 : 502, { error: primaryMessage, requestId, durationMs: Date.now() - requestStartedAt, fallbackAttempted: providerId !== "openrouter" }, origin);
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => send(res, 500, { error: "Internal server error" }, req.headers.origin || ""));
});
server.listen(PORT, "0.0.0.0", () => console.log("Smart Brain multi-provider API listening on " + PORT));
