package com.smartbrain.automation;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.SystemClock;
import java.util.Locale;
public class SmartBrainBackgroundService extends Service {
 private static final String CHANNEL="smart_brain_agent_session",PREFS="smart_brain_agent_runtime",DEADLINE="deadline_elapsed";
 private static final int NOTIFICATION_ID=7811;
 private final Handler handler=new Handler(); private long deadlineElapsed=0;
 private final Runnable ticker=new Runnable(){@Override public void run(){long remaining=deadlineElapsed-SystemClock.elapsedRealtime();if(remaining<=0){stopSelf();return;}NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(nm!=null)nm.notify(NOTIFICATION_ID,notification(remaining));handler.postDelayed(this,30000);}};
 @Override public void onCreate(){super.onCreate();if(Build.VERSION.SDK_INT>=26){NotificationChannel c=new NotificationChannel(CHANNEL,"Smart Brain — фоновая задача",NotificationManager.IMPORTANCE_LOW);c.setDescription("Показывает, что пользовательская задача Smart Brain активна.");NotificationManager n=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(n!=null)n.createNotificationChannel(c);}}
 @Override public int onStartCommand(Intent intent,int flags,int startId){if(intent!=null&&intent.hasExtra("durationMinutes")){int m=Math.max(1,Math.min(720,intent.getIntExtra("durationMinutes",60)));deadlineElapsed=SystemClock.elapsedRealtime()+m*60000L;getSharedPreferences(PREFS,MODE_PRIVATE).edit().putLong(DEADLINE,deadlineElapsed).apply();}else deadlineElapsed=getSharedPreferences(PREFS,MODE_PRIVATE).getLong(DEADLINE,0);if(deadlineElapsed<=SystemClock.elapsedRealtime()){stopSelf();return START_NOT_STICKY;}startForeground(NOTIFICATION_ID,notification(deadlineElapsed-SystemClock.elapsedRealtime()));handler.removeCallbacks(ticker);handler.postDelayed(ticker,30000);return START_STICKY;}
 private Notification notification(long ms){long sec=Math.max(0,ms/1000);String text=String.format(Locale.getDefault(),"Агент активен · осталось %d ч %02d мин",sec/3600,(sec%3600)/60);Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);return b.setSmallIcon(android.R.drawable.ic_popup_sync).setContentTitle("Smart Brain работает").setContentText(text).setOngoing(true).setOnlyAlertOnce(true).build();}
 @Override public void onDestroy(){handler.removeCallbacks(ticker);getSharedPreferences(PREFS,MODE_PRIVATE).edit().remove(DEADLINE).apply();if(Build.VERSION.SDK_INT>=24)stopForeground(STOP_FOREGROUND_REMOVE);else stopForeground(true);super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}