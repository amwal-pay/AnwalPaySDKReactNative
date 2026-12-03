import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  SafeAreaView,
  Modal,
  Platform,
  ActivityIndicator,
  Share,
  NativeModules,
} from 'react-native';
import {
  AmwalPaySDK,
  Environment,
  Currency,
  TransactionType,
  type AmwalPayConfig,
} from 'react-amwal-pay';
import LogsViewer from './LogsViewer';
import { LogsManager, LogType } from './LogsManager';
import { buildQCReport, logSdkResponse, markPaymentStart } from './QCLogging';

interface ModalPickerProps {
  visible: boolean;
  selectedValue: string | undefined;
  onValueChange: (value: string) => void;
  onClose: () => void;
  items: Array<{ label: string; value: string }>;
  title: string;
}

interface ColorPickerProps {
  visible: boolean;
  selectedColor: string | undefined;
  onColorChange: (color: string) => void;
  onClose: () => void;
  title: string;
}

const COLOR_SWATCHES = [
  // Blues
  '#1E88E5',
  '#2196F3',
  '#03A9F4',
  '#00BCD4',
  '#0D47A1',
  '#1565C0',
  // Greens
  '#4CAF50',
  '#8BC34A',
  '#CDDC39',
  '#009688',
  '#2E7D32',
  '#43A047',
  // Reds & Pinks
  '#F44336',
  '#E91E63',
  '#FF5722',
  '#C62828',
  '#D32F2F',
  '#E53935',
  // Oranges & Yellows
  '#FF9800',
  '#FFC107',
  '#FFEB3B',
  '#FF5722',
  '#EF6C00',
  '#F57C00',
  // Purples
  '#9C27B0',
  '#673AB7',
  '#3F51B5',
  '#7B1FA2',
  '#8E24AA',
  '#AB47BC',
  // Grays & Neutrals
  '#9E9E9E',
  '#607D8B',
  '#455A64',
  '#37474F',
  '#212121',
  '#000000',
];

const ColorPicker: React.FC<ColorPickerProps> = React.memo(
  ({ visible, selectedColor, onColorChange, onClose, title }) => {
    const [customHex, setCustomHex] = useState(selectedColor || '#1E88E5');

    React.useEffect(() => {
      if (selectedColor) {
        setCustomHex(selectedColor);
      }
    }, [selectedColor]);

    const isValidHex = (hex: string): boolean => {
      return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(hex);
    };

    const handleCustomHexChange = (text: string) => {
      // Auto-add # if not present
      let formatted = text;
      if (text.length > 0 && !text.startsWith('#')) {
        formatted = '#' + text;
      }
      setCustomHex(formatted.toUpperCase());
    };

    const handleApplyCustomColor = () => {
      if (isValidHex(customHex)) {
        onColorChange(customHex);
        onClose();
      }
    };

    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={colorPickerStyles.modalOverlay}>
          <View style={colorPickerStyles.modalContent}>
            <View style={colorPickerStyles.modalHeader}>
              <Text style={colorPickerStyles.modalTitle}>{title}</Text>
              <TouchableOpacity
                onPress={onClose}
                style={colorPickerStyles.modalCloseButton}
              >
                <Text style={colorPickerStyles.modalCloseButtonText}>Done</Text>
              </TouchableOpacity>
            </View>

            {/* Color Preview */}
            <View style={colorPickerStyles.previewContainer}>
              <View
                style={[
                  colorPickerStyles.colorPreview,
                  {
                    backgroundColor: isValidHex(customHex)
                      ? customHex
                      : '#CCCCCC',
                  },
                ]}
              />
              <Text style={colorPickerStyles.previewText}>
                {isValidHex(customHex) ? customHex : 'Invalid color'}
              </Text>
            </View>

            {/* Custom Hex Input */}
            <View style={colorPickerStyles.customInputContainer}>
              <TextInput
                style={colorPickerStyles.hexInput}
                value={customHex}
                onChangeText={handleCustomHexChange}
                placeholder="#FFFFFF"
                maxLength={7}
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={[
                  colorPickerStyles.applyButton,
                  !isValidHex(customHex) &&
                    colorPickerStyles.applyButtonDisabled,
                ]}
                onPress={handleApplyCustomColor}
                disabled={!isValidHex(customHex)}
              >
                <Text style={colorPickerStyles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>

            {/* Color Swatches */}
            <ScrollView style={colorPickerStyles.swatchesContainer}>
              <View style={colorPickerStyles.swatchesGrid}>
                {COLOR_SWATCHES.map((color, index) => (
                  <TouchableOpacity
                    key={`${color}-${index}`}
                    style={[
                      colorPickerStyles.colorSwatch,
                      { backgroundColor: color },
                      selectedColor === color &&
                        colorPickerStyles.selectedSwatch,
                    ]}
                    onPress={() => {
                      onColorChange(color);
                      onClose();
                    }}
                  >
                    {selectedColor === color && (
                      <Text style={colorPickerStyles.checkMark}>✓</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
);

const colorPickerStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalCloseButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modalCloseButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  colorPreview: {
    width: 50,
    height: 50,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
  },
  previewText: {
    marginLeft: 16,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  customInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  hexInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginRight: 12,
  },
  applyButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  applyButtonDisabled: {
    backgroundColor: '#ccc',
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  swatchesContainer: {
    padding: 16,
  },
  swatchesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  colorSwatch: {
    width: 48,
    height: 48,
    borderRadius: 24,
    margin: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedSwatch: {
    borderColor: '#333',
    borderWidth: 3,
  },
  checkMark: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
});

const ModalPicker: React.FC<ModalPickerProps> = React.memo(
  ({ visible, selectedValue, onValueChange, onClose, items, title }) => {
    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{title}</Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {items.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.modalListItem,
                    selectedValue === item.value &&
                      styles.modalListItemSelected,
                  ]}
                  onPress={() => {
                    onValueChange(item.value);
                    onClose();
                  }}
                >
                  <Text
                    style={[
                      styles.modalListItemText,
                      selectedValue === item.value &&
                        styles.modalListItemTextSelected,
                    ]}
                  >
                    {item.label}
                  </Text>
                  {selectedValue === item.value && (
                    <Text style={styles.modalListItemCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
);

const ENVIRONMENT_ITEMS = [
  { label: 'SIT', value: 'SIT' },
  { label: 'UAT', value: 'UAT' },
  { label: 'PROD', value: 'PROD' },
];

const CURRENCY_ITEMS = [{ label: 'OMR', value: 'OMR' }];

// Only the wallets the current platform can actually pay with. (The native
// bridges treat APPLE_PAY and GOOGLE_PAY alike as "digital wallet", so listing
// APPLE_PAY on Android would silently open Google Pay.)
const TRANSACTION_TYPE_ITEMS = [
  { label: 'NFC', value: 'NFC' },
  { label: 'CARD_WALLET', value: 'CARD_WALLET' },
  ...(Platform.OS === 'ios'
    ? [{ label: 'APPLE_PAY', value: 'APPLE_PAY' }]
    : [
        { label: 'GOOGLE_PAY', value: 'GOOGLE_PAY' },
        // The digital wallet flow paid through Samsung Pay.
        { label: 'SAMSUNG_PAY', value: 'SAMSUNG_PAY' },
      ]),
];

const SAMSUNG_PAY = 'SAMSUNG_PAY';

const IGNORE_RECEIPT_ITEMS = [
  { label: 'No', value: 'false' },
  { label: 'Yes', value: 'true' },
];

const NETWORK_INSPECTOR_ITEMS = [
  { label: 'No', value: 'false' },
  { label: 'Yes', value: 'true' },
];

const BOTTOM_SHEET_ITEMS = [
  { label: 'No', value: 'false' },
  { label: 'Yes', value: 'true' },
];

export const PaymentScreen: React.FC = () => {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [showLogsViewer, setShowLogsViewer] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    LogsManager.addLog('PaymentScreen initialized', LogType.INFO);
  }, []);

  const [config, setConfig] = useState<Partial<AmwalPayConfig>>({
    environment: 'SIT' as Environment,
    currency: 'OMR' as Currency,
    transactionType: 'CARD_WALLET' as TransactionType,
    locale: 'en',
    merchantId: '7394',
    terminalId: '196456',
    amount: '1',
    secureHash:
      'C0873776E2290E208FBBA27795DFC51B1531E73D187518106FE45DF344865149',
    merchantReference: '1234',
    splitProfileId: '',
    additionValues: {
      useBottomSheetDesign: 'false',
      ignoreReceipt: 'false',
      // Trackly network inspector inside the SDK screens (floating bubble,
      // two-finger long press, or shake). It is on by default in Debug SDK
      // builds; this flag also turns it on in Release (amwalsdk/Release, AAR
      // release). Example/QA only — it shows request and response bodies.
      networkInspectorEnabled: 'true',
      primaryColor: '#1E88E5',
      secondaryColor: '#FFC107',
      // Apple Pay: must match a merchant ID listed in
      // ios/ReactAmwalPayExample/ReactAmwalPayExample.entitlements AND be
      // registered under the signing team, otherwise PassKit refuses the
      // payment sheet when transactionType is APPLE_PAY.
      //
      // This is the same merchant ID the Flutter example app uses
      // (amwal_pay_sdk/example/ios/Runner/Runner.entitlements) — it is the one
      // set up with an Apple Pay Payment Processing Certificate for the
      // SIT/UAT backends. The SDK's built-in default
      // ('merchant.applepay.amwalpay') is the production identifier.
      merchantIdentifier: 'merchant.shahd.test',
    },
  });

  const selectedTransactionType =
    config.additionValues?.walletFullCycleProvider === 'samsung_pay'
      ? SAMSUNG_PAY
      : config.transactionType;

  // Define callbacks separately to avoid stale closure issues
  const handleCustomerId = React.useCallback((receivedCustomerId: string) => {
    setCustomerId(receivedCustomerId);
    LogsManager.addLog(
      `Customer ID received: ${receivedCustomerId}`,
      LogType.CUSTOMER_ID
    );
  }, []);

  const handleResponse = React.useCallback((response: any) => {
    // Handle both Android (wrapped in "data") and iOS (direct) response formats
    const actualResponse = response?.data ? response.data : response;
    logSdkResponse(actualResponse);
  }, []);
  const [showEnvironmentPicker, setShowEnvironmentPicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showTransactionTypePicker, setShowTransactionTypePicker] =
    useState(false);
  const [showBottomSheetPicker, setShowBottomSheetPicker] = useState(false);
  const [showIgnoreReceiptPicker, setShowIgnoreReceiptPicker] = useState(false);
  const [showNetworkInspectorPicker, setShowNetworkInspectorPicker] =
    useState(false);
  const [showPrimaryColorPicker, setShowPrimaryColorPicker] = useState(false);
  const [showSecondaryColorPicker, setShowSecondaryColorPicker] =
    useState(false);

  const handleInitializePayment = async () => {
    if (!isConfigValid()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setIsLoading(true);
    try {
      markPaymentStart(
        `${config.transactionType} | ${config.environment} | ${config.amount} ${config.currency} | merchant ${config.merchantId} / terminal ${config.terminalId} | merchantIdentifier ${config.additionValues?.merchantIdentifier ?? '(SDK default)'}`
      );
      LogsManager.addLog('Starting payment initialization', LogType.INFO);

      const paymentConfig = {
        ...config,
        customerId,
        onCustomerId: handleCustomerId,
        onResponse: handleResponse,
      };
      const amwalPay = AmwalPaySDK.getInstance();
      await amwalPay.startPayment(paymentConfig as AmwalPayConfig);

      LogsManager.addLog('Payment SDK started successfully', LogType.INFO);
    } catch (e: any) {
      Alert.alert('Error', 'Error starting payment');
      LogsManager.addLog(
        `Payment initialization error: ${e?.message ?? e}${e?.stack ? `\n${e.stack}` : ''}`,
        LogType.ERROR
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportLogs = async () => {
    const logs = LogsManager.getLogs();
    if (logs.length === 0) {
      Alert.alert('SDK Logs', 'No logs captured yet. Run a payment first.');
      return;
    }

    const header = [
      `Amwal Pay SDK logs — ${new Date().toISOString()}`,
      `Platform: ${Platform.OS} ${Platform.Version}`,
      `Environment: ${config.environment}`,
      `Transaction type: ${config.transactionType}`,
      `Merchant: ${config.merchantId} / Terminal: ${config.terminalId}`,
      `Amount: ${config.amount} ${config.currency}`,
      `Merchant identifier: ${config.additionValues?.merchantIdentifier}`,
      `Customer ID: ${customerId ?? '—'}`,
      `Entries: ${logs.length}`,
    ].join('\n');

    try {
      await Share.share({
        title: 'Amwal Pay SDK logs',
        message: await buildQCReport(header),
      });
    } catch (e) {
      Alert.alert('SDK Logs', `Could not export logs: ${e}`);
    }
  };

  // TEMPORARY (Android QC): shares the app's own Android log (Samsung Pay SDK
  // and SamsungPayHandler lines carry the exact Samsung error reason) plus
  // device / Samsung Wallet / registration facts. Remove once Samsung Pay works.
  const handleShareSamsungPayLogs = async () => {
    const header = [
      `Environment: ${config.environment}`,
      `Transaction type: ${selectedTransactionType}`,
      `Merchant: ${config.merchantId} / Terminal: ${config.terminalId}`,
      `Amount: ${config.amount} ${config.currency}`,
    ].join('\n');
    try {
      await NativeModules.SamsungPayQcLogs.share(await buildQCReport(header));
    } catch (e) {
      Alert.alert('Samsung Pay logs', `Could not share logs: ${e}`);
    }
  };

  const isConfigValid = (): boolean => {
    return Boolean(
      config.environment &&
        config.secureHash &&
        config.currency &&
        config.amount &&
        config.merchantId &&
        config.terminalId &&
        config.locale &&
        config.transactionType
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.appBar}>
        <Text style={styles.appBarTitle} numberOfLines={1}>
          Payment Configuration
        </Text>
        <View style={styles.appBarButtons}>
          <TouchableOpacity
            style={styles.appBarButton}
            onPress={() => setShowLogsViewer(true)}
            accessibilityLabel="View SDK Logs"
          >
            <Text style={{ fontSize: 20, color: '#007AFF' }}>🐛</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.appBarButton}
            onPress={handleExportLogs}
            accessibilityLabel="Export SDK Logs"
          >
            <Text style={{ fontSize: 20, color: '#28a745' }}>📋</Text>
          </TouchableOpacity>
          {Platform.OS === 'android' && (
            <TouchableOpacity
              style={styles.appBarButton}
              onPress={handleShareSamsungPayLogs}
              accessibilityLabel="Share Samsung Pay logs"
            >
              <Text style={styles.samsungLogsButton}>SPay</Text>
            </TouchableOpacity>
          )}
          <ClearCustomerIdButton onPress={() => setCustomerId(null)} />
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={styles.label}>Environment</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowEnvironmentPicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {config.environment || 'Select Environment'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showEnvironmentPicker}
          selectedValue={config.environment}
          onValueChange={(value) => {
            setConfig({ ...config, environment: value as Environment });
            setShowEnvironmentPicker(false);
          }}
          onClose={() => setShowEnvironmentPicker(false)}
          items={ENVIRONMENT_ITEMS}
          title="Select Environment"
        />

        <Text style={styles.label}>Secure Hash</Text>
        <TextInput
          style={styles.input}
          value={config.secureHash}
          onChangeText={(value) => setConfig({ ...config, secureHash: value })}
          placeholder="Enter Secure Hash"
        />

        <Text style={styles.label}>Currency</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowCurrencyPicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {config.currency || 'Select Currency'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showCurrencyPicker}
          selectedValue={config.currency}
          onValueChange={(value) => {
            setConfig({ ...config, currency: value as Currency });
            setShowCurrencyPicker(false);
          }}
          onClose={() => setShowCurrencyPicker(false)}
          items={CURRENCY_ITEMS}
          title="Select Currency"
        />
        <Text style={styles.label}>Amount</Text>
        <TextInput
          style={styles.input}
          value={config.amount}
          onChangeText={(value) => setConfig({ ...config, amount: value })}
          placeholder="Enter amount"
          keyboardType="decimal-pad"
        />

        <Text style={styles.label}>Merchant ID</Text>
        <TextInput
          style={styles.input}
          value={config.merchantId}
          onChangeText={(value) => setConfig({ ...config, merchantId: value })}
          placeholder="Enter merchant ID"
        />

        <Text style={styles.label}>Terminal ID</Text>
        <TextInput
          style={styles.input}
          value={config.terminalId}
          onChangeText={(value) => setConfig({ ...config, terminalId: value })}
          placeholder="Enter terminal ID"
        />

        <Text style={styles.label}>Merchant Reference (Optional)</Text>
        <TextInput
          style={styles.input}
          value={config.merchantReference}
          onChangeText={(value) =>
            setConfig({ ...config, merchantReference: value })
          }
          placeholder="Enter merchant reference"
        />

        <Text style={styles.label}>Split Profile ID (Optional)</Text>
        <TextInput
          style={styles.input}
          value={config.splitProfileId}
          onChangeText={(value) =>
            setConfig({ ...config, splitProfileId: value })
          }
          placeholder="Split rule profile ID (By Transaction)"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Transaction Type</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowTransactionTypePicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {selectedTransactionType || 'Select Transaction Type'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showTransactionTypePicker}
          selectedValue={selectedTransactionType}
          onValueChange={(value) => {
            // SAMSUNG_PAY is not an SDK transaction type: it is the digital
            // wallet flow (GOOGLE_PAY) with walletFullCycleProvider switched
            // to samsung_pay, which the SDK reads from additionValues.
            const isSamsungPay = value === SAMSUNG_PAY;
            setConfig({
              ...config,
              transactionType: (isSamsungPay
                ? 'GOOGLE_PAY'
                : value) as TransactionType,
              additionValues: {
                ...config.additionValues,
                walletFullCycleProvider: isSamsungPay
                  ? 'samsung_pay'
                  : 'google_pay',
              },
            });
            setShowTransactionTypePicker(false);
          }}
          onClose={() => setShowTransactionTypePicker(false)}
          items={TRANSACTION_TYPE_ITEMS}
          title="Select Transaction Type"
        />

        <Text style={styles.label}>Primary Color</Text>
        <TouchableOpacity
          style={styles.colorPickerButton}
          onPress={() => setShowPrimaryColorPicker(true)}
        >
          <View
            style={[
              styles.colorSwatch,
              {
                backgroundColor:
                  config.additionValues?.primaryColor || '#1E88E5',
              },
            ]}
          />
          <Text style={styles.pickerButtonText}>
            {config.additionValues?.primaryColor || '#1E88E5'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ColorPicker
          visible={showPrimaryColorPicker}
          selectedColor={config.additionValues?.primaryColor}
          onColorChange={(color) => {
            setConfig({
              ...config,
              additionValues: {
                ...config.additionValues,
                primaryColor: color,
              },
            });
          }}
          onClose={() => setShowPrimaryColorPicker(false)}
          title="Select Primary Color"
        />

        <Text style={styles.label}>Secondary Color</Text>
        <TouchableOpacity
          style={styles.colorPickerButton}
          onPress={() => setShowSecondaryColorPicker(true)}
        >
          <View
            style={[
              styles.colorSwatch,
              {
                backgroundColor:
                  config.additionValues?.secondaryColor || '#FFC107',
              },
            ]}
          />
          <Text style={styles.pickerButtonText}>
            {config.additionValues?.secondaryColor || '#FFC107'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ColorPicker
          visible={showSecondaryColorPicker}
          selectedColor={config.additionValues?.secondaryColor}
          onColorChange={(color) => {
            setConfig({
              ...config,
              additionValues: {
                ...config.additionValues,
                secondaryColor: color,
              },
            });
          }}
          onClose={() => setShowSecondaryColorPicker(false)}
          title="Select Secondary Color"
        />

        <Text style={styles.label}>Ignore Receipt Screen</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowIgnoreReceiptPicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {config.additionValues?.ignoreReceipt === 'true' ? 'Yes' : 'No'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showIgnoreReceiptPicker}
          selectedValue={config.additionValues?.ignoreReceipt}
          onValueChange={(value) => {
            setConfig({
              ...config,
              additionValues: {
                ...config.additionValues,
                ignoreReceipt: value,
              },
            });
            setShowIgnoreReceiptPicker(false);
          }}
          onClose={() => setShowIgnoreReceiptPicker(false)}
          items={IGNORE_RECEIPT_ITEMS}
          title="Ignore Receipt Screen"
        />
        <Text style={styles.label}>Use Bottom Sheet Design</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowBottomSheetPicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {config.additionValues?.useBottomSheetDesign === 'true'
              ? 'Yes'
              : 'No'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showBottomSheetPicker}
          selectedValue={config.additionValues?.useBottomSheetDesign}
          onValueChange={(value) => {
            setConfig({
              ...config,
              additionValues: {
                ...config.additionValues,
                useBottomSheetDesign: value,
              },
            });
            setShowBottomSheetPicker(false);
          }}
          onClose={() => setShowBottomSheetPicker(false)}
          items={BOTTOM_SHEET_ITEMS}
          title="Use Bottom Sheet Design"
        />
        <Text style={styles.label}>Network Inspector (Trackly)</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowNetworkInspectorPicker(true)}
        >
          <Text style={styles.pickerButtonText}>
            {config.additionValues?.networkInspectorEnabled === 'true'
              ? 'Yes'
              : 'No'}
          </Text>
          <Text style={styles.pickerButtonArrow}>▼</Text>
        </TouchableOpacity>
        <ModalPicker
          visible={showNetworkInspectorPicker}
          selectedValue={config.additionValues?.networkInspectorEnabled}
          onValueChange={(value) => {
            setConfig({
              ...config,
              additionValues: {
                ...config.additionValues,
                networkInspectorEnabled: value,
              },
            });
            setShowNetworkInspectorPicker(false);
          }}
          onClose={() => setShowNetworkInspectorPicker(false)}
          items={NETWORK_INSPECTOR_ITEMS}
          title="Network Inspector (Trackly)"
        />
        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={handleInitializePayment}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Start Payment</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      <LogsViewer
        visible={showLogsViewer}
        onClose={() => setShowLogsViewer(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  samsungLogsButton: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1428A0',
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f7f7f7',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  appBarTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    // Shrink (with an ellipsis) so every app-bar button stays on screen.
    flexShrink: 1,
  },
  appBarButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appBarButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginLeft: 8,
  },
  appBarButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    textAlign: 'center',
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    marginTop: 24,
    marginBottom: 32,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    overflow: 'hidden',
    width: '100%',
    maxWidth: 300,
  },
  pickerButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  colorPickerButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  pickerButtonText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  pickerButtonArrow: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    maxHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalCloseButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modalCloseButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  modalPicker: {
    height: Platform.OS === 'ios' ? 200 : 150,
  },
  modalPickerItem: {
    fontSize: 16,
  },
  modalList: {
    maxHeight: 300,
  },
  modalListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalListItemSelected: {
    backgroundColor: '#f0f8ff',
  },
  modalListItemText: {
    fontSize: 16,
    color: '#333',
  },
  modalListItemTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  modalListItemCheck: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: 'bold',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
});

// Add this component before the styles
// Update ClearCustomerIdButton to accept onPress
const ClearCustomerIdButton = ({ onPress }: { onPress?: () => void }) => (
  <TouchableOpacity
    style={styles.appBarButton}
    onPress={async () => {
      Alert.alert('Customer ID cleared');
      LogsManager.addLog('Customer ID cleared', LogType.INFO);
      if (onPress) onPress();
    }}
    accessibilityLabel="Clear Customer ID"
  >
    <Text style={{ fontSize: 20, color: '#e74c3c' }}>🗑️</Text>
  </TouchableOpacity>
);
