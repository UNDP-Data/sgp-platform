export type RouteLeaf = {
  id: string;
  path: string;
  title: string;
};

export type RouteTreeLeaf = Omit<RouteLeaf, "path">;

export type RouteTreeNode = {
  route?: RouteTreeLeaf;
  children?: Readonly<Partial<Record<string, RouteTreeNode>>>;
  parameter?: { name: string; node: RouteTreeNode };
};

export type RouteDefinition = {
  id?: string;
  path: string;
  title?: string;
  tree?: RouteTreeNode;
};

const routePatternCache = new Map<string, RegExp>();

export function routePatternMatches(pattern: string, path: string) {
  if (pattern === "*") return true;
  let expression = routePatternCache.get(pattern);
  if (!expression) {
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    expression = new RegExp(`^${escaped.replace(/:[^/]+/g, "[^/]+")}$`);
    routePatternCache.set(pattern, expression);
  }
  return expression.test(path);
}

function findTreeRoute<T extends RouteDefinition>(definition: T, path: string): (T & RouteLeaf) | undefined {
  if (!definition.tree || (path !== definition.path && !path.startsWith(`${definition.path}/`))) return undefined;
  const relative = path === definition.path ? "" : path.slice(definition.path.length + 1);
  const segments = relative ? relative.split("/") : [];
  const patternSegments: string[] = [];
  let node: RouteTreeNode | undefined = definition.tree;
  for (const segment of segments) {
    const staticChild: RouteTreeNode | undefined = node.children?.[segment];
    if (staticChild) {
      node = staticChild;
      patternSegments.push(segment);
    } else if (node.parameter) {
      patternSegments.push(`:${node.parameter.name}`);
      node = node.parameter.node;
    } else {
      node = undefined;
    }
    if (!node) return undefined;
  }
  const pattern = patternSegments.length ? `${definition.path}/${patternSegments.join("/")}` : definition.path;
  return node.route ? { ...definition, ...node.route, path: pattern } : undefined;
}

export function findRoute<T extends RouteDefinition>(routes: readonly T[], path: string): (T & Partial<RouteLeaf>) | undefined {
  for (const route of routes) {
    if (route.tree) {
      const resolved = findTreeRoute(route, path);
      if (resolved) return resolved;
      continue;
    }
    if (route.path !== "*" && routePatternMatches(route.path, path)) return route;
  }
  return routes.find((route) => route.path === "*");
}

export function countRouteTreeLeaves(node: RouteTreeNode): number {
  return (node.route ? 1 : 0)
    + Object.values(node.children || {}).reduce<number>((total, child) => total + (child ? countRouteTreeLeaves(child) : 0), 0)
    + (node.parameter ? countRouteTreeLeaves(node.parameter.node) : 0);
}
