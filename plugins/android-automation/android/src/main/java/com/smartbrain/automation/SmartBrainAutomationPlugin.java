package com.smartbrain.automation;
import android.content.ComponentName;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import java.security.KeyStore;
import java.util.Arrays;
import android.util.Base64;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.accessibility.AccessibilityNodeInfo;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
@CapacitorPlugin(name="SmartBrainAutomation")
public class SmartBrainAutomationPlugin extends Plugin {
 private static final String VAULT_PREFS="smart_brain_secure_vault",VAULT_ALIAS="smart_brain_vault_aes_v1";
 private SecretKey vaultKey() throws Exception {KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(ks.containsAlias(VAULT_ALIAS))return (SecretKey)ks.getKey(VAULT_ALIAS,null);KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");g.init(new KeyGenParameterSpec.Builder(VAULT_ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());return g.generateKey();}
 private boolean validVaultKey(String k){return k!=null&&k.matches("[A-Za-z0-9._-]{1,80}");}
 private void saveEncrypted(String k,String v)throws Exception{Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,vaultKey());byte[] enc=c.doFinal(v.getBytes("UTF-8")),iv=c.getIV(),all=new byte[iv.length+enc.length];System.arraycopy(iv,0,all,0,iv.length);System.arraycopy(enc,0,all,iv.length,enc.length);getContext().getSharedPreferences(VAULT_PREFS,Context.MODE_PRIVATE).edit().putString(k,Base64.encodeToString(all,Base64.NO_WRAP)).apply();Arrays.fill(enc,(byte)0);}
 private String readDecrypted(String k)throws Exception{String stored=getContext().getSharedPreferences(VAULT_PREFS,Context.MODE_PRIVATE).getString(k,null);if(stored==null)return null;byte[] all=Base64.decode(stored,Base64.NO_WRAP);if(all.length<13)throw new Exception("Повреждённая запись");byte[] iv=Arrays.copyOfRange(all,0,12),data=Arrays.copyOfRange(all,12,all.length);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,vaultKey(),new javax.crypto.spec.GCMParameterSpec(128,iv));byte[] plain=c.doFinal(data);String value=new String(plain,"UTF-8");Arrays.fill(plain,(byte)0);Arrays.fill(data,(byte)0);return value;}

 private boolean enabled(){String raw=Settings.Secure.getString(getContext().getContentResolver(),Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);if(raw==null)return false;String target=new ComponentName(getContext(),SmartBrainAccessibilityService.class).flattenToString();TextUtils.SimpleStringSplitter s=new TextUtils.SimpleStringSplitter(':');s.setString(raw);while(s.hasNext())if(target.equalsIgnoreCase(s.next()))return true;return false;}
 private SmartBrainAccessibilityService service(PluginCall c){SmartBrainAccessibilityService s=SmartBrainAccessibilityService.getInstance();if(s==null)c.reject("Служба Smart Brain не подключена. Включи её в настройках специальных возможностей Android.");return s;}
 @PluginMethod public void getStatus(PluginCall c){JSObject r=new JSObject();r.put("enabled",enabled());r.put("connected",SmartBrainAccessibilityService.getInstance()!=null);c.resolve(r);}
 @PluginMethod public void openAccessibilitySettings(PluginCall c){try{Intent i=new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);getContext().startActivity(i);c.resolve();}catch(Exception e){c.reject("Не удалось открыть системные настройки",e);}}
 @PluginMethod public void getScreen(PluginCall c){SmartBrainAccessibilityService s=service(c);if(s==null)return;JSArray a=new JSArray();for(String[] row:s.snapshot(120)){JSObject n=new JSObject();n.put("text",row[0]);n.put("description",row[1]);n.put("viewId",row[2]);n.put("clickable","1".equals(row[3]));n.put("editable","1".equals(row[4]));n.put("password","1".equals(row[5]));n.put("className",row[6]);a.put(n);}JSObject r=new JSObject();r.put("nodes",a);c.resolve(r);}
 private List<AccessibilityNodeInfo> matches(PluginCall c,SmartBrainAccessibilityService s){String t=c.getString("text", ""),id=c.getString("viewId", ""),d=c.getString("description", "");if(t.isEmpty()&&id.isEmpty()&&d.isEmpty()){c.reject("Нужен точный селектор: text, viewId или description.");return null;}List<AccessibilityNodeInfo> f=s.find(t,id,d);if(f.size()!=1){c.reject(f.isEmpty()?"Элемент не найден. Действие отменено.":"Найдено несколько совпадений. Действие отменено во избежание ошибки.");return null;}return f;}
 @PluginMethod public void tap(PluginCall c){SmartBrainAccessibilityService s=service(c);if(s==null)return;List<AccessibilityNodeInfo> f=matches(c,s);if(f==null)return;if(!s.click(f.get(0))){c.reject("Android не выполнил нажатие.");return;}JSObject r=new JSObject();r.put("ok",true);r.put("message","Найден ровно один элемент и нажатие выполнено.");c.resolve(r);}
 @PluginMethod public void setText(PluginCall c){SmartBrainAccessibilityService s=service(c);if(s==null)return;String v=c.getString("value");if(v==null){c.reject("Не задан текст.");return;}List<AccessibilityNodeInfo> f=matches(c,s);if(f==null)return;AccessibilityNodeInfo n=f.get(0);if(!n.isEditable()||n.isPassword()){c.reject("Разрешён ввод только в однозначно найденное обычное текстовое поле; парольные поля заблокированы.");return;}if(!s.setText(n,v)){c.reject("Android отклонил ввод текста.");return;}JSObject r=new JSObject();r.put("ok",true);r.put("message","Текст введён в найденное поле.");c.resolve(r);}
 @PluginMethod public void scroll(PluginCall c){SmartBrainAccessibilityService s=service(c);if(s==null)return;List<AccessibilityNodeInfo> f=matches(c,s);if(f==null)return;if(!s.scroll(f.get(0),c.getBoolean("forward",true))){c.reject("Прокрутка не выполнена.");return;}JSObject r=new JSObject();r.put("ok",true);c.resolve(r);}
 @PluginMethod public void globalAction(PluginCall c){SmartBrainAccessibilityService s=service(c);if(s==null)return;String a=c.getString("action","");int code;if("back".equals(a))code=android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK;else if("home".equals(a))code=android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME;else{c.reject("Поддерживаются только back и home.");return;}JSObject r=new JSObject();r.put("ok",s.performGlobalAction(code));c.resolve(r);}

 @PluginMethod public void storeSecret(PluginCall c){String k=c.getString("key"),v=c.getString("value");if(!validVaultKey(k)){c.reject("Ключ: 1–80 символов A–Z, a–z, 0–9, точка, дефис или подчёркивание.");return;}if(v==null||v.isEmpty()||v.length()>8192){c.reject("Секрет пустой или слишком длинный.");return;}try{saveEncrypted(k,v);JSObject r=new JSObject();r.put("ok",true);c.resolve(r);}catch(Exception e){c.reject("Не удалось зашифровать секрет в Android Keystore.",e);}}
 @PluginMethod public void deleteSecret(PluginCall c){String k=c.getString("key");if(!validVaultKey(k)){c.reject("Некорректный ключ.");return;}getContext().getSharedPreferences(VAULT_PREFS,Context.MODE_PRIVATE).edit().remove(k).apply();JSObject r=new JSObject();r.put("ok",true);c.resolve(r);}
 @PluginMethod public void fillSecret(PluginCall c){String k=c.getString("key");if(!validVaultKey(k)){c.reject("Некорректный ключ секрета.");return;}SmartBrainAccessibilityService s=service(c);if(s==null)return;List<AccessibilityNodeInfo> f=matches(c,s);if(f==null)return;AccessibilityNodeInfo n=f.get(0);if(!n.isPassword()||!n.isEditable()){c.reject("Секрет можно вводить только в однозначно найденное парольное поле.");return;}try{String v=readDecrypted(k);if(v==null){c.reject("Секрет с таким ключом не найден.");return;}boolean ok=s.setSecret(n,v);v=null;if(!ok){c.reject("Android отклонил ввод секрета.");return;}JSObject r=new JSObject();r.put("ok",true);r.put("message","Секрет введён напрямую из защищённого хранилища.");c.resolve(r);}catch(Exception e){c.reject("Не удалось прочитать секрет из Android Keystore.",e);}}
 @PluginMethod public void launchApp(PluginCall c){String p=c.getString("packageName","").trim();if(p.isEmpty()){c.reject("Не указан пакет приложения.");return;}try{PackageManager pm=getContext().getPackageManager();Intent i=pm.getLaunchIntentForPackage(p);if(i==null){c.reject("Приложение не установлено или не имеет экрана запуска.");return;}i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);getContext().startActivity(i);JSObject r=new JSObject();r.put("ok",true);r.put("message","Команда запуска передана Android.");c.resolve(r);}catch(Exception e){c.reject("Не удалось запустить приложение.",e);}}
}
