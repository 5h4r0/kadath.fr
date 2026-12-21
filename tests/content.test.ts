import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPage, deletePage, updatePage } from '@/app/actions/cms'
import { sendContactMessage } from '@/app/actions/contact'
import { addFooterLink } from '@/app/actions/footer'
import { toggleSectionVisibility, updateSection } from '@/app/actions/sections'
import { HOMEPAGE_FALLBACK } from '@/lib/homepage-fallback'
import { sendMail } from '@/lib/mail'
import { fetchHomepageSections } from '@/lib/sections/fetch-homepage'
import { fetchFooterSettings } from '@/lib/settings/fetchFooterSettings'
import { tiptapToHtml } from '@/lib/tiptap/tiptapToHtml'
import { requireRole } from '@/server/access'
import { findPublicPage, findPublicSections, listSitemapPages } from '@/server/content'
import { findClient, listInvoices, listProjects } from '@/server/customers'
import { query } from '@/server/db'
import { become } from './helpers'
import { requestHeaders } from './next'

vi.mock('@/lib/mail', () => ({ sendMail: vi.fn(async () => undefined) }))

const SERVICES = '00000020-0000-0000-0000-000000000002'
const sectionId = async (type: string) =>
  (await query<{ id: string }>('SELECT id FROM page_sections WHERE type = $1', [type]))[0]?.id ?? ''

describe('pages publiques', () => {
  const states = {
    'non publiée': 'published = false',
    'programmée plus tard': "published = true, published_at = now() + interval '1 hour'",
    supprimée: 'published = true, deleted_at = now()',
  }
  afterEach(() =>
    query(
      'UPDATE cms_pages SET published = true, published_at = now(), deleted_at = NULL WHERE id = $1',
      [SERVICES],
    ),
  )

  it.each(Object.entries(states))('page %s : invisible partout', async (_label, change) => {
    await query(
      `INSERT INTO footer_legal_links (cms_page_id, zone) VALUES ($1, 'nav') ON CONFLICT DO NOTHING`,
      [SERVICES],
    )
    const inFooter = async () =>
      (await fetchFooterSettings()).navLinks.some((link) => link.slug === 'services')
    const inSitemap = async () =>
      (await listSitemapPages()).some((page) => page.slug === 'services')
    expect(await findPublicPage('services')).toMatchObject({ title: 'Services' })
    expect(await inFooter()).toBe(true)
    expect(await inSitemap()).toBe(true)

    await query(`UPDATE cms_pages SET ${change} WHERE id = $1`, [SERVICES])
    expect(await findPublicPage('services')).toBeNull()
    expect(await findPublicSections('services')).toBeNull()
    expect(await inFooter()).toBe(false)
    expect(await inSitemap()).toBe(false)
  })

  it("servent les mêmes sections d'accueil que le contenu de secours", async () => {
    const sections = await fetchHomepageSections()
    expect(sections.map(({ type, content }) => ({ type, content }))).toEqual(
      expect.arrayContaining(HOMEPAGE_FALLBACK.map(({ type, content }) => ({ type, content }))),
    )
    expect(sections).toHaveLength(HOMEPAGE_FALLBACK.length)
    expect(sections[0]?.id).not.toContain('fallback')
  })

  it('ne publient que les réglages du footer', async () => {
    await query("INSERT INTO settings VALUES ('legal_siret', 'privé') ON CONFLICT DO NOTHING")
    const footer = await fetchFooterSettings()
    expect(footer.copyright.fr).toBe('© 2026 ThinkTwice. Tous droits réservés.')
    expect(JSON.stringify(footer)).not.toContain('privé')
  })
})

describe('CMS', () => {
  beforeEach(() => become('editor'))

  it('refuse un slug déjà pris, invalide, ou un champ inconnu', async () => {
    const page = { title: 'X', template: 'default', lang: 'fr', robots: 'index,follow' }
    expect(await createPage({ ...page, slug: 'services' })).toMatchObject({
      error: expect.stringContaining('déjà utilisé'),
    })
    expect(await createPage({ ...page, slug: '../x' })).toMatchObject({
      error: expect.stringContaining('Slug invalide'),
    })
    expect((await updatePage(SERVICES, { deleted_at: null })).error).toBeTruthy()
    expect((await updatePage("1' OR '1'='1", { title: 'X' })).error).toBeTruthy()
  })

  it('ne change que les champs envoyés, et date la première publication', async () => {
    await updatePage(SERVICES, { resume: '' })
    const [page] = await query('SELECT title, resume, published FROM cms_pages WHERE id = $1', [
      SERVICES,
    ])
    expect(page).toEqual({ title: 'Services', resume: '', published: true })
    await query('UPDATE cms_pages SET published = false, published_at = NULL WHERE id = $1', [
      SERVICES,
    ])
    await updatePage(SERVICES, { published: true })
    expect(await findPublicPage('services')).not.toBeNull()
  })

  it('masque une section, et refuse un contenu incomplet', async () => {
    const id = await sectionId('hero')
    await toggleSectionVisibility(id, false)
    expect((await fetchHomepageSections()).some((section) => section.type === 'hero')).toBe(false)
    await toggleSectionVisibility(id, true)

    const { error } = await updateSection(id, { fr: { tagline_top: 'seul' } })
    expect(error).toContain('fr.tagline_main')
    expect((await fetchHomepageSections()).some((section) => section.type === 'hero')).toBe(true)
  })

  it('retire du site une page supprimée et libère son slug', async () => {
    const [row] = await query<{ id: string }>(
      "INSERT INTO cms_pages (slug, title, published) VALUES ('temporaire', 'T', true) RETURNING id",
    )
    await deletePage(row?.id ?? '')
    expect(await findPublicPage('temporaire')).toBeNull()
    await query("INSERT INTO cms_pages (slug, title) VALUES ('temporaire', 'T2')")
  })

  it('refuse une zone de footer inconnue', async () => {
    const form = new FormData()
    form.set('cms_page_id', SERVICES)
    form.set('zone', 'pirate')
    form.set('order_index', '0')
    await expect(addFooterLink(form)).rejects.toThrow()
  })
})

describe('texte riche', () => {
  const text = (value: string, extra = {}) => ({ type: 'text', text: value, ...extra })

  it('échappe le texte et ignore les balises et niveaux inconnus', () => {
    const html = tiptapToHtml({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: '2><script>alert(1)</script' },
          content: [text('<img src=x onerror=alert(1)>')],
        },
        { type: 'script', content: [text('a & b', { marks: [{ type: 'bold' }, { type: 'x' }] })] },
      ],
    })
    expect(html).toBe('<h2>&lt;img src=x onerror=alert(1)&gt;</h2><strong>a &amp; b</strong>')
  })

  it("garde l'accent, les listes et les retours à la ligne", () => {
    const html = tiptapToHtml({
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [text('été'), { type: 'hardBreak' }] }],
            },
          ],
        },
      ],
    })
    expect(html).toBe('<ul><li><p>été<br /></p></li></ul>')
  })
})

describe('gestion', () => {
  it('rattache projets et factures à leur client, sans décaler les dates', async () => {
    await become('admin')
    const actor = await requireRole('admin')
    const marie = '00000030-0000-0000-0000-000000000001'
    expect((await listProjects(actor, marie)).map((project) => project.title)).toEqual(
      expect.arrayContaining(['Refonte boutique en ligne', 'Maintenance mensuelle']),
    )
    const invoices = await listInvoices(actor, marie)
    expect(invoices).toHaveLength(3)
    expect(invoices.at(-1)).toMatchObject({
      number: 'FACT-2026-0001',
      due_at: '2026-02-15',
      client_name: 'Marie Dupont',
    })
    await query('UPDATE clients SET deleted_at = now() WHERE id = $1', [marie])
    expect(await findClient(actor, marie)).toBeNull()
    await query('UPDATE clients SET deleted_at = NULL WHERE id = $1', [marie])
  })
})

describe('contact', () => {
  const message = {
    first_name: 'Ada',
    name: 'Lovelace',
    email: 'ada@test.fr',
    subject: 'Bonjour',
    message: 'Un message assez long.',
    turnstile_token: 'jeton',
    locale: 'fr',
  }
  const turnstile = (success: boolean) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ success })),
    )
  beforeEach(async () => {
    await query('DELETE FROM contact_messages')
    await query('DELETE FROM rate_limits')
    vi.mocked(sendMail).mockClear()
    requestHeaders.set('x-real-ip', '192.0.2.50')
  })
  afterEach(() => vi.unstubAllGlobals())
  const stored = () => query('SELECT to_jsonb(m) AS row FROM contact_messages m')

  it("enregistre le message sans l'adresse IP et envoie deux e-mails", async () => {
    turnstile(true)
    expect(await sendContactMessage(message)).toEqual({ success: true })
    const rows = await stored()
    expect(rows).toHaveLength(1)
    expect(JSON.stringify(rows)).not.toContain('192.0.2.50')
    expect(sendMail).toHaveBeenCalledTimes(2)
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'contact@onirophonia.com', replyTo: message.email }),
    )
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: message.email, replyTo: 'contact@onirophonia.com' }),
    )
  })

  it('refuse un robot, sans rien garder', async () => {
    turnstile(false)
    expect(await sendContactMessage(message)).toEqual({ success: false, error: 'error_turnstile' })
    expect(await stored()).toHaveLength(0)
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('bloque le 6e envoi en 10 minutes', async () => {
    turnstile(true)
    for (let i = 0; i < 5; i++) await sendContactMessage(message)
    expect(await sendContactMessage(message)).toEqual({ success: false, error: 'error_rate_limit' })
    expect(await stored()).toHaveLength(5)
  })
})
