import { Platform } from 'react-native';

/**
 * The payment result the SDK reports, after removing the per-platform wrapper.
 *
 * Common values:
 * - `{ status: 'cancelled', reason: 'closed' }`: the SDK closed without a
 *   payment result. Either the customer closed the sheet, or the SDK could not
 *   start (merchant data / init error, after it showed its own error message).
 * - `{ status: 'cancelled', reason: 'user_action' }`: the customer cancelled
 *   the Apple Pay sheet (iOS).
 * - any other object: the transaction result sent by the SDK.
 * - `{ status: 'unknown', raw: '<text>' }`: the SDK sent a non-JSON string.
 */
export type AmwalPayResult = {
  status?: string;
  reason?: string;
  [key: string]: unknown;
};

const CLOSED: AmwalPayResult = { status: 'cancelled', reason: 'closed' };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Returns the SDK payload from an `onResponse` event on either platform.
 *
 * `onResponse` keeps the shape each platform has always used, so existing
 * integrations keep working:
 * - iOS emits the payload itself: `{ status: 'cancelled', reason: 'closed' }`
 * - Android wraps it in `data`: `{ data: { status: 'cancelled', reason: 'closed' } }`
 *
 * This helper removes that difference. It also maps the pre-0.1.20 Android
 * close event (`{ data: 'null' }`) to the closed payload.
 */
export function getAmwalPayResult(
  response: unknown,
  platform: string = Platform.OS
): AmwalPayResult {
  if (!isPlainObject(response)) {
    return { ...CLOSED };
  }
  if (platform === 'android') {
    const data = response.data;
    if (isPlainObject(data)) {
      return data as AmwalPayResult;
    }
    if (data === undefined || data === null || data === '' || data === 'null') {
      return { ...CLOSED };
    }
    return { status: 'unknown', raw: String(data) };
  }
  return response as AmwalPayResult;
}

/**
 * True when the SDK closed without completing a payment: the customer closed
 * the card sheet or the Apple Pay sheet, or the SDK could not start. Treat it
 * as "not paid"; confirm the final state on your server before fulfilling.
 */
export function isAmwalPayCancelled(
  response: unknown,
  platform: string = Platform.OS
): boolean {
  const status = getAmwalPayResult(response, platform).status;
  return typeof status === 'string' && status.toLowerCase() === 'cancelled';
}
