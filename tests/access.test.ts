import { readdir, readFile } from 'node:fs/promises'
import { beforeEach, describe, expect, it } from 'vitest'
import * as clients from '@/app/actions/clients'
import * as cms from '@/app/actions/cms'
import * as contact from '@/app/actions/contact'
import * as footer from '@/app/actions/footer'
import * as sections from '@/app/actions/sections'
import * as session from '@/app/actions/session'
import { query } from '@/server/db'
import { become, outcome } from './helpers'

const PAGE = '00000020-0000-0000-0000-000000000002'
const CLIENT = '00000030-0000-0000-0000-000000000003'
const NOWHERE = '00000000-0000-0000-0000-00000000dead'
const client = {
  first_name: 'Ada',
  last_name: '',
  email: 'ada@test.fr',
  phone: '',
  siret: '',
  address: '',
  activity: '',
  description: '',
  notes: '',
  source: '',
  status: 'active',
}
const linkForm = () => {
  const form = new FormData()
  form.set('cms_page_id', PAGE)
  form.set('zone', 'nav')
  form.set('order_index', '3')
  return form
}

type Access = 'public' | 'editor' | 'admin'

// Chaque action serveur est une adresse que n'importe qui peut appeler. Toute
// nouvelle action se classe ici, sinon le test d'inventaire échoue.
const ACTIONS: Record<string, Record<string, [Access, () => Promise<unknown>]>> = {
  'clients.ts': {
    createClientAction: ['admin', () => clients.createClientAction(client)],
    updateClientAction: ['admin', () => clients.updateClientAction(CLIENT, client)],
    archiveClientAction: ['admin', () => clients.archiveClientAction(CLIENT)],
  },
  'cms.ts': {
    createPage: [
      'editor',
      () =>
        cms.createPage({
          title: 'Essai',
          slug: `essai-${Math.random().toString(36).slice(2)}`,
          template: 'default',
          lang: 'fr',
          robots: 'index,follow',
        }),
    ],
    updatePage: ['editor', () => cms.updatePage(PAGE, { resume: 'modifié' })],
    deletePage: ['editor', () => cms.deletePage(NOWHERE)],
  },
  'footer.ts': {
    addFooterLink: ['editor', () => footer.addFooterLink(linkForm())],
    removeFooterLink: ['editor', () => footer.removeFooterLink(NOWHERE)],
    updateFooterLinkOrder: ['editor', () => footer.updateFooterLinkOrder(NOWHERE, 1)],
  },
  'sections.ts': {
    updateSection: ['editor', () => sections.updateSection(NOWHERE, { fr: {} })],
    toggleSectionVisibility: ['editor', () => sections.toggleSectionVisibility(NOWHERE, true)],
  },
  'contact.ts': { sendContactMessage: ['public', () => contact.sendContactMessage({})] },
  'session.ts': {
    signIn: ['public', () => session.signIn({})],
    signOut: ['public', () => session.signOut()],
  },
}

const snapshot = async () =>
  JSON.stringify(
    await Promise.all(
      ['cms_pages', 'page_sections', 'footer_legal_links', 'clients'].map((table) =>
        query(`SELECT to_jsonb(t) AS row FROM ${table} t ORDER BY id`),
      ),
    ),
  )

it("classe toutes les actions serveur de l'application", async () => {
  const files = (await readdir('src', { recursive: true })).filter((name) => /\.tsx?$/.test(name))
  const found: Record<string, string[]> = {}
  for (const name of files) {
    const source = await readFile(`src/${name}`, 'utf8')
    if (!/^\s*['"]use server['"]/m.test(source)) continue
    found[name] = [...source.matchAll(/^export (?:async function|const) (\w+)/gm)]
      .map((match) => match[1] ?? '')
      .sort()
  }
  const expected = Object.fromEntries(
    Object.entries(ACTIONS).map(([file, actions]) => [
      `app/actions/${file}`,
      Object.keys(actions).sort(),
    ]),
  )
  expect(found).toEqual(expected)
})

const guarded = Object.values(ACTIONS).flatMap((actions) =>
  Object.entries(actions).flatMap(([name, [access, call]]) =>
    access === 'public' ? [] : [{ name, access, call }],
  ),
)

describe.each(guarded)('$name (réservée : $access)', ({ access, call }) => {
  it('refuse un visiteur sans rien modifier', async () => {
    await become(null)
    const before = await snapshot()
    expect(await outcome(call)).toBe('→ /manage')
    expect(await snapshot()).toBe(before)
  })

  it(
    access === 'admin' ? 'refuse un éditeur sans rien modifier' : 'accepte un éditeur',
    async () => {
      await become('editor')
      const before = await snapshot()
      const result = await outcome(call)
      if (access === 'admin') {
        expect(result).toBe('→ /manage/cms')
        expect(await snapshot()).toBe(before)
      } else {
        expect(result).not.toBe('→ /manage')
        expect(result).not.toBe('→ /manage/cms')
      }
    },
  )

  it('accepte un administrateur', async () => {
    await become('admin')
    const result = await outcome(call)
    expect(result).not.toBe('→ /manage')
    expect(result).not.toBe('→ /manage/cms')
  })
})

describe('pages du back-office', () => {
  beforeEach(() => become(null))

  it('demandent toutes un rôle, celui prévu', async () => {
    const root = 'src/app/manage/(protected)'
    const files = (await readdir(root, { recursive: true })).filter((name) =>
      /(^|\/)(page|layout)\.tsx$/.test(name),
    )
    const roles: Record<string, string | undefined> = {}
    for (const name of files) {
      const source = await readFile(`${root}/${name}`, 'utf8')
      roles[name] = source.match(/requireRole\('(\w+)'\)/)?.[1]
    }
    expect(roles).toEqual({
      'layout.tsx': 'editor',
      'cms/page.tsx': 'editor',
      'cms/new/page.tsx': 'editor',
      'cms/footer/page.tsx': 'editor',
      'cms/[pageId]/edit/page.tsx': 'editor',
      'cms/[pageId]/sections/page.tsx': 'editor',
      'clients/page.tsx': 'admin',
      'clients/new/page.tsx': 'admin',
      'clients/[id]/page.tsx': 'admin',
      'clients/[id]/edit/page.tsx': 'admin',
      'projects/page.tsx': 'admin',
      'invoices/page.tsx': 'admin',
    })
  })
})
