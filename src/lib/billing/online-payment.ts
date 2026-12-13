import "server-only";

import type { PlanId } from "@/config/pricing";

/**
 * ONLINE PAYMENT (for example CMI): NOT BUILT YET. This is where it plugs in.
 *
 * Today the super admin records each payment by hand (/admin). Both paths end
 * in the same database function, private.apply_payment(), which saves the
 * payment and moves the business's paid-until date in one step. The payments
 * table already accepts method = 'online', a provider name and the provider's
 * transaction id (each transaction id can only be recorded once).
 *
 * To add CMI later:
 *  1. Write src/lib/billing/cmi.ts implementing OnlinePaymentProvider below
 *     (build the signed form CMI expects, check the hash CMI sends back).
 *  2. Return it from getOnlinePaymentProvider() when its settings (store id,
 *     store key) are in the environment.
 *  3. Add the callback route src/app/api/billing/cmi/callback/route.ts: check
 *     the hash, then call a new SQL function (e.g. public.record_online_payment,
 *     protected by a secret like the Phase 4 scheduler) that calls
 *     private.apply_payment(..., p_method => 'online', p_provider => 'cmi',
 *     p_reference => <CMI transaction id>).
 *  4. The "blocked" screen (dashboard/blocked) shows a "Pay online" button
 *     as soon as getOnlinePaymentProvider() returns a provider.
 */

export type CheckoutRequest = {
  merchantId: string;
  plan: PlanId;
  months: number;
  amountMad: number;
  /** Where the customer comes back after paying. */
  returnUrl: string;
};

export interface OnlinePaymentProvider {
  /** Saved in payments.provider, e.g. "cmi". */
  readonly id: string;
  /** Returns the payment page to send the business owner to. */
  startCheckout(request: CheckoutRequest): Promise<{ redirectUrl: string }>;
}

/** No online payment yet: always null. */
export function getOnlinePaymentProvider(): OnlinePaymentProvider | null {
  return null;
}
