/** Independent acceptance values: do not derive these from the dataset under test. */
export const REVIEW_EXPECTATIONS = {
  projectCount: 34, applicationCount: 69, accountCount: 24,
  countryCounts: { KEN: 5, GEO: 5, NPL: 6, PER: 7, SEN: 6, FJI: 5 },
  grantTotals: { USD: 1309000, EUR: 73000, FJD: 95000 },
  projects: 34,
  applications: 69,
  accounts: 24,
  countries: { KEN: 5, GEO: 5, NPL: 6, PER: 7, SEN: 6, FJI: 5 },
  projectStages: { Active: 9, Closing: 7, 'On hold': 6, Starting: 6, Closed: 6 },
  applicationStages: { Draft: 6, Submitted: 6, 'In review': 6, 'Changes requested': 6, Approved: 33, Unsuccessful: 6, Withdrawn: 6 },
  approvedGrantTotalsByCurrency: { USD: 1309000, EUR: 73000, FJD: 95000 },
  undpGrantTotalsByCurrency: { USD: 1309000, EUR: 73000 },
  countryGrantTotalsByCurrency: { KEN: { USD: 220000 }, GEO: { USD: 161000, EUR: 40000 }, NPL: { USD: 254000 }, PER: { USD: 292000 }, SEN: { USD: 212000, EUR: 33000 }, FJI: { USD: 170000, FJD: 95000 } },
  countryIds: ['KEN','GEO','NPL','PER','SEN','FJI'],
  applicationStageIds: { Submitted: 'APP-KEN-001', Draft: 'APP-KEN-002', 'In review': 'APP-KEN-003', 'Changes requested': 'APP-KEN-004', Approved: 'APP-KEN-005', Unsuccessful: 'APP-KEN-006', Withdrawn: 'APP-KEN-007' },
  projectStageIds: { Active: 'KEN-001', Closing: 'KEN-002', 'On hold': 'KEN-003', Starting: 'KEN-004', Closed: 'KEN-005' },
  reportStageIds: { Draft: 'REP-KEN-DRAFT', Submitted: 'REP-KEN-SUBMITTED', Returned: 'REP-KEN-RETURNED', Approved: 'REP-KEN-APPROVED' },
  publicationStageIds: { Draft: 'PUB-KEN-STORY-DRAFT', 'In review': 'PUB-KEN-STORY-REVIEW', Returned: 'PUB-KEN-STORY-RETURNED', Approved: 'PUB-KEN-STORY-APPROVED', Published: 'PUB-KEN-STORY-PUBLISHED' },
  scenarios: {
    programmeEditor: 'amina', grantee: 'grantee', secondGrantee: 'grantee2', reviewer: 'reviewer', contentEditor: 'content', programmeAdministrator: 'admin', technicalAdministrator: 'it', public: 'public', broadViewer: 'viewer', broadViewerNarrowEditor: 'combined', noApprovalEditor: 'editor-no-approval', expiredAccount: 'expired', revokedAccount: 'revoked', isolatedAgencyAccount: 'agency', regionalReviewer: 'regional-reviewer',
    activeGrant: 'KEN-001', assistedSubmission: 'APP-KEN-001', editableDraft: 'APP-KEN-002', approvedStartupApplication: 'APP-KEN-005', awardLinkedToActiveGrant: 'APP-KEN-AWARD-001', unavailableFinance: 'KEN-003', staleFinance: 'KEN-002', fullyPaidNotClosed: 'GEO-002', sensitiveLocation: 'KEN-003', futurePlanChange: 'KEN-004', closedProject: 'KEN-005', isolatedAgencyProject: 'FJI-005', duplicateOrganizationSource: 'ORG-KEN-ALIAS', duplicateOrganizationTarget: 'ORG-KEN-001', confirmedIdentityAlias: 'ORG-GEO-ARCHIVE', livePublicationWithUnpublishedEdits: 'PUB-KEN-LIVE-DRAFT', approvedNewsletter: 'PUB-KEN-NEWSLETTER-APPROVED', publicPortfolio: 'PUB-KEN-PORTFOLIO',
  }
} as const;
export const REVIEW_SCENARIOS = REVIEW_EXPECTATIONS.scenarios;
