import { McpServer } from "@modelcontextprotocol/server";
import { registerContentDraftCreate } from "./tools/contentDraftCreate.js";

export function createServer() {
  const server = new McpServer({
    name: "lf-content-mcp",
    version: "0.1.0"
  });

  registerContentDraftCreate(server);

  return server;
}
