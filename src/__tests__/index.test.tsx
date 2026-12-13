import { getAmwalPayResult, isAmwalPayCancelled } from '../response';

describe('getAmwalPayResult', () => {
  it('returns the iOS close payload unchanged', () => {
    const ios = { status: 'cancelled', reason: 'closed' };
    expect(getAmwalPayResult(ios, 'ios')).toEqual(ios);
    expect(isAmwalPayCancelled(ios, 'ios')).toBe(true);
  });

  it('unwraps the Android close payload', () => {
    const android = { data: { status: 'cancelled', reason: 'closed' } };
    expect(getAmwalPayResult(android, 'android')).toEqual({
      status: 'cancelled',
      reason: 'closed',
    });
    expect(isAmwalPayCancelled(android, 'android')).toBe(true);
  });

  it('maps the pre-0.1.20 Android close event to the closed payload', () => {
    expect(getAmwalPayResult({ data: 'null' }, 'android')).toEqual({
      status: 'cancelled',
      reason: 'closed',
    });
    expect(isAmwalPayCancelled({ data: 'null' }, 'android')).toBe(true);
  });

  it('treats the Apple Pay sheet cancel as cancelled', () => {
    expect(
      isAmwalPayCancelled({ status: 'cancelled', reason: 'user_action' }, 'ios')
    ).toBe(true);
  });

  it('passes a transaction result through on both platforms', () => {
    const result = { success: true, message: 'Approved', data: { id: 'x' } };
    expect(getAmwalPayResult(result, 'ios')).toEqual(result);
    expect(getAmwalPayResult({ data: result }, 'android')).toEqual(result);
    expect(isAmwalPayCancelled(result, 'ios')).toBe(false);
    expect(isAmwalPayCancelled({ data: result }, 'android')).toBe(false);
  });

  it('keeps a non-JSON Android string as raw', () => {
    expect(getAmwalPayResult({ data: 'oops' }, 'android')).toEqual({
      status: 'unknown',
      raw: 'oops',
    });
  });
});
