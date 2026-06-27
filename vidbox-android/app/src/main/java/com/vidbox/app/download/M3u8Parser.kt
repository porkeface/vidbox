package com.vidbox.app.download

import android.util.Log
import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.net.URI

data class Segment(val url: String, val duration: Double)

object M3u8Parser {
    private const val TAG = "M3u8Parser"

    suspend fun parse(m3u8Url: String): List<Segment> = withContext(Dispatchers.IO) {
        fetchAndParse(m3u8Url, HttpClient.downloadClient, depth = 0)
    }

    /**
     * Try multiple URLs, return segments from the FASTEST source.
     * For each URL that parses OK, download the first segment and measure speed.
     * Pick the source with the highest throughput.
     */
    suspend fun parseFastest(urls: List<String>): List<Segment> = withContext(Dispatchers.IO) {
        val client = HttpClient.downloadClient
        Log.i(TAG, "parseFastest: ${urls.size} URLs")

        data class Candidate(val segments: List<Segment>, val speed: Long, val url: String)

        val candidates = mutableListOf<Candidate>()
        var lastError: Exception? = null

        for ((i, url) in urls.withIndex()) {
            try {
                Log.i(TAG, "[${i+1}/${urls.size}] Parsing: ${url.take(100)}")
                val segments = fetchAndParse(url, client, depth = 0)
                if (segments.isEmpty()) {
                    Log.w(TAG, "[${i+1}/${urls.size}] Empty segments")
                    continue
                }

                // Speed test: download first segment and measure throughput
                val speed = measureSpeed(client, segments.first().url)
                Log.i(TAG, "[${i+1}/${urls.size}] OK ${segments.size} segs, speed=${speed/1024}KB/s")
                candidates.add(Candidate(segments, speed, url))
            } catch (e: Exception) {
                Log.w(TAG, "[${i+1}/${urls.size}] FAILED: ${e.message}")
                lastError = e
            }
        }

        if (candidates.isEmpty()) {
            throw lastError ?: IllegalStateException("No working URL found")
        }

        // Pick fastest
        val best = candidates.maxByOrNull { it.speed }!!
        Log.i(TAG, "Winner: ${best.url.take(80)} (${best.segments.size} segs, ${best.speed/1024}KB/s)")
        best.segments
    }

    /** Backward-compatible: try URLs in order, return first that works */
    suspend fun parseFirstWorking(urls: List<String>): List<Segment> = parseFastest(urls)

    /** Download first segment of a playlist and measure bytes/sec */
    private fun measureSpeed(client: OkHttpClient, segmentUrl: String): Long {
        return try {
            val request = Request.Builder().url(segmentUrl).build()
            val start = System.currentTimeMillis()
            var bytes = 0L
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return 0
                response.body?.byteStream()?.use { stream ->
                    val buf = ByteArray(8192)
                    var read: Int
                    while (stream.read(buf).also { read = it } != -1) {
                        bytes += read
                        // Only measure first 256KB to keep it quick
                        if (bytes >= 256 * 1024) break
                    }
                }
            }
            val elapsed = (System.currentTimeMillis() - start).coerceAtLeast(1)
            bytes * 1000 / elapsed // bytes/sec
        } catch (e: Exception) {
            Log.w(TAG, "Speed test failed: ${e.message}")
            0
        }
    }

    private fun fetchAndParse(url: String, client: OkHttpClient, depth: Int): List<Segment> {
        if (depth > 5) throw IllegalStateException("Recursion too deep")

        val request = Request.Builder()
            .url(url)
            .header("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")
            .build()
        val body = client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("HTTP ${response.code}: $url")
            response.body?.string() ?: throw IllegalStateException("Empty m3u8")
        }

        if (body.contains("#EXT-X-STREAM-INF")) {
            val variantUrl = parseMasterPlaylist(body, url)
            return fetchAndParse(variantUrl, client, depth + 1)
        }
        return parseMediaPlaylist(body, url)
    }

    private fun resolveUrl(base: String, relative: String): String {
        if (relative.startsWith("http")) return relative
        return URI(base).resolve(relative).toString()
    }

    private fun parseMasterPlaylist(body: String, baseUrl: String): String {
        var bestBw = 0; var bestUrl: String? = null; var curBw = 0
        for (line in body.lines()) {
            val t = line.trim()
            when {
                t.startsWith("#EXT-X-STREAM-INF:") -> {
                    curBw = Regex("BANDWIDTH=(\\d+)").find(t)?.groupValues?.get(1)?.toIntOrNull() ?: 0
                }
                !t.startsWith("#") && t.isNotEmpty() -> {
                    if (curBw > bestBw) { bestBw = curBw; bestUrl = resolveUrl(baseUrl, t) }
                }
            }
        }
        return bestUrl ?: throw IllegalStateException("No variant in master playlist")
    }

    private fun parseMediaPlaylist(body: String, baseUrl: String): List<Segment> {
        val segs = mutableListOf<Segment>(); var dur = 0.0
        for (line in body.lines()) {
            val t = line.trim()
            when {
                t.startsWith("#EXTINF:") -> dur = t.removePrefix("#EXTINF:").removeSuffix(",").toDoubleOrNull() ?: 0.0
                !t.startsWith("#") && t.isNotEmpty() -> { segs.add(Segment(resolveUrl(baseUrl, t), dur)); dur = 0.0 }
            }
        }
        return segs
    }
}
