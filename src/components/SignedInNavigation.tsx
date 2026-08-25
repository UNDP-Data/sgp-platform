import type { WorkspaceConfig } from "../workspace/workspaceConfig";
import { AppLink } from "./AppLink";

export function navigationHrefIsActive(href: string, path: string) {
  if (href === path) return true;
  return href.split("/").filter(Boolean).length > 1 && path.startsWith(`${href}/`);
}

function NavigationLink({ href, label, path }: { href: string; label: string; path: string }) {
  return <AppLink href={href} className={navigationHrefIsActive(href, path) ? "active" : ""}>{label}</AppLink>;
}

export function SignedInNavigation({
  workspace,
  path,
  className
}: {
  workspace: WorkspaceConfig;
  path: string;
  className: "workspace-nav" | "admin-nav";
}) {
  const clusters = workspace.nav.reduce<Array<{ label: string; items: typeof workspace.nav }>>((groups, item) => {
    const label = item.cluster || "Workspace";
    const current = groups.at(-1);
    if (current?.label === label) current.items.push(item);
    else groups.push({ label, items: [item] });
    return groups;
  }, []);

  return <nav className={className} aria-label={`${workspace.label} sections`}>
    {clusters.map((cluster) => <div className="workspace-nav-cluster" key={cluster.label}>
      <span className="workspace-nav-cluster__label">{cluster.label}</span>
      {cluster.items.map((item) => <NavigationLink href={item.href} label={item.label} path={path} key={item.id} />)}
    </div>)}
  </nav>;
}
