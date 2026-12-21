import { type FooterLink, listFooterSettings, listPublicFooterLinks } from '@/server/content'

export interface FooterSettings {
  copyright: { fr: string; en: string }
  legalLinks: FooterLink[]
  navLinks: FooterLink[]
}

// Les valeurs sont enregistrées en JSON : "texte", guillemets compris.
function readText(raw: string | undefined): string {
  if (!raw) return ''
  try {
    const value: unknown = JSON.parse(raw)
    return typeof value === 'string' ? value : ''
  } catch {
    return raw
  }
}

/** Sans base, le footer s'affiche sans liens plutôt que de faire échouer la page. */
export async function fetchFooterSettings(): Promise<FooterSettings> {
  const [settings, links] = await Promise.all([
    listFooterSettings(),
    listPublicFooterLinks(),
  ]).catch((error: unknown) => {
    console.error('[fetchFooterSettings]', error)
    return [[], []] as const
  })
  const text = (key: string) => readText(settings.find((row) => row.key === key)?.value)
  return {
    copyright: { fr: text('footer_copyright_fr'), en: text('footer_copyright_en') },
    legalLinks: links.filter((link) => link.zone === 'legal'),
    navLinks: links.filter((link) => link.zone === 'nav'),
  }
}
