import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { FileTransfer } from '@capacitor/file-transfer';
import { LlamaContext } from '@cantoo/capacitor-llama';

const MODEL = {
  id: 'qwen3-0.6b-q4_0',
  name: 'Qwen3 0.6B · Q4_0',
  file: 'Qwen3-0.6B-Q4_0.gguf',
  url: 'https://huggingface.co/ggml-org/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_0.gguf',
  expectedMinBytes: 350 * 1024 * 1024,
  approxBytes: 429 * 1024 * 1024
};
const MODEL_PATH = 'models/' + MODEL.file;
let context = null;
let transferListener = null;
let busy = false;

function nativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}
function absolutePath(uri) {
  return decodeURIComponent(String(uri).replace(/^file:\/\//, ''));
}
async function modelUri() {
  return Filesystem.getUri({ directory: Directory.Data, path: MODEL_PATH });
}
async function statModel() {
  try {
    const stat = await Filesystem.stat({ directory: Directory.Data, path: MODEL_PATH });
    return { exists: true, size: Number(stat.size || 0), uri: (await modelUri()).uri };
  } catch {
    return { exists: false, size: 0, uri: null };
  }
}
async function status() {
  if (!nativeAndroid()) return { supported: false, reason: 'Локальная модель доступна только в Android APK.' };
  const file = await statModel();
  return {
    supported: true,
    model: MODEL,
    downloaded: file.exists && file.size >= MODEL.expectedMinBytes,
    partial: file.exists && file.size > 0 && file.size < MODEL.expectedMinBytes,
    size: file.size,
    loaded: !!context,
    busy
  };
}
async function download(onProgress = () => {}) {
  if (!nativeAndroid()) throw new Error('Для загрузки локальной модели установи Android APK.');
  if (busy) throw new Error('Другая операция с локальной моделью уже выполняется.');
  busy = true;
  try {
    await Filesystem.mkdir({ directory: Directory.Data, path: 'models', recursive: true }).catch(() => {});
    const current = await statModel();
    if (current.exists) await Filesystem.deleteFile({ directory: Directory.Data, path: MODEL_PATH }).catch(() => {});
    const destination = await modelUri();
    transferListener = await FileTransfer.addListener('progress', event => {
      if (event.type !== 'download') return;
      onProgress({
        bytes: Number(event.bytes || 0),
        total: Number(event.contentLength || 0),
        computable: !!event.lengthComputable
      });
    });
    try {
      await FileTransfer.downloadFile({ url: MODEL.url, path: destination.uri, progress: true });
    } finally {
      if (transferListener) await transferListener.remove().catch(() => {});
      transferListener = null;
    }
    const result = await statModel();
    if (!result.exists || result.size < MODEL.expectedMinBytes) {
      await Filesystem.deleteFile({ directory: Directory.Data, path: MODEL_PATH }).catch(() => {});
      throw new Error('Файл модели скачан не полностью. Освободи место и повтори загрузку.');
    }
    return await status();
  } finally {
    busy = false;
  }
}
async function load() {
  if (!nativeAndroid()) throw new Error('Нативный движок работает только в Android APK.');
  if (busy) throw new Error('Другая операция с локальной моделью уже выполняется.');
  if (context) return status();
  busy = true;
  try {
    const file = await statModel();
    if (!file.exists || file.size < MODEL.expectedMinBytes) throw new Error('Сначала скачай локальную модель (около 429 МБ).');
    context = await LlamaContext.from({
      model: absolutePath(file.uri),
      n_ctx: 3072,
      n_batch: 128,
      n_ubatch: 64,
      n_threads: 4,
      use_mmap: true,
      use_mlock: false
    });
    return { ...(await status()), gpu: !!context.gpu, gpuReason: context.reasonNoGPU || '', description: context.model?.desc || MODEL.name };
  } catch (error) {
    context = null;
    throw error;
  } finally {
    busy = false;
  }
}
async function complete(messages, options = {}) {
  if (!context) throw new Error('Локальная модель не загружена.');
  if (busy) throw new Error('Локальная модель уже обрабатывает запрос.');
  busy = true;
  try {
    const source = (Array.isArray(messages) ? messages : [])
      .filter(m => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string');
    const system = source.find(m => m.role === 'system');
    const turns = source.filter(m => m.role !== 'system').slice(-6);
    const clean = [
      ...(system ? [{ role: 'system', content: system.content.slice(0, 3000) }] : []),
      ...turns.map(m => ({ role: m.role, content: m.content.slice(-1400) }))
    ];
    if (!clean.some(m => m.role === 'user')) throw new Error('Нет пользовательского сообщения.');
    const result = await context.completion({
      messages: clean,
      n_predict: Math.max(64, Math.min(768, Number(options.maxTokens) || 384)),
      temperature: Number.isFinite(Number(options.temperature)) ? Math.max(0.1, Math.min(1, Number(options.temperature))) : 0.62,
      top_p: Number.isFinite(Number(options.topP)) ? Math.max(0.1, Math.min(1, Number(options.topP))) : 0.88,
      top_k: Math.max(1, Math.min(100, Number(options.topK) || 40)),
      penalty_repeat: Number.isFinite(Number(options.repeatPenalty)) ? Math.max(1, Math.min(1.5, Number(options.repeatPenalty))) : 1.12
    });
    const answer = String(result.content || result.text || '').trim();
    if (!answer) throw new Error('Локальная модель вернула пустой ответ.');
    return answer;
  } finally {
    busy = false;
  }
}
async function unload() {
  if (!context) return status();
  const old = context;
  context = null;
  await old.release();
  return status();
}
async function removeModel() {
  await unload();
  await Filesystem.deleteFile({ directory: Directory.Data, path: MODEL_PATH }).catch(() => {});
  return status();
}
window.SmartBrainLocalEngine = {
  model: MODEL,
  isNative: nativeAndroid,
  status,
  download,
  load,
  complete,
  unload,
  removeModel
};
