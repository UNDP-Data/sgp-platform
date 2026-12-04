export const scalarFields = [['title','Title'],['summary','Summary'],['rationale','Rationale'],['objectives','Objectives'],['requestedAmount','Requested grant'],['currency','Currency'],['startDate','Start'],['endDate','End'],['contactName','Contact'],['contactEmail','Email'],['onBehalfOf','Information provided by']] as const;
export function snapshotRows(snapshot: Record<string, unknown>, key: string): Record<string, unknown>[] {
  return Array.isArray(snapshot[key]) ? (snapshot[key] as unknown[]).filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object' && !Array.isArray(row)) : [];
}
export type ApplicationDifference = { section: string; id: string; field: string; before: unknown; after: unknown };
/** Compare stable row identities, retaining missing versus explicit zero values. */
export function applicationComparison(before: Record<string, unknown>, after: Record<string, unknown>): ApplicationDifference[] {
  const changes: ApplicationDifference[] = [];
  const compare = (section: string, id: string, key: string, first: unknown, second: unknown) => { if (JSON.stringify(first) !== JSON.stringify(second)) changes.push({section,id,field:key,before:first,after:second}); };
  for (const [key] of scalarFields) compare('details','',key,before[key],after[key]);
  for (const section of ['workplan','budget','results']) {
    const old = snapshotRows(before,section), next = snapshotRows(after,section);
    for (const id of new Set([...old,...next].map(row=>String(row.id)))) {
      const first=old.find(row=>String(row.id)===id)||{}, second=next.find(row=>String(row.id)===id)||{};
      for (const key of new Set([...Object.keys(first),...Object.keys(second)])) if(key!=='id') compare(section,id,key,first[key],second[key]);
    }
  }
  return changes;
}
