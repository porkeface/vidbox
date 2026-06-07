package com.vidbox.app.download

import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException

data class Segment(val url: String, val duration: Double)

object M3u8Parser {
    suspend fun parse(m3u8Url: String): List<Segment> = withContext(Dispatchers.IO) {
        fetchAndParse(m3u8Url, HttpClient.downloadClient)
    }

    private fun fetchAndParse(url: String, client: OkHttpClient): List<Segment> {
        val request = Request.Builder().url(url).build()
        val body = client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("HTTP ${response.code}: $url")
            response.body?.string() ?: throw IllegalStateException("Empty m3u8 response")
        }

        // Check if this is a master playlist (contains #EXT-X-STREAM-INF)
        if (body.contains("#EXT-X-STREAM-INF")) {
            val variantUrl = parseMasterPlaylist(body, url)
            return fetchAndParse(variantUrl, client)
        }

        return parseMediaPlaylist(body, url)
    }

    private fun parseMasterPlaylist(body: String, baseUrl: String): String {
        val base = baseUrl.substringBeforeLast("/")
        var bestBandwidth = 0
        var bestUrl: String? = null

        var currentBandwidth = 0
        for (line in body.lines()) {
            val trimmed = line.trim()
            when {
                trimmed.startsWith("#EXT-X-STREAM-INF:") -> {
                    val bwMatch = Regex("BANDWIDTH=(\\d+)").find(trimmed)
                    currentBandwidth = bwMatch?.groupValues?.get(1)?.toIntOrNull() ?: 0
                }
                !trimmed.startsWith("#") && trimmed.isNotEmpty() -> {
                    if (currentBandwidth > bestBandwidth) {
                        bestBandwidth = currentBandwidth
                        bestUrl = if (trimmed.startsWith("http")) trimmed else "$base/$trimmed"
                    }
                }
            }
        }
        return bestUrl ?: throw IllegalStateException("No variant found in master playlist")
    }

    private fun parseMediaPlaylist(body: String, baseUrl: String): List<Segment> {
        val segments = mutableListOf<Segment>()
        var currentDuration = 0.0
        val base = baseUrl.substringBeforeLast("/")

        for (line in body.lines()) {
            val trimmed = line.trim()
            when {
                trimmed.startsWith("#EXTINF:") -> {
                    currentDuration = trimmed.removePrefix("#EXTINF:").removeSuffix(",").toDoubleOrNull() ?: 0.0
                }
                !trimmed.startsWith("#") && trimmed.isNotEmpty() -> {
                    val segmentUrl = if (trimmed.startsWith("http")) trimmed else "$base/$trimmed"
                    segments.add(Segment(segmentUrl, currentDuration))
                    currentDuration = 0.0
                }
            }
        }
        return segments
    }
}
