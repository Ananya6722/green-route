function KpiCard({
  title,
  value,
  unit,
  icon: Icon,
  badge,
  subMetrics = [],
  helperText,
  accentColorClass = 'bg-gr-bg text-gr-header',
}) {
  const displayValue = value ?? '—';

  return (
    <article className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accentColorClass}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            )}
            <div>
              <h2 className="text-sm font-semibold text-gr-header leading-tight">
                {title}
              </h2>
              {badge && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-gr-kept/15 text-gr-kept">
                  {badge}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight text-slate-900">
            {displayValue}
          </span>
          {unit && (
            <span className="text-xs font-semibold text-gr-secondary uppercase">
              {unit}
            </span>
          )}
        </div>

        {subMetrics.length > 0 && (
          <dl className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
            {subMetrics.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between text-xs"
              >
                <dt className="text-slate-500">{item.label}</dt>
                <dd className={`font-semibold ${item.valueClass || 'text-slate-700'}`}>
                  {item.value ?? '—'}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {helperText && (
        <p className="mt-3 pt-2.5 border-t border-dashed border-slate-200 text-[11px] text-slate-400">
          {helperText}
        </p>
      )}
    </article>
  );
}

export default KpiCard;
