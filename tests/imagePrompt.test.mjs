import assert from "node:assert/strict";
import { test } from "node:test";
import { getImagePrompt } from "../dist/adapters/contentApiAdapter.js";
import { registerContentImagePromptGet } from "../dist/tools/contentImagePromptGet.js";
const id = "abcdefghijklmno";
const config = { url: "http://127.0.0.1:33180/integrations/content/drafts", token: "a".repeat(64) };
const result = { article_id: id, prompt_version: "lhotse-editorial-photography-v2.1", aspect_ratio: "16:9", mountain_reference: "none", recent_concepts_count: 0, prompt: "A".repeat(70 * 1024) };

test("image prompt uses the fixed read-only gateway route and supports full article context", async t => {
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(String(url), `http://127.0.0.1:33180/integrations/content/images/prompt/${id}`);
    assert.equal(options.method, "GET");
    assert.equal(options.headers.Authorization, `Bearer ${config.token}`);
    assert.equal(options.redirect, "error");
    return new Response(JSON.stringify(result));
  });
  assert.deepEqual(await getImagePrompt({ article_id: id }, config), result);
  assert.equal(fetchMock.mock.callCount(), 1);
    });
test("image prompt rejects invalid identifiers before requesting the gateway", async t => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("{}"));
  await assert.rejects(getImagePrompt({ article_id: "../private" }, config));
  assert.equal(fetchMock.mock.callCount(), 0);
    });
test("image prompt rejects remote gateway configuration", async t => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("{}"));
  await assert.rejects(getImagePrompt({ article_id: id }, { ...config, url: "https://example.com/drafts" }));
  assert.equal(fetchMock.mock.callCount(), 0);
    });
test("image prompt rejects a response exceeding its dedicated bound", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response("x".repeat(768 * 1024 + 1)));
  await assert.rejects(getImagePrompt({ article_id: id }, config), /768 KiB/);
    });
test("image prompt tool is read-only", () => {
  registerContentImagePromptGet({ registerTool(name, config, handler) {
    assert.equal(name, "content_image_prompt_get");
    assert.equal(config.annotations.readOnlyHint, true);
    assert.equal(typeof handler, "function");
  }});
    });
