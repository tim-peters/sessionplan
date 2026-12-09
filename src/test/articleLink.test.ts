import { describe, it, expect, vi } from 'vitest';
import { classifyArticleLinkTarget, describeArticleLinkClick } from '@/lib/article-link';

const ORIGIN = 'https://sessionplan.de';
const PAGE = `${ORIGIN}/blog/energizer-workshop`;

const mount = (html: string) => {
  const root = document.createElement('article');
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
};

const linkIn = (root: Element, selector = 'a') => root.querySelector(selector)!;

describe('classifyArticleLinkTarget', () => {
  const classify = (href: string) => classifyArticleLinkTarget(new URL(href, ORIGIN), ORIGIN);

  it.each([
    ['/', 'planner', '/'],
    ['/en/', 'planner', '/en'],
    ['/templates', 'templates-hub', '/templates'],
    ['/en/templates/workshop-with-energizers', 'template', '/en/templates/workshop-with-energizers'],
    ['/blog/feedback-im-workshop?x=1#a', 'blog', '/blog/feedback-im-workshop'],
    ['/workshop-ablauf-planen/', 'landing', '/workshop-ablauf-planen'],
    ['/entscheidung', 'landing', '/entscheidung'],
  ])('%s → %s', (href, target, path) => {
    expect(classify(href)).toEqual({ target, path });
  });

  it('keeps only the hostname of external links', () => {
    expect(classify('https://example.org/some/path?q=1')).toEqual({ target: 'external', path: 'example.org' });
  });
});

describe('describeArticleLinkClick', () => {
  it('refines content links by content module', () => {
    const root = mount(`
      <div data-link-area="content">
        <p><a id="inline" href="/blog/x">x</a></p>
        <div class="cta-box"><a id="box" href="/workshop-planung">y</a></div>
        <a id="button" class="cta-button" href="/templates/t">z</a>
        <div class="tldr-box"><a id="tldr" href="/">p</a></div>
      </div>`);
    const placement = (id: string) => describeArticleLinkClick(linkIn(root, `#${id}`), root, PAGE)?.placement;
    expect(placement('inline')).toBe('inline');
    expect(placement('box')).toBe('cta-box');
    expect(placement('button')).toBe('cta-button');
    expect(placement('tldr')).toBe('summary-box');
  });

  it('reports the vertical position of content links', () => {
    const root = mount(`<div data-link-area="content"><a href="/templates/t"><span>go</span></a></div>`);
    const area = root.querySelector('[data-link-area]')!;
    const anchor = linkIn(root);
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue({ top: 100, height: 1000 } as DOMRect);
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({ top: 780 } as DOMRect);
    // Click lands on a child element of the link.
    expect(describeArticleLinkClick(anchor.querySelector('span'), root, PAGE)).toEqual({
      placement: 'inline',
      target: 'template',
      path: '/templates/t',
      positionPercent: 68,
    });
  });

  it('uses the marked page area outside the content', () => {
    const root = mount(`
      <div data-link-area="header"><a id="tool" href="/">Zum Tool</a></div>
      <nav aria-label="breadcrumb"><a id="crumb" href="/blog">Blog</a></nav>
      <div data-link-area="author"><a id="author" href="https://example.org">A</a></div>
      <a id="loose" href="/blog">loose</a>`);
    const describe_ = (id: string) => describeArticleLinkClick(linkIn(root, `#${id}`), root, PAGE);
    expect(describe_('tool')).toEqual({ placement: 'header', target: 'planner', path: '/' });
    expect(describe_('crumb')).toEqual({ placement: 'breadcrumb', target: 'blog', path: '/blog' });
    expect(describe_('author')).toEqual({ placement: 'author', target: 'external', path: 'example.org' });
    expect(describe_('loose')?.placement).toBe('other');
  });

  it('ignores clicks that do not leave the page', () => {
    const root = mount(`
      <div data-link-area="content">
        <a id="hash" href="#section">s</a>
        <a id="mail" href="mailto:hi@example.org">m</a>
        <span id="text">text</span>
      </div>`);
    expect(describeArticleLinkClick(linkIn(root, '#hash'), root, PAGE)).toBeNull();
    expect(describeArticleLinkClick(linkIn(root, '#mail'), root, PAGE)).toBeNull();
    expect(describeArticleLinkClick(linkIn(root, '#text'), root, PAGE)).toBeNull();
    expect(describeArticleLinkClick(null, root, PAGE)).toBeNull();
  });

  it('ignores links outside the root', () => {
    const root = mount('<p>no links</p>');
    const outside = mount('<a href="/">out</a>');
    expect(describeArticleLinkClick(linkIn(outside), root, PAGE)).toBeNull();
  });
});
