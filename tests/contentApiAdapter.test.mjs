import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

import {
  createDraft
} from "../dist/adapters/contentApiAdapter.js";

import {
  DraftInputSchema
} from "../dist/schema.js";

const validDraft = {
  title: "Testowy artykul LF",
  lead: "Wprowadzenie do artykulu.",
  body_markdown: "## Wprowadzenie\nTresc testowa.",
  seo_title: "Test SEO",
  seo_description: "Opis testowy.",
  tags: ["test", "finanse"]
};

async function mockGateway(
  t,
  responseBody,
  status = 200
) {
  const requests = [];

  const server = createServer(async (req, res) => {
    const chunks = [];

    for await (const chunk of req) {
      chunks.push(chunk);
    }

    requests.push({
      method: req.method,
      url: req.url,
      authorization: req.headers.authorization,
      body: JSON.parse(
        Buffer.concat(chunks).toString("utf8")
      )
    });

    res.writeHead(status, {
      "Content-Type": "application/json"
    });

    res.end(JSON.stringify(responseBody));
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));

  const { port } = server.address();

  return {
    requests,
    config: {
      url: `http://127.0.0.1:${port}/integrations/content/drafts`,
      token: "test-token"
    }
  };
}

test("01 - accepts a valid editorial draft", () => {
  const result = DraftInputSchema.parse(validDraft);
  assert.equal(result.title, validDraft.title);
});

test("02 - rejects an empty title", () => {
  assert.throws(() =>
    DraftInputSchema.parse({
      ...validDraft,
      title: ""
    })
  );
});

test("03 - rejects an empty article body", () => {
  assert.throws(() =>
    DraftInputSchema.parse({
      ...validDraft,
      body_markdown: ""
    })
  );
});

test("04 - rejects a requested published status", () => {
  assert.throws(() =>
    DraftInputSchema.parse({
      ...validDraft,
      status: "published"
    })
  );
});

test("05 - rejects unauthorized author fields", () => {
  assert.throws(() =>
    DraftInputSchema.parse({
      ...validDraft,
      created_by_id: "another-user"
    })
  );
});

test("06 - rejects missing gateway configuration", async () => {
  await assert.rejects(
    createDraft(validDraft, {
      url: "",
      token: ""
    }),
    /not configured/
  );
});

test("07 - rejects external API endpoints", async () => {
  await assert.rejects(
    createDraft(validDraft, {
      url: "https://example.com/content",
      token: "test-token"
    }),
    /Only local development endpoints/
  );
});

test("08 - creates a draft through the gateway", async t => {
  const gateway = await mockGateway(t, {
    id: "draft-test-001",
    status: "draft",
    published: false
  });

  const result = await createDraft(
    validDraft,
    gateway.config
  );

  assert.equal(result.id, "draft-test-001");
  assert.equal(result.status, "draft");
  assert.equal(result.published, false);

  assert.equal(gateway.requests.length, 1);
  assert.equal(gateway.requests[0].method, "POST");

  assert.equal(
    gateway.requests[0].authorization,
    "Bearer test-token"
  );

  assert.equal(
    gateway.requests[0].url,
    "/integrations/content/drafts"
  );

  assert.deepEqual(
    gateway.requests[0].body,
    validDraft
  );
});

test("09 - rejects a published gateway response", async t => {
  const gateway = await mockGateway(t, {
    id: "invalid-record",
    status: "published",
    published: true
  });

  await assert.rejects(
    createDraft(validDraft, gateway.config)
  );
});

test("10 - rejects unauthorized gateway access", async t => {
  const gateway = await mockGateway(
    t,
    { error: "Unauthorized" },
    401
  );

  await assert.rejects(
    createDraft(validDraft, gateway.config),
    /HTTP 401/
  );
});

test("11 - rejects forbidden gateway access", async t => {
  const gateway = await mockGateway(
    t,
    { error: "Forbidden" },
    403
  );

  await assert.rejects(
    createDraft(validDraft, gateway.config),
    /HTTP 403/
  );
});

test("12 - handles gateway server errors", async t => {
  const gateway = await mockGateway(
    t,
    { error: "Internal server error" },
    500
  );

  await assert.rejects(
    createDraft(validDraft, gateway.config),
    /HTTP 500/
  );
});

test("13 - invalid payload never reaches gateway", async t => {
  const gateway = await mockGateway(t, {
    id: "draft-test",
    status: "draft",
    published: false
  });

  await assert.rejects(
    createDraft({
      ...validDraft,
      status: "published"
    }, gateway.config)
  );

  assert.equal(gateway.requests.length, 0);
});
