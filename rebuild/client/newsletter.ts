import type { NewsletterDraft } from '../shared/model';

export const NEWSLETTER_TEMPLATES: { id: NewsletterDraft['template']; name: string; sections: { kind: NewsletterDraft['sections'][number]['kind']; heading: string }[] }[] = [
  { id: 'digest', name: 'Programme digest', sections: [{ kind: 'text', heading: 'In this issue' }, { kind: 'link', heading: 'Explore more' }] },
  { id: 'field-notes', name: 'Field notes', sections: [{ kind: 'text', heading: 'From the field' }, { kind: 'quote', heading: 'In their words' }] },
  { id: 'learning', name: 'Learning bulletin', sections: [{ kind: 'text', heading: 'What we are learning' }, { kind: 'link', heading: 'Join the conversation' }] },
];

export function blankNewsletter(): NewsletterDraft {
  return { template: 'digest', subject: '', preheader: '', sections: [] };
}

export function createNewsletterSection(kind: NewsletterDraft['sections'][number]['kind'], heading = ''): NewsletterDraft['sections'][number] {
  return { id: crypto.randomUUID(), kind, heading, text: '', ...(kind === 'link' ? { href: '', label: '' } : {}), ...(kind === 'quote' ? { attribution: '' } : {}) };
}

/** Changing a layout never replaces the author's existing sections. */
export function chooseNewsletterTemplate(value: NewsletterDraft, template: NewsletterDraft['template']): NewsletterDraft {
  const selected = NEWSLETTER_TEMPLATES.find(item => item.id === template)!;
  return { ...value, template, sections: value.sections.length ? value.sections : selected.sections.map(section => createNewsletterSection(section.kind, section.heading)) };
}

export function moveNewsletterSection(value: NewsletterDraft, index: number, direction: -1 | 1): NewsletterDraft {
  const destination = index + direction;
  if (index < 0 || index >= value.sections.length || destination < 0 || destination >= value.sections.length) return value;
  const sections = [...value.sections];
  [sections[index], sections[destination]] = [sections[destination], sections[index]];
  return { ...value, sections };
}

export function safePublicationHref(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try { const parsed = new URL(value); return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? value : undefined; }
  catch { return undefined; }
}
