import { render, screen } from '@testing-library/react';

import { RichText } from '../RichText';
import { hasText, readRichText } from '../rich-text';

describe('reading what the editor wrote', () => {
  test('keeps what the editor can write, as data', () => {
    const read = readRichText(
      '<h2>Terms</h2><p>Pay <strong>on time</strong>, <em>always</em>.</p><ul><li><p>One</p></li></ul>',
    );

    expect(read).toEqual([
      { tag: 'h3', children: ['Terms'] },
      {
        tag: 'p',
        children: [
          'Pay ',
          { tag: 'strong', children: ['on time'] },
          ', ',
          { tag: 'em', children: ['always'] },
          '.',
        ],
      },
      { tag: 'ul', children: [{ tag: 'li', children: [{ tag: 'p', children: ['One'] }] }] },
    ]);
  });

  test('text written without the editor is read as it is', () => {
    expect(readRichText('Offer only what you will pay.')).toEqual([
      'Offer only what you will pay.',
    ]);
  });

  test.each([
    ['a script', '<p>Before</p><script>window.pwned = 1</script><p>After</p>'],
    ['a style sheet', '<p>Before</p><style>p { display: none }</style><p>After</p>'],
    ['a frame', '<p>Before</p><iframe src="https://example.com">inside</iframe><p>After</p>'],
    ['a drawing', '<p>Before</p><svg><text>inside</text></svg><p>After</p>'],
  ])('%s is left out with all that is inside', (_what, html) => {
    expect(readRichText(html)).toEqual([
      { tag: 'p', children: ['Before'] },
      { tag: 'p', children: ['After'] },
    ]);
  });

  test('no attribute comes along: no handler, no style, no name', () => {
    const [paragraph] = readRichText(
      '<p onclick="window.pwned = 1" style="position:fixed" id="top" class="big">Read me</p>',
    );

    expect(paragraph).toEqual({ tag: 'p', children: ['Read me'] });
  });

  test('a picture is left out: it would be loaded from wherever it names', () => {
    expect(
      readRichText('<p>Seal: <img src="https://example.com/x.png" onerror="x()"></p>'),
    ).toEqual([{ tag: 'p', children: ['Seal: '] }]);
  });

  describe('a form whose fields are named after its own properties', () => {
    // A browser hides a form's properties behind its fields' names: with `<input name="tagName">`
    // in it, `form.tagName` is the field. jsdom does not, so the test does it to what was parsed.
    beforeEach(() => {
      const parse = DOMParser.prototype.parseFromString;
      jest
        .spyOn(DOMParser.prototype, 'parseFromString')
        .mockImplementation(function parseAsABrowser(this: DOMParser, ...given) {
          const parsed = parse.apply(this, given);
          for (const form of parsed.querySelectorAll('form')) {
            for (const field of form.querySelectorAll('[name]')) {
              Object.defineProperty(form, field.getAttribute('name') as string, { value: field });
            }
          }
          return parsed;
        });
    });
    afterEach(() => jest.restoreAllMocks());

    test.each(['tagName', 'childNodes', 'nodeType', 'getAttribute', 'textContent'])(
      'a field named %s neither breaks the reading nor hides the form’s text',
      (name) => {
        expect(
          readRichText(`<p>Terms</p><form><input name="${name}"><p>Inside the form</p></form>`),
        ).toEqual([
          { tag: 'p', children: ['Terms'] },
          { tag: 'p', children: ['Inside the form'] },
        ]);
      },
    );
  });

  test('an element the editor does not write leaves its text', () => {
    expect(readRichText('<p><span><font color="red">Red</font> words</span></p>')).toEqual([
      { tag: 'p', children: ['Red', ' words'] },
    ]);
  });

  test.each([
    ['https://example.com/rules', 'https://example.com/rules'],
    ['http://example.com', 'http://example.com'],
    ['mailto:desk@example.com', 'mailto:desk@example.com'],
    ['  HTTPS://EXAMPLE.COM  ', 'HTTPS://EXAMPLE.COM'],
  ])('a link to %s keeps its address', (href, kept) => {
    expect(readRichText(`<a href="${href}" target="_top" onclick="x()">the rules</a>`)).toEqual([
      { tag: 'a', href: kept, children: ['the rules'] },
    ]);
  });

  test.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    // An address is held against its beginning, not against what it mentions.
    'javascript:alert("https://example.com")',
    'javascript://example.com/%0Aalert(1)//mailto:x',
    'vbscript:x',
    '/admin',
    '//example.com',
    '',
  ])('a link to "%s" is no link: its words stay', (href) => {
    const link = document.createElement('a');
    link.setAttribute('href', href);
    link.textContent = 'the rules';

    expect(readRichText(link.outerHTML)).toEqual(['the rules']);
  });

  test('a link without an address is no link', () => {
    expect(readRichText('<a name="top">the rules</a>')).toEqual(['the rules']);
  });

  test.each([
    ['b', 'strong'],
    ['strong', 'strong'],
    ['i', 'em'],
    ['em', 'em'],
    ['u', 'u'],
    ['s', 's'],
    ['strike', 's'],
    ['del', 's'],
    ['code', 'code'],
    ['blockquote', 'blockquote'],
    ['pre', 'pre'],
    ['div', 'div'],
  ])('<%s> is shown as <%s>', (written, shown) => {
    expect(readRichText(`<${written}>words</${written}>`)).toEqual([
      { tag: shown, children: ['words'] },
    ]);
  });

  test('a heading is never above the third level', () => {
    const levels = readRichText('<h1>a</h1><h2>b</h2><h3>c</h3><h6>d</h6>').map(
      (node) => (node as { tag: string }).tag,
    );

    expect(levels).toEqual(['h3', 'h3', 'h4', 'h4']);
  });

  test('an entry outside a list is a paragraph, inside one an entry', () => {
    expect(readRichText('<li>Alone</li><ol><li>First</li></ol>')).toEqual([
      { tag: 'p', children: ['Alone'] },
      { tag: 'ol', children: [{ tag: 'li', children: ['First'] }] },
    ]);
  });

  test('nothing written reads as nothing', () => {
    expect(readRichText(null)).toEqual([]);
    expect(readRichText(undefined)).toEqual([]);
    expect(readRichText('')).toEqual([]);
  });
});

describe('whether there is anything to read', () => {
  test.each([
    ['an emptied editor', '<p></p>', false],
    ['only spaces', '<p>   </p><p><br></p>', false],
    ['nothing', '', false],
    ['a word', '<p></p><ul><li><p>Yes</p></li></ul>', true],
    ['text without the editor', 'Yes', true],
  ])('%s', (_what, html, expected) => {
    expect(hasText(readRichText(html))).toBe(expected);
  });
});

describe('RichText', () => {
  test('shows the text with its structure', () => {
    render(
      <RichText html="<h2>Terms</h2><p>Pay <strong>on time</strong>.</p><ol><li>One</li><li>Two</li></ol>" />,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Terms' })).toBeInTheDocument();
    expect(screen.getByText('on time').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['One', 'Two']);
  });

  test('what was written to run in the reader’s browser is not on the page', () => {
    const html =
      '<p onclick="window.pwned = 1">Read</p><script>window.pwned = 2</script>' +
      '<img src="x" onerror="window.pwned = 3"><a href="javascript:window.pwned = 4">here</a>';

    const { container } = render(<RichText html={html} />);

    expect(container.querySelector('script, img, a, [onclick], [onerror]')).toBeNull();
    expect(container.textContent).toBe('Readhere');
    expect((window as unknown as { pwned?: number }).pwned).toBeUndefined();
  });

  test('a link opens beside the page and tells the other side nothing of it', () => {
    render(<RichText html='<p>See <a href="https://example.com/rules">the rules</a>.</p>' />);

    const link = screen.getByRole('link', { name: 'the rules' });
    expect(link).toHaveAttribute('href', 'https://example.com/rules');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('text written without the editor keeps its line breaks', () => {
    render(<RichText html={'First line\nSecond line'} />);

    expect(screen.getByText(/First line/)).toHaveClass('whitespace-pre-line');
  });

  test('the space between two paragraphs is no paragraph', () => {
    const { container } = render(<RichText html={'<p>One</p>\n  <p>Two</p>\n'} />);

    expect(container.querySelectorAll('p')).toHaveLength(2);
  });

  test('a line break and a rule are shown', () => {
    const { container } = render(<RichText html="<p>One<br>Two</p><hr>" />);

    expect(container.querySelectorAll('br')).toHaveLength(1);
    expect(container.querySelectorAll('hr')).toHaveLength(1);
  });
});
