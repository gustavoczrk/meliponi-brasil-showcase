/**
 * Extrai o UUID da colmeia de um QR Code (URL de rastreio ou UUID puro).
 * @param {string} decodedText
 * @returns {string}
 */
export function extractColmeiaId(decodedText) {
  const trimmed = decodedText.trim();
  const urlMatch = trimmed.match(/\/rastreio\/([0-9a-f-]{36})/i);
  if (urlMatch) return urlMatch[1];

  const uuidMatch = trimmed.match(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  );
  if (uuidMatch) return trimmed;

  return trimmed;
}

/**
 * URL pública de rastreio para impressão no QR Code.
 * @param {string} colmeiaId
 * @returns {string}
 */
export function getRastreioUrl(colmeiaId) {
  return `${window.location.origin}/rastreio/${colmeiaId}`;
}
