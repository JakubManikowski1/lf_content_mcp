import { z } from "zod";
export const ImagePromptInputSchema = z.strictObject({
  article_id: z.string().regex(/^[a-z0-9]{15}$/),
    });
export const ImagePromptResultSchema = z.strictObject({
  article_id: z.string().regex(/^[a-z0-9]{15}$/),
  prompt_version: z.literal("lhotse-editorial-photography-v2.1"),
  aspect_ratio: z.literal("16:9"),
  mountain_reference: z.enum(["none", "subtle_optional"]),
  recent_concepts_count: z.number().int().min(0).max(20),
  prompt: z.string().min(1).max(768 * 1024),
    });
