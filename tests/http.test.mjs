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

  const gateway = createServer(async (req, res) => {
    const chunks = [];

    for await (const chunk of req) {
      chunks.push(chunk);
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

    assert.ok(message.result.capabilities.tools);

    headers["MCP-Protocol-Version"] =
      message.result.protocolVersion;

    const notification = await rpc({
      method: "notifications/initialized",
    });

    assert.equal(notification.status, 202);
    await notification.text();
  });

  await t.test("06 - exposes only the draft creation tool", async () => {
    const message = await decode(await rpc({
      id: 6,
      method: "tools/list",
    }));

    assert.deepEqual(
      message.result.tools.map(tool => tool.name),
      ["content_draft_create"]
    );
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
});
