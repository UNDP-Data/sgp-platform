import { useCallback, useEffect, useState } from "react";
import { parseRole, type Role } from "../auth/roles";
import { readStoredJson, readStoredValue, removeStoredValue, writeStoredJson, writeStoredValue } from "../lib/browser/storage";
import { backendRequest } from "../services/backend";

const ROLE_KEY = "sgp-klp-preview-role";

function savedKey(role: Role) {
  return `sgp-klp-saved-items:${role}`;
}

function readSavedItems(role: Role) {
  return readStoredJson(savedKey(role), [], (parsed) => {
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length > 0))];
  });
}

export function usePreviewSession(routeRole: Exclude<Role, "public"> | null = null) {
  const [storedRole, setStoredRole] = useState<Role>(() => {
    if (routeRole) return routeRole;
    const stored = readStoredValue(ROLE_KEY);
    const parsed = parseRole(stored);
    if (stored && parsed !== stored) writeStoredValue(ROLE_KEY, parsed);
    return parsed;
  });
  const role = routeRole || storedRole;

  useEffect(() => {
    if (!routeRole) return;
    setStoredRole(routeRole);
    writeStoredValue(ROLE_KEY, routeRole);
  }, [routeRole]);

  const [savedState, setSavedState] = useState(() => ({ role, items: readSavedItems(role) }));
  const saved = savedState.role === role ? savedState.items : [];

  useEffect(() => {
    setSavedState({ role, items: readSavedItems(role) });
    if (role === "public") return;
    let active = true;
    backendRequest<{ items: string[] }>(role, "/saved").then((payload) => {
      if (!active || !payload) return;
      setSavedState({ role, items: payload.items });
      writeStoredJson(savedKey(role), payload.items);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [role]);

  const setRole = useCallback((nextRole: Role) => {
    setStoredRole(nextRole);
    if (nextRole === "public") removeStoredValue(ROLE_KEY);
    else writeStoredValue(ROLE_KEY, nextRole);
  }, []);

  const toggleSaved = useCallback((id: string) => {
    if (!id) return;
    setSavedState((current) => {
      const items = current.role === role ? current.items : readSavedItems(role);
      const next = items.includes(id) ? items.filter((item) => item !== id) : [...items, id];
      writeStoredJson(savedKey(role), next);
      if (role !== "public") backendRequest<{ items: string[] }>(role, "/saved/toggle", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
      }).then((payload) => {
        if (!payload) return;
        setSavedState({ role, items: payload.items });
        writeStoredJson(savedKey(role), payload.items);
      }).catch(() => undefined);
      return { role, items: next };
    });
  }, [role]);

  return { role, setRole, saved, toggleSaved };
}
