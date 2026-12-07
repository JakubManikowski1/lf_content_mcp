import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  getContentContext,
} from "../adapters/contentApiAdapter.js";

export function registerContentContextGet(
  server: McpServer,
) {
  server.registerTool(
    "content_context_get",
    {
      description:
        "Retrieve the current editorial context from the configured CMS. " +
        "Returns active editorial authors, article categories, related services " +
        "and editorial guidelines. Use the current capabilities contract " +
        "to determine which metadata fields can be submitted. " +
        "This operation does not modify content.",

      inputSchema: z.object({}).strict(),

      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },

    async () => {
      try {
        const result = await getContentContext({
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
            text: "CMS editorial context unavailable. Verify gateway availability and contract compatibility.",
          }],
        };
      }
    },
  );
}
