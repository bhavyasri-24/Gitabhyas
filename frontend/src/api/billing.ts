import { apiFetch } from './http'

export type CheckoutPlanId = 'CHAPTERS' | 'PRO' | 'CONFUSION'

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