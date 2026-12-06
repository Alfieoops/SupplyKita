import type { User } from "@/types/domain";

// The user's profile photo, or the first letter of their name when there is none.
export function Avatar({ user, size = 32, className = "" }: { user: Pick<User, "name" | "avatarUrl">; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  return user.avatarUrl ? (
    <img src={user.avatarUrl} alt="" style={style} className={`rounded-xl object-cover flex-shrink-0 ${className}`} />
  ) : (
    <span aria-hidden style={style} className={`rounded-xl bg-[#2C3E50] text-white font-extrabold flex items-center justify-center flex-shrink-0 ${className}`}>
      {user.name.charAt(0)}
    </span>
  );
}
