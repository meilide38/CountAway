package com.santiagorodriguez.countaway.ui

import android.app.AlertDialog
import android.os.Bundle
import android.text.InputType
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import com.santiagorodriguez.countaway.R
import com.santiagorodriguez.countaway.backup.WebDavBackup
import com.santiagorodriguez.countaway.backup.WebDavBackupScheduler
import java.net.HttpURLConnection
import java.net.URL
import android.util.Base64

class WebDavBackupActivity : BaseActivity() {
    private lateinit var endpoint: EditText
    private lateinit var username: EditText
    private lateinit var password: EditText
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val density = resources.displayMetrics.density
        fun dp(value: Int) = (value * density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(24), dp(24), dp(24))
        }
        root.addView(TextView(this).apply {
            text = getString(R.string.webdav_title)
            textSize = 22f
        })
        root.addView(TextView(this).apply {
            text = getString(R.string.webdav_description)
            textSize = 14f
        })
        fun field(hint: String, type: Int): EditText = EditText(this).apply {
            this.hint = hint
            inputType = type
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            root.addView(this)
        }
        endpoint = field(getString(R.string.webdav_url_hint), InputType.TYPE_TEXT_VARIATION_URI)
        username = field(getString(R.string.webdav_username), InputType.TYPE_CLASS_TEXT)
        password = field(getString(R.string.webdav_password),
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        val save = Button(this).apply {
            text = getString(R.string.webdav_save)
            root.addView(this)
        }
        val disable = Button(this).apply {
            text = getString(R.string.webdav_disable)
            root.addView(this)
        }
        setContentView(root)
        save.setOnClickListener {
            val url = endpoint.text.toString().trim()
            val user = username.text.toString()
            val pass = password.text.toString()
            runCatching {
                WebDavBackup.save(applicationContext, WebDavBackup.Config(url, user, pass))
            }.onSuccess {
                Toast.makeText(this, R.string.webdav_saved, Toast.LENGTH_LONG).show()
                finish()
            }.onFailure {
                Toast.makeText(this, getString(R.string.webdav_invalid), Toast.LENGTH_LONG).show()
            }
        }
        disable.setOnClickListener {
            WebDavBackup.disable(applicationContext)
            Toast.makeText(this, R.string.webdav_disabled, Toast.LENGTH_LONG).show()
            finish()
        }
    }
}
