import { McpServer } from "@modelcontextprotocol/server";

import { DraftInputSchema } from "../schema.js";

import {
  validateDraft,
} from "../adapters/contentApiAdapter.js";

export function registerContentDraftValidate(
  server: McpServer,
) {
  server.registerTool(
    "content_draft_validate",
    {
      description:
        "Validate a proposed editorial draft before creation. " +
        "Checks the CMS input contract and current editorial selections. " +
        "Returns field-level issues without creating or changing any content. " +
        "A valid result does not establish factual accuracy, source authenticity, " +
        "human approval or publication readiness.",

      inputSchema: DraftInputSchema,

      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },

    async (input) => {
      try {
        const result = await validateDraft(input, {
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
            text: "Draft validation unavailable. Do not treat this failure as successful validation.",
          }],
        };
      }
    },
  );
}
