/** A level 1 heading tag of rendered HTML, opening or closing: the captured part is the slash. */
const TOP_HEADING = /<(\/?)h1(?=[\s/>])/gi;

/**
 * The HTML of a page's text with its level 1 headings turned into level 2 ones: the page's title is its
 * only level 1 heading, whatever the editor writes in the text.
 */
export function demoteTopHeadings(html: string): string {
  return html.replace(TOP_HEADING, '<$1h2');
}
