import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import Script from 'next/script'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { SITE_URL } from '@/lib/site-url'

const locales = ['fr', 'en'] as const
type Locale = (typeof locales)[number]

const COOKIEYES_ID = process.env.NEXT_PUBLIC_COOKIEYES_ID

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  if (!locales.includes(locale as Locale)) notFound()

  const messages = await getMessages()

  // Un bandeau CookieYes ne marche qu'à l'adresse enregistrée dans son compte : sur
  // thinktwice.sokol.fr, il ne ferait qu'une erreur.
  const host = (await headers()).get('host')
  const showCookieBanner = COOKIEYES_ID && host === new URL(SITE_URL).host

  return (
    <NextIntlClientProvider messages={messages}>
      {showCookieBanner && (
        <Script
          id="cookieyes"
          src={`https://cdn-cookieyes.com/client_data/${COOKIEYES_ID}/script.js`}
          strategy="afterInteractive"
        />
      )}
      {children}
    </NextIntlClientProvider>
  )
}
