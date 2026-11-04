import { useEffect, useState } from "react";
import type { Material, Project } from "@/types/domain";
import { distanceKm } from "@/lib/geo";

// Remembers each user's "Distance from" choice in this browser.
const key = (userId: string) => `supplykita.distanceFrom.${userId}`;
const read = (userId: string) => { try { return localStorage.getItem(key(userId)); } catch { return null; } };

// Which project site distances are measured from. Remembered per user in this browser;
// otherwise the first project with a map pin, otherwise the default project.
export function useDistanceFrom(projects: Project[], userId: string) {
  // Starting choice: the remembered project, else the first with a map pin, else the default project.
  const pick = () => {
    const saved = read(userId);
    return projects.find(p => p.id === saved) ?? projects.find(p => p.lat != null) ?? projects.find(p => p.isDefault) ?? projects[0];
  };
  const [projectId, setProjectId] = useState<string | undefined>(() => pick()?.id);
  useEffect(() => { if (!projects.some(p => p.id === projectId)) setProjectId(pick()?.id); }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps
  const project = projects.find(p => p.id === projectId);
  // "Distance from" dropdown: switches the project site used for distances and remembers the choice.
  function choose(id: string) {
    setProjectId(id);
    try { localStorage.setItem(key(userId), id); } catch { /* storage unavailable: choice lasts this visit */ }
  }
  // No distance is shown unless both the site and the supplier have a pin.
  const distanceTo = (m: Material): number | undefined =>
    project?.lat != null && project.lng != null && m.supplierLat != null && m.supplierLng != null
      ? distanceKm({ lat: project.lat, lng: project.lng }, { lat: m.supplierLat, lng: m.supplierLng })
      : undefined;
  return { project, choose, distanceTo };
}
