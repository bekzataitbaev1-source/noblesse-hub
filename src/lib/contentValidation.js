export function cleanText(value, maxLength = 2000) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function slugify(value) {
  return cleanText(value, 120)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function parseTags(value, maxTags = 8) {
  return [...new Set(cleanText(value, 300)
    .split(',')
    .map((tag) => cleanText(tag, 24))
    .filter(Boolean))]
    .slice(0, maxTags);
}

export function safePublicUrl(value) {
  const raw = cleanText(value, 2048);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const parsed = new URL(raw, window.location.origin);
    const localHttp = parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
    if (parsed.protocol !== 'https:' && !localHttp) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function safeFileExtension(file) {
  const extensions = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif',
    'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav',
    'audio/webm': 'webm', 'audio/aac': 'aac', 'audio/flac': 'flac',
    'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov',
  };
  return extensions[file?.type] || 'bin';
}

export function publicStoragePath(value, bucket) {
  const url = safePublicUrl(value);
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index < 0) return '';
  try { return decodeURIComponent(url.slice(index + marker.length).split('?')[0]); } catch { return ''; }
}

export function validateUpload(file, { kind = 'image', maxBytes = 5 * 1024 * 1024 } = {}) {
  if (!file) return 'Выберите файл.';
  if (file.size <= 0 || file.size > maxBytes) return `Размер файла должен быть меньше ${Math.floor(maxBytes / 1024 / 1024)} МБ.`;
  const allowed = kind === 'image'
    ? /^image\/(png|jpeg|webp|avif)$/
    : kind === 'audio'
      ? /^audio\/(mpeg|mp4|ogg|wav|webm|aac|flac)$/
      : kind === 'video'
        ? /^video\/(mp4|webm|ogg|quicktime)$/
        : kind === 'archive'
        ? /^(application\/(zip|x-zip-compressed|x-7z-compressed|x-rar-compressed|octet-stream)|application\/x-tar|application\/gzip)$/
        : /^application\//;
  return allowed.test(file.type) ? '' : 'Тип файла не поддерживается.';
}
