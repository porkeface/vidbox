package com.vidbox.app

import android.app.Application

class VidBoxApp : Application() {

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    companion object {
        lateinit var instance: VidBoxApp
            private set
    }
}
