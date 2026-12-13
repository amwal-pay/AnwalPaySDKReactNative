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

#### Getting the latest amwalsdk pod

CocoaPods Trunk became read-only on 2 December 2026, so it stops at `amwalsdk` 1.1.114. Newer versions are published as a podspec on each [GitHub release](https://github.com/amwal-pay/AnwalPaySDKNativeiOSExample/releases). To use one, point the pod at that release's podspec in your app's `ios/Podfile`, inside the app target:

```ruby
pod 'amwalsdk', :podspec => 'https://github.com/amwal-pay/AnwalPaySDKNativeiOSExample/releases/download/v1.1.123/amwalsdk.podspec'
```

Then run `pod install --repo-update`. Replace `1.1.123` with the release you want.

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
  environment: Environment.SIT, // or Environment.PRODUCTION
  currency: Currency.OMR, // or other supported currencies
  transactionType: TransactionType.CARD_WALLET,
  locale: 'en', // or 'ar'
  merchantId: '84131',
  terminalId: '811018',
  amount: '1',
  secureHash: 'YOUR_MERCHANT_SECURE_HASH_KEY', // never commit the real key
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

- **`samsungPayFlow`**, **`googlePayFlow`**, **`googlePayAutoOpen`**, **`samsungPayWebScriptUrl`**, **`samsungPayWebDebug`**
  - Android only. Control how Samsung Pay and Google Pay open through SmartBox. See [SmartBox options](#options-additionvalues)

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
- `secureHash`: Your merchant secure hash key. Used to get the session token and, on Android, to sign Samsung Pay and Google Pay through SmartBox (the bridge passes it to the native SDK for you).
- `customerId`: (Optional) The customer's ID
- `sessionToken`: (Optional) Your session token
- `transactionId`: (Optional) Unique transaction identifier - auto-generated if not provided
- `merchantReference`: (Optional) Merchant reference for transaction tracking
- `splitProfileId`: (Optional) Split rule profile ID (GUID) for transaction-level split settlement. Use it only when the merchant's split rule is configured as **By Transaction**: in the merchant portal, open the merchant's split rules, open the rule, and copy its `profileId` from the rule details. The transaction amount is then settled across the rule's settlement accounts by the rule's percentages. When omitted, the merchant's default settlement applies. Requires `amwalsdk` pod 1.1.114+ (iOS) and `amwal_sdk` 1.1.113+ (Android).
- `additionValues`: (Optional) Custom key-value pairs for SDK configuration (includes merchantIdentifier for Apple Pay)
- `onCustomerId`: (Optional) Callback function for customer ID updates
- `onResponse`: (Optional) Callback function for payment response

## Google Pay & Samsung Pay (Android)

On Android, `TransactionType.GOOGLE_PAY` (or `APPLE_PAY`, they are interchangeable) opens **Google Pay** by default. Pass `walletFullCycleProvider: 'samsung_pay'` in `additionValues` to open **Samsung Pay** instead. On iOS the same type opens Apple Pay, so one JS config works on both platforms.

| Wallet | `transactionType` | `additionValues` |
|--------|-------------------|------------------|
| Apple Pay (iOS) / Google Pay (Android) | `TransactionType.GOOGLE_PAY` | none |
| Samsung Pay (Android) | `TransactionType.GOOGLE_PAY` | `{ walletFullCycleProvider: 'samsung_pay' }` |

```ts
import { Platform } from 'react-native';
import { TransactionType } from 'react-amwal-pay';

const useSamsungPay = Platform.OS === 'android' && /* your Samsung check */ true;

const config = {
  // ...environment, currency, merchantId, terminalId, amount, secureHash, etc.
  transactionType: TransactionType.GOOGLE_PAY,
  additionValues: useSamsungPay
    ? { walletFullCycleProvider: 'samsung_pay' }
    : {},
};
```

Do not show `APPLE_PAY` as a separate choice on Android; it resolves to Google Pay there. Offer Samsung Pay only on Samsung devices and keep Google Pay as the fallback.

### How the wallets open: SmartBox Express

On Android, Samsung Pay and Google Pay run through **Amwal SmartBox Express** ([Samsung Pay guide](https://amwalpay.om/developers/smartbox/express-samsungpay-implementation/)) inside a WebView that the customer never sees:

1. When the payment starts, the SDK opens a transparent screen over the payment screen and loads SmartBox in a hidden WebView.
2. SmartBox adds its wallet button (`addPayWithSamsungPayButton()` or `addPayWithGooglePayButton()`), and the SDK presses it automatically.
3. Only the wallet's own sheet appears: Samsung Wallet's card and fingerprint sheet, or Google's payment sheet. It appears over your payment screen.
4. SmartBox completes the payment. The SDK shows the receipt and returns the result through `onResponse`.

The customer cancels by closing the wallet sheet or pressing the Android back button. `onResponse` then receives a cancellation.

**Requirements**

- **`amwal_sdk` 1.1.123 or later** (the native Android SDK this package uses; Gradle picks the latest from Maven Central).
- **`secureHash` is required:** the Android bridge passes it to the native SDK, which signs the SmartBox request with it (`SecureHash`, HMAC-SHA256) and checks the hash on SmartBox's response. Without it, the payment fails with "requires the merchant secure hash key (secureHashValue)". It is masked in the SDK logs.
- **Merchant reference:** `merchantReference` is sent as SmartBox's `MerchantReference`, or the transaction ID when it is empty.
- **No extra setup in your app:** the native SDK already includes the WebView, the Payment Request support Google Pay needs, and the manifest `<queries>` for Google Pay.

**SmartBox per environment**

| `environment` | SmartBox.js | Samsung Pay | Google Pay |
|---------------|-------------|-------------|------------|
| `SIT` | `https://test.amwalpg.com:19443/js/SmartBox.js?v=1.1` | Yes | Yes |
| `UAT` | `https://test.amwalpg.com:7443/js/SmartBox.js?v=1.1` | Yes | Not yet |
| `PROD` | `https://checkout.amwalpg.com/js/SmartBox.js?v=1.1` | Yes | Not yet |

Google Pay through SmartBox is currently only available on SIT. On UAT and PROD the SDK uses the native Google Pay flow by default (see [Native flows](#native-flows)) until SmartBox adds Google Pay there.

#### Options (`additionValues`)

These keys and values are the same as in the Flutter SDK. Pass them as strings.

| Key | Values | Default | Effect |
|-----|--------|---------|--------|
| `samsungPayFlow` | `'native'` | SmartBox | `'native'` uses the native Samsung Pay SDK flow instead of SmartBox. |
| `googlePayFlow` | `'web'`, `'native'` | `'web'` on SIT, `'native'` elsewhere | Which Google Pay flow to use. `'web'` on an environment without SmartBox Google Pay fails with "Google Pay is not available in this SmartBox environment". |
| `googlePayAutoOpen` | `'false'` | opens automatically | `'false'` shows SmartBox's Google Pay button so the customer taps it, instead of opening Google's sheet automatically. |
| `samsungPayWebScriptUrl` | URL | per environment | Loads SmartBox.js from this URL instead of the table above. Used for both wallets. |
| `samsungPayWebDebug` | `'true'` | `'false'` | Shows the SmartBox page instead of keeping it hidden, for troubleshooting. |

```ts
const config = {
  // ...environment, currency, merchantId, terminalId, amount, etc.
  secureHash: merchantSecureHashKey,
  transactionType: TransactionType.GOOGLE_PAY,
  additionValues: {
    walletFullCycleProvider: 'samsung_pay',
    // samsungPayFlow: 'native', // optional: use the native Samsung Pay flow
  },
};
```

#### Response

On success `onResponse` receives the usual purchase data plus:

| Field | Description |
|-------|-------------|
| `provider` | `samsung_pay` or `google_pay` |
| `smartBoxResponse` | SmartBox's `completeCallback` data: `transactionId`, `responseCode`, `amount`, `currencyId`, `merchantId`, `terminalId`, `merchantReference`, `customerId`, `customerTokenId`, `transactionTime` |
| `secureHashVerified` | `true` or `false` when SmartBox's response carried a `secureHashValue` that the SDK checked, `null` when it carried none |

#### Google Pay notes

- Google opens its sheet only after a real tap, so the SDK presses SmartBox's Google Pay button with a native tap on the WebView.
- If Google's sheet doesn't open (the button isn't found within 10 seconds, or the sheet hasn't appeared 6 seconds after the tap), the SDK shows SmartBox's Google Pay button so the customer can tap it.
- If Google Pay reports an error, the SmartBox page stays open with the Google Pay button and an error banner that shows Google's error code, so the customer can try again.

#### Samsung Pay notes

- The dark tint behind the Samsung sheet and its text "After verifying your identity, confirm this payment on the merchant's website" come from Samsung Wallet and cannot be changed.

### Native flows

These are the flows the SDK used before SmartBox, and they remain available. Use `samsungPayFlow: 'native'` for Samsung Pay; Google Pay uses its native flow on UAT and PROD, or wherever `googlePayFlow: 'native'` is set.


#### Google Pay setup (native flow)

- Needs Google Play services and a card saved in Google Wallet on the device.
- The native SDK manifest already declares `com.google.android.gms.wallet.api.enabled`.
- Production use needs Google Pay merchant approval for your app. Without it, Google returns error 405: "This merchant has not completed registration to use Google Pay API". The SmartBox flow does not need this approval for your app.

#### Samsung Pay setup (native flow)

1. **Register the app on the Samsung Pay portal** (https://pay.samsung.com/developer) with your app's package name and signing key, and get a **Service ID**.
2. **Declare the Service ID** in the app's `AndroidManifest.xml`:
   ```xml
   <application ...>
       <meta-data android:name="spay_service_id" android:value="YOUR_SAMSUNG_PAY_SERVICE_ID" />
   </application>
   ```
   The SDK already declares `spay_sdk_api_level` and the `SIMPLE_PAY` permission. If `spay_service_id` is not declared, the service ID returned by the merchant API is used.
3. **Test stage:** while the service is in *Test* stage, only Samsung accounts added as testers for that Service ID on the portal can pay (tester access has an expiry date). Other accounts see "this app isn't supported by Samsung Pay" or error `-6 ERROR_NOT_ALLOWED`. No debug API key is needed. Move the service to *Release* before going live.
4. **Device:** a Samsung device with Samsung Wallet / Samsung Pay installed and a card added. Samsung Pay does not open on emulators or non-Samsung devices (error `-350 ERROR_DEVICE_NOT_SAMSUNG`).
5. **Release builds (R8/ProGuard):** the package ships these keep rules automatically (`consumer-rules.pro`). Only add them yourself if you override the defaults:
   ```
   -keep class com.samsung.android.sdk.** { *; }
   -dontwarn com.samsung.android.sdk.**
   ```

### Troubleshooting

| Symptom | Cause |
|---------|-------|
| "requires the merchant secure hash key (secureHashValue)" | `secureHash` is not set, or the native `amwal_sdk` is older than 1.1.123 |
| SmartBox returns "Security Error." | Wrong secure hash key for this merchant or environment |
| "is not available in this SmartBox environment" | That environment's SmartBox.js has no function for this wallet (Google Pay is SIT only for now) |
| "checkout could not be loaded" | SmartBox.js could not load: check the device's internet connection |
| Google Pay error banner with a code (for example `DEVELOPER_ERROR`) | Google rejected the request; send the code to the Amwal SmartBox team |
| Error 405 "merchant has not completed registration" | Native Google Pay flow without Google Pay approval for your app; use the SmartBox flow on SIT or get approval |
| Samsung Pay "not supported" (native flow) | Service ID not registered for this package, tester account not added or expired, or device is not Samsung |
| `-6 ERROR_NOT_ALLOWED` (native flow) | Test-stage access: add the tester's Samsung account on the portal |
| `-350 ERROR_DEVICE_NOT_SAMSUNG` (native flow) | Emulator or non-Samsung device |
| "This app isn't compatible with the latest version of Android" | The APK contains only 32-bit libraries. Ship arm64-v8a (do not split to a 32-bit-only APK; prefer an AAB) |
| Google Pay sheet does not open | Google Play services outdated, or no card in Google Wallet |

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## License

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
