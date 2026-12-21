import { createTransport } from 'nodemailer'

type Mail = {
  to: string
  subject: string
  html: string
  replyTo: string
}

const FROM_NAME = 'thinktwice'

/** Envoi par la boîte IONOS. Lève une erreur si l'envoi échoue ou n'est pas réglé. */
export async function sendMail({ to, subject, html, replyTo }: Mail): Promise<void> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    throw new Error('Envoi d’e-mails non réglé (SMTP_HOST, SMTP_USER, SMTP_PASSWORD).')
  }

  const port = Number(SMTP_PORT ?? 465)
  const transport = createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    // Le mot de passe ne part jamais sur une connexion non chiffrée
    requireTLS: port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })

  // IONOS n'accepte comme expéditeur que l'adresse du compte
  await transport.sendMail({
    from: { name: FROM_NAME, address: SMTP_USER },
    to,
    replyTo,
    subject,
    html,
  })
}
