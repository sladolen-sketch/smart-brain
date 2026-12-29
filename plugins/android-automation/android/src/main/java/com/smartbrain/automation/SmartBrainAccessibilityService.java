package com.smartbrain.automation;
import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.os.Bundle;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
public class SmartBrainAccessibilityService extends AccessibilityService {
 private static volatile SmartBrainAccessibilityService instance;
 public static SmartBrainAccessibilityService getInstance(){return instance;}
 @Override public void onServiceConnected(){super.onServiceConnected();instance=this;}
 @Override public void onAccessibilityEvent(AccessibilityEvent event){}
 @Override public void onInterrupt(){}
 @Override public void onDestroy(){if(instance==this)instance=null;super.onDestroy();}
 public String activePackage(){AccessibilityNodeInfo root=getRootInActiveWindow();return root==null?"":safe(root.getPackageName());}
 public List<AccessibilityNodeInfo> find(String text,String viewId,String description){List<AccessibilityNodeInfo> out=new ArrayList<>();AccessibilityNodeInfo root=getRootInActiveWindow();if(root!=null)collect(root,text,viewId,description,out,0);return out;}
 private void collect(AccessibilityNodeInfo n,String text,String id,String desc,List<AccessibilityNodeInfo> out,int depth){if(n==null||depth>30||out.size()>30)return;String t=safe(n.getText()),d=safe(n.getContentDescription()),v=safe(n.getViewIdResourceName());boolean match=(text.isEmpty()||text.equals(t))&&(id.isEmpty()||id.equals(v))&&(desc.isEmpty()||desc.equals(d));if(match)out.add(n);for(int i=0;i<n.getChildCount();i++)collect(n.getChild(i),text,id,desc,out,depth+1);}
 public JSONArray snapshotJson(int limit){JSONArray out=new JSONArray();for(String[] row:snapshot(limit)){try{JSONObject n=new JSONObject();n.put("text",row[0]);n.put("description",row[1]);n.put("viewId",row[2]);n.put("clickable","1".equals(row[3]));n.put("editable","1".equals(row[4]));n.put("password","1".equals(row[5]));n.put("className",row[6]);out.put(n);}catch(Exception ignored){}}return out;}
 public List<String[]> snapshot(int limit){List<String[]> out=new ArrayList<>();AccessibilityNodeInfo root=getRootInActiveWindow();if(root!=null)snapshotNode(root,out,limit,0);return out;}
 private void snapshotNode(AccessibilityNodeInfo n,List<String[]> out,int limit,int depth){if(n==null||depth>30||out.size()>=limit)return;boolean pw=n.isPassword();String t=pw?"":safe(n.getText()),d=pw?"":safe(n.getContentDescription()),id=safe(n.getViewIdResourceName());if(!t.isEmpty()||!d.isEmpty()||!id.isEmpty()||n.isClickable()||n.isEditable())out.add(new String[]{t,d,id,n.isClickable()?"1":"0",n.isEditable()?"1":"0",pw?"1":"0",safe(n.getClassName())});for(int i=0;i<n.getChildCount();i++)snapshotNode(n.getChild(i),out,limit,depth+1);}
 public static String safe(CharSequence v){return v==null?"":v.toString();}
 public boolean click(AccessibilityNodeInfo n){return n!=null&&n.isEnabled()&&n.performAction(AccessibilityNodeInfo.ACTION_CLICK);}
 public boolean setText(AccessibilityNodeInfo n,String value){if(n==null||!n.isEnabled()||!n.isEditable()||n.isPassword())return false;Bundle b=new Bundle();b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,value);return n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,b);}
 public boolean setSecret(AccessibilityNodeInfo n,String value){if(n==null||!n.isEnabled()||!n.isEditable()||!n.isPassword())return false;Bundle b=new Bundle();b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,value);return n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,b);}
 public boolean scroll(AccessibilityNodeInfo n,boolean forward){return n!=null&&n.isEnabled()&&n.performAction(forward?AccessibilityNodeInfo.ACTION_SCROLL_FORWARD:AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD);}
}
