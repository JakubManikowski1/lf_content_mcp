import { z } from "zod";

export const DraftInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  lead: z.string().trim().min(1).max(2000),
  body_markdown: z.string().trim().min(1).max(100000),
  seo_title: z.string().max(200).optional(),
  seo_description: z.string().max(500).optional(),
  tags: z.array(z.string().max(80)).max(20).optional()
}).strict();

export const DraftResultSchema = z.object({
  id: z.string().min(1),
  status: z.literal("draft"),
  published: z.literal(false)
});

export type DraftInput = z.infer<typeof DraftInputSchema>;
export type DraftResult = z.infer<typeof DraftResultSchema>;
