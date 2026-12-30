import { apiFetch } from './http'

export type CheckoutPlanId = 'PLUS' | 'PRO' | 'PREMIUM'

export type CheckoutResponse = {
  order_id: string
  checkout_url: string
  expires_at: string
  plan_id: CheckoutPlanId
}

export type OrderStatusResponse = {
  order_id: string
  status: string
  plan_id: string | null
  amount_inr: number
  paid_at: string | null
}

export async function createCheckout(accessToken: string, planId: CheckoutPlanId) {
  return apiFetch<CheckoutResponse>('/api/billing/checkout', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ plan_id: planId }),
  })
}

export async function fetchOrderStatus(accessToken: string, orderId: string) {
  return apiFetch<OrderStatusResponse>(`/api/billing/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    accessToken,
  })
}

export type SubscriptionCancelResponse = {
  plan_id: string
  access_ends_at: string | null
  cancel_at_period_end: boolean
  canceled_at: string | null
}

export async function cancelSubscription(accessToken: string) {
  return apiFetch<SubscriptionCancelResponse>('/api/billing/subscription/cancel', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({}),
  })
}

export async function reactivateSubscriptionRenewal(accessToken: string) {
  return apiFetch<SubscriptionCancelResponse>('/api/billing/subscription/reactivate', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({}),
  })
}