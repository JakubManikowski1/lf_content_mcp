import { test } from "node:test";
import assert from "node:assert/strict";

import {
  DraftInputSchema,
} from "../dist/schema.js";

const draft = {
  title: "Editorial fixture",
  lead: "Synthetic lead",
  body_markdown: "## Introduction\\nSynthetic content.",
};

const source = {
  source_type: "legal_act",
  title: "Synthetic legal source",
  url: "https://example.test/legal-act",
  publisher: "Synthetic publisher",
  source_reference: "Test reference",
  published_at: "2026-01-01",
  effective_from: "2026-02-01",
  citation_locator: "Article 1",
  retrieved_at: "2026-12-01",
};

const extended = {
  ...draft,
  author_id: "a".repeat(15),
  category_id: "b".repeat(15),
  related_service_slugs: ["ksiegowosc"],
  editorial_notes: "Verify the cited provision before publication.",
  planned_publish_at: "2026-12-15",
  legal_as_of: "2026-12-01",
  next_review_at: "2027-03-01",
  sources: [source],
};

test("accepts extended editorial metadata and bibliography", () => {
  assert.deepEqual(
    DraftInputSchema.parse(extended),
    extended,
  );
});

test("preserves the legacy draft request contract", () => {
  assert.deepEqual(
    DraftInputSchema.parse(draft),
    draft,
  );
});

test("rejects invalid metadata and server-owned fields", () => {
  const cases = [
    { author_id: "invalid" },
    { category_id: "invalid" },
    { legal_as_of: "2026-02-30" },
    { planned_publish_at: "tomorrow" },
    { ai_assisted: false },
    { status: "published" },
    { created_by_id: "another-user" },
    { fact_checked_at: "2026-12-01" },
    { fact_checked_by_id: "a".repeat(15) },
    { fact_checked_fingerprint: "forged" },
    { sources: [{ ...source, url: "not-a-url" }] },
    { sources: [{ ...source, url: "file:///etc/passwd" }] },
    { sources: [{
      ...source,
      url: "https://user:pass@example.test",
    }] },
    { sources: [{ ...source, source_type: "unknown" }] },
    { sources: [{ ...source, id: "existing-source" }] },
    { sources: Array.from({ length: 21 }, () => source) },
  ];

  for (const patch of cases) {
    assert.equal(
      DraftInputSchema.safeParse({
        ...draft,
        ...patch,
      }).success,
      false,
      JSON.stringify(patch),
    );
  }
});
