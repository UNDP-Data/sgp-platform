/** What stands in for what in the demonstration build. Shown in the Integrations area and the demonstration guide. */
export const PLACEHOLDERS: { part: string; here: string; real: string }[] = [
  { part: 'Sign-in', here: 'Account switcher with synthetic accounts', real: 'Entra ID for UNDP staff, Entra External ID for everyone else' },
  { part: 'External country system', here: 'Sample batches in the sending system\'s field names', real: 'A country system, connected once agreed with its team' },
  { part: 'Finance feed', here: 'Three synthetic days of transactions, run on demand', real: 'Daily PIMS+ copy of Quantum, after the security assessment' },
  { part: 'Data API keys', here: 'Two fixed demonstration keys', real: 'Keys issued per system' },
  { part: 'MCP server', here: 'Endpoint with read-only tools, called from the Integrations area', real: 'Microsoft 365 Copilot connection, set up with UNDP IT' },
  { part: 'Email', here: 'In-app notifications', real: 'Email through Azure Communication Services' },
  { part: 'Hosting and storage', here: 'One service with a local database file', real: 'UNDP Azure: Container Apps, PostgreSQL, Blob Storage, Key Vault' }
];

export type WalkthroughStep = { account: string; who: string; href: string; action: string; expect: string };
export type Walkthrough = { id: string; route: string; title: string; summary: string; steps: WalkthroughStep[] };
/** Six walkthroughs. The first three are the end-to-end paths of the joint workplan (section 5.3); the last two follow a committee decision and a report through the steps. */
export const WALKTHROUGHS: Walkthrough[] = [
  { id: 'built-in', route: 'Through the SGP frontend', title: 'Activity report to interim report', summary: 'A grantee reports on an activity, a reviewer returns and then accepts it, and the country team drafts the interim report.',
    steps: [
      { account: 'grantee', who: 'Grantee', href: '/core/projects/KEN-001?step=5', action: 'Submit a report on “Restore priority sites and strengthen local livelihoods” with an amount claimed.', expect: 'The report shows as Submitted.' },
      { account: 'reviewer', who: 'Technical reviewer', href: '/core/projects/KEN-001?step=5', action: 'Return the report with a comment.', expect: 'The report shows as Returned with the comment.' },
      { account: 'grantee', who: 'Grantee', href: '/core/projects/KEN-001?step=5', action: 'Submit the report again with the missing detail.', expect: 'A second report is listed under the first.' },
      { account: 'reviewer', who: 'Technical reviewer', href: '/core/projects/KEN-001?step=5', action: 'Accept it and record the four observations.', expect: 'The report shows as Accepted with the observations.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/projects/KEN-001?step=6', action: 'Draft the interim report.', expect: 'The draft opens with the accepted report and observations written in.' }
    ] },
  { id: 'external', route: 'From an external country system', title: 'Application received through the adapter', summary: 'An external grant management system sends applications and decisions in its own format. The adapter maps them and the data API reads them back.',
    steps: [
      { account: 'admin', who: 'Programme administrator', href: '/core/integrations?view=external', action: 'Receive the next sample batch.', expect: 'Two records are accepted and one is returned with a reason.' },
      { account: 'per-editor', who: 'National Coordinator, Peru', href: '/core/grants?stage=application', action: 'Open “Agroforestry corridors with highland producers”.', expect: 'The application is marked as received from the external system and is read-only.' },
      { account: 'per-editor', who: 'National Coordinator, Peru', href: '/core/grants?stage=application', action: 'Open it again and choose “Register the grant”.', expect: 'The grant opens on step 3.' },
      { account: 'admin', who: 'Programme administrator', href: '/core/integrations?view=api', action: 'In the data API, call “exceptions” and “applications” as the external system.', expect: 'The returned record and the IDs of the accepted ones come back.' },
      { account: 'admin', who: 'Programme administrator', href: '/core/integrations?view=external', action: 'Receive the second batch.', expect: 'The corrected record is accepted.' }
    ] },
  { id: 'finance', route: 'From the finance feed', title: 'Payment request matched to its transaction', summary: 'Finance transactions are matched to grants by project number and vendor ID. Unmatched ones go to the country team.',
    steps: [
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/projects/KEN-001?step=6', action: 'Find the payment request of USD 14,400.', expect: 'It shows as Requested, awaiting payment.' },
      { account: 'it', who: 'IT administrator', href: '/core/integrations?view=feed', action: 'Run the feed for the first sample day.', expect: 'Five transactions arrive, three matched and two to resolve.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/projects/KEN-001?step=6', action: 'Open the grant again.', expect: 'The request shows as Matched with the transaction reference.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/integrations?view=feed', action: 'Refer the Kenya transaction back to source with a note.', expect: 'It stays in the list, marked as awaiting correction.' },
      { account: 'nino', who: 'National Coordinator, Georgia', href: '/core/integrations?view=feed', action: 'Assign the short payment to its grant and request, with a note.', expect: 'The transaction is resolved and the Georgia request is settled.' }
    ] },
  { id: 'decision', route: 'Steps 2 and 4', title: 'Committee decision and matrix revision', summary: 'NSC members score an application, the country team minutes the session and the chair confirms. On a running grant, the results matrix is revised.',
    steps: [
      { account: 'nsc-member', who: 'NSC member', href: '/core/applications/APP-KEN-001', action: 'Score the application on the five criteria and file the scorecard.', expect: 'The scorecard is listed against Joseph\'s name.' },
      { account: 'nsc-chair', who: 'NSC chair', href: '/core/applications/APP-KEN-001', action: 'File a scorecard as the chair.', expect: 'Two scorecards are filed, with an average per criterion.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/applications/APP-KEN-001', action: 'Record the NSC session. Untick Sofia Martins, record both votes to approve, name Nadia Otieno as chair and add the minutes.', expect: 'The session is listed as awaiting the chair.' },
      { account: 'nsc-chair', who: 'NSC chair', href: '/core/applications/APP-KEN-001', action: 'Confirm the decision.', expect: 'The application shows as Approved.' },
      { account: 'grantee', who: 'Grantee', href: '/core/projects/KEN-001?step=4', action: 'Open a revision, add a counterpart amount to “Verify results with community monitoring”, save and submit.', expect: 'Revision 2 is awaiting approval and the changed activity is marked.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/projects/KEN-001?step=4', action: 'Approve the revision.', expect: 'Revision 2 is the approved baseline.' }
    ] },
  { id: 'reporting', route: 'Step 6 and publishing', title: 'Interim report to public update', summary: 'The country team drafts the interim report, a second person approves it, and communications publishes an update from it.',
    steps: [
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/projects/KEN-001?step=6', action: 'Draft the interim report. Write the summary, save the sections and submit for review.', expect: 'The report shows as Submitted.' },
      { account: 'admin', who: 'Programme administrator', href: '/core/programme?view=reports', action: 'Open “Mangroves for tomorrow: interim report”, add a review note and approve it.', expect: 'The report shows as Approved.' },
      { account: 'content', who: 'Content editor', href: '/core/publishing', action: 'Choose “From approved report” and pick the interim report. Request review, approve the version and publish it.', expect: 'The update shows as Published.' },
      { account: 'content', who: 'Content editor', href: '/updates', action: 'Open the public page.', expect: 'The update is listed.' }
    ] },
  { id: 'country-week', route: 'Across the seven areas', title: 'A country team’s week', summary: 'An enquiry becomes an application, a monitoring visit is signed off, and the work plan and the annual report go to the programme administrator.',
    steps: [
      { account: 'editor-no-approval', who: 'Programme assistant', href: '/core/applications?view=enquiries', action: 'Record an enquiry received by phone.', expect: 'It appears under Waiting for a decision. The assistant has no Accept button.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/applications?view=enquiries', action: 'Accept the enquiry from the Kitui Women Solar Circle and match it to an organisation.', expect: 'A draft application opens, entered on the organisation’s behalf.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/grants?view=monitoring', action: 'Sign off the visit to “Clean energy, stronger livelihoods”, then mark one follow-up action done.', expect: 'The visit moves to Signed off and the ring shows 1 of 2.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/library?view=story-checks', action: 'Read “What the coastal monitoring group learned” and confirm the facts.', expect: 'The story moves to Answered. The content editor sees it as confirmed by the country.' },
      { account: 'amina', who: 'National Coordinator, Kenya', href: '/core/finance?view=work-plan', action: 'Submit the annual work plan.', expect: 'The plan shows as Submitted and can no longer be edited.' },
      { account: 'admin', who: 'Programme administrator', href: '/core/finance?view=work-plan', action: 'Open Kenya and approve the plan. Then open Reporting, Annual report, and validate Georgia.', expect: 'Kenya’s plan is locked. Georgia shows as Validated.' },
      { account: 'admin', who: 'Programme administrator', href: '/core/grants?view=risks', action: 'Close the serious case on “Living landscapes of Amboseli”.', expect: 'Only the programme administrator has the button. The case moves to Closed.' }
    ] }
];

/** Test sign-ins: one per kind of user, named by what the user does. Other sample accounts stay in the data for the walkthroughs. */
export const USER_TYPES = [
  { account: 'grantee', label: 'Grantee', detail: 'Applies, plans and reports on a grant' },
  { account: 'editor-no-approval', label: 'Programme assistant', detail: 'Prepares records for the coordinator, Kenya' },
  { account: 'amina', label: 'National Coordinator', detail: 'Country team, Kenya' },
  { account: 'nsc-member', label: 'NSC member', detail: 'Scores applications' },
  { account: 'nsc-chair', label: 'NSC chair', detail: 'Confirms committee decisions' },
  { account: 'reviewer', label: 'Technical reviewer', detail: 'Reviews proposals and activity reports' },
  { account: 'admin', label: 'Programme administrator', detail: 'CPMT, all countries' },
  { account: 'viewer', label: 'Portfolio viewer', detail: 'Reads the portfolio' },
  { account: 'content', label: 'Content editor', detail: 'Publishes stories and newsletters' },
  { account: 'it', label: 'IT administrator', detail: 'Operations and integrations' }
] as const;
const OTHER_LABELS: Record<string, string> = { nino: 'National Coordinator, Georgia', 'per-editor': 'National Coordinator, Peru', 'npl-editor': 'National Coordinator, Nepal', 'sen-editor': 'National Coordinator, Senegal', 'fji-editor': 'National Coordinator, Fiji' };
/** The name a signed-in test account goes by in the interface: its user type. */
export const userTypeLabel = (accountId: string, fallback: string) => USER_TYPES.find(t => t.account === accountId)?.label || OTHER_LABELS[accountId] || fallback;
