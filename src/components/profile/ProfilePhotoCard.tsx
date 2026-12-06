import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Trash2 } from "lucide-react";
import type { User } from "@/types/domain";
import { Avatar } from "./Avatar";
import { useAppState } from "@/app/state/AppState";
import { removeAvatar, uploadAvatar } from "@/lib/api/users";

// V2 Stage 5 (evaluation feedback): "Profile photo" card at the top of every Profile page.
export function ProfilePhotoCard({ user, onUpload, onRemove }: {
  user: User; onUpload(file: File): Promise<void>; onRemove(): Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Runs an upload or removal, showing a toast on success and the reason on failure.
  async function run(job: () => Promise<void>, done: string) {
    setBusy(true); setError("");
    try { await job(); toast.success(done); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Try again."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex items-center gap-5">
      <Avatar user={user} size={72} />
      <div className="min-w-0">
        <h3 className="font-bold text-gray-900">Profile photo</h3>
        <p className="text-xs text-gray-500 mt-0.5">JPG, PNG or WebP, up to 2 MB. It shows at the top right and in the sidebar.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#2C3E50] hover:bg-[#243342] text-white disabled:opacity-60">
            <Camera size={14} />{busy ? "Saving..." : user.avatarUrl ? "Change photo" : "Upload photo"}
          </button>
          {user.avatarUrl && (
            <button type="button" disabled={busy} onClick={() => run(onRemove, "Photo removed")}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-60">
              <Trash2 size={14} />Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Profile photo file" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) run(() => onUpload(f), "Photo updated"); }} />
        {error && <p role="alert" className="text-xs text-red-600 mt-2">{error}</p>}
      </div>
    </div>
  );
}

// The photo card wired to the signed-in user; used by the contractor, supplier and admin Profile pages.
export function MyProfilePhoto() {
  const { currentUser, refreshUsers } = useAppState();
  if (!currentUser) return null;
  const me = currentUser;
  return (
    <div className="max-w-2xl mb-5">
      <ProfilePhotoCard user={me}
        onUpload={async f => { await uploadAvatar(me.id, f, me.avatarPath); await refreshUsers(); }}
        onRemove={async () => { await removeAvatar(me.id, me.avatarPath); await refreshUsers(); }} />
    </div>
  );
}
