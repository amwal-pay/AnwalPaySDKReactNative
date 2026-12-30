# Changelog

## 0.1.21

### Security & Logging (Update Recommended)

- Removed logging of `secureHash`, `sessionToken`, raw payment responses, customer IDs, and other
  request/response content across the TypeScript wrapper, native Android/iOS bridges, and example app.
- Updated pinned native Amwal Pay core SDK versions to `1.1.128`:
  - Android Maven Central: `com.amwal-pay:amwal_sdk:1.1.128`
  - iOS CocoaPods: `amwalsdk` `1.1.128` (via GitHub release podspec, as CocoaPods Trunk became read-only on 2026-12-02)
- Core SDK `1.1.128` hardens SDK logging with an allow-list logger and removes remote error log uploads.
- Payment flows, TypeScript types, and callbacks (`onResponse`, `onCustomerId`) remain unchanged.

## 0.1.20 (2026-12-07)

### Fixed

- **iOS: SDK did not open on real iPhones.** 0.1.19 pinned `amwalsdk` 1.1.93, whose `objective_c.framework`
  is simulator-only, so on a device the SDK failed with `Couldn't resolve native function
  'DOBJC_initializeApi'` and the payment screen never appeared. The pod is now pinned to `amwalsdk` 1.1.114.
  Run `pod update amwalsdk` (or `pod install` after removing the old `amwalsdk` lock entry) when upgrading.
- **iOS: closing the SDK sent nothing to JS.** When the SDK closed without a result (the customer closed the
  sheet, or a merchant data / init error after the SDK's own error message), the bridge dropped the event and
  apps waited forever. It now emits `{ status: 'cancelled', reason: 'closed' }`.
- **Android: close event shape.** The same close used to arrive as `{ data: 'null' }`. It now arrives as
  `{ data: { status: 'cancelled', reason: 'closed' } }`.
- **Android: SDK screen stayed on top after a result.** After the SDK's back arrow, the SDK activity reported
  the cancel but stayed open as a transparent screen with a spinner until the user pressed system Back. The
  bridge now closes the SDK screen once a response is delivered, as the iOS bridge already did.
- **Android: build failure with Kotlin 2.0.** `com.amwal-pay:amwal_sdk:+` floated to 1.1.116, which is
  compiled with Kotlin 2.2, so apps on Kotlin 2.0 (React Native 0.79, Expo SDK 53) failed with "compiled with
  an incompatible version of Kotlin". The Android SDK is now pinned to exactly 1.1.116 and the module compiles
  with `-Xskip-metadata-version-check`.
- A close that follows a delivered result in the same session is no longer forwarded, so JS never receives
  "cancelled" after a real result.
- iOS: a non-JSON response string is emitted as `{ status: 'unknown', raw }` instead of being dropped
  (Android: inside `data`).
- Android: JSON arrays and `null` values in a response are converted properly instead of becoming strings.

### Added

- `getAmwalPayResult(response)` returns the SDK payload with the same shape on iOS and Android, and
  `isAmwalPayCancelled(response)` detects a close or cancel. `onResponse` keeps each platform's existing
  wrapper (iOS: the payload; Android: `{ data: payload }`), so existing integrations keep working.

### Example app

- Adopts the UIScene lifecycle (`SceneDelegate`), because iOS 27 terminates apps built with the iOS 27 SDK
  that don't. The close / cancel handling is shown with `getAmwalPayResult` and `isAmwalPayCancelled`.

### Docs

- README: `Environment.PROD` (not `PRODUCTION`), `Release` is the default subspec, Expo needs a
  development build / prebuild (Expo Go is not supported), and the recommended flow is a session token
  created on your server plus `initiate()`, instead of `startPayment()` with the secret key on the phone.
