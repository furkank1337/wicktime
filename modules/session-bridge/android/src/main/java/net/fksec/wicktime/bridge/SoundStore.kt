package net.fksec.wicktime.bridge

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID

object SoundStore {
  private val BUILTIN = listOf("chime" to "Chime", "pulse" to "Pulse", "rise" to "Rise", "bell" to "Bell")
  private const val KEY = "sounds.custom"
  private const val MAX_BYTES = 15L * 1024 * 1024
  private var preview: MediaPlayer? = null
  private val handler = Handler(Looper.getMainLooper())

  private fun dir(ctx: Context) = File(ctx.filesDir, "sounds").apply { mkdirs() }

  private fun custom(ctx: Context): JSONArray = try { JSONArray(Prefs.get(ctx, KEY) ?: "[]") } catch (_: Exception) { JSONArray() }

  fun list(ctx: Context): List<Map<String, Any>> {
    val out = BUILTIN.map { mapOf("id" to it.first, "name" to it.second, "builtin" to true) }.toMutableList()
    out.add(mapOf("id" to "default", "name" to (if (L10n.lang(ctx) == "tr") "Sistem alarmı" else "System alarm"), "builtin" to true))
    val arr = custom(ctx)
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      out.add(mapOf("id" to o.getString("id"), "name" to o.getString("name"), "builtin" to false))
    }
    return out
  }

  fun fileFor(ctx: Context, id: String): File? {
    val arr = custom(ctx)
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.getString("id") == id) return File(dir(ctx), o.getString("file")).takeIf { it.exists() }
    }
    return null
  }

  fun import(ctx: Context, uriString: String, name: String): Map<String, Any> {
    val uri = Uri.parse(uriString)
    val id = "custom_" + UUID.randomUUID().toString().replace("-", "").take(10)
    val ext = name.substringAfterLast('.', "").lowercase().takeIf { it.length in 2..4 } ?: "audio"
    val file = File(dir(ctx), "$id.$ext")
    ctx.contentResolver.openInputStream(uri).use { stream ->
      val input = requireNotNull(stream) { "Could not open file" }
      file.outputStream().use { out ->
        val buf = ByteArray(64 * 1024)
        var total = 0L
        while (true) {
          val n = input.read(buf)
          if (n < 0) break
          total += n
          if (total > MAX_BYTES) {
            file.delete()
            throw IllegalArgumentException("File is larger than 15 MB")
          }
          out.write(buf, 0, n)
        }
      }
    }
    // Validate it is decodable audio.
    try {
      MediaMetadataRetriever().apply {
        setDataSource(file.absolutePath)
        val dur = extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        release()
        require(dur > 0) { "Could not read audio duration" }
      }
    } catch (e: Exception) {
      file.delete()
      throw IllegalArgumentException("Not a valid audio file: ${e.message}")
    }
    val display = name.substringBeforeLast('.').ifBlank { "Custom sound" }
    val arr = custom(ctx).put(JSONObject().put("id", id).put("name", display).put("file", file.name))
    Prefs.set(ctx, KEY, arr.toString())
    return mapOf("id" to id, "name" to display, "builtin" to false)
  }

  fun delete(ctx: Context, id: String) {
    val arr = custom(ctx)
    val keep = JSONArray()
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.getString("id") == id) File(dir(ctx), o.getString("file")).delete() else keep.put(o)
    }
    Prefs.set(ctx, KEY, keep.toString())
  }

  fun preview(ctx: Context, id: String) {
    stop()
    val uri = Notifications.soundUri(ctx, id) ?: return
    preview = MediaPlayer().apply {
      setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      setDataSource(ctx.applicationContext, uri)
      setOnPreparedListener { it.start() }
      prepareAsync()
    }
    handler.postDelayed({ stop() }, 6_000)
  }

  fun stop() {
    handler.removeCallbacksAndMessages(null)
    preview?.let { try { it.stop() } catch (_: Exception) {}; it.release() }
    preview = null
  }
}
