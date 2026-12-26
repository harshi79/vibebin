import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import HighlightedCode from '@/components/HighlightedCode';

describe('HighlightedCode', () => {
  it('shows operators like < and & as characters, not entity text', () => {
    const html = renderToStaticMarkup(
      <HighlightedCode content={'if (a < b && c > d) { go("https://x.dev/?a=1&b=2") }'} language="javascript" />,
    );
    expect(html).not.toContain('&amp;lt;');
    expect(html).not.toContain('&amp;amp;');
    expect(html).toContain('a &lt; b &amp;&amp; c &gt; d');
  });

  it('never lets paste content inject markup', () => {
    const html = renderToStaticMarkup(
      <HighlightedCode content={'const s = "<img src=x onerror=alert(1)>"; a < <script>b</script>'} language="javascript" />,
    );
    expect(html).not.toMatch(/<img|<script/i);
  });

  it('keeps auto-linking in plain segments', () => {
    const html = renderToStaticMarkup(<HighlightedCode content={'x = 1 // see https://vibebin.dev/docs'} language="plaintext" />);
    expect(html).toContain('href="https://vibebin.dev/docs"');
  });
});
