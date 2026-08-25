const EXACT_REDIRECTS: Readonly<Record<string, string>> = {
  "/funding/opportunities": "/funding",
  "/funding/how-it-works": "/help/applicants",
  "/funding/eligibility": "/help/applicants",
  "/funding/resources": "/help/templates",
  "/portfolio/dashboard": "/portfolio",
  "/portfolio/projects": "/portfolio",
  "/portfolio/countries": "/portfolio",
  "/portfolio/themes": "/portfolio",
  "/knowledge/projects": "/knowledge/library?scope=projects",
  "/knowledge/search": "/knowledge/library",
  "/knowledge/templates": "/help/templates",
  "/stories/voices": "/stories#sgp-voices",
  "/community/events": "/community",
  "/community/exchange": "/community",
  "/community/contribute": "/community",
  "/help/getting-started": "/help",
  "/help/reviewers": "/workspace/support",
  "/help/support": "/help/contact",
  "/help/accessibility-language": "/help/contact",
  "/workspace/contributions": "/workspace",
  "/workspace/applications": "/workspace/proposals",
  "/workspace/visits": "/workspace/monitoring",
  "/workspace/reports": "/workspace/results",
  "/workspace/notifications": "/workspace",
  "/workspace/assistant-history": "/workspace/saved?tab=ai-history",
  "/workspace/ai-chat-history": "/workspace/saved?tab=ai-history"
};

function finalSegment(path: string) {
  const value = path.split("/").at(-1) || "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function withQuery(destination: string, key: string, sourcePath: string) {
  return `${destination}?${key}=${encodeURIComponent(finalSegment(sourcePath))}`;
}

type PrefixRedirectRule = {
  prefixes: readonly string[];
  destination: string;
  queryKey?: string;
  appendFinalSegment?: boolean;
};

const PREFIX_REDIRECTS: readonly PrefixRedirectRule[] = [
  { prefixes: ["/funding/opportunities/"], destination: "/funding" },
  { prefixes: ["/portfolio/projects/"], destination: "/portfolio", queryKey: "q" },
  { prefixes: ["/portfolio/countries/"], destination: "/portfolio", queryKey: "countries" },
  { prefixes: ["/portfolio/themes/"], destination: "/portfolio", queryKey: "focalAreas" },
  { prefixes: ["/stories/themes/"], destination: "/stories", queryKey: "theme" },
  { prefixes: ["/stories/places/"], destination: "/stories", queryKey: "place" },
  { prefixes: ["/workspace/applications/"], destination: "/workspace/proposals", appendFinalSegment: true },
  { prefixes: ["/workspace/visits/"], destination: "/workspace/monitoring", appendFinalSegment: true },
  { prefixes: ["/workspace/reports/"], destination: "/workspace/results", appendFinalSegment: true }
];

export const LEGACY_ROUTE_INVENTORY = Object.freeze({
  exactPaths: Object.keys(EXACT_REDIRECTS).length,
  prefixFamilies: PREFIX_REDIRECTS.length,
  prefixPaths: PREFIX_REDIRECTS.reduce((count, rule) => count + rule.prefixes.length, 0)
});

export function legacyDestination(path: string) {
  if (EXACT_REDIRECTS[path]) return EXACT_REDIRECTS[path];
  for (const rule of PREFIX_REDIRECTS) {
    if (!rule.prefixes.some((prefix) => path.startsWith(prefix))) continue;
    if (rule.queryKey) return withQuery(rule.destination, rule.queryKey, path);
    if (rule.appendFinalSegment) return `${rule.destination}/${encodeURIComponent(finalSegment(path))}`;
    return rule.destination;
  }
  return null;
}

export function preserveLocation(destination: string, search: string, hash: string) {
  const hashIndex = destination.indexOf("#");
  const destinationPath = hashIndex >= 0 ? destination.slice(0, hashIndex) : destination;
  const destinationHash = hashIndex >= 0 ? destination.slice(hashIndex) : "";
  const preservedSearch = destinationPath.includes("?") ? "" : search;
  return `${destinationPath}${preservedSearch}${destinationHash || hash}`;
}
