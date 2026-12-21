import { z } from 'zod'

const slug = z
  .string()
  .trim()
  .max(255)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug invalide : minuscules, chiffres et tirets.')
const title = z.string().trim().min(1, 'Le titre est requis.').max(255)
const template = z.enum(['default', 'landing', 'contact', 'blog'])

// Document de l'éditeur TipTap. Les attributs utiles sont contrôlés à l'affichage.
const nodeSchema = z.object({
  type: z.string().max(50),
  text: z.string().optional(),
  attrs: z.record(z.string(), z.unknown()).optional(),
  marks: z
    .array(
      z.object({
        type: z.string().max(50),
        attrs: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .optional(),
  get content() {
    return z.array(nodeSchema).optional()
  },
})
const documentSchema = nodeSchema.extend({ type: z.literal('doc') })

export const newPageSchema = z.object({
  title,
  slug,
  template,
  lang: z.enum(['fr', 'en']),
  robots: z.enum(['index,follow', 'noindex,nofollow', 'noindex,follow']),
})

export const pageChangesSchema = z
  .object({
    title: title.optional(),
    slug: slug.optional(),
    template: template.optional(),
    sections: documentSchema.optional(),
    published: z.boolean().optional(),
    resume: z.string().max(2000).optional(),
  })
  .strict()
