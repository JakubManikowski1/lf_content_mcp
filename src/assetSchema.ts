import { z } from "zod";

export const AssetImportInputSchema = z.strictObject({
  file: z.strictObject({
    file_id: z.string().min(1).max(512),
    download_url: z.string().min(1).max(16384),
    mime_type: z.string().max(255).optional(),
    file_name: z.string().max(1024).optional(),
  }),
  title: z.string().trim().min(1).max(200),
  alt_text: z.string().trim().min(1).max(500),
  source_channel: z.enum([
    "chat_attachment",
    "chatgpt_generation",
  ]),
  ai_origin: z.enum([
    "generated",
    "not_generated",
    "unknown",
  ]).default("unknown"),
  rights_basis: z.enum([
    "owned",
    "licensed",
    "permission",
    "public_domain",
    "provider_terms",
    "unknown",
  ]).default("unknown"),
  rights_reference: z.string().trim().max(2048).default(""),
  attribution: z.string().trim().max(500).default(""),
  generation_prompt_version: z.string().trim().max(200).default(""),
  visual_concept: z.string().trim().max(2000).default(""),
});

export const AssetImportResultSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]{15}$/),
  file_url: z.string().url(),
  mime_type: z.literal("image/webp"),
  size_bytes: z.number().int().positive().max(10 * 1024 * 1024),
  visibility: z.literal("private"),
  ai_origin: z.enum([
    "generated",
    "not_generated",
    "unknown",
  ]),
  published: z.literal(false),
});

export type AssetImportResult = z.infer<
  typeof AssetImportResultSchema
>;
