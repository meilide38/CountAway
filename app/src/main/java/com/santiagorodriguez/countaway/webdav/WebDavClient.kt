package com.santiagorodriguez.countaway.webdav

import android.net.Uri
import android.util.Base64
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import javax.xml.parsers.DocumentBuilderFactory
import org.xml.sax.InputSource
import java.io.StringReader
import javax.net.ssl.SSLException

/**
 * Minimal WebDAV client: one stable file per account, uploaded with PUT and read
 * back with GET. No XML parsing, no directory listing, no provider-specific quirks.
 */
internal class WebDavClient(private val config: WebDavStore.Config) {

    enum class Failure { CONFIG, AUTH, NOT_FOUND, SERVER, NETWORK, TLS }

    class WebDavException(val failure: Failure, val httpCode: Int = 0) :
        Exception("WebDAV $failure ($httpCode)")

    private val base: String = config.baseUrl.trim().let {
        if (it.endsWith("/")) it else "$it/"
    }

    fun upload(fileName: String, payload: String) {
        val connection = open(fileUrl(fileName), "PUT")
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
        connection.setFixedLengthStreamingMode(payload.toByteArray(StandardCharsets.UTF_8).size)
        try {
            connection.outputStream.use { it.write(payload.toByteArray(StandardCharsets.UTF_8)) }
            requireSuccess(connection)
        } finally {
            connection.disconnect()
        }
    }

    fun download(fileName: String): String {
        val connection = open(fileUrl(fileName), "GET")
        try {
            requireSuccess(connection)
            val bytes = connection.inputStream.use { stream ->
                val buffer = ByteArray(16 * 1024)
                val out = java.io.ByteArrayOutputStream()
                while (true) {
                    val read = stream.read(buffer)
                    if (read < 0) break
                    out.write(buffer, 0, read)
                    if (out.size() > MAX_BYTES) throw WebDavException(Failure.SERVER)
                }
                out.toByteArray()
            }
            return String(bytes, StandardCharsets.UTF_8)
        } finally {
            connection.disconnect()
        }
    }

    /** Lists CountAway versioned backups in this WebDAV folder. */
    fun listBackups(): List<String> {
        val connection = open(base, "PROPFIND")
        connection.doOutput = true
        connection.setRequestProperty("Depth", "1")
        connection.setRequestProperty("Content-Type", "application/xml; charset=utf-8")
        val body = "<?xml version=\"1.0\" encoding=\"utf-8\" ?><d:propfind xmlns:d=\"DAV:\"><d:prop><d:resourcetype/></d:prop></d:propfind>"
        try {
            connection.outputStream.use { it.write(body.toByteArray(StandardCharsets.UTF_8)) }
            val code = runCatching { connection.responseCode }.getOrElse { throw translate(it) }
            if (code != 207 && code !in 200..299) {
                when (code) {
                    401, 403 -> throw WebDavException(Failure.AUTH, code)
                    404 -> throw WebDavException(Failure.NOT_FOUND, code)
                    else -> throw WebDavException(Failure.SERVER, code)
                }
            }
            val xml = connection.inputStream.bufferedReader(StandardCharsets.UTF_8).use { it.readText() }
            val factory = DocumentBuilderFactory.newInstance().apply {
                isNamespaceAware = true
                setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)
                setFeature("http://xml.org/sax/features/external-general-entities", false)
                setFeature("http://xml.org/sax/features/external-parameter-entities", false)
                setExpandEntityReferences(false)
            }
            val document = factory.newDocumentBuilder().parse(InputSource(StringReader(xml)))
            val hrefs = document.getElementsByTagNameNS("*", "href")
            return buildList {
                for (index in 0 until hrefs.length) {
                    val href = hrefs.item(index).textContent ?: continue
                    val path = runCatching { Uri.parse(href).lastPathSegment?.let(Uri::decode) }.getOrNull()
                        ?: runCatching { URL(URL(base), href).path.substringAfterLast('/').let(Uri::decode) }.getOrNull()
                    if (path != null && path.matches(Regex("CountAway-backup-[0-9]{13}\\\\.json"))) add(path)
                }
            }.distinct().sortedDescending()
        } catch (error: WebDavException) {
            throw error
        } catch (error: Exception) {
            throw translate(error)
        } finally {
            connection.disconnect()
        }
    }

    fun delete(fileName: String) {
        val connection = open(fileUrl(fileName), "DELETE")
        try {
            val code = runCatching { connection.responseCode }.getOrElse { throw translate(it) }
            if (code !in 200..299 && code != 404) {
                when (code) {
                    401, 403 -> throw WebDavException(Failure.AUTH, code)
                    else -> throw WebDavException(Failure.SERVER, code)
                }
            }
        } finally {
            connection.disconnect()
        }
    }

    /** Confirms the folder exists and the credentials are accepted. */
    fun probe() {
        val connection = open(base, "OPTIONS")
        try {
            val code = runCatching { connection.responseCode }
                .getOrElse { throw translate(it) }
            when (code) {
                in 200..299 -> Unit
                401, 403 -> throw WebDavException(Failure.AUTH, code)
                404 -> throw WebDavException(Failure.NOT_FOUND, code)
                else -> throw WebDavException(Failure.SERVER, code)
            }
        } finally {
            connection.disconnect()
        }
    }

    private fun fileUrl(fileName: String): String = base + Uri.encode(fileName)

    private fun requireSuccess(connection: HttpURLConnection) {
        val code = runCatching { connection.responseCode }
            .getOrElse { throw translate(it) }
        when {
            code in 200..299 -> Unit
            code == 401 || code == 403 -> throw WebDavException(Failure.AUTH, code)
            code == 404 -> throw WebDavException(Failure.NOT_FOUND, code)
            else -> {
                runCatching { connection.errorStream?.close() }
                throw WebDavException(Failure.SERVER, code)
            }
        }
    }

    private fun translate(error: Throwable): WebDavException = when (error) {
        is WebDavException -> error
        is SSLException -> WebDavException(Failure.TLS)
        is IOException -> WebDavException(Failure.NETWORK)
        else -> WebDavException(Failure.SERVER)
    }

    private fun open(url: String, method: String): HttpURLConnection {
        val parsed = runCatching { URL(url) }.getOrElse { throw WebDavException(Failure.CONFIG) }
        if (parsed.protocol != "https") {
            throw WebDavException(Failure.CONFIG)
        }
        if (parsed.host.isNullOrBlank()) throw WebDavException(Failure.CONFIG)
        return (parsed.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = CONNECT_TIMEOUT_MS
            readTimeout = READ_TIMEOUT_MS
            instanceFollowRedirects = false
            useCaches = false
            setRequestProperty("User-Agent", "CountAway-WebDAV")
            if (config.userName.isNotBlank() || config.password.isNotBlank()) {
                val raw = "${config.userName}:${config.password}"
                setRequestProperty(
                    "Authorization",
                    "Basic " + Base64.encodeToString(raw.toByteArray(StandardCharsets.UTF_8), Base64.NO_WRAP),
                )
            }
        }
    }

    companion object {
        const val FILE_NAME = "CountAway-latest.json"
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 30_000
        private const val MAX_BYTES = 8 * 1024 * 1024
    }
}
