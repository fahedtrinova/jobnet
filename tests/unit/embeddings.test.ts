import { describe, expect, it } from "vitest";
import {
  EMBEDDING_DIMENSIONS,
  cosineSimilarity,
  embed,
  fakeEmbed,
  getEmbeddingsProvider,
  tokenize,
  toPgVector,
} from "../../lib/ai/embeddings";

describe("fake embeddings", () => {
  it("returns 1024-dim unit vectors", async () => {
    const v = await embed("Senior accountant in Amman");
    expect(v).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(Math.hypot(...v)).toBeCloseTo(1, 10);
  });

  it("is deterministic", () => {
    expect(fakeEmbed("محاسب أول في عمّان")).toEqual(fakeEmbed("محاسب أول في عمّان"));
  });

  it("scores shared words above unrelated text", () => {
    const job = fakeEmbed("senior accountant ifrs excel amman");
    const close = fakeEmbed("accountant with ifrs and excel");
    const far = fakeEmbed("warehouse forklift driver dubai");
    expect(cosineSimilarity(job, close)).toBeGreaterThan(cosineSimilarity(job, far));
  });

  it("normalises Arabic spelling variants", () => {
    expect(tokenize("مُحاسَبة أحمد")).toEqual(tokenize("محاسبه احمد"));
  });

  it("handles empty text with a defined unit vector", () => {
    const v = fakeEmbed("");
    expect(Math.hypot(...v)).toBeCloseTo(1, 10);
  });

  it("embeds batches through the provider", async () => {
    const p = getEmbeddingsProvider();
    const out = await p.embed(["a", "b", "c"]);
    expect(out).toHaveLength(3);
    expect(p.dimensions).toBe(EMBEDDING_DIMENSIONS);
  });

  it("formats a pgvector literal", () => {
    expect(toPgVector([0.5, -1, 0])).toBe("[0.5,-1,0]");
  });
});
