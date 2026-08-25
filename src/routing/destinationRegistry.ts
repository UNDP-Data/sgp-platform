import { ADMIN_CONFIGS, adminSectionHref } from "../admin/adminConfig";
import { TEST_ROLES, type Role } from "../auth/roles";
import sitemap from "../sitemap.json";
import {
  SIGNED_IN_WORKSPACE_DESTINATIONS, WORKSPACE_DESTINATION_IDS, workspaceConfigForRole
} from "../workspace/workspaceConfig";

export type SignedInDestinationArea = "workspace" | "platform-admin";
export type SignedInDestinationGroup = "work" | "access" | "account";

export type SignedInDestination = {
  id: string;
  routeId: string;
  navigationId: string;
  label: string;
  href: string;
  description: string;
  area: SignedInDestinationArea;
  group: SignedInDestinationGroup;
};

type UnboundDestination = Omit<SignedInDestination, "routeId">;

const workspaceDestinations = WORKSPACE_DESTINATION_IDS.map((id): UnboundDestination => ({
  ...SIGNED_IN_WORKSPACE_DESTINATIONS[id],
  id: `workspace:${id}`,
  navigationId: id,
  area: "workspace"
}));

const administrationDestinations = ADMIN_CONFIGS.flatMap((config) => config.sections.map((section): UnboundDestination => ({
  id: `${config.role}:${section.id}`,
  navigationId: `access-${section.id}`,
  label: section.id === "overview" ? "Overview" : section.label,
  href: adminSectionHref(config, section.id),
  description: section.description,
  area: "platform-admin",
  group: "access"
})));

const canonicalRouteByPath = new Map(sitemap.routes.filter((route) => route.path !== "*").map((route) => [route.path, route]));
const destinationEntries: SignedInDestination[] = [...workspaceDestinations, ...administrationDestinations].map((destination) => {
  const route = canonicalRouteByPath.get(destination.href);
  if (!route) throw new Error(`Destination ${destination.id} has no canonical route for ${destination.href}`);
  return { ...destination, routeId: route.id };
});
const duplicateHref = destinationEntries.find((destination, index) =>
  destinationEntries.findIndex((candidate) => candidate.href === destination.href) !== index
);
if (duplicateHref) throw new Error(`Duplicate signed-in destination path ${duplicateHref.href}`);

export const SIGNED_IN_DESTINATION_REGISTRY: Readonly<Record<string, SignedInDestination>> = Object.freeze(
  Object.fromEntries(destinationEntries.map((destination) => [destination.id, Object.freeze(destination)]))
);

const destinationIdByHref = new Map(destinationEntries.map((destination) => [destination.href, destination.id]));

export type RolePortalProfile = {
  role: Exclude<Role, "public">;
  homeHref: string;
  destinationIds: readonly string[];
};

export const ROLE_PORTAL_PROFILES: Readonly<Record<Exclude<Role, "public">, RolePortalProfile>> = Object.freeze(
  Object.fromEntries(TEST_ROLES.map((role) => {
    const workspace = workspaceConfigForRole(role);
    const destinationIds = workspace.nav.map((item) => {
      const destinationId = destinationIdByHref.get(item.href);
      if (!destinationId) throw new Error(`Role ${role} references unregistered destination ${item.href}`);
      return destinationId;
    });
    return [role, Object.freeze({ role, homeHref: workspace.homeHref, destinationIds: Object.freeze(destinationIds) })];
  })) as Record<Exclude<Role, "public">, RolePortalProfile>
);

export const SIGNED_IN_DESTINATION_INVENTORY = Object.freeze({
  total: destinationEntries.length,
  work: destinationEntries.filter((destination) => destination.group === "work").length,
  access: destinationEntries.filter((destination) => destination.group === "access").length,
  account: destinationEntries.filter((destination) => destination.group === "account").length,
  areas: Object.freeze({
    workspace: destinationEntries.filter((destination) => destination.area === "workspace").length,
    platformAdmin: destinationEntries.filter((destination) => destination.area === "platform-admin").length
  })
});

export function destinationForHref(href: string) {
  const id = destinationIdByHref.get(href);
  return id ? SIGNED_IN_DESTINATION_REGISTRY[id] : undefined;
}
