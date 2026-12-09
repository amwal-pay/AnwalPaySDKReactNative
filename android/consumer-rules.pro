# Applied to every app that depends on react-amwal-pay.
# Samsung Pay SDK (bundled in com.amwal-pay:amwal_sdk). Its payment/card classes are
# Parcelables passed to the Samsung Wallet app over IPC, so R8 must not rename/strip them.
-keep class com.samsung.android.sdk.** { *; }
-keep interface com.samsung.android.sdk.** { *; }
-dontwarn com.samsung.android.sdk.**
-keep class com.amwalpay.sdk.SamsungPayHandler { *; }
