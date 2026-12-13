import ReactAmwalPay, {
  Environment,
  Currency,
  TransactionType,
  type AmwalPayResponse,
  type AmwalPayConfig,
  type AmwalPayNativeConfig,
} from './NativeReactAmwalPay';
import AmwalPaySDK from './AmwalPaySDK';
import { UuidUtil } from './utils/UuidUtil';
import {
  getAmwalPayResult,
  isAmwalPayCancelled,
  type AmwalPayResult,
} from './response';
import {
  NativeEventEmitter,
  Platform,
  type EventSubscription,
} from 'react-native';

// Create an event emitter for the native module
const eventEmitter = new NativeEventEmitter(ReactAmwalPay as any);

export function initiate(config: AmwalPayConfig): void {
  // Create default additionValues with merchantIdentifier for iOS if not provided
  const defaultAdditionValues = {
    merchantIdentifier: 'merchant.applepay.amwalpay',
  };

  const finalAdditionValues: { [key: string]: string } = {
    ...defaultAdditionValues,
    ...config.additionValues,
  };

  // Samsung Pay is Android-only: on iOS drop the Samsung provider so the
  // digital wallet flow falls back to Apple Pay.
  if (
    Platform.OS === 'ios' &&
    finalAdditionValues.walletFullCycleProvider === 'samsung_pay'
  ) {
    delete finalAdditionValues.walletFullCycleProvider;
  }

  const nativeConfig: AmwalPayNativeConfig = {
    environment: config.environment,
    secureHash: config.secureHash,
    currency: config.currency,
    amount: config.amount,
    merchantId: config.merchantId,
    terminalId: config.terminalId,
    locale: config.locale,
    customerId: config.customerId,
    transactionType: config.transactionType,
    sessionToken: config.sessionToken,
    transactionId: config.transactionId ?? UuidUtil.generateTransactionId(),
    additionValues: finalAdditionValues,
    merchantReference: config.merchantReference,
    splitProfileId: config.splitProfileId?.trim() || undefined,
  };

  // Call the native module
  ReactAmwalPay.initiate(nativeConfig);
}

export function onResponse(
  callback: (response: AmwalPayResponse) => void
): EventSubscription {
  return eventEmitter.addListener('onResponse', callback);
}
export function onCustomerId(
  callback: (customerId: string) => void
): EventSubscription {
  return eventEmitter.addListener('onCustomerId', callback);
}

export {
  Environment,
  Currency,
  TransactionType,
  type AmwalPayResponse,
  type AmwalPayConfig,
  AmwalPaySDK,
  UuidUtil,
  getAmwalPayResult,
  isAmwalPayCancelled,
  type AmwalPayResult,
};
