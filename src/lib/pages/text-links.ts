/**
 * The links of a rendered text (the HTML a Markdown body gives), so the publish checks read them like any
 * other link. Reading the HTML, not the Markdown, covers every way of writing a link (inline, by reference,
 * raw HTML) and leaves out what is shown as code. Pure.
 */

/** An HTML comment, or an opening <a> tag: the captured part is its attributes. */
const COMMENT_OR_ANCHOR =
  /<!--[\s\S]*?-->|<a((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`]+))?)*)\s*\/?>/gi;

/** One attribute of a tag: its name and its value, quoted either way or bare. */
const ATTRIBUTE =
  /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;

const ENTITY = /&(#\d+|#x[\da-f]+|amp|quot|apos|lt|gt);/gi;

const NAMED = new Map([
  ['amp', '&'],
  ['quot', '"'],
  ['apos', "'"],
  ['lt', '<'],
  ['gt', '>'],
]);

/** An address with a scheme (https:, mailto:, tel:) or one that starts with a host (//example.com). */
const ELSEWHERE = /^(?:[a-z][a-z\d+.-]*:|[/\\]{2})/i;

function decode(value: string): string {
  return value.replace(ENTITY, (match, name: string) => {
    if (!name.startsWith('#')) return NAMED.get(name.toLowerCase()) ?? match;
    const code =
      name[1]?.toLowerCase() === 'x'
        ? Number.parseInt(name.slice(2), 16)
        : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

/** The addresses of the links in `html`, each once, in document order. */
export function linksInHtml(html: string): string[] {
  const links = [...html.matchAll(COMMENT_OR_ANCHOR)].flatMap(
    ([, attributes]) => {
      const href = [...(attributes ?? '').matchAll(ATTRIBUTE)].find(
        ([, name]) => name?.toLowerCase() === 'href',
      );
      if (!href) return [];
      return [decode(href[2] ?? href[3] ?? href[4] ?? '')];
    },
  );
  return [...new Set(links)];
}

/**
 * The path of this site that a link on the page at `address` goes to, or undefined for a link that leaves the
 * site, has another scheme, or points at a place on the same page.
 */
export function sitePathOf(href: string, address: string): string | undefined {
  const link = href.trim();
  if (link === '' || link.startsWith('#') || ELSEWHERE.test(link)) {
    return undefined;
  }
  return new URL(link, new URL(address, 'https://site.invalid')).pathname;
}
