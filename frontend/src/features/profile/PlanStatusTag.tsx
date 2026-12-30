import type { PlanTagTone } from './profilePlanStatus'

type Props = {
  tone: PlanTagTone
  name: string
  className?: string
}

export function PlanStatusTag({ tone, name, className }: Props) {
  const extra = className?.trim() ? ` ${className.trim()}` : ''
  return <span className={`plan-status-tag plan-status-tag--${tone}${extra}`}>{name}</span>
}