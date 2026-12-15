package com.reactamwalpay

import android.app.Activity
import android.app.Application
import android.os.Bundle
import android.util.Log
import java.lang.ref.WeakReference
import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.anwalpay.sdk.AmwalFlutterActivity
import com.anwalpay.sdk.AmwalSDK
import org.json.JSONArray
import org.json.JSONObject

@ReactModule(name = ReactAmwalPayModule.NAME)
class ReactAmwalPayModule(reactContext: ReactApplicationContext) :
  NativeReactAmwalPaySpec(reactContext) {

  private val amwalSDK = AmwalSDK()

  // The SDK screen (AmwalFlutterActivity) does not always finish itself after
  // it reports a result: after the in-SDK back arrow it stays on top as a
  // transparent screen with a spinner until the user presses system Back. The
  // iOS bridge hides the SDK window on the first response; this does the same
  // on Android by finishing the tracked SDK activity.
  private var sdkActivity: WeakReference<Activity>? = null
  private val sdkActivityTracker = object : Application.ActivityLifecycleCallbacks {
    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
      if (activity is AmwalFlutterActivity) sdkActivity = WeakReference(activity)
    }
    override fun onActivityDestroyed(activity: Activity) {
      if (sdkActivity?.get() === activity) sdkActivity = null
    }
    override fun onActivityStarted(activity: Activity) {}
    override fun onActivityResumed(activity: Activity) {}
    override fun onActivityPaused(activity: Activity) {}
    override fun onActivityStopped(activity: Activity) {}
    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) {}
  }

  init {
    (reactContext.applicationContext as? Application)
      ?.registerActivityLifecycleCallbacks(sdkActivityTracker)
  }

  override fun invalidate() {
    (reactApplicationContext.applicationContext as? Application)
      ?.unregisterActivityLifecycleCallbacks(sdkActivityTracker)
    super.invalidate()
  }

  private fun dismissSdkActivity() {
    val activity = sdkActivity?.get() ?: return
    activity.runOnUiThread {
      if (!activity.isFinishing && !activity.isDestroyed) {
        Log.d(NAME, "Finishing the SDK screen after its response")
        activity.finish()
      }
    }
  }
  @Volatile private var sessionCounter = 0
  @Volatile private var deliveredResultSession: Int? = null

  /**
   * Emits the SDK response to JS as `{ data: <payload> }` (the Android shape
   * since 0.1.0). The payload is:
   * - null / empty / "null" -> `{ status: "cancelled", reason: "closed" }`: the
   *   SDK closed without a payment result (user closed the sheet, or the SDK
   *   could not start because of a merchant data / init error). Before 0.1.20
   *   this arrived as `{ data: "null" }`.
   * - a JSON object -> that object, unchanged.
   * - anything else -> `{ status: "unknown", raw: <string> }`.
   */
  @Synchronized
  private fun handleSDKResponse(response: String?, session: Int) {
    val trimmed = response?.trim()
    val isClose = trimmed.isNullOrEmpty() || trimmed == "null"
    if (isClose && deliveredResultSession == session) {
      Log.d(NAME, "SDK closed after a result was delivered; close not forwarded")
      return
    }
    deliveredResultSession = session
    val payload: WritableMap = if (isClose) {
      closedPayload()
    } else {
      try {
        jsonToWritableMap(JSONObject(trimmed!!))
      } catch (e: Exception) {
        Arguments.createMap().apply {
          putString("status", "unknown")
          putString("raw", response)
        }
      }
    }
    val params = Arguments.createMap()
    params.putMap("data", payload)
    emitOnResponse(params)
    dismissSdkActivity()
  }

  private fun closedPayload(): WritableMap = Arguments.createMap().apply {
    putString("status", "cancelled")
    putString("reason", "closed")
  }

  override fun getName(): String {
    return NAME
  }

  private fun sendEvent(eventName: String, params: Any?) {
    reactApplicationContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, params)
  }

  private fun emitOnResponse(params: WritableMap) {
    sendEvent("onResponse", params)
  }

  private fun emitOnCustomerId(customerId: String?) {
    sendEvent("onCustomerId", customerId)
  }

  override fun addListener(eventName: String?) {
    // Required for RN built in Event Emitter Calls.
  }

  override fun removeListeners(count: Double) {
    // Required for RN built in Event Emitter Calls.
  }
  
  override fun initiate(config: ReadableMap) {
    Log.d(NAME, "initiate called")
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      val params = Arguments.createMap()
      val errorData = Arguments.createMap()
      errorData.putString("status", "ERROR")
      errorData.putString("message", "Activity context is not available")
      params.putMap("data", errorData)
      emitOnResponse(params)
      return
    }
    
    Log.d(NAME, "initiate got here")
    try {
      // Handle additionValues map. The caller's entries are layered ON TOP of
      // the SDK defaults rather than replacing them, matching the iOS bridge
      // and the Flutter module — otherwise passing e.g. only `primaryColor`
      // would drop `merchantIdentifier` / `useBottomSheetDesign`.
      val additionValues = AmwalSDK.Config.generateDefaultAdditionValues().toMutableMap()
      if (config.hasKey("additionValues")) {
        config.getMap("additionValues")?.let { readableMap ->
          val iterator = readableMap.keySetIterator()
          while (iterator.hasNextKey()) {
            val key = iterator.nextKey()
            readableMap.getString(key)?.let { value ->
              additionValues[key] = value
            }
          }
        }
      }

      val sdkConfig = AmwalSDK.Config(
        environment = AmwalSDK.Config.Environment.valueOf(config.getString("environment") ?: ""),
        sessionToken = config.getString("sessionToken") ?: "",
        currency = AmwalSDK.Config.Currency.valueOf(config.getString("currency") ?: ""),
        amount = config.getString("amount") ?: "",
        merchantId = config.getString("merchantId") ?: "",
        terminalId = config.getString("terminalId") ?: "",
        locale = java.util.Locale(config.getString("locale") ?: "en"),
        customerId = if (config.hasKey("customerId")) config.getString("customerId") else null,
        transactionType = mapTransactionType(config.getString("transactionType")),
        transactionId = if (config.hasKey("transactionId")) config.getString("transactionId") else AmwalSDK.Config.generateTransactionId(),
        additionValues = additionValues,
        merchantReference = if (config.hasKey("merchantReference")) config.getString("merchantReference") else null,
        splitProfileId = if (config.hasKey("splitProfileId")) config.getString("splitProfileId")?.trim()?.ifBlank { null } else null,
        secureHash = if (config.hasKey("secureHash")) config.getString("secureHash")?.ifBlank { null } else null
      )
      
      // Each initiate() call is one payment session. A close (null) that
      // arrives after the session already delivered a result is not
      // forwarded, so JS never sees "cancelled" after a real result.
      val session = ++sessionCounter
      deliveredResultSession = null

      // Ensure this runs on the UI thread
      (reactApplicationContext.currentActivity ?: return).runOnUiThread {
        amwalSDK.start(
          activity,
          sdkConfig,
          onResponse = { response ->
            Log.d(NAME, "onResponse called (${if (response == null) "null" else "payload"})")
            handleSDKResponse(response, session)
          }, 
          onCustomerId = {
            Log.d(NAME, "onCustomerId called")
            emitOnCustomerId(it)
          }
        )
      }
    } catch (e: Exception) {
      Log.e(NAME, "Error initializing AmwalSDK", e)
      val params = Arguments.createMap()
      val errorData = Arguments.createMap()
      errorData.putString("status", "ERROR")
      errorData.putString("message", e.message ?: "Unknown error")
      params.putMap("data", errorData)
      emitOnResponse(params)
    }
  }

  /**
   * Mirrors the Flutter SDK's single `TransactionType.appleOrGooglePay`: any
   * digital-wallet type resolves to `GOOGLE_PAY` here, because the embedded
   * Flutter module maps `googlePay` -> `appleOrGooglePay` (it matches on the
   * substring "apple"/"google") and then picks the wallet by platform.
   *
   * `valueOf()` used to be called directly, which threw
   * IllegalArgumentException for `APPLE_PAY` — the value the shared JS config
   * sends — because the Android enum only declares NFC/CARD_WALLET/GOOGLE_PAY.
   */
  private fun mapTransactionType(value: String?): AmwalSDK.Config.TransactionType {
    return when (value) {
      "NFC" -> AmwalSDK.Config.TransactionType.NFC
      "APPLE_PAY", "GOOGLE_PAY", "APPLE_OR_GOOGLE_PAY" -> AmwalSDK.Config.TransactionType.GOOGLE_PAY
      else -> AmwalSDK.Config.TransactionType.CARD_WALLET
    }
  }

  // Helper function to convert JSONObject to WritableMap
  private fun jsonToWritableMap(jsonObject: JSONObject): WritableMap {
    val map = Arguments.createMap()
    val keys = jsonObject.keys()
    while (keys.hasNext()) {
      val key = keys.next()
      val value = jsonObject.get(key)
      when (value) {
        JSONObject.NULL -> map.putNull(key)
        is JSONObject -> map.putMap(key, jsonToWritableMap(value))
        is JSONArray -> map.putArray(key, jsonToWritableArray(value))
        is Boolean -> map.putBoolean(key, value)
        is Int -> map.putInt(key, value)
        is Double -> map.putDouble(key, value)
        is String -> map.putString(key, value)
        else -> map.putString(key, value.toString())
      }
    }
    return map
  }

  private fun jsonToWritableArray(jsonArray: JSONArray): WritableArray {
    val array = Arguments.createArray()
    for (i in 0 until jsonArray.length()) {
      when (val value = jsonArray.get(i)) {
        JSONObject.NULL -> array.pushNull()
        is JSONObject -> array.pushMap(jsonToWritableMap(value))
        is JSONArray -> array.pushArray(jsonToWritableArray(value))
        is Boolean -> array.pushBoolean(value)
        is Int -> array.pushInt(value)
        is Double -> array.pushDouble(value)
        is String -> array.pushString(value)
        else -> array.pushString(value.toString())
      }
    }
    return array
  }

  companion object {
    const val NAME = "ReactAmwalPay"
  }
}
