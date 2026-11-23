import { useState } from "react";
import { AlertTriangle, CheckCircle, Upload, Shield, XCircle } from "lucide-react";
import type { SSMStatus, User } from "@/types/domain";
import { SSMBadge } from "@/components/badges";

// SSM Verification page (supplier). Shows the current status and lets the supplier submit their SSM
// registration number and certificate for the admin to check.
export function SupplierSSM({ user, onSubmit }: { user: User; onSubmit: (regNo: string, file: File) => Promise<void> }) {
  const [uploading, setUploading] = useState(false);
  const [regNo, setRegNo] = useState(user.ssmRegNo || "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const liveUser = user;
  // "Submit for verification" button: needs the registration number and a file; shows an error if upload fails.
  async function handleUpload() {
    if (!regNo.trim() || !file) return;
    setUploading(true); setError("");
    try {
      await onSubmit(regNo.trim(), file);
      setFile(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }
  const currentStatus = liveUser.ssmStatus || "Not Submitted";
  const steps = [
    { label: "Submit Documents", desc: "Upload your SSM business registration" },
    { label: "Under Review", desc: "Platform admin reviews your documents" },
    { label: "Verified Supplier", desc: "Your business is fully verified" },
  ];
  const stepIdx = currentStatus === "Verified" ? 2 : currentStatus === "Pending" ? 1 : 0;
  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#2C3E50]/10 flex items-center justify-center"><Shield size={22} className="text-[#2C3E50]" /></div>
          <div>
            <h2 className="font-bold text-gray-900">SSM Business Verification</h2>
            <p className="text-sm text-gray-500 mt-0.5">Optional. You can trade without it; once checked, contractors see a Verified badge next to your name.</p>
          </div>
          <div className="ml-auto"><SSMBadge status={currentStatus as SSMStatus} /></div>
        </div>
        {currentStatus !== "Rejected" && (
          <div className="flex items-start mb-6">
            {steps.map((step, i) => {
              const done = i < stepIdx;
              const active = i === stepIdx;
              return (
                <div key={step.label} className="flex-1 flex flex-col items-center relative">
                  {i < steps.length - 1 && <div className={`absolute left-1/2 top-4 w-full h-0.5 ${done ? "bg-green-400" : "bg-gray-200"}`} />}
                  <div className={`relative z-10 w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${done ? "bg-green-500 border-green-500 text-white" : active ? "bg-[#F1C40F] border-[#F1C40F] text-[#1a252f]" : "bg-white border-gray-200 text-gray-400"}`}>
                    {done ? <CheckCircle size={14} /> : i + 1}
                  </div>
                  <p className={`text-xs font-bold mt-2 text-center ${active ? "text-[#2C3E50]" : done ? "text-green-600" : "text-gray-400"}`}>{step.label}</p>
                </div>
              );
            })}
          </div>
        )}
        {currentStatus === "Rejected" && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 flex items-start gap-3">
            <XCircle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div><p className="text-sm font-bold text-red-800">Document Rejected</p><p className="text-xs text-red-600 mt-1">{liveUser.ssmRejectReason ? `Reason: ${liveUser.ssmRejectReason}. ` : ""}Please re-upload a clear, valid copy of your SSM certificate.</p></div>
          </div>
        )}
        {currentStatus === "Verified" && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-5 flex items-start gap-3">
            <CheckCircle size={18} className="text-green-600 flex-shrink-0 mt-0.5" />
            <div><p className="text-sm font-bold text-green-800">Business Verified</p><p className="text-xs text-green-600 mt-1">A Verified badge is shown on your products to contractors.</p></div>
          </div>
        )}
        {(currentStatus === "Not Submitted" || currentStatus === "Rejected") && (
          <div className="space-y-4">
            <div><label htmlFor="ssm-number" className="block text-sm font-semibold text-gray-700 mb-1.5">SSM Registration Number</label>
              <input id="ssm-number" value={regNo} onChange={e => setRegNo(e.target.value)} placeholder="e.g. 202301012345"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
            <label className="block border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-yellow-400/60 transition-colors cursor-pointer bg-gray-50">
              <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" aria-label="SSM certificate file"
                onChange={e => { setFile(e.target.files?.[0] ?? null); setError(""); }} />
              <Upload size={28} className="mx-auto mb-3 text-gray-300" />
              <p className="text-sm font-semibold text-gray-600">{file ? file.name : "Click to upload SSM Certificate"}</p>
              <p className="text-xs text-gray-400 mt-1">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · click to change` : "PDF, JPG or PNG · Max 5MB"}</p>
            </label>
            {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
            <button onClick={handleUpload} disabled={uploading || !regNo.trim() || !file}
              className="w-full py-3 bg-[#2C3E50] hover:bg-[#243342] text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50">
              {uploading ? "Uploading..." : <><Upload size={16} />Submit for Verification</>}
            </button>
          </div>
        )}
        {currentStatus === "Pending" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-sm font-bold text-amber-800">Under Review</p>
            <p className="text-xs text-amber-700 mt-1">Submitted {liveUser.ssmUploadDate || ""} · SSM No: {regNo}</p>
            <p className="text-xs text-amber-600 mt-1">Typically reviewed within 1-2 business days.</p>
          </div>
        )}
      </div>
    </div>
  );
}
