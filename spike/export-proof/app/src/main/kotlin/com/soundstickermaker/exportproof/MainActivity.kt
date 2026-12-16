package com.soundstickermaker.exportproof

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Typeface
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.concurrent.thread

/**
 * The only screen of the test app. It shows the WhatsApp found on the phone, the three test packs, a button that
 * hands each pack to WhatsApp the official way, WhatsApp's answer exactly as given, and the record of what
 * WhatsApp read from this app.
 */
class MainActivity : Activity() {

    private companion object {
        const val ADD_PACK = 200
        const val WHITE = 0xFFFFFFFF.toInt()
        const val MUTED = 0xFFA1A1AA.toInt()
        const val CARD = 0xFF18181F.toInt()
        const val PURPLE = 0xFF8B5CF6.toInt()
        const val PINK = 0xFFEC4899.toInt()
        const val GOOD = 0xFF4ADE80.toInt()
        const val WARN = 0xFFFACC15.toInt()
        const val BAD = 0xFFF87171.toInt()
        val APPS = listOf(WhatsApp.CONSUMER, WhatsApp.BUSINESS)
    }

    private class PackViews(val status: TextView, val buttons: LinearLayout)

    private lateinit var packs: List<Pack>
    private lateinit var whatsAppText: TextView
    private lateinit var logText: TextView
    private val packViews = HashMap<String, PackViews>()
    private val checks = HashMap<String, SelfCheck.Result>()
    private val previews = ArrayList<Pair<ImageView, File>>()
    private var player: MediaPlayer? = null
    private val prefs by lazy { getSharedPreferences("uji", MODE_PRIVATE) }

    // ---------- screen ----------

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        packs = PackStore.packs(this)

        val root = column().apply { setPadding(dp(16), dp(16), dp(16), dp(40)) }
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(root, MATCH_PARENT, WRAP_CONTENT)
        })

        root.addView(text("Uji Ekspor Stiker Bersuara", 22f, WHITE, bold = true))
        root.addView(text(
            "Aplikasi uji sekali pakai untuk Sound Sticker Maker. Tugasnya satu: membuktikan WhatsApp di ponsel ini " +
                "menerima stiker bergerak bersuara dari aplikasi lain dan memutar suaranya. Aplikasi ini tidak punya izin internet.",
            14f, MUTED,
        ).gap(top = 6))

        root.addView(heading("WhatsApp di ponsel ini"))
        whatsAppText = text("", 14f, WHITE)
        root.addView(card().apply { addView(whatsAppText) })

        root.addView(heading("Pack uji"))
        for (pack in packs) root.addView(packCard(pack))

        root.addView(heading("Yang dibaca WhatsApp dari aplikasi ini"))
        root.addView(text(
            "Setiap kali WhatsApp mengambil daftar atau file, tercatat di sini. Bila file .opus tidak pernah muncul, " +
                "WhatsApp tidak mengambil suaranya.",
            13f, MUTED,
        ))
        logText = text("", 11f, WHITE).apply { typeface = Typeface.MONOSPACE; setTextIsSelectable(true) }
        root.addView(card().apply { addView(logText) })
        root.addView(row().apply {
            addView(button("Salin laporan") { copyReport() }, weighted())
            addView(button("Bagikan laporan", PINK) { shareReport() }, weighted(left = 8))
        }.gap(top = 8))
        root.addView(button("Bersihkan catatan", CARD) { AccessLog.clear(this); refresh() }.gap(top = 8))

        loadInBackground()
    }

    private fun packCard(pack: Pack): View {
        val card = card()
        card.addView(text(pack.name, 17f, WHITE, bold = true))
        card.addView(text(pack.note, 13f, MUTED).gap(top = 2))

        val strip = row().gap(top = 10)
        for (sticker in pack.stickers) {
            val cell = column().apply { gravity = Gravity.CENTER_HORIZONTAL }
            val picture = ImageView(this).apply {
                adjustViewBounds = true
                contentDescription = sticker.text
            }
            previews += picture to File(PackStore.dir(this, pack), sticker.image)
            cell.addView(picture, MATCH_PARENT, WRAP_CONTENT)
            cell.addView(text(sticker.image, 12f, MUTED).apply { gravity = Gravity.CENTER }.also { it.tag = "facts:${sticker.image}" })
            val sound = sticker.sound
            if (sound != null) {
                cell.addView(button("▶ Suara", CARD, small = true) { play(File(PackStore.dir(this, pack), sound)) }.gap(top = 4))
            } else {
                cell.addView(text("tanpa suara", 12f, MUTED).apply { gravity = Gravity.CENTER; setPadding(0, dp(12), 0, dp(12)) })
            }
            strip.addView(cell, weighted(left = if (strip.childCount == 0) 0 else 8))
        }
        card.addView(strip)

        val status = text("Memeriksa file…", 13f, WHITE).gap(top = 10)
        val buttons = column().gap(top = 8)
        card.addView(status)
        card.addView(buttons)
        packViews[pack.identifier] = PackViews(status, buttons)
        card.tag = pack.identifier
        return card
    }

    /** File check and sticker previews are read off the main thread; both only read this app's own storage. */
    private fun loadInBackground() = thread {
        val results = packs.associate { it.identifier to SelfCheck.run(this, it) }
        runOnUiThread {
            checks.putAll(results)
            refresh()
        }
        val decoded = previews.map { (view, file) -> view to decode(file) }
        runOnUiThread {
            for ((view, drawable) in decoded) {
                view.setImageDrawable(drawable)
                (drawable as? AnimatedImageDrawable)?.start()
            }
        }
    }

    private fun decode(file: File): Drawable? = try {
        if (Build.VERSION.SDK_INT >= 28) {
            ImageDecoder.decodeDrawable(ImageDecoder.createSource(file))
        } else {
            BitmapFactory.decodeFile(file.path)?.let { android.graphics.drawable.BitmapDrawable(resources, it) }
        }
    } catch (e: Exception) {
        null
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    override fun onPause() {
        super.onPause()
        player?.release()
        player = null
    }

    // ---------- state shown on screen ----------

    private fun refresh() {
        whatsAppText.text = whatsAppSummary()
        for (pack in packs) {
            val views = packViews[pack.identifier] ?: continue
            views.status.text = packSummary(pack)
            views.status.setTextColor(if (checks[pack.identifier]?.problems?.isNotEmpty() == true) BAD else WHITE)

            checks[pack.identifier]?.stickers?.forEach { facts ->
                val label = findTagged(views.buttons.parent as View, "facts:${facts.image}") as? TextView
                label?.text = stickerFacts(facts)
            }

            views.buttons.removeAllViews()
            val installed = APPS.filter { WhatsApp.info(this, it).installed }
            if (installed.isEmpty()) {
                views.buttons.addView(text("WhatsApp belum terpasang di ponsel ini, jadi pack belum bisa dikirim.", 13f, WARN))
            }
            for (pkg in installed) {
                views.buttons.addView(button("Tambahkan ke ${WhatsApp.label(pkg)}") { addToWhatsApp(pack, pkg) }.gap(top = 6))
            }
        }
        val log = AccessLog.read(this)
        logText.text = log.ifEmpty { "Belum ada. WhatsApp belum pernah membaca apa pun dari aplikasi ini." }
    }

    private fun whatsAppSummary(): String = APPS.joinToString("\n") { pkg ->
        val info = WhatsApp.info(this, pkg)
        val minimum = WhatsApp.MINIMUM_VERSION.joinToString(".")
        when {
            !info.installed -> "${WhatsApp.label(pkg)}: tidak terpasang"
            info.newEnough -> "${WhatsApp.label(pkg)} ${info.version}: versi cukup untuk stiker bersuara (minimal $minimum)"
            else -> "${WhatsApp.label(pkg)} ${info.version}: TERLALU LAMA, perbarui dulu (minimal $minimum)"
        }
    }

    private fun packSummary(pack: Pack): String {
        val lines = ArrayList<String>()
        val check = checks[pack.identifier]
        lines += when {
            check == null -> "File: sedang diperiksa…"
            check.problems.isEmpty() -> "File: sesuai aturan WhatsApp (diperiksa aplikasi ini, bukan oleh WhatsApp)"
            else -> "File BERMASALAH: " + check.problems.joinToString("; ")
        }
        for (pkg in APPS) {
            if (!WhatsApp.info(this, pkg).installed) continue
            val added = when (WhatsApp.isPackAdded(this, pkg, pack.identifier)) {
                true -> "SUDAH ada di ${WhatsApp.label(pkg)}"
                false -> "belum ada di ${WhatsApp.label(pkg)}"
                null -> "${WhatsApp.label(pkg)} tidak menjawab apakah pack ini sudah ada"
            }
            lines += "Status: $added"
            prefs.getString(resultKey(pack.identifier, pkg), null)?.let { lines += "Jawaban terakhir ${WhatsApp.label(pkg)}: $it" }
        }
        return lines.joinToString("\n")
    }

    private fun stickerFacts(f: SelfCheck.StickerFacts): String {
        val image = f.info?.let { "${f.bytes / 1024} KB · ${"%.1f".format(Locale.US, it.totalMs / 1000.0)} dtk · ${it.frames} gambar" } ?: "${f.bytes / 1024} KB"
        val sound = if (f.sound != null) "\nsuara ${f.soundBytes / 1024} KB · ${f.soundMs?.let { "%.1f".format(Locale.US, it / 1000.0) } ?: "?"} dtk" else ""
        return "${f.image}\n$image$sound"
    }

    // ---------- handing a pack to WhatsApp ----------

    private fun resultKey(identifier: String, pkg: String) = "result|$identifier|$pkg"

    private fun addToWhatsApp(pack: Pack, pkg: String) {
        prefs.edit().putString("pending", "${pack.identifier}|$pkg").apply()
        try {
            startActivityForResult(WhatsApp.addPackIntent(pack, pkg), ADD_PACK)
        } catch (e: ActivityNotFoundException) {
            saveResult(pack.identifier, pkg, "tidak menanggapi permintaan tambah pack. Kemungkinan versinya terlalu lama.")
            refresh()
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != ADD_PACK) return
        val pending = prefs.getString("pending", null)?.split("|") ?: return
        if (pending.size != 2) return
        val error = data?.getStringExtra("validation_error")
        val answer = when {
            resultCode == RESULT_OK -> "BERHASIL, pack ditambahkan"
            error != null -> "DITOLAK. Alasan dari WhatsApp: $error"
            else -> "tidak ditambahkan (dibatalkan, atau WhatsApp tidak memberi alasan)"
        }
        saveResult(pending[0], pending[1], "$answer [kode $resultCode]")
        prefs.edit().remove("pending").apply()
        refresh()
    }

    private fun saveResult(identifier: String, pkg: String, answer: String) {
        val time = SimpleDateFormat("dd/MM HH:mm:ss", Locale.US).format(Date())
        prefs.edit().putString(resultKey(identifier, pkg), "$time — $answer").apply()
    }

    // ---------- sound preview ----------

    private fun play(file: File) {
        player?.release()
        player = try {
            MediaPlayer().apply {
                setDataSource(file.path)
                setOnCompletionListener { finished ->
                    finished.release()
                    if (player === finished) player = null
                }
                prepare()
                start()
            }
        } catch (e: Exception) {
            Toast.makeText(this, "Suara tidak bisa diputar di aplikasi ini: ${e.message}", Toast.LENGTH_LONG).show()
            null
        }
    }

    // ---------- report ----------

    private fun report(): String = buildString {
        appendLine("LAPORAN UJI EKSPOR STIKER BERSUARA")
        appendLine("Waktu: ${SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())}")
        appendLine("Aplikasi uji: ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")
        appendLine("Ponsel: ${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})")
        appendLine()
        appendLine(whatsAppSummary())
        for (pack in packs) {
            appendLine()
            appendLine("[${pack.identifier}] ${pack.name}")
            appendLine(packSummary(pack))
        }
        appendLine()
        appendLine("YANG DIBACA WHATSAPP")
        append(AccessLog.read(this@MainActivity).ifEmpty { "(belum ada)\n" })
    }

    private fun copyReport() {
        getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Laporan uji", report()))
        Toast.makeText(this, "Laporan disalin", Toast.LENGTH_SHORT).show()
    }

    private fun shareReport() {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, report())
        startActivity(Intent.createChooser(send, "Bagikan laporan"))
    }

    // ---------- small view helpers ----------

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

    private fun row() = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }

    private fun weighted(left: Int = 0) = LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { leftMargin = dp(left) }

    private fun <T : View> T.gap(top: Int): T = apply {
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(top) }
    }

    private fun rounded(color: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(14).toFloat()
    }

    private fun text(value: String, sizeSp: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = value
        textSize = sizeSp
        setTextColor(color)
        if (bold) setTypeface(typeface, Typeface.BOLD)
        setLineSpacing(0f, 1.15f)
    }

    private fun heading(value: String) = text(value, 15f, PURPLE, bold = true).gap(top = 22).apply { setPadding(0, 0, 0, dp(6)) }

    private fun card() = column().apply {
        background = rounded(CARD)
        setPadding(dp(14), dp(14), dp(14), dp(14))
    }.gap(top = 8)

    private fun button(label: String, color: Int = PURPLE, small: Boolean = false, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = if (small) 13f else 15f
        setTextColor(WHITE)
        background = if (color == CARD) rounded(0xFF2A2A35.toInt()) else rounded(color)
        stateListAnimator = null
        minHeight = dp(48)
        minimumHeight = dp(48)
        setOnClickListener { onClick() }
    }

    private fun forEachView(view: View, action: (View) -> Unit) {
        action(view)
        if (view is android.view.ViewGroup) for (i in 0 until view.childCount) forEachView(view.getChildAt(i), action)
    }

    private fun findTagged(root: View, tag: String): View? {
        var found: View? = null
        forEachView(root) { if (found == null && it.tag == tag) found = it }
        return found
    }
}
