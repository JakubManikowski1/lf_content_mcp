import { McpServer } from "@modelcontextprotocol/server";
import { AssetImportInputSchema } from "../assetSchema.js";
import { importAsset } from "../adapters/contentApiAdapter.js";

export function registerContentAssetUpload(
  server: McpServer,
) {
  server.registerTool(
    "content_asset_upload",
    {
      description:
        "Import an explicitly approved user attachment or native " +
        "ChatGPT-generated editorial image into the CMS asset library. " +
        "Use the actual file reference supplied by ChatGPT. " +
        "Never invent file IDs or download URLs. " +
        "Do not ask users to paste temporary download URLs. " +
        "Use only publication-safe images without confidential or customer data. " +
        "For generated images, use chatgpt_generation as source_channel. " +
        "Do not invent photography prompt versions, ownership, licences or attribution. " +
        "Unknown rights or AI provenance must remain unknown. " +
        "The CMS stores a private WebP image and an audit record. " +
        "This tool cannot publish, edit or delete assets. " +
        "Do not use it to download arbitrary internet images.",

      inputSchema: AssetImportInputSchema,

      _meta: {
        "openai/fileParams": ["file"],
      },

      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },

    async (input) => {
      try {
        const result = await importAsset(input, {
          url: process.env.LF_CONTENT_API_URL ?? "",
          token: process.env.LF_CONTENT_API_TOKEN ?? "",
        });

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify(result),
          }],
        };
      } catch {
        return {
          isError: true,
          content: [{
            type: "text" as const,
            text:
              "Asset import not confirmed. " +
              "Check the CMS before retrying. " +
              "Never treat this result as a published image.",
          }],
        };
      }
    },
  );
}
