import type { Account, Project } from './model';
import { activeAssignment, can, isOnlyApplicant, scopeMatches } from './policy';

/**
 * Records behind the pages added with the seven-area structure: enquiries, monitoring visits, risks and safeguards,
 * annual work plans, allocation changes, the annual report, declarations of interest and checks on reported results.
 * They are kept together so a database prepared before this structure opens unchanged.
 */
export const ENQUIRY_CHANNELS = ['Email', 'In person', 'Phone', 'WhatsApp', 'UNDP Country Office'] as const;
export type Enquiry = { id: string; agencyId: string; countryCode: string; receivedAt: string; channel: typeof ENQUIRY_CHANNELS[number]; reference: string; organizationName: string; organizationId?: string; contact: string; theme: string; summary: string; status: 'Received' | 'Accepted' | 'Closed'; note: string; applicationId?: string; recordedByName: string; decidedByName?: string; decidedAt?: string };

export type VisitAction = { id: string; text: string; owner: string; dueDate: string; closedAt?: string; closedByName?: string; note?: string };
export type MonitoringVisit = { id: string; projectId: string; plannedDate: string; purpose: string; assignedTo: string; assignedName: string; status: 'Planned' | 'Recorded' | 'Signed off'; visitDate?: string; findings?: string; shared: boolean; actions: VisitAction[]; recordedByName?: string; signedOffByName?: string; signedOffAt?: string; createdByName: string };

export const RISK_KINDS = ['Risk', 'Safeguard'] as const; export const SEVERITIES = ['Low', 'Medium', 'High'] as const;
export type RiskCase = { id: string; projectId: string; kind: typeof RISK_KINDS[number]; title: string; severity: typeof SEVERITIES[number]; condition: string; owner: string; dueDate: string; status: 'Open' | 'Closed'; evidence: string; raisedByName: string; raisedAt: string; closedByName?: string; closedAt?: string; closureNote?: string };

export const WORKPLAN_CATEGORIES = ['Grants to communities', 'Capacity development', 'Monitoring and field visits', 'Knowledge and communications', 'NSC and programme management', 'Other'] as const;
export type WorkPlanLine = { id: string; category: typeof WORKPLAN_CATEGORIES[number]; description: string; amount: number; lastYear: number };
export type WorkPlan = { id: string; agencyId: string; countryCode: string; year: number; status: 'Draft' | 'Submitted' | 'Approved'; lines: WorkPlanLine[]; note: string; preparedByName: string; submittedByName?: string; submittedAt?: string; approvedByName?: string; approvedAt?: string; returnNote?: string };

export type AllocationChange = { id: string; countryCode: string; phase: string; funding: 'CORE' | 'STAR'; kind: 'Increase' | 'Decrease' | 'Transfer'; amount: number; toCountryCode?: string; reason: string; status: 'Proposed' | 'Approved' | 'Rejected'; proposedBy: string; proposedByName: string; proposedAt: string; decidedByName?: string; decidedAt?: string; decisionNote?: string };

export type AnnualSubmission = { countryCode: string; status: 'Not started' | 'In preparation' | 'Endorsed' | 'Validated' | 'Returned'; projectIds: string[]; narrative: string; preparedByName?: string; endorsedByName?: string; endorsedAt?: string; validatedByName?: string; validatedAt?: string; returnNote?: string };
export type AnnualCycle = { id: string; year: number; title: string; opensAt: string; dueAt: string; status: 'Open' | 'Published'; submissions: AnnualSubmission[]; publishedAt?: string; publishedByName?: string };

export const DECLARATION_OUTCOMES = ['No conflict', 'Declared, taking part', 'Recused'] as const;
export type InterestDeclaration = { id: string; accountId: string; name: string; countryCode: string; applicationId?: string; subject: string; nature: string; outcome: typeof DECLARATION_OUTCOMES[number]; declaredAt: string };

export type ResultCheck = { observationId: string; projectId: string; validatedByName: string; validatedAt: string };
export type Disaggregation = { observationId: string; projectId: string; women: number; men: number; youth: number; indigenous: number };
export const CONSENT_STATES = ['Held and recorded', 'Planned before the grant starts', 'Not yet planned'] as const;
export type ApplicationExtras = { affected: string; inclusion: string; consent: typeof CONSENT_STATES[number] | ''; risks: string; monitoring: string; sustainability: string; lessons: string };
export const EMPTY_EXTRAS: ApplicationExtras = { affected: '', inclusion: '', consent: '', risks: '', monitoring: '', sustainability: '', lessons: '' };
/** A country check on a story before it is released: the content editor asks, the National Coordinator confirms the facts or asks for a correction. */
export type StoryCheck = { publicationId: string; countryCode: string; status: 'Requested' | 'Confirmed' | 'Correction requested'; question: string; requestedByName: string; requestedAt: string; note?: string; decidedByName?: string; decidedAt?: string };
/** A reviewer's mark on one translated interface text. The key is the language code, a bar, then the English text. */
export type TranslationReview = { byName: string; at: string };
export type ProfilePrefs = { email: boolean; digest: 'As it happens' | 'Daily' | 'Weekly' };

export type StructureState = { version: 1; enquiries: Enquiry[]; visits: MonitoringVisit[]; risks: RiskCase[]; workPlans: WorkPlan[]; allocationChanges: AllocationChange[]; cycles: AnnualCycle[]; declarations: InterestDeclaration[]; resultChecks: ResultCheck[]; disaggregation: Disaggregation[]; extras: Record<string, ApplicationExtras>; prefs: Record<string, ProfilePrefs>; storyChecks?: StoryCheck[]; translationReviews?: Record<string, TranslationReview> };

const country = (countryCode: string) => ({ agencyId: 'UNDP', countryCode });
const holds = (account: Account, role: string, countryCode: string, authority?: string) => account.assignments.some(a => a.role === role && activeAssignment(a) && scopeMatches(a, country(countryCode)) && (!authority || a.authorities.includes(authority as never)));
/** The country team: programme assistants and the National Coordinator. */
export const inCountryTeam = (account: Account, countryCode: string) => holds(account, 'programme-editor', countryCode);
/** The National Coordinator: the member of the country team who can approve. */
export const isCoordinator = (account: Account, countryCode: string) => holds(account, 'programme-editor', countryCode, 'plan-approve');
/** A member of the country team who prepares and cannot approve. */
export const isAssistant = (account: Account) => account.assignments.some(a => a.role === 'programme-editor' && activeAssignment(a)) && !account.assignments.some(a => a.role === 'programme-editor' && activeAssignment(a) && a.authorities.includes('plan-approve'));
export const isAdministrator = (account: Account, countryCode?: string) => account.assignments.some(a => a.role === 'programme-administrator' && activeAssignment(a) && (!countryCode || scopeMatches(a, country(countryCode))));
/** Programme staff and committee members with a country-wide assignment. A reviewer assigned to single grants is not included. */
export const seesCountry = (account: Account, countryCode: string) => can(account, 'programme.read', country(countryCode)) || holds(account, 'project-reviewer', countryCode);
export const isCommittee = (account: Account) => /^NSC\b/i.test(account.title || '');
export const ownsGrant = (account: Account, project: Pick<Project, 'id' | 'agencyId' | 'countryCode' | 'organizationId'>) => isOnlyApplicant(account, { ...project, projectId: project.id });
/** Who closes a case: the National Coordinator, or the programme administrator when it is serious. */
export const closesRisk = (account: Account, countryCode: string, severity: string) => severity === 'High' ? isAdministrator(account, countryCode) : isCoordinator(account, countryCode);

export const workPlanTotal = (plan: Pick<WorkPlan, 'lines'>) => plan.lines.reduce((sum, line) => sum + (line.amount || 0), 0);
export const workPlanLastYear = (plan: Pick<WorkPlan, 'lines'>) => plan.lines.reduce((sum, line) => sum + (line.lastYear || 0), 0);
export const openActions = (visit: MonitoringVisit) => visit.actions.filter(a => !a.closedAt);
export const extrasComplete = (extras?: ApplicationExtras) => Boolean(extras && extras.affected.trim() && extras.inclusion.trim() && extras.consent && extras.monitoring.trim() && extras.sustainability.trim());
