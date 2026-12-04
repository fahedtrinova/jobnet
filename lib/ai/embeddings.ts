/**
 * Embeddings behind one interface so the provider can be swapped (brief D5).
 * Every vector is 1024-dim and unit length, matching `vector(1024)` columns.
 *
 * For now the only provider is `fake`: a deterministic feature-hashing
 * embedder with no network calls and no cost. Texts that share words get
 * higher cosine similarity, which is enough for seed data and tests. It is
 * not semantic: it knows nothing about synonyms or translation.
 */

export const EMBEDDING_DIMENSIONS = 1024;

export interface EmbeddingsProvider {
  readonly name: string;
  readonly dimensions: number;
  embed(texts: readonly string[]): Promise<number[][]>;
}

export type EmbeddingsProviderName = "fake";

export function getEmbeddingsProvider(
  name: EmbeddingsProviderName = "fake",
): EmbeddingsProvider {
  switch (name) {
    case "fake":
      return fakeProvider;
  }
}

export async function embed(text: string): Promise<number[]> {
  const [vector] = await getEmbeddingsProvider().embed([text]);
  return vector;
}

/** Cosine similarity of two equal-length vectors. */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new Error("Vector lengths differ");
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

/** pgvector text literal, e.g. for `insert ... values ($1::vector)`. */
export function toPgVector(v: readonly number[]): string {
  return `[${v.join(",")}]`;
}

// --- fake provider -------------------------------------------------------

const fakeProvider: EmbeddingsProvider = {
  name: "fake",
  dimensions: EMBEDDING_DIMENSIONS,
  async embed(texts) {
    return texts.map(fakeEmbed);
  },
};

export function fakeEmbed(text: string): number[] {
  const v = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const tokens = tokenize(text);
  const features = [...tokens];
  // Bigrams give word order a little weight.
  for (let i = 0; i + 1 < tokens.length; i++) features.push(`${tokens[i]} ${tokens[i + 1]}`);

  for (const f of features) {
    const h = fnv1a(f);
    const index = h % EMBEDDING_DIMENSIONS;
    const sign = (h >>> 16) & 1 ? 1 : -1;
    v[index] += sign;
  }

  let norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  if (norm === 0) {
    // Empty or all-collision input: a fixed unit vector keeps cosine defined.
    v[0] = 1;
    norm = 1;
  }
  return v.map((x) => x / norm);
}

/** Lowercase, strip Arabic diacritics and tatweel, unify alef/yaa/taa marbuta, split on non-letters. */
export function tokenize(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[آأإ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** 32-bit FNV-1a over UTF-16 code units. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
