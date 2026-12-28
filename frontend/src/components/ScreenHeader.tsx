import { navigate } from '../lib/navigate'
import { AppBarBrand } from './AppBarBrand'
import { BackChevron } from './BackChevron'
import '../features/drill/Drill.css'

type Props = {
  /** Page title (Plans, Payment, …). Omit when `brand` is set. */
  title?: string
  /** Show Gitabhyas wordmark instead of a page title. */
  brand?: boolean
  backHref?: string
  backLabel?: string
}

const APP_BACK_HREF = '/practice'

export function ScreenHeader({
  title,
  brand = false,
  backHref = APP_BACK_HREF,
  backLabel = 'Back to practice',
}: Props) {
  return (
    <header className="app-bar app-bar--nav">
      <a
        href={backHref}
        className="app-bar-back"
        aria-label={backLabel}
        onClick={(ev) => {
          if (!backHref.startsWith('/') || backHref.startsWith('//')) return
          ev.preventDefault()
          navigate(backHref)
        }}
      >
        <BackChevron />
      </a>
      {brand ? <AppBarBrand /> : <span className="app-bar-title">{title}</span>}
      <span className="app-bar-nav-spacer" aria-hidden />
    </header>
  )
}