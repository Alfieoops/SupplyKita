import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Clock, MapPin, Save } from "lucide-react";
import type { User } from "@/types/domain";
import type { SupplierProfilePatch } from "@/lib/api/users";
import { openStatus, type WeeklyHours } from "@/lib/hours";
import { SSMBadge } from "@/components/badges";
import { LocationPicker } from "./LocationPicker";
import { HoursEditor, hoursError } from "./HoursEditor";
import { PasswordSection } from "./PasswordSection";

export const SABAH_DISTRICTS = [
  "Kota Kinabalu", "Penampang", "Putatan", "Papar", "Tuaran", "Kota Belud", "Kudat", "Ranau", "Keningau",
  "Beaufort", "Sandakan", "Lahad Datu", "Tawau", "Semporna", "Kunak", "Labuan",
];

const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]";

// Save button that turns green and says "Saved!" for a moment after saving.
function SaveButton({ saved, busy, onClick, label }: { saved: boolean; busy: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} disabled={busy} className={`mt-5 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-60 ${saved ? "bg-green-500 text-white" : "bg-[#2C3E50] hover:bg-[#243342] text-white"}`}>
      {saved ? <><CheckCircle size={15} />Saved!</> : <><Save size={15} />{busy ? "Saving..." : label}</>}
    </button>
  );
}

// Red error line under a section.
function ErrorLine({ text }: { text: string }) {
  return <div className="mt-3 flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{text}</div>;
}

// Runs a save, flashing "Saved!" for two seconds or showing the error.
function useSaver() {
  const [state, setState] = useState<{ busy: boolean; saved: boolean; error: string }>({ busy: false, saved: false, error: "" });
  // Runs one section's save and records whether it worked.
  async function run(save: () => Promise<void>) {
    setState({ busy: true, saved: false, error: "" });
    try {
      await save();
      setState({ busy: false, saved: true, error: "" });
      setTimeout(() => setState(s => ({ ...s, saved: false })), 2000);
    } catch (e) {
      setState({ busy: false, saved: false, error: e instanceof Error ? e.message : "Saving failed." });
    }
  }
  return { ...state, run };
}

// Supplier profile page: business details and delivery fee, shop location on the map, opening hours,
// and password change. Each section saves on its own.
export function SupplierProfile({ user, onSave, hours, onSaveHours, onChangePassword }: {
  user: User;
  onSave: (patch: SupplierProfilePatch) => Promise<void>;
  hours: WeeklyHours | null;
  onSaveHours: (hours: WeeklyHours) => Promise<void>;
  onChangePassword: (current: string, next: string) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: user.name, company: user.company, phone: user.phone || "", address: user.address || "",
    category: user.category || "", district: user.district || "", flatDeliveryFee: String(user.flatDeliveryFee ?? 0),
  });
  const [location, setLocation] = useState({ lat: user.lat, lng: user.lng });
  const [week, setWeek] = useState<WeeklyHours | null>(hours);
  // Take the hours only once they first arrive; a later (duplicate) load must not wipe the supplier's edits.
  useEffect(() => { if (hours) setWeek(w => w ?? hours); }, [hours]);
  const details = useSaver();
  const place = useSaver();
  const timetable = useSaver();
  // Updates one field of the business details form as the supplier types.
  const upd = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // "Save details" button: the delivery fee must be zero or more.
  function saveDetails() {
    const fee = Number(form.flatDeliveryFee);
    if (!Number.isFinite(fee) || fee < 0) { details.run(async () => { throw new Error("Delivery fee must be zero or more."); }); return; }
    details.run(() => onSave({
      name: form.name, company: form.company, phone: form.phone, address: form.address,
      category: form.category, district: form.district || undefined, flatDeliveryFee: fee,
    }));
  }
  // "Save hours" button: checks every open day closes after it opens, then saves the timetable.
  function saveHours() {
    if (!week) return;
    const problem = hoursError(week);
    timetable.run(async () => { if (problem) throw new Error(problem); await onSaveHours(week); });
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-[#2C3E50] flex items-center justify-center text-white text-2xl font-extrabold">{user.name.charAt(0)}</div>
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">{form.company}</h2>
            <p className="text-sm text-gray-500">Supplier Account</p>
            <div className="mt-1"><SSMBadge status={user.ssmStatus} /></div>
          </div>
        </div>
        <p className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2 mb-4">Only your company name is needed. Everything else is optional, and only contractors in your network can see it.</p>
        <div className="space-y-4">
          {[["name", "Full Name"], ["company", "Company Name"], ["phone", "Phone Number"], ["category", "Business Category"]].map(([k, lbl]) => (
            <div key={k}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">{lbl}</label>
              <input value={(form as Record<string, string>)[k]} onChange={e => upd(k, e.target.value)} className={inputClass} />
            </div>
          ))}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Email Address</label>
            <input value={user.email} readOnly className={`${inputClass} text-gray-500 cursor-not-allowed`} />
            <p className="text-xs text-gray-400 mt-1">Your sign-in email. Contact support to change it.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">District</label>
              <select value={form.district} onChange={e => upd("district", e.target.value)} className={inputClass}>
                <option value="">Select district</option>
                {SABAH_DISTRICTS.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Flat Delivery Fee (RM)</label>
              <input type="number" min="0" step="0.01" value={form.flatDeliveryFee} onChange={e => upd("flatDeliveryFee", e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Address</label>
            <textarea value={form.address} onChange={e => upd("address", e.target.value)} rows={2} className={`${inputClass} resize-none`} />
          </div>
        </div>
        {details.error && <ErrorLine text={details.error} />}
        <SaveButton saved={details.saved} busy={details.busy} onClick={saveDetails} label="Save Changes" />
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><MapPin size={16} className="text-[#2C3E50]" />Location <span className="text-xs font-normal text-gray-400">(optional: used to show contractors how far you are)</span></h3>
        <LocationPicker value={location} onChange={p => {
          setLocation({ lat: p.lat, lng: p.lng });
          if (p.address && !form.address) upd("address", p.address);
        }} />
        {place.error && <ErrorLine text={place.error} />}
        <SaveButton saved={place.saved} busy={place.busy} label="Save location"
          onClick={() => place.run(() => onSave({ lat: location.lat, lng: location.lng }))} />
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-gray-900 flex items-center gap-2"><Clock size={16} className="text-[#2C3E50]" />Opening Hours</h3>
          {week && <span className="text-xs font-semibold text-gray-500">{openStatus(week, new Date()).label}</span>}
        </div>
        {week ? <HoursEditor hours={week} onChange={setWeek} /> : <p className="text-sm text-gray-400 py-4">Loading hours...</p>}
        {timetable.error && <ErrorLine text={timetable.error} />}
        {timetable.saved && <p className="mt-3 text-sm text-green-600 font-semibold">Hours saved</p>}
        <SaveButton saved={timetable.saved} busy={timetable.busy || !week} onClick={saveHours} label="Save hours" />
      </div>
      <PasswordSection onChangePassword={onChangePassword} />
    </div>
  );
}
