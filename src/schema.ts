import { z } from "zod";

const editorialId = z.string().regex(/^[a-z0-9]{15}$/);

const editorialDay = z.iso.date();

const sourceUrl = z.string()
  .max(2048)
  .url()
  .regex(/^https?:\/\//i)
  .refine(value => {
    try {
      const url = new URL(value);
      return !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Source URL must not contain credentials");

export const SourceInputSchema = z.object({
  source_type: z.enum([
    "legal_act",
    "tax_interpretation",
    "court_ruling",
    "official_guidance",
    "market_report",
    "press_article",
    "professional_publication",
    "expert_knowledge",
    "other",
  ]),
  title: z.string().trim().min(1).max(500),
  url: sourceUrl.optional(),
  publisher: z.string().trim().max(200).optional(),
  source_reference: z.string().trim().max(500).optional(),
  published_at: editorialDay.optional(),
  event_at: editorialDay.optional(),
  effective_from: editorialDay.optional(),
  citation_locator: z.string().trim().max(500).optional(),
  retrieved_at: editorialDay.optional(),
}).strict();

export const DraftInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  lead: z.string().trim().min(1).max(2000),
  body_markdown: z.string().trim().min(1).max(100000),
  seo_title: z.string().max(200).optional(),
  seo_description: z.string().max(500).optional(),
  tags: z.array(z.string().max(80)).max(20).optional(),
  author_id: editorialId.optional(),
  category_id: editorialId.optional(),
  related_service_slugs: z.array(
    z.string().min(1).max(100),
  ).max(30).optional(),
  editorial_notes: z.string().trim().max(4000).optional(),
  planned_publish_at: editorialDay.optional(),
  legal_as_of: editorialDay.optional(),
  next_review_at: editorialDay.optional(),
  sources: z.array(SourceInputSchema).max(20).optional(),
}).strict();

export const DraftResultSchema = z.object({
  id: z.string().min(1),
  status: z.literal("draft"),
  published: z.literal(false)
});

export type DraftInput = z.infer<typeof DraftInputSchema>;
export type DraftResult = z.infer<typeof DraftResultSchema>;


const ValidationIssueSchema = z.object({
  field: z.string().min(1),
  message: z.string().min(1).max(500),
}).strict();

export const DraftValidationResultSchema =
  z.discriminatedUnion("valid", [
    z.object({
      valid: z.literal(true),
      issues: z.array(ValidationIssueSchema).length(0),
    }).strict(),

    z.object({
      valid: z.literal(false),
      issues: z.array(ValidationIssueSchema).min(1).max(50),
    }).strict(),
  ]);

export type DraftValidationResult = z.infer<
  typeof DraftValidationResultSchema
>;
