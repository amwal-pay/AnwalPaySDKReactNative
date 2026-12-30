import fs from 'node:fs';
import path from 'node:path';
import { NativeEventEmitter } from 'react-native';

jest.mock('../NativeReactAmwalPay', () => ({
  __esModule: true,
  Environment: {
    SIT: 'SIT',
    UAT: 'UAT',
    PROD: 'PROD',
  },
  Currency: {
    OMR: 'OMR',
  },
  TransactionType: {
    NFC: 'NFC',
    CARD_WALLET: 'CARD_WALLET',
    APPLE_PAY: 'APPLE_PAY',
    GOOGLE_PAY: 'GOOGLE_PAY',
  },
  default: {
    initiate: jest.fn(),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

import AmwalPaySDK from '../AmwalPaySDK';
import ReactAmwalPay from '../NativeReactAmwalPay';
import {
  Currency,
  Environment,
  TransactionType,
  type AmwalPayResponse,
} from '../index';
import NetworkClient from '../network/NetworkClient';
import SecureHashUtil from '../utils/SecureHashUtil';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function listFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) {
    return results;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === '__tests__' ||
        entry.name === 'node_modules' ||
        entry.name === 'build' ||
        entry.name === 'Pods'
      ) {
        continue;
      }
      results.push(...listFiles(fullPath, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Strips line comments and block comments while preserving string literals
 * and line counts so comments do not cause false positives in static checks.
 */
function stripComments(source: string): string {
  let out = '';
  let i = 0;
  let quote: string | null = null;
  while (i < source.length) {
    const ch = source[i]!;
    const next = source[i + 1];

    if (quote) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') {
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (
        i < source.length &&
        !(source[i] === '*' && source[i + 1] === '/')
      ) {
        if (source[i] === '\n') {
          out += '\n';
        }
        i += 1;
      }
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

describe('Sensitive logging guard (runtime)', () => {
  const consoleMethods = ['log', 'info', 'debug', 'warn', 'error'] as const;
  let consoleSpies: jest.SpyInstance[] = [];
  let listeners: Record<string, ((payload: any) => void)[]> = {};
  let addListenerSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    listeners = {};
    addListenerSpy = jest
      .spyOn(NativeEventEmitter.prototype, 'addListener')
      .mockImplementation((eventType: string, listener: (arg: any) => void) => {
        listeners[eventType] = listeners[eventType] ?? [];
        listeners[eventType]!.push(listener);
        return {
          remove: jest.fn(() => {
            listeners[eventType] = (listeners[eventType] ?? []).filter(
              (fn) => fn !== listener
            );
          }),
        } as any;
      });
    consoleSpies = consoleMethods.map((method) =>
      jest.spyOn(console, method).mockImplementation(() => {})
    );
  });

  afterEach(() => {
    AmwalPaySDK.getInstance().dispose();
    addListenerSpy.mockRestore();
    consoleSpies.forEach((spy) => spy.mockRestore());
    jest.restoreAllMocks();
  });

  it('initiates payment and forwards callbacks without logging secrets or payloads', async () => {
    const fakeSecureHash = '00112233445566778899AABBCCDDEEFF';
    const fakeSessionToken = 'FAKE_SESSION_TOKEN_DO_NOT_LOG_987654';
    const fakeCustomerId = '11111111-2222-3333-4444-555555555555';
    const fakeResponse: AmwalPayResponse = {
      status: 'SUCCESS',
      message: 'Approved',
      data: { transactionId: 'tx-fake-001', reference: 'REF-FAKE-123' },
    };

    jest
      .spyOn(NetworkClient.getInstance(), 'fetchSessionToken')
      .mockResolvedValue(fakeSessionToken);

    const onResponse = jest.fn();
    const onCustomerId = jest.fn();

    await AmwalPaySDK.getInstance().startPayment({
      environment: Environment.SIT,
      secureHash: fakeSecureHash,
      currency: Currency.OMR,
      amount: '10.000',
      merchantId: '7394',
      terminalId: '196456',
      locale: 'en',
      customerId: null,
      transactionType: TransactionType.CARD_WALLET,
      transactionId: 'fixed-tx-id',
      merchantReference: 'ref-1',
      onResponse,
      onCustomerId,
    });

    expect(ReactAmwalPay.initiate).toHaveBeenCalledTimes(1);
    expect(ReactAmwalPay.initiate).toHaveBeenCalledWith(
      expect.objectContaining({
        environment: Environment.SIT,
        secureHash: fakeSecureHash,
        sessionToken: fakeSessionToken,
        currency: Currency.OMR,
        amount: '10.000',
        merchantId: '7394',
        terminalId: '196456',
        locale: 'en',
        transactionType: TransactionType.CARD_WALLET,
        transactionId: 'fixed-tx-id',
        merchantReference: 'ref-1',
      })
    );

    listeners.onResponse?.forEach((fn) => fn(fakeResponse));
    listeners.onCustomerId?.forEach((fn) => fn(fakeCustomerId));

    expect(onResponse).toHaveBeenCalledTimes(1);
    expect(onResponse).toHaveBeenCalledWith(fakeResponse);
    expect(onCustomerId).toHaveBeenCalledTimes(1);
    expect(onCustomerId).toHaveBeenCalledWith(fakeCustomerId);

    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it('does not log error payloads when startPayment fails', async () => {
    jest
      .spyOn(NetworkClient.getInstance(), 'fetchSessionToken')
      .mockRejectedValue(
        new Error('Fake error carrying FAKE_SECRET_KEY_ABCDEF')
      );

    await expect(
      AmwalPaySDK.getInstance().startPayment({
        environment: Environment.SIT,
        secureHash: '00112233445566778899AABBCCDDEEFF',
        currency: Currency.OMR,
        amount: '1.000',
        merchantId: '7394',
        terminalId: '196456',
        locale: 'en',
        customerId: null,
        transactionType: TransactionType.CARD_WALLET,
        onResponse: jest.fn(),
        onCustomerId: jest.fn(),
      })
    ).resolves.toBeUndefined();

    expect(ReactAmwalPay.initiate).not.toHaveBeenCalled();
    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it('does not log errors when SecureHashUtil receives an invalid key', () => {
    expect(SecureHashUtil.clearSecureHash('', { merchantId: '7394' })).toBe('');

    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});

describe('Sensitive logging guard (source scan)', () => {
  it('forbids console logging across library TypeScript source (src/)', () => {
    const srcFiles = listFiles(path.join(REPO_ROOT, 'src'), ['.ts', '.tsx']);
    const violations: string[] = [];

    for (const file of srcFiles) {
      const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
      const lines = cleaned.split('\n');
      lines.forEach((line, index) => {
        if (/\bconsole\.(log|info|debug|warn|error|trace)\s*\(/.test(line)) {
          violations.push(
            `${path.relative(REPO_ROOT, file)}:${index + 1}: ${line.trim()}`
          );
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it('forbids sensitive or raw-exception logging in Android and iOS bridges', () => {
    const nativeFiles = [
      ...listFiles(path.join(REPO_ROOT, 'android', 'src'), ['.kt', '.java']),
      ...listFiles(path.join(REPO_ROOT, 'ios'), ['.swift', '.m', '.mm']),
    ];
    const violations: string[] = [];

    for (const file of nativeFiles) {
      const rel = path.relative(REPO_ROOT, file);
      const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
      const lines = cleaned.split('\n');

      lines.forEach((line, index) => {
        const isLogLine =
          /\bLog\.(d|i|w|e|v|wtf)\s*\(/.test(line) ||
          /\bAmwalLog\.(debug|info|warn|error)\s*\(/.test(line) ||
          /\bNSLog\s*\(/.test(line);

        if (!isLogLine) {
          return;
        }

        const forbiddenPatterns: RegExp[] = [
          /secureHash/i,
          /sessionToken/i,
          /\\\([^)]*sdkConfig/,
          /\\\([^)]*config/i,
          /\\\([^)]*customerId/i,
          /\\\([^)]*\berror\b(?!\s*\)\))/,
          /,\s*[a-zA-Z_]\w*\s*\)\s*$/,
          /\$\{?\s*(response|customerId|config|sdkConfig|e\.message|error)\b/,
        ];

        for (const pattern of forbiddenPatterns) {
          // Allow the safe nil/payload ternary and safe type(of: error) log.
          if (
            pattern.source.includes('\\berror\\b') &&
            /type\(of:\s*error\)/.test(line)
          ) {
            continue;
          }
          if (pattern.test(line)) {
            violations.push(`${rel}:${index + 1}: ${line.trim()}`);
            break;
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it('forbids console logging and raw payload/secret logging in example app', () => {
    const exampleFiles = listFiles(path.join(REPO_ROOT, 'example', 'src'), [
      '.ts',
      '.tsx',
      '.js',
    ]);
    const violations: string[] = [];

    for (const file of exampleFiles) {
      const rel = path.relative(REPO_ROOT, file);
      const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
      const lines = cleaned.split('\n');

      lines.forEach((line, index) => {
        if (/\bconsole\.(log|info|debug|warn|error|trace)\s*\(/.test(line)) {
          violations.push(`${rel}:${index + 1}: ${line.trim()}`);
        }
      });

      const addLogCalls = cleaned.match(/LogsManager\.addLog\([\s\S]*?\);/g);
      for (const call of addLogCalls ?? []) {
        if (
          /JSON\.stringify|secureHash|sessionToken|receivedCustomerId|\$\{\s*(e|err|error|response|result)\b/.test(
            call
          )
        ) {
          violations.push(`${rel}: ${call.replace(/\s+/g, ' ').trim()}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
