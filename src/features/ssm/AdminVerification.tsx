import { useState } from "react";
import { FileText, X, CheckCircle, Eye, Shield, XCircle } from "lucide-react";
import type { User } from "@/types/domain";
import { SSMBadge } from "@/components/badges";
import { KPICard } from "@/components/KPICard";

export function AdminVerification({ users, setUsers }: { users: User[]; setUsers: (u: User[]) => void }) {
  const [reviewUser, setReviewUser] = useState<User | null>(null);
  const allSuppliers = users.filter(u => u.role === "supplier");
  function approve(id: string) { setUsers(users.map(u => u.id === id ? { ...u, ssmStatus: "Verified" } : u)); setReviewUser(null); }
  function reject(id: string) { setUsers(users.map(u => u.id === id ? { ...u, ssmStatus: "Rejected" } : u)); setReviewUser(null); }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <KPICard label="Pending Review" value={users.filter(u => u.ssmStatus === "Pending").length} icon={<Shield size={20} className="text-amber-600" />} bg="bg-amber-50" />
        <KPICard label="Verified" value={users.filter(u => u.ssmStatus === "Verified").length} icon={<CheckCircle size={20} className="text-green-600" />} bg="bg-green-50" />
        <KPICard label="Rejected" value={users.filter(u => u.ssmStatus === "Rejected").length} icon={<XCircle size={20} className="text-red-600" />} bg="bg-red-50" />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Supplier Verification Queue</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["Supplier", "Company", "SSM Reg No.", "Submitted", "Status", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {allSuppliers.map(u => (
                <tr key={u.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5 font-semibold text-gray-900">{u.name}</td>
                  <td className="px-5 py-3.5 text-gray-600 text-xs">{u.company}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-gray-600">{u.ssmRegNo || "—"}</td>
                  <td className="px-5 py-3.5 text-xs text-gray-400">{u.ssmUploadDate || "—"}</td>
                  <td className="px-5 py-3.5"><SSMBadge status={u.ssmStatus} /></td>
                  <td className="px-5 py-3.5">
                    {u.ssmStatus === "Pending" && (
                      <button onClick={() => setReviewUser(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#2C3E50] text-white rounded-xl hover:bg-[#243342] transition-colors">
                        <Eye size={13} />Review Document
                      </button>
                    )}
                    {u.ssmStatus === "Not Submitted" && <span className="text-xs text-gray-400">Awaiting upload</span>}
                    {(u.ssmStatus === "Verified" || u.ssmStatus === "Rejected") && <span className="text-xs text-gray-400 italic">Processed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {reviewUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div className="flex items-center gap-2"><Shield size={18} className="text-[#2C3E50]" /><h3 className="font-bold text-gray-900">Review SSM Document</h3></div>
              <button onClick={() => setReviewUser(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Company</p><p className="font-semibold text-gray-900">{reviewUser.company}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Contact Person</p><p className="font-semibold text-gray-900">{reviewUser.name}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">SSM Reg No.</p><p className="font-mono font-semibold text-gray-900">{reviewUser.ssmRegNo}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Submitted</p><p className="font-semibold text-gray-900">{reviewUser.ssmUploadDate}</p></div>
              </div>
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center bg-gray-50">
                <FileText size={36} className="mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-bold text-gray-600">SSM_Certificate_{reviewUser.ssmRegNo}.pdf</p>
                <p className="text-xs text-gray-400 mt-1">Uploaded · 2.4 MB</p>
                <div className="mt-4 bg-white border border-gray-200 rounded-xl p-4 text-left space-y-1.5 text-xs text-gray-600">
                  <p><span className="font-bold">Business Name:</span> {reviewUser.company}</p>
                  <p><span className="font-bold">Reg Number:</span> {reviewUser.ssmRegNo}</p>
                  <p><span className="font-bold">Type:</span> Sdn Bhd / Enterprise</p>
                  <p><span className="font-bold">Status:</span> <span className="text-green-600 font-bold">Active</span></p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => reject(reviewUser.id)} className="flex-1 py-2.5 border-2 border-red-200 text-red-600 font-bold rounded-xl hover:bg-red-50 text-sm flex items-center justify-center gap-2">
                  <XCircle size={16} />Reject
                </button>
                <button onClick={() => approve(reviewUser.id)} className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2">
                  <CheckCircle size={16} />Approve and Verify
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
