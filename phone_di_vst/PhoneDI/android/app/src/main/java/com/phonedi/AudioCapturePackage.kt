package com.phonedi

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class AudioCapturePackage : ReactPackage {
    override fun createNativeModules(ctx: ReactApplicationContext) =
        listOf(AudioCaptureModule(ctx))

    override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}