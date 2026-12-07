import { z } from "zod";

export const ContentCapabilitiesSchema = z.looseObject({
  contract_version: z.literal(1),

  operations: z.array(z.string()),

  draft: z.looseObject({
    type: z.literal("article"),
    status: z.literal("draft"),

    input_schema: z.looseObject({
      type: z.literal("object"),
      properties: z.record(z.string(), z.unknown()),
      required: z.array(z.string()),
      additionalProperties: z.literal(false),
    }),
  }),

  editor: z.looseObject({
    body_format: z.literal("markdown"),
  }),

  policy: z.looseObject({
    human_review_required: z.literal(true),
    publication_allowed: z.literal(false),
    confidential_data_allowed: z.literal(false),
    customer_data_allowed: z.literal(false),
  }),
});

export type ContentCapabilities = z.infer<
  typeof ContentCapabilitiesSchema
>;
