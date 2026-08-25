import { describe, expect, test } from "vitest";
import {
  LEGACY_ROUTE_INVENTORY, legacyDestination, preserveLocation
} from "../src/routing/legacyRedirects";

describe("legacy route compatibility", () => {
  test("keeps only public and workspace compatibility aliases", () => {
    expect(LEGACY_ROUTE_INVENTORY).toEqual({
      exactPaths: 26,
      prefixFamilies: 9,
      prefixPaths: 9
    });
  });

  test.each([
    ["/funding/opportunities/old-call", "/funding"],
    ["/portfolio/projects/Community%20forest", "/portfolio?q=Community%20forest"],
    ["/portfolio/countries/KEN", "/portfolio?countries=KEN"],
    ["/portfolio/themes/Biodiversity", "/portfolio?focalAreas=Biodiversity"],
    ["/stories/themes/Water", "/stories?theme=Water"],
    ["/stories/places/TUR", "/stories?place=TUR"],
    ["/workspace/applications/APP-014", "/workspace/proposals/APP-014"],
    ["/workspace/visits/VIS-014", "/workspace/monitoring/VIS-014"],
    ["/workspace/reports/REP-014", "/workspace/results/REP-014"]
  ])("redirects %s without changing its destination", (source, destination) => {
    expect(legacyDestination(source)).toBe(destination);
  });

  test("preserves the established exact aliases, query and hash behavior", () => {
    expect(legacyDestination("/workspace/applications")).toBe("/workspace/proposals");
    expect(legacyDestination("/it-admin/incidents")).toBeNull();
    expect(legacyDestination("/admin/data")).toBeNull();
    expect(legacyDestination("/knowledge/library")).toBeNull();
    expect(preserveLocation("/portfolio", "?countries=TUR", "#map")).toBe("/portfolio?countries=TUR#map");
    expect(preserveLocation("/stories#sgp-voices", "?theme=water", "")).toBe("/stories?theme=water#sgp-voices");
  });
});
