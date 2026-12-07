import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  getContentCapabilities,
} from "../adapters/contentApiAdapter.js";

export function registerContentCapabilitiesGet(
  server: McpServer,
) {
  server.registerTool(
    "content_capabilities_get",
    {
      description:
        "Discover the current editorial capabilities of the configured CMS. " +
        "Call before preparing an editorial draft to obtain supported fields, " +
        "validation constraints, formatting capabilities and editorial policy. " +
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
        const result = await getContentCapabilities({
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
            text: "CMS capabilities unavailable. Verify gateway availability and contract compatibility.",
          }],
        };
      }
    },
  );
}
