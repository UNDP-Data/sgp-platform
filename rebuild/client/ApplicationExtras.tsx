import { useEffect, useState } from 'react';
import { CONSENT_STATES, EMPTY_EXTRAS, type ApplicationExtras } from '../shared/structure';
import { Field } from './ui';
import { Notice } from './structure-ui';

const FIELDS = {
  safeguards: [['affected', 'Who could be affected, and how', 'People who use the sites or depend on them, and any change to their access during the project.'], ['inclusion', 'Women, young people and Indigenous Peoples', 'How they take part in decisions and share in the benefits.'], ['risks', 'Environmental and social risks', 'What could go wrong for people or the environment, and how it will be managed.']],
  sustainability: [['monitoring', 'How progress will be monitored', 'Who records the indicators, how often, and who reviews them.'], ['sustainability', 'How results will last after the grant', 'Who maintains what was built or restored, and how upkeep is paid for.'], ['lessons', 'Lessons to share', 'What others could learn from this project and how it will be passed on.']]
} as const;

/** The two parts of an application that cover safeguards and inclusion, and monitoring and sustainability. Each answer saves as the person leaves the field. */
export function ApplicationExtrasSection({ part, value, editable, save }: { part: keyof typeof FIELDS; value?: ApplicationExtras; editable: boolean; save: (patch: Partial<ApplicationExtras>) => Promise<string> }) {
  const [draft, setDraft] = useState<ApplicationExtras>(value || EMPTY_EXTRAS), [state, setState] = useState('');
  useEffect(() => { if (value) setDraft(value); }, [JSON.stringify(value)]);
  const commit = async (key: keyof ApplicationExtras) => { if ((value || EMPTY_EXTRAS)[key] === draft[key]) return; setState('Saving…'); const error = await save({ [key]: draft[key] }); setState(error || 'Saved'); };
  return <div className="stack">
    {part === 'safeguards' && <Field label="Community consultation and consent" hint="Whether the people affected have been consulted and agree to the project.">{editable ? <select value={draft.consent} onChange={async e => { const consent = e.target.value as ApplicationExtras['consent']; setDraft({ ...draft, consent }); setState('Saving…'); setState(await save({ consent }) || 'Saved'); }}><option value="">Choose</option>{CONSENT_STATES.map(c => <option key={c} value={c}>{c}</option>)}</select> : <p>{draft.consent || '—'}</p>}</Field>}
    {FIELDS[part].map(([key, label, hint]) => <Field key={key} label={label} hint={hint}>{editable ? <textarea rows={4} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} onBlur={() => void commit(key)}/> : <p style={{ whiteSpace: 'pre-wrap' }}>{draft[key] || '—'}</p>}</Field>)}
    {editable && state && <span className="muted" role="status">{state}</span>}
    {!editable && !value && <Notice>The applicant has not completed this part.</Notice>}
  </div>;
}
