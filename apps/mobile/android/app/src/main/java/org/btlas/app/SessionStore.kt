package org.btlas.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Keeps the sign-in encrypted. The key never leaves the Android Keystore. */
object SessionStore {
  private const val ALIAS = "btlas_session"

  private fun key(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
    val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    g.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    return g.generateKey()
  }
  private fun prefs(c: Context) = c.getSharedPreferences("session", Context.MODE_PRIVATE)

  fun save(c: Context, text: String): Boolean {
    if (text.isEmpty()) return prefs(c).edit().clear().commit()
    return runCatching {
      val x = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
      prefs(c).edit().putString("v", Base64.encodeToString(x.iv + x.doFinal(text.toByteArray()), Base64.NO_WRAP)).commit()
    }.getOrDefault(false)
  }

  fun load(c: Context): String = runCatching {
    val b = Base64.decode(prefs(c).getString("v", null) ?: return "", Base64.NO_WRAP)
    val x = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, b, 0, 12)) }
    String(x.doFinal(b, 12, b.size - 12))
  }.getOrDefault("")
}
