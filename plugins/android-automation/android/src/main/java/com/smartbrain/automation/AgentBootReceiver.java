package com.smartbrain.automation;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;
public final class AgentBootReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context context,Intent intent){if(intent==null)return;String action=intent.getAction();if(!Intent.ACTION_BOOT_COMPLETED.equals(action)&&!Intent.ACTION_MY_PACKAGE_REPLACED.equals(action))return;android.content.SharedPreferences p=context.getSharedPreferences("smart_brain_agent_runtime",Context.MODE_PRIVATE);long deadline=p.getLong("deadlineWall",0);boolean active=p.getBoolean("running",false),cancelled=p.getBoolean("cancelled",false);if(!active||cancelled||deadline<=System.currentTimeMillis())return;AgentRecoveryReceiver.schedule(context,30000L);try{Intent service=new Intent(context,SmartBrainBackgroundService.class);if(Build.VERSION.SDK_INT>=26)context.startForegroundService(service);else context.startService(service);p.edit().putString("status","Восстанавливаю сохранённую задачу после перезапуска Android…").apply();}catch(Exception e){Log.e("SmartBrainAgent","Unable to restore background task after boot",e);p.edit().putString("status","Android временно запретил запуск после загрузки; watchdog повторит попытку.").apply();AgentRecoveryReceiver.schedule(context,120000L);}}
}
