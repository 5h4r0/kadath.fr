import { createClient } from '@supabase/supabase-js'
import ContactSection from '@/components/contact/ContactSection'
import { ContactContentSchema } from '@/lib/cms/schemas'
import { CONTACT_FALLBACK } from '@/lib/homepage-fallback'
import { publicReadSignal } from '@/lib/supabase/public-read'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return { title: locale === 'en' ? 'Contact' : 'Contact' }
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ?? '',
  )

  const { data } = await supabase
    .from('page_sections')
    .select('content')
    .eq('type', 'contact')
    .is('deleted_at', null)
    .abortSignal(publicReadSignal())
    .retry(false)
    .single()

  const rawContent = data?.content?.[locale] ?? data?.content?.fr
  const parsed = ContactContentSchema.safeParse(rawContent)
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
