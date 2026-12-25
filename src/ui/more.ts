/** Less than this below the edge is only the space under the last line, in CSS pixels. */
const WORTH = 6;

/**
 * Marks every list of a page that goes on beyond its edge; the style sheet lets it fade out there. Phones show
 * no bar beside a list until somebody pulls it, so nothing else would tell that there is more.
 */
export function markMore(page: HTMLElement): void {
  for (const e of page.querySelectorAll<HTMLElement>('.scroll, .menu'))
    // A list that begins at its lower end counts upwards from there, with a minus.
    e.classList.toggle('more', e.scrollHeight - e.clientHeight - Math.abs(e.scrollTop) > WORTH);
}
