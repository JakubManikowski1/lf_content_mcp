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
        "Use content_capabilities_get to discover supported formatting and fields. " +
        "Use content_context_get to select active editorial authors, categories and services. " +
        "Include verifiable bibliographic sources when available. " +
        "Never invent source references, legal dates or factual evidence. " +
        "Use YYYY-MM-DD for editorial and source dates. " +
        "Editorial notes may contain publication-safe review instructions only. " +
        "All additional editorial metadata is optional. " +
        "AI attribution is assigned by the CMS. " +
        "Requires human editorial review. Cannot verify facts on behalf of a human or publish content.",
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
