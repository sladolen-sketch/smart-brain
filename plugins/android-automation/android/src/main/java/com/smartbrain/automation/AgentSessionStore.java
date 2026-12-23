package com.smartbrain.automation;
import android.content.Context;
import android.util.Base64;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
final class AgentSessionStore {
 private static final String PREF="smart_brain_agent_runtime",KEY="session_blob",ALIAS="smart_brain_agent_session_aes_v1";
 private static SecretKey key()throws Exception{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(ks.containsAlias(ALIAS))return(SecretKey)ks.getKey(ALIAS,null);KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");g.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());return g.generateKey();}
 static synchronized void save(Context c,JSONObject data)throws Exception{Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());byte[] iv=cipher.getIV(),enc=cipher.doFinal(data.toString().getBytes(StandardCharsets.UTF_8)),all=new byte[iv.length+enc.length];System.arraycopy(iv,0,all,0,iv.length);System.arraycopy(enc,0,all,iv.length,enc.length);c.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit().putString(KEY,Base64.encodeToString(all,Base64.NO_WRAP)).apply();}
 static synchronized JSONObject load(Context c)throws Exception{String raw=c.getSharedPreferences(PREF,Context.MODE_PRIVATE).getString(KEY,null);if(raw==null)return null;byte[] all=Base64.decode(raw,Base64.NO_WRAP);if(all.length<13)throw new Exception("Invalid encrypted session");byte[] iv=java.util.Arrays.copyOfRange(all,0,12),enc=java.util.Arrays.copyOfRange(all,12,all.length);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,iv));return new JSONObject(new String(cipher.doFinal(enc),StandardCharsets.UTF_8));}
 static void clear(Context c){c.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit().remove(KEY).putBoolean("cancelled",false).putBoolean("running",false).apply();}
 static boolean cancelled(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE).getBoolean("cancelled",false);}
}