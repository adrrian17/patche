import { cn } from "cn";
import { SearchIcon } from "lucide-react";

interface ListFilter<Value extends string> {
  count?: number;
  label: string;
  value: Value;
}

interface AdminListToolbarProps<Value extends string> {
  /** Locks the controls while the list cannot load. */
  disabled?: boolean;
  filterLabel: string;
  filters: readonly ListFilter<Value>[];
  onFilterChange: (value: Value) => void;
  onQueryChange: (query: string) => void;
  query: string;
  searchLabel: string;
  searchPlaceholder: string;
  value: Value;
}

/** Filter pills and a search box above an admin list. */
export function AdminListToolbar<Value extends string>({
  disabled = false,
  filterLabel,
  filters,
  onFilterChange,
  onQueryChange,
  query,
  searchLabel,
  searchPlaceholder,
  value,
}: AdminListToolbarProps<Value>) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 pb-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
      <fieldset
        className="-mx-1 flex min-w-0 [scrollbar-width:none] gap-1.5 overflow-x-auto px-1 py-1 disabled:opacity-50 lg:flex-wrap"
        disabled={disabled}
      >
        <legend className="sr-only">{filterLabel}</legend>
        {filters.map((item) => {
          const isActive = item.value === value;

          return (
            <button
              aria-pressed={isActive}
              className={cn(
                "focus-visible:outline-brand inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                isActive
                  ? "border-brand-ink bg-brand-ink text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              )}
              key={item.value}
              onClick={() => onFilterChange(item.value)}
              type="button"
            >
              {item.label}
              {item.count === undefined ? null : (
                <span
                  className={cn(
                    "tabular-nums",
                    isActive ? "text-white" : "text-slate-500"
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </fieldset>
      <label className="relative block lg:w-72">
        <span className="sr-only">{searchLabel}</span>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500"
        />
        <input
          className="border-field focus-visible:outline-brand h-10 w-full rounded-full border bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
          disabled={disabled}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={searchPlaceholder}
          type="search"
          value={query}
        />
      </label>
    </div>
  );
}
