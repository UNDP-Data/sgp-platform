import { useState } from 'react';
import { ArrowDown, ArrowUp, Link2, Plus, Quote, Type, X } from 'lucide-react';
import type { NewsletterDraft } from '../shared/model';
import { Button, Field, SectionTitle } from './ui';
import './workspace-design.css';
import { NEWSLETTER_TEMPLATES, chooseNewsletterTemplate, createNewsletterSection, moveNewsletterSection } from './newsletter';

export function NewsletterBuilder({ value, onChange, disabled }: { value: NewsletterDraft; onChange: (value: NewsletterDraft) => void; disabled: boolean }) {
  const [removed, setRemoved] = useState<{ section: NewsletterDraft['sections'][number]; index: number } | null>(null);
  function update(index: number, patch: Partial<NewsletterDraft['sections'][number]>) {
    onChange({ ...value, sections: value.sections.map((section, i) => i === index ? { ...section, ...patch } : section) });
  }
  function add(kind: NewsletterDraft['sections'][number]['kind']) {
    onChange({ ...value, sections: [...value.sections, createNewsletterSection(kind)] });
  }
  return <section className="newsletter-builder stack" aria-label="Newsletter builder">
    <div className="field-grid">
      <Field label="Email subject"><input maxLength={160} value={value.subject} readOnly={disabled} onChange={e => onChange({ ...value, subject: e.target.value })}/></Field>
      <Field label="Preheader"><input maxLength={240} value={value.preheader} readOnly={disabled} onChange={e => onChange({ ...value, preheader: e.target.value })}/></Field>
    </div>
    <Field label="Newsletter template"><select disabled={disabled} value={value.template} onChange={e => onChange(chooseNewsletterTemplate(value, e.target.value as NewsletterDraft['template']))}>{NEWSLETTER_TEMPLATES.map(template => <option value={template.id} key={template.id}>{template.name}</option>)}</select></Field>
    <SectionTitle title="Issue sections"/>
    {value.sections.map((section, index) => <section key={section.id} className="newsletter-section panel stack" aria-label={`Section ${index + 1}`}>
      <div className="row newsletter-section-heading"><strong><span>{index + 1}</span>{section.kind === 'quote' ? 'Quote' : section.kind === 'link' ? 'Link' : 'Text'}</strong>
        {!disabled && <div className="row"><Button type="button" variant="ghost" aria-label={`Move section ${index + 1} up`} disabled={index === 0} onClick={() => onChange(moveNewsletterSection(value, index, -1))}><ArrowUp size={16}/></Button><Button type="button" variant="ghost" aria-label={`Move section ${index + 1} down`} disabled={index === value.sections.length - 1} onClick={() => onChange(moveNewsletterSection(value, index, 1))}><ArrowDown size={16}/></Button><Button type="button" variant="ghost" aria-label={`Remove section ${index + 1}`} onClick={() => { setRemoved({ section, index }); onChange({ ...value, sections: value.sections.filter(item => item.id !== section.id) }); }}><X size={16}/></Button></div>}
      </div>
      <Field label="Section heading"><input maxLength={160} value={section.heading} readOnly={disabled} onChange={e => update(index, { heading: e.target.value })}/></Field>
      <Field label={section.kind === 'quote' ? 'Quotation' : 'Section text'}><textarea rows={3} maxLength={8000} value={section.text} readOnly={disabled} onChange={e => update(index, { text: e.target.value })}/></Field>
      {section.kind === 'quote' && <Field label="Attribution"><input maxLength={240} value={section.attribution || ''} readOnly={disabled} onChange={e => update(index, { attribution: e.target.value })}/></Field>}
      {section.kind === 'link' && <div className="field-grid"><Field label="Link label"><input maxLength={160} value={section.label || ''} readOnly={disabled} onChange={e => update(index, { label: e.target.value })}/></Field><Field label="Link URL"><input type="url" maxLength={2048} value={section.href || ''} readOnly={disabled} placeholder="https://" onChange={e => update(index, { href: e.target.value })}/></Field></div>}
    </section>)}
    {!disabled && <div className="row newsletter-add-section"><Button type="button" variant="secondary" disabled={value.sections.length >= 30} onClick={() => add('text')}><Type size={16}/>Add text</Button><Button type="button" variant="secondary" disabled={value.sections.length >= 30} onClick={() => add('quote')}><Quote size={16}/>Add quote</Button><Button type="button" variant="secondary" disabled={value.sections.length >= 30} onClick={() => add('link')}><Link2 size={16}/>Add link</Button>{!value.sections.length && <Button type="button" variant="ghost" onClick={() => onChange(chooseNewsletterTemplate(value, value.template))}><Plus size={16}/>Use template sections</Button>}</div>}
    {removed && !disabled && <div className="row" role="status"><span className="muted">Section removed.</span><Button type="button" variant="ghost" disabled={value.sections.length >= 30} onClick={() => { const sections = [...value.sections]; sections.splice(Math.min(removed.index, sections.length), 0, removed.section); onChange({ ...value, sections }); setRemoved(null); }}>Undo</Button></div>}
  </section>;
}
