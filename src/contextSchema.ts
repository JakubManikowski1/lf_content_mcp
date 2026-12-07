import { z } from "zod";

export const ContentContextSchema = z.object({
  contract_version: z.literal(1),

  authors: z.array(z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    role: z.string(),
  })),

  categories: z.array(z.object({
    id: z.string().min(1),
    type: z.enum(["article", "mixed"]),
    slug: z.string().min(1),
    title: z.string().min(1),
  })),

  services: z.array(z.object({
    slug: z.string().min(1),
    label: z.string().min(1),
    path: z.string().regex(/^\/(?!\/)/),
  })),

  policy: z.object({
    policy_version: z.literal(1),
    default_language: z.string().min(1),
    guidelines: z.array(z.string().min(1)),
  }),
});

export type ContentContext = z.infer<
  typeof ContentContextSchema
>;
