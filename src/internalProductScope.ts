import type { Role } from "./auth/roles";

/**
 * Current internal operating boundary.
 *
 * `agencyId` remains on imported and operational records as source-lineage
 * metadata, but it is not a tenant, role family or navigation dimension. The
 * internal application is configured for UNDP only.
 */
export const INTERNAL_PRODUCT_SCOPE = {
  deliveryOrganizationId: "UNDP",
  deliveryOrganizationLabel: "UNDP",
  sourceLineageField: "agencyId",
  accountRoles: [
    "programme-assistant",
    "reviewer",
    "nsc",
    "national-coordinator",
    "cpmt",
    "platform-admin"
  ] as const satisfies readonly Exclude<Role, "public">[],
  stakeholderCodes: {
    countryOffice: "ST07",
    headquarters: "ST12",
    platformOwner: "ST21"
  }
} as const;

