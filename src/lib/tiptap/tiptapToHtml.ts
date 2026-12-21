type Mark = { type: string }
type Node = {
  type: string
  text?: string
  marks?: Mark[]
  content?: Node[]
  attrs?: Record<string, unknown>
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char)

const MARK_TAGS: Record<string, string> = { bold: 'strong', italic: 'em' }
const NODE_TAGS: Record<string, string> = {
  paragraph: 'p',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
}

function headingTag(level: unknown): string {
  return level === 1 || level === 2 || level === 3 || level === 4 ? `h${level}` : 'h2'
}

function renderNode(node: Node): string {
  if (node.type === 'hardBreak') return '<br />'
  if (node.type === 'text') {
    return (node.marks ?? []).reduce(
      (html, mark) => {
        const tag = MARK_TAGS[mark.type]
        return tag ? `<${tag}>${html}</${tag}>` : html
      },
      escapeHtml(node.text ?? ''),
    )
  }

  const inner = (node.content ?? []).map(renderNode).join('')
  const tag = node.type === 'heading' ? headingTag(node.attrs?.level) : NODE_TAGS[node.type]
  return tag ? `<${tag}>${inner}</${tag}>` : inner
}

/** Seules les balises listées ici sortent : le texte est échappé, le reste est ignoré. */
export function tiptapToHtml(doc: unknown): string {
  if (!doc || typeof doc !== 'object') return ''
  return renderNode(doc as Node)
}
