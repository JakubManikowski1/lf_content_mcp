import { registerContentDraftValidate } from "./tools/contentDraftValidate.js";
import { registerContentContextGet } from "./tools/contentContextGet.js";
import { registerContentCapabilitiesGet } from "./tools/contentCapabilitiesGet.js";
import { McpServer } from "@modelcontextprotocol/server";
import { registerContentDraftCreate } from "./tools/contentDraftCreate.js";

export function createServer() {
  const server = new McpServer({
    name: "lf-content-mcp",
    version: "0.2.0"
  });

  registerContentDraftCreate(server);
  registerContentCapabilitiesGet(server);
  registerContentContextGet(server);
  registerContentDraftValidate(server);

  return server;
}
