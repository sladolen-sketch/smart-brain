package com.smartbrain.automation;
import android.content.ComponentName;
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
 @PluginMethod public void launchApp(PluginCall c){String p=c.getString("packageName","").trim();if(p.isEmpty()){c.reject("Не указан пакет приложения.");return;}try{PackageManager pm=getContext().getPackageManager();Intent i=pm.getLaunchIntentForPackage(p);if(i==null){c.reject("Приложение не установлено или не имеет экрана запуска.");return;}i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);getContext().startActivity(i);JSObject r=new JSObject();r.put("ok",true);r.put("message","Команда запуска передана Android.");c.resolve(r);}catch(Exception e){c.reject("Не удалось запустить приложение.",e);}}
}
