'use server'

import { render } from '@react-email/render'
import { createClient } from '@supabase/supabase-js'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { headers } from 'next/headers'
import { createElement } from 'react'
import ContactConfirmation from '@/emails/ContactConfirmation'
import ContactNotification from '@/emails/ContactNotification'
import { resend } from '@/lib/resend'
import { verifyTurnstile } from '@/lib/turnstile'
import { contactSchema } from '@/lib/utils/schemas'

const DB_INSERT_TIMEOUT_MS = 5000

type ContactResult = { success: true } | { success: false; error: string }

export async function sendContactMessage(formData: unknown): Promise<ContactResult> {
  try {
    const parsed = contactSchema.safeParse(formData)
    if (!parsed.success) {
      console.error('[contact action] Zod validation failed', parsed.error.flatten())
      return { success: false, error: 'error_generic' }
    }

    const { first_name, name, email, subject, message, turnstile_token, locale } = parsed.data

    // Rate limit by IP — instancié ici pour éviter le crash module-level si Redis n'est pas dispo
    const ratelimit = new Ratelimit({
      redis: new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL ?? '',
        token: process.env.UPSTASH_REDIS_REST_TOKEN ?? '',
      }),
      limiter: Ratelimit.slidingWindow(5, '10 m'),
    })

    const headerStore = await headers()
    const ip = headerStore.get('x-forwarded-for') ?? 'unknown'
    try {
      const { success: rateLimitOk } = await ratelimit.limit(ip)
      if (!rateLimitOk) {
        return { success: false, error: 'error_rate_limit' }
      }
    } catch (e) {
      // Redis injoignable (dev local, réseau, credentials) — on laisse passer
      console.warn('[contact action] rate-limit skipped:', e)
    }

    // Verify Turnstile
    const turnstileOk = await verifyTurnstile(turnstile_token)
    if (!turnstileOk) {
      return { success: false, error: 'error_turnstile' }
    }

    // Insert into DB via service role (bypasses RLS)
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    )

    const { error: dbError } = await supabase
      .from('contact_messages')
      .insert({
        first_name,
        name,
        email,
        subject,
        message,
        ip_address: ip,
        turnstile_verified: true,
      })
      .abortSignal(AbortSignal.timeout(DB_INSERT_TIMEOUT_MS))

    // Base injoignable : on continue, l'e-mail suffit à transmettre le message
    if (dbError) console.error('[contact action] DB insert failed', dbError)

    // Render email templates
    const notificationHtml = await render(
      createElement(ContactNotification, { firstName: first_name, name, email, subject, message }),
    )
    const confirmationHtml = await render(
      createElement(ContactConfirmation, { firstName: first_name, name, locale }),
    )

    // Send emails in parallel — Resend renvoie ses erreurs au lieu de les lever
    const [notification, confirmation] = await Promise.all([
      resend.emails.send({
        from: 'thinktwice <thinktwice@thinktwice.sokol.fr>',
        to: 'thinktwice@sokol.fr',
        subject: `[Contact] ${subject}`,
        html: notificationHtml,
      }),
      resend.emails.send({
        from: 'thinktwice <thinktwice@thinktwice.sokol.fr>',
        replyTo: 'thinktwice <thinktwice@sokol.fr>',
        to: email,
        subject:
          locale === 'fr'
            ? 'thinktwice | Votre message a bien été reçu'
            : 'thinktwice | Your message has been received',
        html: confirmationHtml,
      }),
    ])

    if (confirmation.error) {
      console.error('[contact action] confirmation email failed', confirmation.error)
    }
    if (notification.error) {
      console.error('[contact action] notification email failed', notification.error)
      // Ni enregistré ni envoyé : ne pas annoncer un succès au visiteur
      if (dbError) return { success: false, error: 'error_generic' }
    }

    return { success: true }
  } catch (e) {
    console.error('[contact action]', e)
    return { success: false, error: 'error_generic' }
  }
}
