import {
  createMcpHttpServer,
} from "./http.js";

const token =
  process.env.MCP_HTTP_TOKEN ?? "";

const port = Number(
  process.env.MCP_HTTP_PORT ?? "33181"
);

if (
  !Number.isInteger(port) ||
  port < 1024 ||
  port > 65535
) {
  throw new Error("Invalid MCP HTTP port");
}

const server = createMcpHttpServer(token);

server.listen(port, "127.0.0.1", () => {
  console.error("=== LF CONTENT MCP HTTP READY ===");
  console.error(
    `Endpoint: http://127.0.0.1:${port}/mcp`
  );
  console.error("Transport: Streamable HTTP");
  console.error("Authentication: Bearer token");
  console.error("Network exposure: loopback only");
});

const shutdown = () => {
  server.close();
  server.closeAllConnections();
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
