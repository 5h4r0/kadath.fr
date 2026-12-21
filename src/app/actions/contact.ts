'use server'

import { render } from '@react-email/render'
import { createElement } from 'react'
import ContactConfirmation from '@/emails/ContactConfirmation'
import ContactNotification from '@/emails/ContactNotification'
import { sendMail } from '@/lib/mail'
import { verifyTurnstile } from '@/lib/turnstile'
import { contactSchema } from '@/lib/utils/schemas'
import { saveContactMessage } from '@/server/contact'
import { allowAttempt, clientIp } from '@/server/rate-limit'

const CONTACT_ADDRESS = 'contact@onirophonia.com'

type ContactResult = { success: true } | { success: false; error: string }

export async function sendContactMessage(formData: unknown): Promise<ContactResult> {
  try {
    const parsed = contactSchema.safeParse(formData)
    if (!parsed.success) {
      console.error('[contact action] Zod validation failed', parsed.error.flatten())
      return { success: false, error: 'error_generic' }
    }

    const { first_name, name, email, subject, message, turnstile_token, locale } = parsed.data

    // Base injoignable : on laisse passer, Turnstile et l'e-mail suffisent
    const allowed = await allowAttempt(`contact:${await clientIp()}`, 5, 10 * 60).catch(() => true)
    if (!allowed) return { success: false, error: 'error_rate_limit' }

    // Verify Turnstile
    const turnstileOk = await verifyTurnstile(turnstile_token)
    if (!turnstileOk) {
      return { success: false, error: 'error_turnstile' }
    }

    // Base injoignable : on continue, l'e-mail suffit à transmettre le message
    const saved = await saveContactMessage(parsed.data).then(
      () => true,
      (error: unknown) => {
        console.error('[contact action] DB insert failed', error)
        return false
      },
    )

    // Render email templates
    const notificationHtml = await render(
      createElement(ContactNotification, { firstName: first_name, name, email, subject, message }),
    )
    const confirmationHtml = await render(
      createElement(ContactConfirmation, { firstName: first_name, name, locale }),
    )

    // Le visiteur est en adresse de réponse : répondre à la notification lui écrit
    const [notification, confirmation] = await Promise.allSettled([
      sendMail({
        to: CONTACT_ADDRESS,
        replyTo: email,
        subject: `[Contact] ${subject}`,
        html: notificationHtml,
      }),
      sendMail({
        to: email,
        replyTo: CONTACT_ADDRESS,
        subject:
          locale === 'fr'
            ? 'thinktwice | Votre message a bien été reçu'
            : 'thinktwice | Your message has been received',
        html: confirmationHtml,
      }),
    ])

    if (confirmation.status === 'rejected') {
      console.error('[contact action] confirmation email failed', confirmation.reason)
    }
    if (notification.status === 'rejected') {
      console.error('[contact action] notification email failed', notification.reason)
      // Ni enregistré ni envoyé : ne pas annoncer un succès au visiteur
      if (!saved) return { success: false, error: 'error_generic' }
    }

    return { success: true }
  } catch (e) {
    console.error('[contact action]', e)
    return { success: false, error: 'error_generic' }
  }
}
