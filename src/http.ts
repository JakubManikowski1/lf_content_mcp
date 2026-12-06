import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";

import {
  createMcpHandler,
} from "@modelcontextprotocol/server";

import {
  toNodeHandler,
  localhostHostValidation,
  localhostOriginValidation,
} from "@modelcontextprotocol/node";

import {
  createServer as createEditorialServer,
} from "./server.js";

export function createMcpHttpServer(token: string) {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    throw new Error(
      "A dedicated 256-bit MCP HTTP token is required"
    );
  }

  const expected = Buffer.from(token, "utf8");

  const handler = createMcpHandler(
    createEditorialServer
  );

  const nodeHandler = toNodeHandler(handler);
  const validateHost = localhostHostValidation();
  const validateOrigin = localhostOriginValidation();

  const server = createServer({
    requestTimeout: 15000,
    headersTimeout: 10000,
    maxHeaderSize: 16384,
  }, (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    if (
      !validateHost(req, res) ||
      !validateOrigin(req, res)
    ) {
      return;
    }

    if (req.url !== "/mcp") {
      res.writeHead(404);
      res.end();
      return;
    }

    const authorization =
      req.headers.authorization ?? "";

    const match =
      /^Bearer ([a-f0-9]{64})$/.exec(authorization);

    if (
      !match ||
      !timingSafeEqual(
        Buffer.from(match[1], "utf8"),
        expected
      )
    ) {
      res.writeHead(401, {
        "WWW-Authenticate": "Bearer",
      });

      res.end();
      return;
    }

    void Promise.resolve()
      .then(() => nodeHandler(req, res))
      .catch(() => {
        if (!res.headersSent) {
          res.writeHead(500);
        }

        res.end();
      });
  });

  server.on("close", () => {
    void handler.close();
  });

  return server;
}
