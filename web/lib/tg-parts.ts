/**
 * Telegram's small HTML (what the bot sends: <b>, <a href>, escaped text, newlines) read into
 * plain parts, so the app can show a real alert without injecting HTML. Links must be http(s); anything else is text.
 */
export type TgPart = { kind: "text"; text: string } | { kind: "bold"; text: string } | { kind: "link"; text: string; href: string } | { kind: "break" }

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&amp;": "&" }
const unescape = (s: string) => s.replace(/&(lt|gt|quot|#39|amp);/g, (m) => ENTITIES[m])

export function tgParts(html: string): TgPart[] {
  const out: TgPart[] = []
  const re = /<b>([^<]*)<\/b>|<a href="(https?:\/\/[^"<>\s]+)">([^<]*)<\/a>|\n/g
  let last = 0
  const text = (s: string) => {
    if (s) out.push({ kind: "text", text: unescape(s) })
  }
  for (let m = re.exec(html); m; m = re.exec(html)) {
    text(html.slice(last, m.index))
    if (m[0] === "\n") out.push({ kind: "break" })
    else if (m[1] !== undefined) out.push({ kind: "bold", text: unescape(m[1]) })
    else out.push({ kind: "link", text: unescape(m[3]), href: unescape(m[2]) })
    last = re.lastIndex
  }
  text(html.slice(last))
  return out
}
