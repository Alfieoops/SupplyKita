import { useState } from "react";
import { Package, FileText, X, Truck, Building2, MapPin, TrendingUp, Folder, FolderPlus, CalendarDays, AlertTriangle } from "lucide-react";
import { ProjectTimeline, type TimelineActions } from "@/features/projects/ProjectTimeline";
import { completionLabel, milestoneProgress, milestoneWarning } from "@/features/projects/timeline";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import type { ProjectInput } from "@/lib/api/projects";
import { LocationPicker } from "@/features/profile/LocationPicker";
import type { OrderStatus, ProjectStatus, User, Material, Order, Project } from "@/types/domain";
import { fmt } from "@/lib/format";
import { OrderStatusBadge } from "@/components/badges";
import { KPICard } from "@/components/KPICard";

// Contractor dashboard: active orders, total spent, suppliers used, recent orders and project folders
// (with their timeline: expected completion, milestone progress and delivery warnings).
export function ContractorDashboard({ orders, user, projects, onCreateProject, setPage, timeline }: {
  orders: Order[]; user: User; projects: Project[]; onCreateProject: (input: ProjectInput) => Promise<Project>; setPage: (p: string) => void;
  timeline?: (projectId: string) => TimelineActions;
}) {
  const myOrders = orders.filter(o => o.contractorId === user.id);
  const myProjects = projects.filter(p => p.contractorId === user.id);
  const active = myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").length;
  const totalSpent = myOrders.filter(o => o.status !== "Cancelled").reduce((s, o) => s + o.total, 0);
  const suppliersUsed = new Set(myOrders.filter(o => o.status !== "Cancelled").map(o => o.supplierId)).size;
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
  const [pin, setPin] = useState<{ lat?: number; lng?: number }>({});
  const [projectError, setProjectError] = useState("");
  const [saving, setSaving] = useState(false);
  const [timelineFor, setTimelineFor] = useState<string | null>(null);
  const STATUS_STEPS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  const pStatus: Record<ProjectStatus, string> = { "Active": "bg-green-100 text-green-700", "On Hold": "bg-amber-100 text-amber-700", "Completed": "bg-gray-100 text-gray-600" };
  // "Create Project" button: needs a name, location, district and a budget above 0 (map pin optional).
  async function createProject() {
    const budget = Number(projectForm.budget);
    if (!projectForm.name.trim() || !projectForm.location.trim() || !projectForm.district.trim() || !(budget > 0)) return;
    setSaving(true); setProjectError("");
    try {
      await onCreateProject({ name: projectForm.name.trim(), location: projectForm.location.trim(), district: projectForm.district.trim(), budget, lat: pin.lat, lng: pin.lng });
      setProjectForm({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
      setPin({});
      setShowProjectModal(false);
    } catch (e) {
      setProjectError(e instanceof Error ? e.message : "The project could not be created.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Active Orders" value={active} icon={<FileText size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Active Projects" value={myProjects.filter(p => p.status === "Active").length} icon={<Folder size={20} className="text-amber-600" />} bg="bg-amber-50" />
        <KPICard label="Suppliers Used" value={suppliersUsed} icon={<Building2 size={20} className="text-purple-600" />} bg="bg-purple-50" />
        <KPICard label="Total Procurement" value={fmt(totalSpent)} icon={<TrendingUp size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900">Active Projects</h3>
            <button onClick={() => setShowProjectModal(true)} className="text-xs text-[#2C3E50] font-bold hover:underline flex items-center gap-1"><FolderPlus size={13} />New Project</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {myProjects.map(p => {
              const pct = p.budget > 0 ? Math.round((p.spent / p.budget) * 100) : 0;
              const due = completionLabel(p);
              const progress = milestoneProgress(p);
              const warnings = (p.milestones ?? []).map(m => milestoneWarning(m, myOrders)).filter((w): w is string => !!w);
              return (
                <div key={p.id} data-testid="project-card" className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#2C3E50]/10 flex items-center justify-center flex-shrink-0"><Folder size={17} className="text-[#2C3E50]" /></div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pStatus[p.status]}`}>{p.status}</span>
                  </div>
                  <h4 className="font-bold text-gray-900 text-sm leading-snug mb-1">{p.name}</h4>
                  <div className="flex items-center gap-1 text-xs text-gray-400 mb-3"><MapPin size={11} />{p.location}</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs"><span className="text-gray-500">Budget utilised</span><span className="font-bold text-gray-700">{p.budget > 0 ? `${pct}%` : "No budget set"}</span></div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${pct > 80 ? "bg-red-500" : pct > 60 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400"><span>{fmt(p.spent)} spent</span><span>{fmt(p.budget)} budget</span></div>
                  </div>
                  {progress.total > 0 && (
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between text-xs"><span className="text-gray-500">Milestones</span><span className="font-bold text-gray-700">{progress.done} of {progress.total}</span></div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full rounded-full bg-[#2C3E50]" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
                    </div>
                  )}
                  {warnings.map(w => <p key={w} className="mt-2 text-xs font-semibold text-amber-700 flex items-start gap-1"><AlertTriangle size={12} className="mt-0.5 flex-shrink-0" />{w}</p>)}
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-xs text-gray-400">{p.ordersCount} order{p.ordersCount === 1 ? "" : "s"} placed{due && <span className={due.overdue ? "text-red-600 font-semibold" : ""}> · {due.text}</span>}</p>
                    {timeline && <button onClick={() => setTimelineFor(p.id)} className="text-xs font-bold text-[#2C3E50] hover:underline flex items-center gap-1"><CalendarDays size={12} />Timeline</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <h3 className="font-bold text-gray-900">Live Order Tracking</h3>
          {myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100 shadow-sm">
              <Truck size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">No active shipments</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").map(o => {
                const step = STATUS_STEPS.indexOf(o.status);
                return (
                  <div key={o.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono font-bold text-gray-500">#{o.id}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-gray-700 font-medium mb-3 truncate">{o.items[0]?.name}{o.items.length > 1 ? ` +${o.items.length - 1} more` : ""}</p>
                    <div className="flex items-center gap-0">
                      {STATUS_STEPS.map((s, i) => (
                        <div key={s} className="flex items-center flex-1">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${i <= step ? "bg-[#2C3E50] border-[#2C3E50]" : "bg-white border-gray-200"}`}>
                            {i <= step && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          {i < STATUS_STEPS.length - 1 && <div className={`flex-1 h-0.5 ${i < step ? "bg-[#2C3E50]" : "bg-gray-200"}`} />}
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between mt-1.5">
                      {STATUS_STEPS.map((s, i) => <span key={s} className={`text-[9px] font-medium ${i === step ? "text-[#2C3E50]" : "text-gray-300"}`}>{s}</span>)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button onClick={() => setPage("c-catalog")} className="w-full py-3 bg-[#F1C40F] hover:bg-[#d4ab0d] text-[#1a252f] font-bold rounded-xl flex items-center justify-center gap-2 text-sm shadow-sm">
            <Package size={16} />Browse Material Catalog
          </button>
        </div>
      </div>
      {timeline && timelineFor && (() => {
        const p = myProjects.find(x => x.id === timelineFor);
        return p ? <ProjectTimeline project={p} orders={myOrders} actions={timeline(p.id)} onClose={() => setTimelineFor(null)} /> : null;
      })()}
      {showProjectModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div><h3 className="font-bold text-gray-900">Create Project Folder</h3><p className="text-xs text-gray-500 mt-0.5">Track procurement spend for a construction site.</p></div>
              <button onClick={() => setShowProjectModal(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-semibold text-gray-700 mb-1">Project name</label>
                <Input value={projectForm.name} onChange={e => setProjectForm(form => ({ ...form, name: e.target.value }))} placeholder="e.g. Likas Commercial Centre" /></div>
              <div><label className="block text-sm font-semibold text-gray-700 mb-1">Site location</label>
                <Input value={projectForm.location} onChange={e => setProjectForm(form => ({ ...form, location: e.target.value }))} placeholder="Full project site address" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">District</label>
                  <Input value={projectForm.district} onChange={e => setProjectForm(form => ({ ...form, district: e.target.value }))} /></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Budget (RM)</label>
                  <Input type="number" min="1" value={projectForm.budget} onChange={e => setProjectForm(form => ({ ...form, budget: e.target.value }))} placeholder="500000" /></div>
              </div>
              <div><p className="block text-sm font-semibold text-gray-700 mb-1">Site on the map (for supplier distances)</p>
                <LocationPicker value={pin} onChange={p => { setPin({ lat: p.lat, lng: p.lng }); if (p.address && !projectForm.location) setProjectForm(f => ({ ...f, location: p.address! })); }} /></div>
              {projectError && <p className="text-sm text-red-600">{projectError}</p>}
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <Button variant="outline" className="flex-1" onClick={() => setShowProjectModal(false)}>Cancel</Button>
              <Button className="flex-1" onClick={createProject} disabled={saving || !projectForm.name.trim() || !projectForm.location.trim() || !(Number(projectForm.budget) > 0)}>{saving ? "Creating..." : "Create Project"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
