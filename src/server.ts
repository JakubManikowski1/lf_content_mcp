import { registerContentWidgetUpload } from "./tools/contentWidgetUpload.js";
import { registerContentAssetUpload } from "./tools/contentAssetUpload.js";
import { registerContentImagePromptGet } from "./tools/contentImagePromptGet.js";
import { registerContentDraftValidate } from "./tools/contentDraftValidate.js";
import { registerContentContextGet } from "./tools/contentContextGet.js";
import { registerContentCapabilitiesGet } from "./tools/contentCapabilitiesGet.js";
import { McpServer } from "@modelcontextprotocol/server";
import { registerContentDraftCreate } from "./tools/contentDraftCreate.js";

export function createServer() {
  const server = new McpServer({
    name: "lf-content-mcp",
    version: "0.2.1"
  });

  registerContentDraftCreate(server);
  registerContentCapabilitiesGet(server);
  registerContentContextGet(server);
  registerContentDraftValidate(server);


  if (process.env.LF_CONTENT_ASSET_IMPORT === "1") {
    registerContentAssetUpload(server);
    if (process.env.LF_CONTENT_WIDGET_IMPORT === "1") registerContentWidgetUpload(server);
    registerContentImagePromptGet(server);
  }

  return server;
}
