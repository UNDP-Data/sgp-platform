const OPERATIONAL_LIST_DETAIL_FIELDS = new Set([
  "versions", "strategyVersions", "eligibility", "statusHistory", "events", "history", "outputVersions",
  "sourceProjects", "snapshot", "narratives", "representativeExamples", "notificationEvents", "approvals",
  "beforeImage", "afterImage", "movedRelationships", "rollback"
]);

function positiveInteger(value: string | null, fallback: number, maximum: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? Math.min(parsed, maximum) : fallback;
}

export function operationalListPage(records: unknown[], url: URL) {
  const page = Math.max(1, positiveInteger(url.searchParams.get("page"), 1, 100_000));
  const pageSize = Math.max(1, positiveInteger(url.searchParams.get("pageSize") || url.searchParams.get("limit"), 25, 100));
  const query = (url.searchParams.get("q") || "").trim().toLocaleLowerCase();
  const exactFilters = ["status", "countryCode", "programmeId", "agencyId"] as const;
  const filtered = records.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const record = item as Record<string, unknown>;
    const scope = record.scope && typeof record.scope === "object" ? record.scope as Record<string, unknown> : {};
    if (exactFilters.some((key) => {
      const expected = url.searchParams.get(key);
      return expected && String(record[key] ?? scope[key] ?? "") !== expected;
    })) return false;
    if (!query) return true;
    return [record.id, record.code, record.status, record.title, record.name, record.legalName, record.displayName, record.countryName]
      .some((value) => String(value || "").toLocaleLowerCase().includes(query));
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((item) => Object.fromEntries(
    Object.entries(item as Record<string, unknown>).filter(([key]) => !OPERATIONAL_LIST_DETAIL_FIELDS.has(key))
  ));
  return { items, count: filtered.length, page, pageSize, totalPages };
}
