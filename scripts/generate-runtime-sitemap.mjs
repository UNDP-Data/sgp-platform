import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = JSON.parse(await readFile(path.join(root, "src/sitemap.json"), "utf8"));

// The explicit sitemap remains the canonical evidence and deep-link inventory.
// The browser receives two protected route trees instead of a flat collection
// of workspace and UNDP-admin matchers. Static children always take priority over record
// parameters, so named pages such as /workspace/results/audit stay unambiguous.
const protectedBranches = [
  { id: "workspace-route-tree", path: "/workspace", section: "workspace" },
  { id: "platform-admin-route-tree", path: "/platform-admin", section: "platform-admin" }
];

function newNode() {
  return {};
}

function insertRoute(tree, basePath, route) {
  const relative = route.path === basePath ? "" : route.path.slice(basePath.length + 1);
  const segments = relative ? relative.split("/") : [];
  let node = tree;
  for (const segment of segments) {
    if (segment.startsWith(":")) {
      const parameterName = segment.slice(1);
      if (node.parameter && node.parameter.name !== parameterName) {
        throw new Error(`Conflicting route parameters ${node.parameter.name} and ${parameterName} under ${basePath}`);
      }
      node.parameter ||= { name: parameterName, node: newNode() };
      node = node.parameter.node;
    } else {
      node.children ||= {};
      node.children[segment] ||= newNode();
      node = node.children[segment];
    }
  }
  if (node.route) throw new Error(`Duplicate canonical route ${route.path}`);
  node.route = { id: route.id, title: route.title };
}

const internalPaths = new Set();
const routeTrees = protectedBranches.map((branch) => {
  const members = source.routes.filter((route) => route.section === branch.section);
  if (!members.length) throw new Error(`Protected route tree ${branch.id} has no canonical members.`);
  const tree = newNode();
  for (const route of members) {
    internalPaths.add(route.path);
    insertRoute(tree, branch.path, route);
  }
  const representative = members[0];
  return {
    id: branch.id,
    path: branch.path,
    title: representative.title,
    section: representative.section,
    state: representative.state,
    audiences: representative.audiences,
    tree
  };
});

const routes = [];
for (const route of source.routes) {
  if (internalPaths.has(route.path)) continue;
  if (route.path === "*") routes.push(...routeTrees);
  routes.push(route);
}

const runtime = {
  schemaVersion: "sgp-browser-route-tree-v1",
  primaryNavigation: source.primaryNavigation.map(({ label, path: routePath }) => ({ label, path: routePath })),
  routes: routes.map(({ id, path: routePath, title, section, state, audiences, tree }) => ({
    id, path: routePath, title, section, state, audiences, ...(tree ? { tree } : {})
  }))
};

await writeFile(path.join(root, "src/runtime-sitemap.json"), `${JSON.stringify(runtime, null, 2)}\n`);
console.log(`Generated ${routeTrees.length} protected route trees and ${runtime.routes.length} runtime objects for ${source.routes.length} canonical patterns`);
