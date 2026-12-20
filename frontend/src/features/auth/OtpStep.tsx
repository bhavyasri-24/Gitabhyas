import type { OtpPurpose } from '../../api/auth'
import { isMsg91OtpEnabled } from './msg91/config'
import { LocalOtpStep } from './LocalOtpStep'
import { Msg91OtpStep } from './Msg91OtpStep'

type Props = {
  phone: string
  purpose: OtpPurpose
  onVerified: (setupToken: string) => void
}

/** Production: MSG91 widget. Local dev: same UI via `/auth/send-otp` + Redis (`SMS_DRY_RUN`). */
export function OtpStep(props: Props) {
  if (isMsg91OtpEnabled()) {
    return <Msg91OtpStep {...props} />
  }
  return <LocalOtpStep {...props} />
}