// Lightweight, deterministic 128-dim "semantic" embedding used to power
// cross-chunk retrieval inside a single document. We hash bigrams + tokens
// into a fixed vector, then L2-normalise. This avoids paid embedding APIs
// while still giving similarity > keyword overlap (handles word ordering,
// stemming-light matches, and bigram phrases).

export const EMBEDDING_DIM = 128;

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "if", "in", "on", "at", "to", "for",
  "of", "with", "by", "is", "are", "was", "were", "be", "been", "being",
  "this", "that", "these", "those", "it", "its", "as", "from", "into", "than",
  "then", "so", "such", "do", "does", "did", "have", "has", "had", "i", "you",
  "he", "she", "we", "they", "them", "his", "her", "our", "their", "your",
  "not", "no", "yes", "can", "will", "would", "should", "could", "may", "might",
]);

function tokenize(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s\-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function djb2(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function bucket(token: string, salt: number): number {
  return djb2(`${salt}:${token}`) % EMBEDDING_DIM;
}

export function embedText(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) {
    // Avoid all-zero vectors — set a constant signature so cosine is defined.
    vec[0] = 1;
    return vec;
  }

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    vec[bucket(tok, 1)] += 1;
    // Length signal helps distinguish technical vocabulary.
    vec[bucket(tok.slice(0, 4), 2)] += 0.6;
    if (i + 1 < tokens.length) {
      vec[bucket(`${tok}|${tokens[i + 1]}`, 3)] += 0.8;
    }
  }

  // L2 normalise for cosine similarity stability.
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < vec.length; i++) vec[i] = vec[i] / norm;
  return vec;
}

export function chunkText(
  text: string,
  options: { targetWords?: number; maxWords?: number; overlapWords?: number } = {},
): string[] {
  const targetWords = options.targetWords ?? 450;
  const maxWords = options.maxWords ?? 700;
  const overlapWords = options.overlapWords ?? 60;

  const paragraphs = (text || "")
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer: string[] = [];
  let bufferWords = 0;

  const flush = (carryWords: number) => {
    if (buffer.length === 0) return;
    const text = buffer.join(" ").trim();
    if (text.length > 0) chunks.push(text);
    if (carryWords > 0) {
      const words = text.split(/\s+/);
      const tail = words.slice(Math.max(0, words.length - carryWords));
      buffer = tail.length ? [tail.join(" ")] : [];
      bufferWords = tail.length;
    } else {
      buffer = [];
      bufferWords = 0;
    }
  };

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    if (words.length > maxWords) {
      // Hard-split very long paragraphs into windows.
      for (let i = 0; i < words.length; i += targetWords) {
        const slice = words.slice(i, i + targetWords).join(" ");
        if (bufferWords + slice.split(/\s+/).length > maxWords) {
          flush(overlapWords);
        }
        buffer.push(slice);
        bufferWords += slice.split(/\s+/).length;
        if (bufferWords >= targetWords) flush(overlapWords);
      }
      continue;
    }

    if (bufferWords + words.length > maxWords) flush(overlapWords);
    buffer.push(para);
    bufferWords += words.length;
    if (bufferWords >= targetWords) flush(overlapWords);
  }

  flush(0);

  if (chunks.length === 0 && text.trim().length > 0) {
    chunks.push(text.trim());
  }
  return chunks;
}
