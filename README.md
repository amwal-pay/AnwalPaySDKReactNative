# react-amwal-pay

A React Native library for integrating Amwal Pay payment gateway into your React Native applications.

## Installation

### Prerequisites

- React Native project (0.79+)
- Node.js 18 or higher
- iOS: Xcode and CocoaPods installed
- Android: Android Studio and JDK installed

### Step 1: Install the Package

```sh
npm install react-amwal-pay
# or
yarn add react-amwal-pay
```

### Step 2: Configure React Native (Required)

Create or update `react-native.config.js` in your project root:

```javascript
const path = require('path');
const pkg = require('react-amwal-pay/package.json');

module.exports = {
  project: {
    ios: {
      automaticPodsInstallation: true,
    },
  },
  dependencies: {
    [pkg.name]: {
      root: path.join(__dirname, 'node_modules/react-amwal-pay'),
      platforms: {
        ios: {},
        android: {},
      },
    },
  },
};
```

### Step 3: iOS Setup

#### 3.1 Update Podfile

Add the following configuration to your `ios/Podfile` inside the `post_install` block:

```ruby
post_install do |installer|
  react_native_post_install(installer, config[:reactNativePath])

  # Set "Build Libraries for Distribution" to NO for amwalsdk
  installer.pods_project.targets.each do |target|
    if target.name == 'amwalsdk'
      target.build_configurations.each do |config|
        config.build_settings['BUILD_LIBRARY_FOR_DISTRIBUTION'] = 'NO'
        config.build_settings['EXCLUDED_ARCHS[sdk=iphonesimulator*]'] = 'x86_64'
      end
    end
  end
end
```

#### 3.2 Install Pods

```bash
cd ios
pod install
cd ..
```

#### 3.3 iOS Build Setting (Manual Step)

After pod installation, you need to set "Build Libraries for Distribution" to NO in Xcode:

1. Open your iOS project in Xcode
2. Go to Pods project
3. Select amwalsdk target
4. In Build Settings, search for "Build Libraries for Distribution"
5. Set it to NO

![Build Libraries Setting](https://github.com/amwal-pay/AnwalPaySDKReactNative/raw/master/docs/images/ios_install_note.png)

#### 3.4 Configuring amwalsdk Subspec (Optional)

The library uses amwalsdk as a dependency and supports both Release and Debug subspecs. By default, it uses the Debug subspec. To change this, you can set the `AMWAL_SUBSPEC` environment variable in your Podfile:

```ruby
# In your Podfile
ENV['AMWAL_SUBSPEC'] = 'Release' # or 'Debug'
```

Or you can set it when running pod install:

```bash
AMWAL_SUBSPEC=Release pod install
```

#### 3.5 Apple Pay Setup (Required for `APPLE_PAY` transactions)

Apple Pay will **not** work without the In-App Payments capability. If it is missing, the SDK aborts with
`Digital wallet payments are not available on this device` as soon as you tap **Start Payment**, because
PassKit cannot read the user's provisioned cards.

1. **Register a Merchant ID** in the [Apple Developer portal](https://developer.apple.com/account/resources/identifiers/list/merchant)
   (Certificates, Identifiers & Profiles → Identifiers → Merchant IDs) under the team that signs your app.
2. **Enable the capability** in Xcode: select your app target → *Signing & Capabilities* → **+ Capability** →
   **Apple Pay**, then tick your Merchant ID. This writes `com.apple.developer.in-app-payments` into your
   `.entitlements` file:

   ```xml
   <key>com.apple.developer.in-app-payments</key>
   <array>
     <string>merchant.applepay.amwalpay</string>
   </array>
   ```

3. **Attach an Apple Pay Payment Processing Certificate** to that Merchant ID, and make sure the Amwal
   backend for the environment you are testing (SIT / UAT / PROD) holds the matching private key. A Merchant
   ID that is merely registered will pass `canMakePayments`, but the payment sheet cannot be authorized —
   this is the usual reason Apple Pay works in one sample app and not another on the *same* phone. The
   bundled example uses `merchant.shahd.test`, the same test Merchant ID as the Flutter SDK example.

4. **Pass the same Merchant ID to the SDK** via `additionValues.merchantIdentifier`. It defaults to
   `merchant.applepay.amwalpay`, so override it if you registered a different one:

   ```js
   await AmwalPaySDK.getInstance().startPayment({
     // ...
     transactionType: TransactionType.APPLE_PAY,
     additionValues: {
       merchantIdentifier: 'merchant.your.id', // must match the entitlement
     },
   });
   ```

5. **Regenerate the provisioning profile** after adding the capability or changing the Merchant ID list
   (Xcode does this automatically with automatic signing), then rebuild. A stale profile fails the build with
   *"Provisioning profile ... doesn't support the merchant.your.id Merchant ID"* or *"... doesn't match the
   entitlements file's value for the com.apple.developer.in-app-payments entitlement"*.

**Testing notes**

- Test on a **physical device** with a card already added to Wallet. The Amwal SDK's `Release` subspec is
  required for devices, and the SDK only accepts cards on the `visa`, `masterCard`, `amex` and `discover`
  networks — a Wallet with none of those also yields "not available on this device".
- Apple Pay is only offered for the digital-wallet transaction types. `TransactionType.APPLE_PAY` and
  `TransactionType.GOOGLE_PAY` are interchangeable: each native bridge resolves the wallet for the platform
  it runs on (Apple Pay on iOS, Google Pay on Android), mirroring the Flutter SDK's single
  `TransactionType.appleOrGooglePay`. One shared JS config therefore drives both platforms.

### Step 4: Android Setup

No additional Android configuration is required for card payments and Google Pay. The SDK uses React Native's autolinking feature. To offer Samsung Pay, see [Google Pay & Samsung Pay (Android)](#google-pay--samsung-pay-android).

**Note:** The SDK requires minimum SDK 24 (Android 7.0). Ensure your `android/build.gradle` has:

```gradle
minSdkVersion = 24
```


### Step 5: Clean and Rebuild

After installation, clean and rebuild your project:

```bash
# iOS
cd ios
rm -rf Pods Podfile.lock
pod install
cd ..

# Android
cd android
./gradlew clean
cd ..

# Rebuild your app
npm run ios
# or
npm run android
```

### Troubleshooting

- **Pods fail to install**: Clean pods and reinstall (`rm -rf Pods Podfile.lock && pod install`)
- **Linking issues**: Ensure `react-native.config.js` is in your project root
- **Build errors**: Clean build folders and rebuild your project
- **iOS build errors**: Verify that "Build Libraries for Distribution" is set to NO for amwalsdk target
- **"Digital wallet payments are not available on this device"**: the Apple Pay capability is missing,
  the Merchant ID in the entitlement does not match `additionValues.merchantIdentifier`, or the device has
  no supported card in Wallet — see [3.5 Apple Pay Setup](#35-apple-pay-setup-required-for-apple_pay-transactions)

## Usage

```js
import {
  AmwalPaySDK,
  Environment,
  Currency,
  TransactionType,
  UuidUtil,
  type AmwalPayConfig,
  type AmwalPayResponse
} from 'react-amwal-pay';

// Configure Amwal Pay
const config: AmwalPayConfig = {
  environment: Environment.SIT, // or Environment.UAT / Environment.PROD
  currency: Currency.OMR, // or other supported currencies
  transactionType: TransactionType.CARD_WALLET,
  locale: 'en', // or 'ar'
  merchantId: '84131',
  terminalId: '811018',
  amount: '1',
  secureHash: 'your-secure-hash', // from your backend; never hard-code it in the app
  customerId: 'customer-id', // optional
  sessionToken: 'your-session-token', // optional
  transactionId: 'custom-transaction-id', // optional: auto-generated if not provided
  merchantReference: 'optional-merchant-reference', // optional: merchant reference for transaction tracking
  splitProfileId: 'split-rule-profile-guid', // optional: "By Transaction" split rule profile ID
  additionValues: { // optional: custom key-value pairs for SDK configuration
    merchantIdentifier: 'merchant.applepay.amwalpay', // for Apple Pay configuration
    useBottomSheetDesign: 'true', // use bottom sheet design (v2)
    primaryColor: '#FF5733', // custom primary color
    secondaryColor: '#33FF57', // custom secondary color
    ignoreReceipt: 'false' // show receipt after transaction
  },
  onCustomerId(customerId) {
    console.log('Customer ID:', customerId);
  },
  onResponse(response) {
    console.log('Payment Response:', response);
  }
};

// Initialize and start payment
const handlePayment = async () => {
  try {
    // Validate required fields
    if (!isConfigValid(config)) {
      console.error('Please fill in all required fields');
      return;
    }

    const amwalPay = AmwalPaySDK.getInstance();
    await amwalPay.startPayment(config);
  } catch (error) {
    console.error('Error starting payment:', error);
  }
};

// Helper function to validate config
const isConfigValid = (config: Partial<AmwalPayConfig>): boolean => {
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
```

## UUID Generation

If you need to generate a custom transaction ID, you can use the built-in UUID utility:

```js
import { UuidUtil } from 'react-amwal-pay';

// Generate a UUID for transaction ID
const transactionId = UuidUtil.generateTransactionId();

// Or use the lower-level generator
const uuid = UuidUtil.generateV4();
```

The UUID utility generates lowercase UUIDs in v4 format, ensuring compatibility with the payment system.

## Addition Values Configuration

The SDK supports `additionValues` parameter for passing custom key-value pairs that can be used for various SDK functionalities.

### Default Addition Values

The SDK automatically provides default values:
- `merchantIdentifier`: "merchant.applepay.amwalpay" (used for Apple Pay configuration)

### Available Configuration Options

You can customize the SDK behavior using the following `additionValues` keys:

#### UI Customization
- **`useBottomSheetDesign`**: `'true'` | `'false'` (default: `'false'`)
  - Controls the payment screen design
  - `'true'`: Uses the newer bottom sheet design (v2)
  - `'false'`: Uses the original full-screen design

- **`primaryColor`**: Hex color string (e.g., `'#FF5733'`)
  - Sets the primary theme color for the SDK UI

- **`secondaryColor`**: Hex color string (e.g., `'#33FF57'`)
  - Sets the secondary theme color for the SDK UI

#### Payment Flow
- **`ignoreReceipt`**: `'true'` | `'false'` (default: `'false'`)
  - Controls whether to show the receipt screen after transaction
  - `'true'`: Skips the receipt display
  - `'false'`: Shows the receipt screen

- **`merchantIdentifier`**: String (default: `'merchant.applepay.amwalpay'`)
  - Apple Pay merchant identifier for iOS

- **`walletFullCycleProvider`**: `'google_pay'` | `'samsung_pay'` (default: `'google_pay'`)
  - Android only. Selects which wallet the digital-wallet transaction type opens. See [Google Pay & Samsung Pay](#google-pay--samsung-pay-android)

### Usage Examples

```js
// Using default additionValues (automatically applied)
const config = {
  // ... other configuration
  // additionValues will automatically include merchantIdentifier
};

// Using custom additionValues with UI customization
const customConfig = {
  // ... other configuration
  additionValues: {
    useBottomSheetDesign: 'true',
    primaryColor: '#FF5733',
    secondaryColor: '#33FF57',
    ignoreReceipt: 'false',
    merchantIdentifier: 'merchant.custom.identifier'
  }
};

// Minimal configuration with bottom sheet design
const minimalConfig = {
  // ... other configuration
  additionValues: {
    useBottomSheetDesign: 'true'
  }
};
```

Custom `additionValues` will be merged with defaults, with custom values taking precedence.

**Note:** All boolean values should be passed as strings (`'true'` or `'false'`).

## Configuration

The `AmwalPayConfig` interface includes the following properties:

- `environment`: The environment to use (SIT or PRODUCTION)
- `currency`: The currency for the transaction (e.g., OMR)
- `transactionType`: The type of transaction (e.g., CARD_WALLET)
- `locale`: The language locale ('en' or 'ar')
- `merchantId`: Your merchant ID
- `terminalId`: Your terminal ID
- `amount`: The transaction amount
- `secureHash`: Your secure hash for authentication
- `customerId`: (Optional) The customer's ID
- `sessionToken`: (Optional) Your session token
- `transactionId`: (Optional) Unique transaction identifier - auto-generated if not provided
- `merchantReference`: (Optional) Merchant reference for transaction tracking
- `splitProfileId`: (Optional) Split rule profile ID (GUID) for transaction-level split settlement. Use it only when the merchant's split rule is configured as **By Transaction**: in the merchant portal, open the merchant's split rules, open the rule, and copy its `profileId` from the rule details. The transaction amount is then settled across the rule's settlement accounts by the rule's percentages. When omitted, the merchant's default settlement applies. Requires `amwalsdk` pod 1.1.114+ (iOS) and `amwal_sdk` 1.1.113+ (Android).
- `additionValues`: (Optional) Custom key-value pairs for SDK configuration (includes merchantIdentifier for Apple Pay)
- `onCustomerId`: (Optional) Callback function for customer ID updates
- `onResponse`: (Optional) Callback function for payment response

## Google Pay & Samsung Pay (Android)

On Android, `TransactionType.GOOGLE_PAY` opens **Google Pay** by default, or **Samsung Pay** when `additionValues` contains `walletFullCycleProvider: 'samsung_pay'`. On iOS the same type opens Apple Pay (`APPLE_PAY` and `GOOGLE_PAY` are interchangeable), so one JS config works on both platforms.

Samsung Pay is Android-only. On iOS the package removes `walletFullCycleProvider: 'samsung_pay'` before calling the native SDK, so the payment opens Apple Pay instead. Don't offer Samsung Pay on iOS, and don't list `APPLE_PAY` as a separate choice on Android, where it opens Google Pay.

| Wallet | `transactionType` | `additionValues` |
|--------|-------------------|------------------|
| Apple Pay (iOS) / Google Pay (Android) | `TransactionType.GOOGLE_PAY` | none (iOS: optional `merchantIdentifier`) |
| Samsung Pay (Android) | `TransactionType.GOOGLE_PAY` | `{ walletFullCycleProvider: 'samsung_pay' }` |

Offer Samsung Pay only on Samsung phones and keep Google Pay as the fallback:

```ts
import { Platform } from 'react-native';
import { TransactionType } from 'react-amwal-pay';

const isSamsung =
  Platform.OS === 'android' &&
  Platform.constants.Manufacturer.toLowerCase() === 'samsung';

// Show the Samsung Pay choice only when isSamsung is true.
const walletConfig = (useSamsungPay: boolean) => ({
  // ...environment, currency, merchantId, terminalId, amount, secureHash, etc.
  transactionType: TransactionType.GOOGLE_PAY,
  additionValues: useSamsungPay
    ? { walletFullCycleProvider: 'samsung_pay' }
    : {},
});
```

### How the payment runs

- **Google Pay:** the SDK shows the official Google Pay button. The customer taps it and picks a card in the Google Pay sheet.
- **Samsung Pay:** the SDK opens the Samsung Pay sheet straight away, without a button. The customer confirms with fingerprint, PIN or iris.
- The SDK sends the wallet's payment token to Amwal Pay, and the result arrives in your `onResponse` callback, the same as for a card payment. If the customer closes the sheet, no transaction is made.

### Before you start

Ask Amwal Pay to enable Google Pay and/or Samsung Pay for your merchant ID. The SDK reads the wallet settings (the Google Pay gateway and the Samsung Pay service ID) from your merchant data, so a wallet that is not enabled for the merchant will not open.

### Google Pay setup

1. **Device:** Google Play services and at least one card saved in Google Wallet.
2. **Manifest:** nothing to add. The SDK already declares `com.google.android.gms.wallet.api.enabled`, which the Google Pay API requires.
3. **Testing:** every environment except `Environment.PROD` uses the Google Pay **TEST** environment. Google returns a test token and no card is charged. To see Google's test cards in the sheet, join the [Google Pay test card suite](https://developers.google.com/pay/api/android/guides/resources/test-card-suite) with the test device's Google account.
4. **Production:** `Environment.PROD` switches Google Pay to **PRODUCTION**. The SDK pays under Amwal Pay's Google Pay merchant account, so send Amwal Pay your app's package name to get it approved for Google Pay production before you release.
5. **Cards:** Visa, Mastercard, American Express, Discover, JCB and mada.

### Samsung Pay setup

1. **Create a service** on the [Samsung Pay Partner portal](https://pay.samsung.com/developer) for in-app payments, with your app's package name and signing certificate. The portal gives you a **Service ID**. If it asks for a CSR for the payment gateway, request it from Amwal Pay.
2. **Declare the Service ID** in `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <application ...>
       <meta-data android:name="spay_service_id" android:value="YOUR_SAMSUNG_PAY_SERVICE_ID" />
   </application>
   ```
   Your merchant must also have Samsung Pay enabled at Amwal Pay: if the merchant data has no Samsung Pay service ID, the payment fails with `Samsung Pay service ID not configured`, even when the manifest declares one. When both exist, the manifest value is used, so it must be the service registered for this package name.

   The SDK already declares `spay_sdk_api_level` and the `SIMPLE_PAY` permission. Don't add `debug_mode` or `spay_debug_api_key`: Samsung no longer uses debug API keys.
3. **Test stage:** a new service starts in *Test* stage. Only Samsung accounts added as testers for the Service ID on the portal can pay, and tester access expires on the date set there. Other accounts see "This app isn't supported by Samsung Pay" (`-6 ERROR_NOT_ALLOWED`).
4. **Release stage:** request release approval for the service on the portal before you go live. Until Samsung approves it, only testers can pay.
5. **Signing:** Samsung Pay checks the app's signing certificate against the one registered for the service. Test with a build signed by that key.
6. **Device:** a Samsung phone with Samsung Wallet set up and a card added. Samsung Pay does not open on emulators or other brands (`-350 ERROR_DEVICE_NOT_SAMSUNG`).
7. **Cards:** Visa, Mastercard, American Express and Discover.
8. **Release builds (R8/ProGuard):** nothing to add. The package's `consumer-rules.pro` already keeps the Samsung Pay classes, which are passed to Samsung Wallet over IPC and must not be renamed or removed.

### Troubleshooting

For Samsung Pay errors, the SDK's error message includes Samsung's error name and its `errorReason`, which carries the exact cause.

| Symptom | Cause |
|---------|-------|
| "This app isn't supported by Samsung Pay" / `-6 ERROR_NOT_ALLOWED` | The Samsung account is not a tester for the Service ID (or its access expired), or the service is not approved for release. Check `errorReason` |
| `-301 ERROR_SERVICE_ID_INVALID` / `-99 ERROR_PARTNER_INFO_INVALID` | Wrong `spay_service_id` |
| `-303 ERROR_PARTNER_APP_SIGNATURE_MISMATCH` | The app is signed with a different key than the one registered for the service |
| `-306 ERROR_USER_NOT_REGISTERED_FOR_DEBUG` | Test stage: add this Samsung account as a tester |
| `-307 ERROR_SERVICE_NOT_APPROVED_FOR_RELEASE` | The service is still in Test stage |
| `-350 ERROR_DEVICE_NOT_SAMSUNG` | Emulator or non-Samsung device |
| `-351` / `-356` / `-357` | Samsung Wallet is not installed, not set up, or needs an update |
| `Samsung Pay service ID not configured` | Samsung Pay is not enabled for the merchant at Amwal Pay |
| Google Pay button does nothing or the sheet does not open | Google Play services outdated, no card in Google Wallet, or Google Pay not enabled for the merchant |
| Google Pay works in UAT but not in PROD | The app is not yet approved for Google Pay production |
| "This app isn't compatible with the latest version of Android" | The APK contains only 32-bit libraries. Ship arm64-v8a (prefer an AAB; don't split out a 32-bit-only APK) |

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## License

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
