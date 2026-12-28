import type { PlanTagTone } from './profilePlanStatus'

type Props = {
  tone: PlanTagTone
  name: string
}

export function PlanStatusTag({ tone, name }: Props) {
  return <span className={`plan-status-tag plan-status-tag--${tone}`}>{name}</span>
}