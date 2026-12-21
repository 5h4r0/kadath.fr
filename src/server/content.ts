import 'server-only'
import type { PageSection } from '@/types/page-sections'
import type { Actor } from './access'
import { query } from './db'

// ─── Lectures publiques ──────────────────────────────────────────────────────

const PUBLIC_PAGE = `p.published AND p.deleted_at IS NULL
  AND (p.published_at IS NULL OR p.published_at <= now())`

export type PublicPage = {
  title: string
  resume: string | null
  sections: unknown
  robots: string
  meta_description: string | null
}

export async function findPublicPage(slug: string): Promise<PublicPage | null> {
  const [page] = await query<PublicPage>(
    `SELECT p.title, p.resume, p.sections, p.robots, p.meta_description
     FROM cms_pages p WHERE p.slug = $1 AND ${PUBLIC_PAGE}`,
    [slug],
  )
  return page ?? null
}

/** `null` si la page n'existe pas ou n'est pas publiée. */
export async function findPublicSections(slug: string): Promise<PageSection[] | null> {
  const [page] = await query<{ id: string }>(
    `SELECT p.id FROM cms_pages p WHERE p.slug = $1 AND ${PUBLIC_PAGE}`,
    [slug],
  )
  if (!page) return null
  return query<PageSection>(
    `SELECT id, page_id, type, order_index, is_visible, content FROM page_sections
     WHERE page_id = $1 AND is_visible AND deleted_at IS NULL ORDER BY order_index`,
    [page.id],
  )
}

export const listSitemapPages = () =>
  query<{ slug: string; lang: string; updated_at: string }>(
    `SELECT p.slug, p.lang, p.updated_at FROM cms_pages p
     WHERE ${PUBLIC_PAGE} AND p.robots LIKE 'index%' AND p.slug NOT IN ('homepage', 'contact')
     ORDER BY p.menu_order, p.slug`,
  )

export type FooterLink = {
  id: string
  zone: 'legal' | 'nav'
  order_index: number
  slug: string
  title: string
}

const footerLinks = (condition: string) =>
  query<FooterLink>(
    `SELECT f.id, f.zone, f.order_index, p.slug, p.title
     FROM footer_legal_links f JOIN cms_pages p ON p.id = f.cms_page_id
     WHERE ${condition} ORDER BY f.zone, f.order_index`,
  )

export const listPublicFooterLinks = () => footerLinks(PUBLIC_PAGE)

/** Seuls les réglages du footer sont publics. */
export const listFooterSettings = () =>
  query<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key IN ('footer_copyright_fr', 'footer_copyright_en')",
  )

// ─── Back-office (éditeur ou administrateur) ─────────────────────────────────

export type PageRow = {
  id: string
  slug: string
  title: string
  template: string
  lang: string
  published: boolean
  created_at: string
  updated_at: string
}

export const listPages = (_actor: Actor<'editor'>) =>
  query<PageRow>(
    `SELECT id, slug, title, template, lang, published, created_at, updated_at
     FROM cms_pages WHERE deleted_at IS NULL ORDER BY menu_order, title`,
  )

export async function findPage(_actor: Actor<'editor'>, id: string) {
  const [page] = await query<PageRow & { resume: string | null; sections: unknown }>(
    `SELECT id, slug, title, template, lang, published, created_at, updated_at, resume, sections
     FROM cms_pages WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  )
  return page ?? null
}

export async function insertPage(
  _actor: Actor<'editor'>,
  page: { title: string; slug: string; template: string; lang: string; robots: string },
): Promise<string> {
  const [row] = await query<{ id: string }>(
    `INSERT INTO cms_pages (title, slug, template, lang, robots)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [page.title, page.slug, page.template, page.lang, page.robots],
  )
  if (!row) throw new Error('Page non créée.')
  return row.id
}

export type PageChanges = {
  title?: string | undefined
  slug?: string | undefined
  template?: string | undefined
  sections?: unknown
  published?: boolean | undefined
  resume?: string | undefined
}

/** Un champ absent garde sa valeur. `false` si la page n'existe pas. */
export async function savePage(_actor: Actor<'editor'>, id: string, changes: PageChanges) {
  const rows = await query(
    `UPDATE cms_pages SET
       title = COALESCE($2, title), slug = COALESCE($3, slug), template = COALESCE($4, template),
       sections = COALESCE($5::jsonb, sections), published = COALESCE($6, published),
       resume = COALESCE($7, resume),
       published_at = CASE WHEN $6 THEN COALESCE(published_at, now()) ELSE published_at END
     WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
    [
      id,
      changes.title ?? null,
      changes.slug ?? null,
      changes.template ?? null,
      changes.sections === undefined ? null : JSON.stringify(changes.sections),
      changes.published ?? null,
      changes.resume ?? null,
    ],
  )
  return rows.length === 1
}

export const archivePage = (_actor: Actor<'editor'>, id: string) =>
  query('UPDATE cms_pages SET deleted_at = now(), published = false WHERE id = $1', [id])

export const listSections = (_actor: Actor<'editor'>, pageId: string) =>
  query<PageSection>(
    `SELECT id, page_id, type, order_index, is_visible, content FROM page_sections
     WHERE page_id = $1 AND deleted_at IS NULL ORDER BY order_index`,
    [pageId],
  )

export async function findSectionType(_actor: Actor<'editor'>, id: string) {
  const [row] = await query<{ type: string }>(
    'SELECT type FROM page_sections WHERE id = $1 AND deleted_at IS NULL',
    [id],
  )
  return row?.type ?? null
}

export const saveSectionContent = (_actor: Actor<'editor'>, id: string, content: unknown) =>
  query('UPDATE page_sections SET content = $2::jsonb WHERE id = $1 AND deleted_at IS NULL', [
    id,
    JSON.stringify(content),
  ])

export const setSectionVisibility = (_actor: Actor<'editor'>, id: string, visible: boolean) =>
  query('UPDATE page_sections SET is_visible = $2 WHERE id = $1 AND deleted_at IS NULL', [
    id,
    visible,
  ])

export const listAllFooterLinks = (_actor: Actor<'editor'>) => footerLinks('p.deleted_at IS NULL')

export const insertFooterLink = (
  _actor: Actor<'editor'>,
  link: { cms_page_id: string; zone: string; order_index: number },
) =>
  query(
    `INSERT INTO footer_legal_links (cms_page_id, zone, order_index) VALUES ($1, $2, $3)
     ON CONFLICT (cms_page_id, zone) DO UPDATE SET order_index = EXCLUDED.order_index`,
    [link.cms_page_id, link.zone, link.order_index],
  )

export const deleteFooterLink = (_actor: Actor<'editor'>, id: string) =>
  query('DELETE FROM footer_legal_links WHERE id = $1', [id])

export const setFooterLinkOrder = (_actor: Actor<'editor'>, id: string, orderIndex: number) =>
  query('UPDATE footer_legal_links SET order_index = $2 WHERE id = $1', [id, orderIndex])
