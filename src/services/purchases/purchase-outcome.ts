/*
 * What a purchase or restore came to, from RevenueCat's error codes. Pure, so
 * every case can be tested without the SDK; a test checks the codes against
 * the SDK's own PURCHASES_ERROR_CODE.
 */

/** RevenueCat's PURCHASES_ERROR_CODE values this app reacts to. */
export const ERROR_CODES = {
  cancelled: '1',
  storeProblem: '2',
  notAllowed: '3',
  productNotAvailable: '5',
  alreadyPurchased: '6',
  network: '10',
  alreadyInProgress: '15',
  paymentPending: '20',
  offline: '35',
} as const;

export type PurchaseFailure =
  /** The user closed Google's purchase sheet: not an error. */
  | { kind: 'cancelled' }
  /** Waiting for the payment (cash, bank approval): nothing unlocks until the store confirms it. */
  | { kind: 'pending' }
  /** Already bought on this Google account: restoring will bring it back. */
  | { kind: 'alreadyOwned' }
  /** Another purchase or restore is still running. */
  | { kind: 'busy' }
  | { kind: 'failed'; reason: 'offline' | 'store' | 'unavailable' | 'notAllowed' | 'other'; message: string };

/** Whether trying again with the same plan could work. */
export const canRetry = (failure: PurchaseFailure) =>
  failure.kind === 'failed' && (failure.reason === 'offline' || failure.reason === 'store');

/** What a rejected purchase or restore means. Anything unrecognised is a plain failure, never a success. */
export function failureFromError(error: unknown): PurchaseFailure {
  const { code, message, userCancelled } = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: unknown;
    message?: unknown;
    userCancelled?: unknown;
  };
  const text = typeof message === 'string' && message ? message : 'Something went wrong. Please try again.';
  if (code === ERROR_CODES.cancelled || userCancelled === true) return { kind: 'cancelled' };
  if (code === ERROR_CODES.paymentPending) return { kind: 'pending' };
  if (code === ERROR_CODES.alreadyPurchased) return { kind: 'alreadyOwned' };
  if (code === ERROR_CODES.alreadyInProgress) return { kind: 'busy' };
  if (code === ERROR_CODES.network || code === ERROR_CODES.offline) return { kind: 'failed', reason: 'offline', message: text };
  if (code === ERROR_CODES.storeProblem) return { kind: 'failed', reason: 'store', message: text };
  if (code === ERROR_CODES.productNotAvailable) return { kind: 'failed', reason: 'unavailable', message: text };
  if (code === ERROR_CODES.notAllowed) return { kind: 'failed', reason: 'notAllowed', message: text };
  return { kind: 'failed', reason: 'other', message: text };
}
