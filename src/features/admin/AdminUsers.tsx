import { useEffect, useState, useMemo } from "react";
import { Search, UserCheck, UserX } from "lucide-react";
import type { Role, User } from "@/types/domain";
import { SSMBadge } from "@/components/badges";

// User Management page (admin). Searchable list of every supplier, contractor and admin, filterable by role.
export function AdminUsers({ users, setUsers, initialSearch = "" }: { users: User[]; setUsers: (u: User[]) => void; initialSearch?: string }) {
  const [search, setSearch] = useState(initialSearch);
  useEffect(() => setSearch(initialSearch), [initialSearch]);
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  // The users shown: matching the search box (name, email or company) and the chosen role.
  const filtered = useMemo(() => users.filter(u => {
    const ms = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()) || u.company.toLowerCase().includes(search.toLowerCase());
    return ms && (roleFilter === "all" || u.role === roleFilter);
  }), [users, search, roleFilter]);
  // "Suspend" / "Activate" button: switches the user's account between Active and Suspended.
  function toggle(id: string) { setUsers(users.map(u => u.id === id ? { ...u, status: u.status === "Active" ? "Suspended" : "Active" } : u)); }
  // Colour of the role badge (blue supplier, orange contractor, purple admin).
  const rolePill = (r: Role) => ({ supplier: "bg-blue-100 text-blue-700", contractor: "bg-orange-100 text-orange-700", admin: "bg-purple-100 text-purple-700" }[r]);
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users..." className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none w-52" /></div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value as any)} className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none capitalize">
            <option value="all">All Roles</option>
            <option value="supplier">Supplier</option>
            <option value="contractor">Contractor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />{users.filter(u => u.status === "Active").length} Active</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />{users.filter(u => u.status === "Suspended").length} Suspended</span>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["User", "Company", "Role", "SSM Status", "Email", "Account", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(u => (
                <tr key={u.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#2C3E50] flex items-center justify-center text-white text-xs font-extrabold flex-shrink-0">{u.name.charAt(0)}</div>
                      <span className="font-semibold text-gray-900">{u.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 text-xs">{u.company}</td>
                  <td className="px-5 py-3.5"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold capitalize ${rolePill(u.role)}`}>{u.role}</span></td>
                  <td className="px-5 py-3.5">{u.role === "supplier" ? <SSMBadge status={u.ssmStatus} /> : <span className="text-xs text-gray-300">N/A</span>}</td>
                  <td className="px-5 py-3.5 text-gray-500 text-xs">{u.email}</td>
                  <td className="px-5 py-3.5"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${u.status === "Active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{u.status}</span></td>
                  <td className="px-5 py-3.5">
                    {u.role !== "admin" && (
                      <button onClick={() => toggle(u.id)} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${u.status === "Active" ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-green-50 text-green-600 hover:bg-green-100"}`}>
                        {u.status === "Active" ? <><UserX size={12} />Suspend</> : <><UserCheck size={12} />Activate</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
