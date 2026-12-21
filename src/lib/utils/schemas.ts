import { z } from 'zod'

export const contactSchema = z.object({
  first_name: z.string().min(2).max(100),
  name: z.string().min(2).max(100),
  email: z.email(),
  subject: z.string().min(2).max(200),
  message: z.string().min(10).max(2000),
  turnstile_token: z.string().min(1),
  locale: z.enum(['fr', 'en']),
})

/** Identifiant de ligne. `guid` : ceux du contenu de départ ne suivent pas la norme UUID. */
export const idSchema = z.guid()

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)

export const clientSchema = z.object({
  first_name: optionalText(100),
  last_name: optionalText(100),
  email: z.email('Email invalide.'),
  phone: optionalText(50),
  siret: optionalText(20),
  address: optionalText(500),
  activity: optionalText(255),
  description: optionalText(5000),
  notes: optionalText(5000),
  source: z
    .enum(['', 'referral', 'portfolio', 'linkedin', 'other'])
    .transform((value) => value || null),
  status: z.enum(['prospect', 'active', 'inactive', 'archived']),
})

export const footerLinkSchema = z.object({
  cms_page_id: idSchema,
  zone: z.enum(['legal', 'nav']),
  order_index: z.coerce.number().int().min(0).max(1000),
})

export type ContactInput = z.infer<typeof contactSchema>
