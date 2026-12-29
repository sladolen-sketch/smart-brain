package com.smartbrain.automation;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.List;

/** User-invoked, visible floating shortcut. Screen inspection happens only after an explicit tap. */
public class SmartBrainFloatingService extends Service {
 private static final String CHANNEL="smart_brain_floating";
 private static volatile boolean running=false;
 private WindowManager wm;
 private LinearLayout root,panel;
 private WindowManager.LayoutParams params;
 private TextView bubble,preview;
 private boolean expanded=false;
 public static boolean isRunning(){return running;}
 @Override public void onCreate(){super.onCreate();if(!Settings.canDrawOverlays(this)){stopSelf();return;}wm=(WindowManager)getSystemService(WINDOW_SERVICE);createNotification();buildOverlay();running=true;}
 private void createNotification(){
  if(Build.VERSION.SDK_INT>=26){NotificationChannel c=new NotificationChannel(CHANNEL,"Smart Brain — плавающий помощник",NotificationManager.IMPORTANCE_LOW);c.setDescription("Показывает, что плавающая кнопка Smart Brain активна.");((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c);}
  Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());PendingIntent pi=null;if(open!=null){open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);pi=PendingIntent.getActivity(this,7821,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
  b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Smart Brain · плавающая кнопка").setContentText("Нажми кнопку поверх приложений, чтобы открыть быстрые действия.").setOngoing(true).setOnlyAlertOnce(true);if(pi!=null)b.setContentIntent(pi);startForeground(7822,b.build());
 }
 private GradientDrawable shape(int color,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(radius);d.setStroke(1,0x665d7eea);return d;}
 private TextView text(String value,int size,int color){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);t.setGravity(Gravity.CENTER);t.setPadding(12,10,12,10);return t;}
 private Button action(String label){Button b=new Button(this);b.setText(label);b.setTextColor(Color.WHITE);b.setTextSize(12);b.setAllCaps(false);b.setBackground(shape(0xff202d4a,18));return b;}
 private void buildOverlay(){
  root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);root.setPadding(8,8,8,8);root.setBackground(shape(0xf2111b30,24));
  bubble=text("✦",25,Color.WHITE);bubble.setTypeface(Typeface.DEFAULT_BOLD);bubble.setBackground(shape(0xff6556df,100));bubble.setElevation(12f);root.addView(bubble,new LinearLayout.LayoutParams(58,58));
  panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(8,8,8,8);panel.setVisibility(View.GONE);
  TextView title=text("SMART BRAIN",12,0xffcbd7ff);title.setTypeface(Typeface.DEFAULT_BOLD);panel.addView(title);
  Button open=action("Открыть Smart Brain");panel.addView(open);
  Button inspect=action("Прочитать экран");panel.addView(inspect);
  preview=text("Экран ещё не прочитан.",11,0xffdce5ff);preview.setGravity(Gravity.START);preview.setMaxWidth(250);preview.setMaxLines(8);panel.addView(preview);
  Button hide=action("Скрыть кнопку");panel.addView(hide);
  root.addView(panel,new LinearLayout.LayoutParams(260,WindowManager.LayoutParams.WRAP_CONTENT));
  int type=Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE;
  params=new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT,WindowManager.LayoutParams.WRAP_CONTENT,type,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
  params.gravity=Gravity.TOP|Gravity.END;params.x=12;params.y=260;
  try{wm.addView(root,params);}catch(Exception e){stopSelf();return;}
  bubble.setOnClickListener(v->{expanded=!expanded;panel.setVisibility(expanded?View.VISIBLE:View.GONE);});
  open.setOnClickListener(v->{Intent i=getPackageManager().getLaunchIntentForPackage(getPackageName());if(i!=null){i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);startActivity(i);} });
  inspect.setOnClickListener(v->{SmartBrainAccessibilityService s=SmartBrainAccessibilityService.getInstance();if(s==null){preview.setText("Служба специальных возможностей не подключена.");return;}StringBuilder out=new StringBuilder();List<String[]> rows=s.snapshot(12);for(String[] row:rows){String value=row[0].isEmpty()?row[1]:row[0];if(value!=null&&!value.trim().isEmpty()){if(out.length()>0)out.append("\n");out.append(value.trim());}}preview.setText(out.length()==0?"На экране нет доступного для чтения текста.":out.toString());});
  hide.setOnClickListener(v->stopSelf());
  bubble.setOnTouchListener(new View.OnTouchListener(){float downX,downY,startX,startY;boolean moved;public boolean onTouch(View v,MotionEvent e){switch(e.getAction()){case MotionEvent.ACTION_DOWN:downX=e.getRawX();downY=e.getRawY();startX=params.x;startY=params.y;moved=false;return true;case MotionEvent.ACTION_MOVE:float dx=e.getRawX()-downX,dy=e.getRawY()-downY;if(Math.abs(dx)>6||Math.abs(dy)>6)moved=true;if(moved){params.x=Math.max(0,(int)(startX-dx));params.y=Math.max(0,(int)(startY+dy));try{wm.updateViewLayout(root,params);}catch(Exception ignored){}}return true;case MotionEvent.ACTION_UP:if(!moved)bubble.performClick();return true;}return false;}});
 }
 @Override public int onStartCommand(Intent i,int flags,int startId){return START_STICKY;}
 @Override public void onDestroy(){running=false;if(wm!=null&&root!=null)try{wm.removeView(root);}catch(Exception ignored){}root=null;super.onDestroy();}
 @Override public IBinder onBind(Intent i){return null;}
}