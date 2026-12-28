import type { ReactNode } from 'react'

type Props = {
  label: string
  value: ReactNode
  trailing?: ReactNode
}

export function ProfileMetaRow({ label, value, trailing }: Props) {
  return (
    <div className="profile-meta-row">
      <span className="profile-meta-label">{label}</span>
      <span className="profile-meta-sep" aria-hidden>
        :
      </span>
      <span className="profile-meta-value">{value}</span>
      {trailing ? <span className="profile-meta-trailing">{trailing}</span> : null}
    </div>
  )
}