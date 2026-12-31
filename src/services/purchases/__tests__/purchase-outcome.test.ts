import { PURCHASES_ERROR_CODE } from '@revenuecat/purchases-typescript-internal';

import { canRetry, ERROR_CODES, failureFromError } from '../purchase-outcome';

describe('failureFromError', () => {
  it('uses the SDK’s own codes', () => {
    expect(ERROR_CODES).toEqual({
      cancelled: PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR,
      storeProblem: PURCHASES_ERROR_CODE.STORE_PROBLEM_ERROR,
      notAllowed: PURCHASES_ERROR_CODE.PURCHASE_NOT_ALLOWED_ERROR,
      productNotAvailable: PURCHASES_ERROR_CODE.PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR,
      alreadyPurchased: PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR,
      network: PURCHASES_ERROR_CODE.NETWORK_ERROR,
      alreadyInProgress: PURCHASES_ERROR_CODE.OPERATION_ALREADY_IN_PROGRESS_ERROR,
      paymentPending: PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR,
      offline: PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR,
    });
  });

  it('treats closing Google’s sheet as a cancel, not an error', () => {
    expect(failureFromError({ code: PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR, message: 'x' })).toEqual({ kind: 'cancelled' });
    expect(failureFromError({ code: 'other', userCancelled: true })).toEqual({ kind: 'cancelled' });
  });

  it('tells pending, owned and busy apart', () => {
    expect(failureFromError({ code: PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR })).toEqual({ kind: 'pending' });
    expect(failureFromError({ code: PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR })).toEqual({ kind: 'alreadyOwned' });
    expect(failureFromError({ code: PURCHASES_ERROR_CODE.OPERATION_ALREADY_IN_PROGRESS_ERROR })).toEqual({ kind: 'busy' });
  });

  it('says when trying again could help', () => {
    const offline = failureFromError({ code: PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR, message: 'No connection' });
    expect(offline).toEqual({ kind: 'failed', reason: 'offline', message: 'No connection' });
    expect(canRetry(offline)).toBe(true);
    expect(canRetry(failureFromError({ code: PURCHASES_ERROR_CODE.PURCHASE_NOT_ALLOWED_ERROR }))).toBe(false);
  });

  it('never mistakes something unknown for success', () => {
    for (const error of [null, undefined, 'boom', new Error('boom'), { code: '999' }]) {
      expect(failureFromError(error).kind).toBe('failed');
    }
  });
});
