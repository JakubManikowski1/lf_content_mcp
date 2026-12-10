import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  createServer,
  request,
} from "node:http";

import {
  createMcpHttpServer,
} from "../dist/http.js";

const TOKEN = "a".repeat(64);

const draft = {
  title: "HTTP transport test",
  lead: "Test lead.",
  body_markdown: "## Introduction\nTest body.",
};

async function startServer(t, server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));

  return server.address().port;
}

test("HTTP transport rejects missing configuration", () => {
  assert.throws(() => createMcpHttpServer(""));
});

test("Streamable HTTP integration", async t => {
  const calls = [];
  const validationCalls = [];
  let validationResponse = {
    valid: true,
    issues: [],
  };
  const readCalls = [];

  const context = {
    contract_version: 1,

    authors: [{
      id: "author-001",
      name: "Editorial Author",
      role: "Expert",
    }],

    categories: [{
      id: "category-001",
      type: "article",
      slug: "finance",
      title: "Finance",
    }],

    services: [{
      slug: "accounting",
      label: "Accounting",
      path: "/uslugi/ksiegowosc",
    }],

    policy: {
      policy_version: 1,
      default_language: "pl-PL",
      guidelines: [
        "Support factual claims with verifiable sources.",
        "Human review is mandatory before publication.",
      ],
    },
  };

  let contextResponse = context;

  const capabilities = {
    contract_version: 1,
    operations: [
      "content_capabilities_get",
      "content_draft_create",
    ],
    draft: {
      type: "article",
      status: "draft",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string", maxLength: 200 },
          lead: { type: "string" },
          body_markdown: { type: "string" },
          future_editor_field: { type: "string" },
        },
        required: ["title", "lead", "body_markdown"],
        additionalProperties: false,
      },
    },
    editor: {
      body_format: "markdown",
      future_capability: { supported: true },
    },
    policy: {
      human_review_required: true,
      publication_allowed: false,
      confidential_data_allowed: false,
      customer_data_allowed: false,
    },
  };

  const gateway = createServer(async (req, res) => {
    if (req.method === "GET") {
      readCalls.push({
        path: req.url,
        authorization: req.headers.authorization,
      });

      res.writeHead(200, {
        "Content-Type": "application/json",
      });

      res.end(JSON.stringify(
        req.url === "/integrations/content/context"
          ? contextResponse
          : capabilities
      ));
      return;
    }

    const chunks = [];

    for await (const chunk of req) {
      chunks.push(chunk);
    }

    if (req.url === "/integrations/content/validate") {
      validationCalls.push({
        method: req.method,
        authorization: req.headers.authorization,
        body: JSON.parse(
          Buffer.concat(chunks).toString("utf8")
        ),
      });

      res.writeHead(200, {
        "Content-Type": "application/json",
      });

      res.end(JSON.stringify(validationResponse));
      return;
    }

    calls.push({
      method: req.method,
      path: req.url,
      authorization: req.headers.authorization,
      body: JSON.parse(
        Buffer.concat(chunks).toString("utf8")
      )
    });

    res.writeHead(201, {
      "Content-Type": "application/json",
    });

    res.end(JSON.stringify({
      id: "http-test-draft",
      status: "draft",
      published: false,
    }));
  });

  const gatewayPort =
    await startServer(t, gateway);

  process.env.LF_CONTENT_API_URL =
    `http://127.0.0.1:${gatewayPort}/integrations/content/drafts`;

  process.env.LF_CONTENT_API_TOKEN =
    "mock-gateway-token";

  const mcp = createMcpHttpServer(TOKEN);

  const port = await startServer(t, mcp);
  const url = `http://127.0.0.1:${port}/mcp`;

  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json, text/event-stream",
    "Authorization": `Bearer ${TOKEN}`,
    "MCP-Protocol-Version": "2025-06-18",
  };

  function rpc(message, extraHeaders = {}) {
    return fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        ...extraHeaders,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        ...message,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  }

  async function decode(response) {
    assert.equal(response.status, 200);

    const body = await response.text();

    const type =
      response.headers.get("content-type") ?? "";

    if (type.includes("text/event-stream")) {
      const events = body
        .split(/\r?\n/)
        .filter(line => line.startsWith("data:"))
        .map(line => JSON.parse(line.slice(5).trim()));

      const result = events.find(
        item => item.result || item.error
      );

      assert.ok(result);

      return result;
    }

    return JSON.parse(body);
  }

  await t.test("01 - rejects missing authorization", async () => {
    const response = await rpc({
      id: 1,
      method: "tools/list",
    }, {
      Authorization: "",
    });

    assert.equal(response.status, 401);
    await response.text();
  });

  await t.test("02 - rejects an invalid token", async () => {
    const response = await rpc({
      id: 2,
      method: "tools/list",
    }, {
      Authorization: `Bearer ${"b".repeat(64)}`,
    });

    assert.equal(response.status, 401);
    await response.text();
  });

  await t.test("03 - rejects untrusted Origin", async () => {
    const response = await rpc({
      id: 3,
      method: "tools/list",
    }, {
      Origin: "https://untrusted.example",
    });

    assert.equal(response.status, 403);
    await response.text();
  });

  await t.test("04 - rejects untrusted Host", async () => {
    const status = await new Promise(
      (resolve, reject) => {
        const req = request({
          hostname: "127.0.0.1",
          port,
          path: "/mcp",
          headers: {
            Host: "untrusted.example",
            Authorization: `Bearer ${TOKEN}`,
          },
        }, res => {
          res.resume();
          res.once("end", () => resolve(res.statusCode));
        });

        req.once("error", reject);
        req.end();
      }
    );

    assert.equal(status, 403);
  });

  await t.test("05 - completes MCP initialization", async () => {
    const response = await rpc({
      id: 5,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: {
          name: "lf-http-test",
          version: "0.0.1",
        },
      },
    });

    const message = await decode(response);

    assert.equal(
      message.result.serverInfo.name,
      "lf-content-mcp"
    );

    assert.equal(
      message.result.serverInfo.version,
      "0.2.1"
    );

    assert.ok(message.result.capabilities.tools);

    headers["MCP-Protocol-Version"] =
      message.result.protocolVersion;

    const notification = await rpc({
      method: "notifications/initialized",
    });

    assert.equal(notification.status, 202);
    await notification.text();
  });

  await t.test("06 - exposes the approved editorial tools", async () => {
    const message = await decode(await rpc({
      id: 6,
      method: "tools/list",
    }));

    assert.deepEqual(
      message.result.tools.map(tool => tool.name).sort(),
      ["content_capabilities_get", "content_context_get", "content_draft_create", "content_draft_validate"]
    );
  });

  await t.test("discovers live CMS capabilities", async () => {
    const message = await decode(await rpc({
      id: 60,
      method: "tools/call",
      params: {
        name: "content_capabilities_get",
        arguments: {},
      },
    }));

    assert.notEqual(message.result.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      capabilities,
    );

    assert.deepEqual(readCalls, [{
      path: "/integrations/content/capabilities",
      authorization: "Bearer mock-gateway-token",
    }]);

    assert.equal(calls.length, 0);
  });

  await t.test("discovers current editorial context", async () => {
    const message = await decode(await rpc({
      id: 61,
      method: "tools/call",
      params: {
        name: "content_context_get",
        arguments: {},
      },
    }));

    assert.notEqual(message.result.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      context,
    );

    assert.deepEqual(readCalls.at(-1), {
      path: "/integrations/content/context",
      authorization: "Bearer mock-gateway-token",
    });

    assert.equal(calls.length, 0);
  });

  await t.test("rejects incompatible context versions", async () => {
    contextResponse = {
      ...context,
      contract_version: 99,
    };

    try {
      const message = await decode(await rpc({
        id: 62,
        method: "tools/call",
        params: {
          name: "content_context_get",
          arguments: {},
        },
      }));

      assert.equal(message.result.isError, true);
      assert.equal(calls.length, 0);
    } finally {
      contextResponse = context;
    }
  });

  await t.test("filters unexpected internal context fields", async () => {
    contextResponse = {
      ...context,
      authors: [{
        ...context.authors[0],
        internal_account_id: "private-account",
      }],
    };

    try {
      const message = await decode(await rpc({
        id: 63,
        method: "tools/call",
        params: {
          name: "content_context_get",
          arguments: {},
        },
      }));

      assert.notEqual(message.result.isError, true);

      assert.deepEqual(
        JSON.parse(message.result.content[0].text),
        context,
      );
    } finally {
      contextResponse = context;
    }
  });

  await t.test("07 - creates a draft through HTTP MCP", async () => {
    const message = await decode(await rpc({
      id: 7,
      method: "tools/call",
      params: {
        name: "content_draft_create",
        arguments: draft,
      },
    }));

    assert.notEqual(message.result.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      {
        id: "http-test-draft",
        status: "draft",
        published: false,
      }
    );

    assert.equal(calls.length, 1);

    assert.deepEqual(calls[0], {
      method: "POST",
      path: "/integrations/content/drafts",
      authorization: "Bearer mock-gateway-token",
      body: draft,
    });
  });

  await t.test("08 - rejects publication override", async () => {
    const message = await decode(await rpc({
      id: 8,
      method: "tools/call",
      params: {
        name: "content_draft_create",
        arguments: {
          ...draft,
          status: "published",
        },
      },
    }));

    assert.ok(
      message.error ||
      message.result?.isError === true
    );

    assert.equal(calls.length, 1);
  });

  await t.test("09 - creates an extended editorial draft", async () => {
    const extended = {
      ...draft,
      author_id: "a".repeat(15),
      category_id: "b".repeat(15),
      related_service_slugs: ["ksiegowosc"],
      editorial_notes: "Verify the cited source.",
      planned_publish_at: "2026-12-15",
      legal_as_of: "2026-12-01",
      next_review_at: "2027-03-01",
      sources: [{
        source_type: "official_guidance",
        title: "Synthetic guidance",
        url: "https://example.test/guidance",
        citation_locator: "Section 1",
        retrieved_at: "2026-12-01",
      }],
    };

    const message = await decode(await rpc({
      id: 9,
      method: "tools/call",
      params: {
        name: "content_draft_create",
        arguments: extended,
      },
    }));

    assert.notEqual(message.result?.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      {
        id: "http-test-draft",
        status: "draft",
        published: false,
      },
    );

    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].body, extended);

    assert.equal(
      calls[1].path,
      "/integrations/content/drafts",
    );
  });

  await t.test("10 - rejects forged human verification", async () => {
    const message = await decode(await rpc({
      id: 10,
      method: "tools/call",
      params: {
        name: "content_draft_create",
        arguments: {
          ...draft,
          fact_checked_at: "2026-12-01",
        },
      },
    }));

    assert.ok(
      message.error ||
      message.result?.isError === true
    );

    assert.equal(calls.length, 2);
  });

  await t.test("validates a draft without creating content", async () => {
    const message = await decode(await rpc({
      id: 70,
      method: "tools/call",
      params: {
        name: "content_draft_validate",
        arguments: draft,
      },
    }));

    assert.notEqual(message.result.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      { valid: true, issues: [] },
    );

    assert.deepEqual(validationCalls, [{
      method: "POST",
      authorization: "Bearer mock-gateway-token",
      body: draft,
    }]);

    assert.equal(calls.length, 2);
  });

  await t.test("returns actionable editorial validation issues", async () => {
    validationResponse = {
      valid: false,
      issues: [{
        field: "author_id",
        message: "Unknown or inactive editorial selection",
      }],
    };

    const message = await decode(await rpc({
      id: 71,
      method: "tools/call",
      params: {
        name: "content_draft_validate",
        arguments: {
          ...draft,
          author_id: "a".repeat(15),
        },
      },
    }));

    assert.notEqual(message.result.isError, true);

    assert.deepEqual(
      JSON.parse(message.result.content[0].text),
      validationResponse,
    );

    assert.equal(calls.length, 2);
  });

  await t.test("rejects inconsistent validation responses", async () => {
    validationResponse = {
      valid: true,
      issues: [{
        field: "title",
        message: "Invalid title",
      }],
    };

    const message = await decode(await rpc({
      id: 72,
      method: "tools/call",
      params: {
        name: "content_draft_validate",
        arguments: draft,
      },
    }));

    assert.equal(message.result.isError, true);
    assert.equal(calls.length, 2);
  });
});
