export type Msg91Callback = (data: unknown) => void

export type Msg91WidgetConfig = {
  widgetId: string
  tokenAuth: string
  exposeMethods?: boolean
  captchaRenderId?: string
  identifier?: string
  success?: Msg91Callback
  failure?: Msg91Callback
}

declare global {
  interface Window {
    initSendOTP?: (configuration: Msg91WidgetConfig) => void
    sendOtp?: (
      identifier: string,
      success?: Msg91Callback,
      failure?: Msg91Callback,
    ) => void
    verifyOtp?: (
      otp: string | number,
      success?: Msg91Callback,
      failure?: Msg91Callback,
    ) => void
    retryOtp?: (
      channel: string | null,
      success?: Msg91Callback,
      failure?: Msg91Callback,
    ) => void
    getWidgetData?: () => unknown
    isCaptchaVerified?: () => boolean
  }
}

export {}