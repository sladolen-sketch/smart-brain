package com.smartbrain.automation;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;
public final class AgentRecoveryReceiver extends BroadcastReceiver {
 public static void schedule(Context c,long delayMs){
  try{
   Intent i=new Intent(c,AgentRecoveryReceiver.class);
   PendingIntent p=PendingIntent.getBroadcast(c,7812,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
   AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
   if(a!=null)a.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,SystemClock.elapsedRealtime()+Math.max(15000L,delayMs),p);
  }catch(Exception e){Log.e("SmartBrainAgent","Could not schedule recovery watchdog",e);}
 }
 public static void cancel(Context c){
  try{Intent i=new Intent(c,AgentRecoveryReceiver.class);PendingIntent p=PendingIntent.getBroadcast(c,7812,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(p);p.cancel();}catch(Exception ignored){}
 }
 @Override public void onReceive(Context c,Intent intent){
  android.content.SharedPreferences p=c.getSharedPreferences("smart_brain_agent_runtime",Context.MODE_PRIVATE);
  long deadline=p.getLong("deadlineWall",0);
  if(!p.getBoolean("running",false)||p.getBoolean("cancelled",false)||deadline<=System.currentTimeMillis()){
   cancel(c);return;
  }
  try{
   Intent service=new Intent(c,SmartBrainBackgroundService.class);
   if(Build.VERSION.SDK_INT>=26)c.startForegroundService(service);else c.startService(service);
   schedule(c,60000L);
  }catch(Exception e){
   Log.e("SmartBrainAgent","Watchdog could not restart agent",e);
   schedule(c,120000L);
  }
 }
}