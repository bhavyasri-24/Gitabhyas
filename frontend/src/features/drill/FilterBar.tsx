import type { FilterSummaryPill } from '../../lib/practiceFilters'
import { FilterIcon } from './FilterIcon'

type Props = {
  pills: FilterSummaryPill[]
  onOpenFilters: () => void
}

export function FilterBar({ pills, onOpenFilters }: Props) {
  return (
    <div className="filter-bar" aria-label="Practice filters">
      <div className="filter-detail-pills" aria-label="Current filters">
        {pills.map((p) => (
          <button
            key={p.id}
            type="button"
            className="filter-detail-pill"
            onClick={onOpenFilters}
          >
            {p.label}
          </button>
        ))}
      </div>
      <button type="button" className="filter-pill-btn" onClick={onOpenFilters}>
        <FilterIcon size={14} />
        <span>Filters</span>
      </button>
    </div>
  )
}