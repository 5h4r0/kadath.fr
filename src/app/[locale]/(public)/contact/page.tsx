import ContactSection from '@/components/contact/ContactSection'
import { ContactContentSchema } from '@/lib/cms/schemas'
import { CONTACT_FALLBACK } from '@/lib/homepage-fallback'
import { fetchContactContent } from '@/lib/sections/fetch-homepage'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return { title: locale === 'en' ? 'Contact' : 'Contact' }
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params

  const stored = await fetchContactContent()
  const parsed = ContactContentSchema.safeParse(stored[locale] ?? stored.fr)
  // Base injoignable ou section absente : mêmes textes de secours que l'accueil
  const content = parsed.success
    ? parsed.data
    : ContactContentSchema.parse(CONTACT_FALLBACK[locale] ?? CONTACT_FALLBACK.fr)

  return (
    <main className="min-h-screen bg-tt-bg font-grotesk text-white">
      <ContactSection content={content} headingLevel="h1" autoFocus />
    </main>
  )
}
