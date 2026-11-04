

// Summary card with an icon, label and big number (e.g. "Total Spent RM 12,500"), used on dashboards.
export function KPICard({ label, value, icon, bg, sub, trend, testId }: { label: string; value: string | number; icon: React.ReactNode; bg: string; sub?: string; trend?: string; testId?: string }) {
  return (
    <div data-testid={testId} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1 whitespace-nowrap">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
          {trend && <p className="text-xs text-green-600 font-medium mt-1">↑ {trend}</p>}
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${bg} flex-shrink-0`}>{icon}</div>
      </div>
    </div>
  );
}
