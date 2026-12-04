import type { Application, Asset, Project } from './model';

/**
 * Document types. The technical note sets the number at 31; the official list has not been supplied,
 * so this is a sample list of 31 drawn from the grant steps. Replace it when the list arrives; keys are stored on documents.
 */
export const DOCUMENT_TYPES_SAMPLE = true;
export const DOCUMENT_TYPES = [
  { key: 'call-announcement', label: 'Call announcement', step: 1 }, { key: 'concept-note', label: 'Concept note', step: 1 }, { key: 'proposal', label: 'Project proposal', step: 1 },
  { key: 'registration-certificate', label: 'Registration certificate', step: 1 }, { key: 'proposal-budget', label: 'Proposal budget', step: 1 }, { key: 'support-letter', label: 'Letter of support', step: 1 },
  { key: 'screening-record', label: 'Screening record', step: 2 }, { key: 'nsc-minutes', label: 'NSC meeting minutes', step: 2 }, { key: 'nsc-decision', label: 'NSC decision record', step: 2 }, { key: 'safeguards-screening', label: 'Social and environmental screening', step: 2 },
  { key: 'agreement', label: 'Signed grant agreement', step: 3 }, { key: 'agreement-amendment', label: 'Agreement amendment', step: 3 }, { key: 'vendor-form', label: 'Vendor form', step: 3 }, { key: 'bank-confirmation', label: 'Bank confirmation letter', step: 3 },
  { key: 'results-matrix', label: 'Results matrix', step: 4 }, { key: 'workplan', label: 'Workplan', step: 4 }, { key: 'approved-budget', label: 'Approved budget', step: 4 }, { key: 'baseline', label: 'Baseline record', step: 4 },
  { key: 'activity-evidence', label: 'Activity evidence', step: 5 }, { key: 'receipt', label: 'Financial receipt', step: 5 }, { key: 'visit-report', label: 'Field visit report', step: 5 }, { key: 'photo', label: 'Photograph or video', step: 5 }, { key: 'attendance-list', label: 'Attendance list', step: 5 },
  { key: 'progress-report', label: 'Progress report', step: 6 }, { key: 'financial-report', label: 'Financial report', step: 6 }, { key: 'payment-request', label: 'Payment request', step: 6 }, { key: 'cofinancing-confirmation', label: 'Co-financing confirmation', step: 6 },
  { key: 'final-report', label: 'Final report', step: 7 }, { key: 'final-financial-report', label: 'Final financial report', step: 7 }, { key: 'asset-handover', label: 'Asset handover record', step: 7 }, { key: 'other', label: 'Other', step: 0 }
] as const;
export type DocumentTypeKey = typeof DOCUMENT_TYPES[number]['key'];
export const documentType = (key?: string) => DOCUMENT_TYPES.find(t => t.key === key);
export const INTAKE_CHANNELS = ['Upload', 'WhatsApp', 'Email', 'In person', 'External system'] as const;

const HINTS: [RegExp, DocumentTypeKey][] = [[/amend/i, 'agreement-amendment'], [/agreement|mou/i, 'agreement'], [/minute/i, 'nsc-minutes'], [/final.*financ/i, 'final-financial-report'], [/final.*report/i, 'final-report'], [/financ.*report/i, 'financial-report'], [/progress|interim|report/i, 'progress-report'], [/receipt|invoice/i, 'receipt'], [/budget|workbook/i, 'approved-budget'], [/registr|certificate/i, 'registration-certificate'], [/proposal/i, 'proposal'], [/concept/i, 'concept-note'], [/matrix|logframe/i, 'results-matrix'], [/workplan|work plan/i, 'workplan'], [/visit|field notes/i, 'visit-report'], [/attendance/i, 'attendance-list'], [/handover/i, 'asset-handover'], [/vendor/i, 'vendor-form']];
/** The type a document carries, or the one its name and tags point to when none was chosen. */
export function typeOf(asset: Pick<Asset, 'docType' | 'name' | 'tags' | 'kind' | 'activityId'>): { key: DocumentTypeKey; inferred: boolean } {
  if (asset.docType && documentType(asset.docType)) return { key: asset.docType as DocumentTypeKey, inferred: false };
  const text = `${asset.name} ${asset.tags.join(' ')}`; const hit = HINTS.find(([match]) => match.test(text));
  return { key: hit ? hit[1] : asset.kind === 'Image' || asset.kind === 'Video' ? 'photo' : asset.activityId ? 'activity-evidence' : 'other', inferred: true };
}

/** Documents a grant needs at each stage. A sample policy: countries add their own requirements on a call. */
export const REQUIRED_BY_STAGE: { stage: string; step: number; when: (p: Project) => boolean; types: DocumentTypeKey[] }[] = [
  { stage: 'Agreement and setup', step: 3, when: () => true, types: ['agreement'] },
  { stage: 'Before the first payment', step: 3, when: () => true, types: ['vendor-form'] },
  { stage: 'Reports and payments', step: 6, when: p => p.status !== 'Starting', types: ['progress-report', 'financial-report'] },
  { stage: 'Closure', step: 7, when: p => p.status === 'Closing' || p.status === 'Closed', types: ['final-report', 'final-financial-report'] }
];
export type RequiredDocument = { stage: string; step: number; type: DocumentTypeKey; label: string; assetId: string | null; assetName: string | null; inferred: boolean };
/** The required-document checklist for a grant: each required type and the current document that meets it. */
export function requiredDocuments(project: Project, assets: Asset[]): RequiredDocument[] {
  const current = assets.filter(a => (a.projectId === project.id || a.projectId === project.applicationId) && a.availability !== 'Missing' && !assets.some(next => next.supersedesId === a.id) && a.intake?.resolution !== 'Duplicate');
  return REQUIRED_BY_STAGE.filter(rule => rule.when(project)).flatMap(rule => rule.types.map(type => { const match = current.find(a => !typeOf(a).inferred && typeOf(a).key === type) || current.find(a => typeOf(a).key === type); return { stage: rule.stage, step: rule.step, type, label: documentType(type)!.label, assetId: match?.id || null, assetName: match?.name || null, inferred: match ? typeOf(match).inferred : false }; }));
}
/** Document types a call asks for with an application, and those still missing. */
export function applicationDocumentGaps(required: string[] | undefined, application: Pick<Application, 'id' | 'evidenceIds'>, assets: Asset[]): string[] {
  const held = assets.filter(a => a.projectId === application.id || application.evidenceIds.includes(a.id)).map(a => typeOf(a).key as string);
  return (required || []).filter(type => documentType(type) && !held.includes(type));
}
