import { McpServer } from "@modelcontextprotocol/server";
import { DraftInputSchema } from "../schema.js";
import { createDraft } from "../adapters/contentApiAdapter.js";

export function registerContentDraftCreate(server: McpServer) {
  server.registerTool(
    "content_draft_create",
    {
      description:
        "Create an editorial draft in the configured CMS. " +
        "Use only publication-safe content. " +
        "Remove confidential information and customer data. " +
        "Requires human editorial review. Cannot publish content.",
      inputSchema: DraftInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false
      }
    },
    async (input) => {
      try {
        const result = await createDraft(input, {
          url: process.env.LF_CONTENT_API_URL ?? "",
          token: process.env.LF_CONTENT_API_TOKEN ?? ""
        });

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify(result)
          }]
        };
      } catch {
        return {
          isError: true,
          content: [{
            type: "text" as const,
            text: "Draft creation not confirmed. Check gateway configuration and CMS before retrying."
          }]
        };
      }
    }
  );
}
