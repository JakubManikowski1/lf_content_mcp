import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AssetImportInputSchema,
} from "../dist/assetSchema.js";

import {
  importAsset,
} from "../dist/adapters/contentApiAdapter.js";

import {
  registerContentAssetUpload,
} from "../dist/tools/contentAssetUpload.js";

const config = {
  url: "http://127.0.0.1:33180/integrations/content/drafts",
  token: "a".repeat(64),
};

const input = {
  file: {
    file_id: "synthetic-attachment",
    download_url:
      "https://oaisdmntprpolandcentral.blob.core.windows.net/test.png?sig=TEST_ONLY",
    mime_type: "image/png",
  },
  title: "Test editorial image",
  alt_text: "Synthetic editorial image",
  source_channel: "chat_attachment",
};

const result = {
  id: "abcdefghijklmno",
  file_url:
    "https://api.lhotsefinance.pl/content/assets/abcdefghijklmno/image.webp",
  mime_type: "image/webp",
  size_bytes: 4096,
  visibility: "private",
  ai_origin: "unknown",
  published: false,
};

const success = () => new Response(
  JSON.stringify(result),
  {
    status: 201,
    headers: {
      "Content-Type": "application/json",
    },
  },
);

test("asset import uses the fixed local gateway endpoint", async t => {
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async (url, options) => {
      assert.equal(
        String(url),
        "http://127.0.0.1:33180/integrations/content/assets/import",
      );

      assert.equal(options.method, "POST");
      assert.equal(options.redirect, "error");

      assert.equal(
        options.headers.Authorization,
        `Bearer ${config.token}`,
      );

      const body = JSON.parse(options.body);

      assert.deepEqual(body.file, input.file);
      assert.equal(body.ai_origin, "unknown");
      assert.equal(body.rights_basis, "unknown");

      return success();
    },
  );

  assert.deepEqual(
    await importAsset(input, config),
    result,
  );

  assert.equal(fetchMock.mock.callCount(), 1);
});

test("asset import does not retry gateway errors", async t => {
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("Unavailable", {
      status: 503,
    }),
  );

  await assert.rejects(
    importAsset(input, config),
    /503/,
  );

  assert.equal(fetchMock.mock.callCount(), 1);
});

test("asset import rejects a remote gateway URL", async t => {
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async () => success(),
  );

  await assert.rejects(
    importAsset(input, {
      ...config,
      url: "https://example.com/integrations/content/drafts",
    }),
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test("asset import rejects an unexpected endpoint path", async t => {
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async () => success(),
  );

  await assert.rejects(
    importAsset(input, {
      ...config,
      url: "http://127.0.0.1:33180/admin/content",
    }),
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test("asset import refuses publication fields", () => {
  assert.equal(
    AssetImportInputSchema.safeParse({
      ...input,
      visibility: "public",
    }).success,
    false,
  );
});

test("asset import rejects a published result", async t => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(
      JSON.stringify({
        ...result,
        published: true,
      }),
      { status: 201 },
    ),
  );

  await assert.rejects(
    importAsset(input, config),
  );
});

test("asset import rejects oversized responses", async t => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(
      "x".repeat(65537),
      { status: 201 },
    ),
  );

  await assert.rejects(
    importAsset(input, config),
    /64 KiB/,
  );
});

test("tool declares the ChatGPT file parameter", () => {
  let registration;

  registerContentAssetUpload({
    registerTool(name, config, handler) {
      registration = { name, config, handler };
    },
  });

  assert.equal(
    registration.name,
    "content_asset_upload",
  );

  assert.deepEqual(
    registration.config._meta["openai/fileParams"],
    ["file"],
  );

  assert.equal(
    registration.config.annotations.readOnlyHint,
    false,
  );

  assert.equal(
    registration.config.annotations.destructiveHint,
    false,
  );

  assert.equal(
    typeof registration.handler,
    "function",
  );
});
