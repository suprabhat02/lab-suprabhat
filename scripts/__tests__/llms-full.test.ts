import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { extractMain, generateFullText } from '../llms-full.mjs';

it('preserves prose, punctuation, structural headings and code without the surrounding interface', () => {
  const html = `<body><header>Site chrome</header><main>
    <header><nav>Breadcrumb</nav><h1><svg><title>Icon</title></svg>Read <em>this</em> first</h1></header>
    <p>One <a href="/">useful <strong>link</strong></a>, some<em>thing</em>,
      and <code>&lt;label&gt;</code>.<br>Next line &amp; more.</p>
    <a><h2>Example</h2><p>A card with blocks.</p></a>
    <pre><code>if (a &lt; b) {
  print("a\`\`\`b");
}</code></pre>
    <script>ignore()</script><style>.something {}</style><template><p>Template</p></template>
    <p hidden>Hidden</p><div aria-hidden="TRUE"><h2>Decoration</h2></div>
    <div style="color: red; DISPLAY: none !important">Invisible</div>
    <span class="icon visually-hidden">Duplicate</span><button>Copy</button>
    <textarea>Editable draft</textarea><aside>Related tools</aside>
    <p>A <code>\`tick\`</code> and <span hidden>secret</span>a period.</p>
  </main><footer>Footer</footer></body>`;
  expect(extractMain(html)).toBe(
    [
      '# Read this first',
      'One useful link, something, and `<label>`.\nNext line & more.',
      '## Example',
      'A card with blocks.',
      '````\nif (a < b) {\n  print("a```b");\n}\n````',
      'A `` `tick` `` and a period.',
    ].join('\n\n'),
  );
});

it('keeps list hierarchy, item continuations and table headers, captions and data in reading order', () => {
  const html = `<main><ol start="9"><li>Outer<ul><li>Inner <code>x</code>
      <ol><li>Deepest</li></ol></li><li>Next</li></ul><p>After the nested list.</p></li>
      <li><em>Last</em></li></ol>
    <table><caption>Tested versions</caption><thead><tr><th>Tool</th><th>Version</th></tr></thead>
      <tbody><tr><th scope="row"><code>A|B</code></th><td><p>Version <b>2</b></p><p>(latest)</p></td></tr>
      <tr hidden><td>Hidden row</td></tr><tr><td>C</td><td></td></tr></tbody>
      <tfoot><tr><td colspan="2">Two tools.</td></tr></tfoot></table>
    <p>After the table.</p></main>`;
  expect(extractMain(html)).toBe(
    [
      '9. Outer\n   - Inner `x`\n     1. Deepest\n   - Next\n   After the nested list.\n10. Last',
      'Tested versions',
      '| Tool | Version |\n| --- | --- |\n| `A\\|B` | Version 2 (latest) |\n| C |  |\n| Two tools. |  |',
      'After the table.',
    ].join('\n\n'),
  );
});

it('writes identical UTF-8 bytes from built indexable routes regardless of filesystem creation order', () => {
  const root = mkdtempSync(join(process.cwd(), '.llms-test-'));
  const fixtures = [
    ['z/index.html', '<main><p>Fin.</p></main>'],
    ['a/index.html', '<main><h1>Café</h1></main>'],
    ['index.html', '<meta name="robots" content="index, follow"><main><h1>Home</h1></main>'],
    ['a/deep/index.html', '<main><p>Nested.</p></main>'],
    ['private/index.html', '<meta content="follow, NOINDEX" name="ROBOTS"><main>Hidden</main>'],
    ['none/index.html', '<meta name="robots" content="none"><main>Excluded</main>'],
    ['404.html', '<main>Error</main>'],
  ] as const;
  const expected = Buffer.from(
    '# Page: /\n\n# Home\n\n---\n\n# Page: /a/\n\n# Café\n\n---\n\n# Page: /a/deep/\n\nNested.\n\n---\n\n# Page: /z/\n\nFin.\n',
  );
  try {
    for (const [i, files] of [fixtures, [...fixtures].reverse()].entries()) {
      const dist = join(root, String(i));
      for (const [path, html] of files) {
        const segments = path.split('/');
        mkdirSync(join(dist, ...segments.slice(0, -1)), { recursive: true });
        writeFileSync(join(dist, ...segments), html);
      }
      for (let run = 0; run < 2; run++) {
        expect(generateFullText(dist)).toBe(4);
        expect(readFileSync(join(dist, 'llms-full.txt'))).toEqual(expected);
        expect(readFileSync(join(dist, 'index.html.md'), 'utf8')).toBe('# Home\n');
        expect(readFileSync(join(dist, 'a', 'deep', 'index.html.md'), 'utf8')).toBe('Nested.\n');
        for (const hidden of ['private', 'none']) {
          expect(existsSync(join(dist, hidden, 'index.html.md')), hidden).toBe(false);
        }
        expect(existsSync(join(dist, '404.html.md'))).toBe(false);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
