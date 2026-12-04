import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { NewsletterDraft } from '../shared/model';
import { PublicationArticle, publicationMediaPath, type PublicationArticleContent } from '../client/PublicationArticle';
import { chooseNewsletterTemplate, moveNewsletterSection, safePublicationHref } from '../client/newsletter';

const newsletter: NewsletterDraft = { template: 'field-notes', subject: 'News from the coast', preheader: 'A community perspective', sections: [
  { id: 'intro', kind: 'text', heading: 'A new season', text: 'Original editorial writing.' },
  { id: 'quote', kind: 'quote', heading: 'Community voices', text: 'We decide together.', attribution: 'Community committee' },
  { id: 'link', kind: 'link', heading: 'Next conversation', text: 'Meet the team.', href: 'https://example.org/event', label: 'View event' },
] };
const content: PublicationArticleContent = { kind: 'Newsletter', title: 'Field notes', summary: 'Stories and learning.', body: 'Opening paragraph.', publishedAt: '2026-10-21T12:00:00Z', assets: [], newsletter, sourceItems: [
  { id: 'SOURCE/1', title: 'Approved source title', summary: 'The frozen source summary.', publishedAt: '2026-10-01T12:00:00Z' },
] };

describe('publication completion: shared article and newsletter composition', () => {
  it('renders original newsletter sections and frozen source summaries in the same public and editor article tree', () => {
    const publicHtml = renderToStaticMarkup(createElement(PublicationArticle, { content }));
    const editorHtml = renderToStaticMarkup(createElement(PublicationArticle, { content, mediaAccess: 'editor' }));
    expect(publicHtml).toBe(editorHtml);
    for (const text of ['Original editorial writing.', 'We decide together.', 'Community committee', 'The frozen source summary.', 'View event']) expect(publicHtml).toContain(text);
    expect(publicHtml).toContain('/updates?item=SOURCE%2F1');
    expect(publicHtml.indexOf('Original editorial writing.')).toBeLessThan(publicHtml.indexOf('We decide together.'));
    expect(publicHtml.indexOf('We decide together.')).toBeLessThan(publicHtml.indexOf('View event'));
  });

  it('escapes authored content and never renders an unsafe newsletter link', () => {
    const unsafe = { ...content, newsletter: { ...newsletter, sections: [{ id: 'unsafe', kind: 'link' as const, heading: '<script>alert(1)</script>', text: '<img src=x onerror=alert(1)>', href: 'javascript:alert(1)', label: 'Unsafe link' }] } };
    const html = renderToStaticMarkup(createElement(PublicationArticle, { content: unsafe }));
    expect(html).toContain('&lt;script&gt;'); expect(html).not.toContain('<script>'); expect(html).not.toContain('href="javascript:');
    expect(safePublicationHref('https://user:password@example.org')).toBeUndefined();
    expect(safePublicationHref('https://example.org/lesson')).toBe('https://example.org/lesson');
  });

  it('keeps the exact approved media version and credit while changing only the authorization route', () => {
    const asset = { id: 'A/1', versionId: 'V?1', name: 'Approved evidence.pdf', credit: 'Community documentation team' };
    expect(publicationMediaPath(asset, 'public')).toBe('/api/core/public/assets/A%2F1/download?version=V%3F1');
    expect(publicationMediaPath(asset, 'editor')).toBe('/api/core/assets/A%2F1/download?version=V%3F1');
    const html = renderToStaticMarkup(createElement(PublicationArticle, { content: { ...content, assets: [asset] } }));
    expect(html).toContain('Community documentation team'); expect(html).toContain('version=V%3F1');
  });

  it('retains the approved external resource destination on direct article links', () => {
    const resource: PublicationArticleContent = { ...content, kind: 'Resource', newsletter: undefined, externalUrl: 'https://example.org/approved-resource' };
    const html = renderToStaticMarkup(createElement(PublicationArticle, { content: resource }));
    expect(html).toContain('Open resource'); expect(html).toContain('href="https://example.org/approved-resource"');
    expect(renderToStaticMarkup(createElement(PublicationArticle, { content: { ...resource, externalUrl: 'javascript:alert(1)' } }))).not.toContain('Open resource');
  });

  it('reorders stable sections without replacing authored text when the template changes', () => {
    const moved = moveNewsletterSection(newsletter, 2, -1);
    expect(moved.sections.map(section => section.id)).toEqual(['intro', 'link', 'quote']);
    expect(newsletter.sections.map(section => section.id)).toEqual(['intro', 'quote', 'link']);
    const switched = chooseNewsletterTemplate(moved, 'learning');
    expect(switched.sections).toEqual(moved.sections); expect(switched.subject).toBe(newsletter.subject);
    expect(moveNewsletterSection(switched, 0, -1)).toBe(switched);
  });
});
