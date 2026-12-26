/**
 * Text written with the editor (`RichTextEditor`: an auction's terms), read for showing.
 *
 * The backend keeps the HTML exactly as it was sent and answers it to everyone who reads the
 * auction (finding BF-40-07), so nothing of it is trusted and it is never put into the page as
 * HTML. It is parsed apart from the page, where no script runs and nothing is loaded, and only
 * what the editor can write is kept, as plain data: the kinds of text below, and of a link its
 * address when that leads to a web page or a mail. Every attribute, style and handler is left
 * behind; so is an element that is no text to read (a script, a frame, a form field).
 */
export type RichTag =
  | 'p'
  | 'div'
  | 'h3'
  | 'h4'
  | 'strong'
  | 'em'
  | 'u'
  | 's'
  | 'code'
  | 'pre'
  | 'blockquote'
  | 'ul'
  | 'ol'
  | 'li'
  | 'br'
  | 'hr'
  | 'a';

export interface RichElement {
  tag: RichTag;
  /** Only of a link, and only an address of a web page or a mail. */
  href?: string;
  children: RichNode[];
}

export type RichNode = string | RichElement;

/** What is shown, by what was written. A heading is at most the third level: the page has its own. */
const SHOWN_AS: Record<string, RichTag> = {
  P: 'p',
  DIV: 'div',
  H1: 'h3',
  H2: 'h3',
  H3: 'h4',
  H4: 'h4',
  H5: 'h4',
  H6: 'h4',
  STRONG: 'strong',
  B: 'strong',
  EM: 'em',
  I: 'em',
  U: 'u',
  S: 's',
  STRIKE: 's',
  DEL: 's',
  CODE: 'code',
  PRE: 'pre',
  BLOCKQUOTE: 'blockquote',
  UL: 'ul',
  OL: 'ol',
  LI: 'li',
  BR: 'br',
  HR: 'hr',
  A: 'a',
};

/** Left out with all that is inside: what they hold is no text to read. */
const LEFT_OUT = new Set([
  'SCRIPT',
  'STYLE',
  'TEMPLATE',
  'NOSCRIPT',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'TITLE',
  'TEXTAREA',
  'SELECT',
]);

const SAFE_ADDRESS = /^(https?:\/\/|mailto:)/i;

/**
 * What a node is, asked of the browser's own definition and never of the node. A form hides its
 * properties behind the names of its fields: with `<input name="tagName">` in it, `form.tagName`
 * is that field, and whoever writes the text would decide what the reader finds there.
 */
function ownAnswerOf<Answer>(definition: object, property: string, node: Node): Answer {
  const read = Object.getOwnPropertyDescriptor(definition, property)?.get;
  return read?.call(node) as Answer;
}

const typeOf = (node: Node) => ownAnswerOf<number>(Node.prototype, 'nodeType', node);
const textOf = (node: Node) => ownAnswerOf<string | null>(Node.prototype, 'textContent', node);
const childrenOf = (node: Node) =>
  ownAnswerOf<NodeListOf<Node>>(Node.prototype, 'childNodes', node);
const nameOf = (element: Element) =>
  ownAnswerOf<string>(Element.prototype, 'tagName', element).toUpperCase();

/** The address of a link, when it leads to a web page or a mail; nothing for any other. */
function safeAddressOf(link: Element): string | null {
  const address = Element.prototype.getAttribute.call(link, 'href')?.trim() ?? '';
  return SAFE_ADDRESS.test(address) ? address : null;
}

function readChildren(parent: Node, isInList: boolean): RichNode[] {
  return Array.from(childrenOf(parent)).flatMap((child) => readNode(child, isInList));
}

function readElement(element: Element, isInList: boolean): RichNode[] {
  const name = nameOf(element);
  if (LEFT_OUT.has(name)) return [];

  const tag = SHOWN_AS[name];
  // An element the editor does not write: its text is kept, the element is not.
  if (!tag) return readChildren(element, isInList);

  if (tag === 'a') {
    const href = safeAddressOf(element);
    const children = readChildren(element, isInList);
    return href ? [{ tag, href, children }] : children;
  }
  if (tag === 'li') {
    // An entry outside a list is a paragraph.
    return [{ tag: isInList ? 'li' : 'p', children: readChildren(element, false) }];
  }
  const isList = tag === 'ul' || tag === 'ol';
  return [{ tag, children: readChildren(element, isList) }];
}

function readNode(node: Node, isInList: boolean): RichNode[] {
  const type = typeOf(node);
  if (type === Node.TEXT_NODE) {
    const text = textOf(node);
    return text ? [text] : [];
  }
  if (type === Node.ELEMENT_NODE) return readElement(node as Element, isInList);
  return [];
}

/** The text as data to show. Empty where there is no browser to parse it (on the server). */
export function readRichText(html: string | null | undefined): RichNode[] {
  if (!html || typeof DOMParser === 'undefined') return [];
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return readChildren(parsed.body, false);
}

/** Whether there is anything to read: an emptied editor still writes an empty paragraph. */
export function hasText(nodes: readonly RichNode[]): boolean {
  return nodes.some((node) =>
    typeof node === 'string' ? node.trim() !== '' : hasText(node.children),
  );
}
