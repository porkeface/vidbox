package com.vidbox.app.download

import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Request

data class Segment(val url: String, val duration: Double)

object M3u8Parser {
    suspend fun parse(m3u8Url: String): List<Segment> = withContext(Dispatchers.IO) {
        val client = HttpClient.downloadClient
        val request = Request.Builder().url(m3u8Url).build()
        val response = client.newCall(request).execute()
        val body = response.body?.string() ?: throw IllegalStateException("Empty m3u8 response")

        val segments = mutableListOf<Segment>()
        var currentDuration = 0.0
        val baseUrl = m3u8Url.substringBeforeLast("/")

        for (line in body.lines()) {
            val trimmed = line.trim()
            when {
                trimmed.startsWith("#EXTINF:") -> {
                    currentDuration = trimmed.removePrefix("#EXTINF:").removeSuffix(",").toDoubleOrNull() ?: 0.0
                }
                !trimmed.startsWith("#") && trimmed.isNotEmpty() -> {
                    val segmentUrl = if (trimmed.startsWith("http")) trimmed else "$baseUrl/$trimmed"
                    segments.add(Segment(segmentUrl, currentDuration))
                    currentDuration = 0.0
                }
            }
        }
        segments
    }
}
