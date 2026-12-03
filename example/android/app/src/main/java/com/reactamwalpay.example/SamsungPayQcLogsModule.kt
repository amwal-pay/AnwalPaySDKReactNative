package com.reactamwalpay.example

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/** TEMPORARY QC bridge: lets the JS "Share Samsung Pay logs" button call SamsungPayQcLogs. */
class SamsungPayQcLogsModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "SamsungPayQcLogs"

    @ReactMethod
    fun share(jsLogs: String?, promise: Promise) {
        val activity = context.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No foreground activity")
            return
        }
        SamsungPayQcLogs.share(activity, jsLogs)
        promise.resolve(null)
    }
}

class SamsungPayQcLogsPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(SamsungPayQcLogsModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
