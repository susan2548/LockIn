package th.studypace.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.util.LruCache;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapRegionDecoder;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Read-only dashboard. Each shortcut opens the normal in-app flow for confirmation. */
public final class ShadowWidget extends AppWidgetProvider {
    private static final String PREF="shadow_widget";
    private static final ExecutorService worker=Executors.newSingleThreadExecutor();
    private static final LruCache<String,Bitmap> icons=new LruCache<>(4);
    private static final int[] ROWS={R.id.sw_item0,R.id.sw_item1,R.id.sw_item2};

    static void publish(Context c,String snapshot) {
        if(snapshot==null || snapshot.length()>32768)return;
        worker.execute(()->{
            SharedPreferences cache=c.getSharedPreferences(PREF,Context.MODE_PRIVATE);
            if(snapshot.equals(cache.getString("state","")))return;
            cache.edit().putString("state",snapshot).apply();
            refresh(c);
        });
    }
    @Override public void onReceive(Context c,Intent intent) {
        String action=intent.getAction();
        if(AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(action)
                ||AppWidgetManager.ACTION_APPWIDGET_OPTIONS_CHANGED.equals(action)
                ||Intent.ACTION_DATE_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action)){
            final PendingResult result=goAsync();
            Context app=c.getApplicationContext();
            worker.execute(()->{try{refresh(app);}finally{if(result!=null)result.finish();}});
        } else super.onReceive(c,intent);
    }
    private static void refresh(Context c) {
        AppWidgetManager manager=AppWidgetManager.getInstance(c);
        if(manager==null)return;
        int[] ids=manager.getAppWidgetIds(new ComponentName(c,ShadowWidget.class));
        if(ids.length==0)return;
        JSONObject state;
        try{state=new JSONObject(c.getSharedPreferences(PREF,0).getString("state","{}"));}
        catch(JSONException ex){state=new JSONObject();}
        for(int id:ids){
            Bundle options=manager.getAppWidgetOptions(id);
            boolean landscape=c.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
            int width=options.getInt(landscape?AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH:AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,240);
            int height=options.getInt(landscape?AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT:AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,
                    options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,120));
            try{manager.updateAppWidget(id,render(c,state,width,height));}
            catch(IllegalArgumentException ignored){/* removed during update */}
        }
    }
    private static void show(RemoteViews v,int id,boolean shown) {
        v.setViewVisibility(id,shown?View.VISIBLE:View.GONE);
    }
    private static void link(Context c,RemoteViews v,int id,String route) {
        Intent intent=AppRoutes.open(c,route).setAction(Intent.ACTION_VIEW)
                .setData(new Uri.Builder().scheme("lockin").authority("dashboard").appendPath(route).build())
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(id,PendingIntent.getActivity(c,0,intent,
                PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
    }
    private static void portrait(Context c,RemoteViews v,int view,String file,int tile) {
        String key=file+tile;
        Bitmap hit=icons.get(key);
        if(hit!=null){v.setImageViewBitmap(view,hit);return;}
        try(InputStream in=c.getAssets().open(file)){
            BitmapRegionDecoder decoder=BitmapRegionDecoder.newInstance(in,false);
            try{
                int w=decoder.getWidth()/3,h=decoder.getHeight()/2;
                int x=tile%3*w,y=tile/3*h;
                BitmapFactory.Options options=new BitmapFactory.Options();
                options.inSampleSize=Math.max(1,w/128);
                Bitmap bitmap=decoder.decodeRegion(new Rect(x,y,x+w,y+h),options);
                if(bitmap!=null){icons.put(key,bitmap);v.setImageViewBitmap(view,bitmap);}
            } finally {decoder.recycle();}
        } catch(IOException ignored){/* the app icon is the default */}
    }
    private static int labelWidth(DisplayMetrics metrics, String text, int sp, int style) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setTypeface(Typeface.defaultFromStyle(style));
        paint.setTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, metrics));
        return 4 + (int)Math.ceil(paint.measureText(text) / metrics.density);
    }
    static RemoteViews render(Context c,JSONObject state,int width,int height) {
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.shadow_widget);
        link(c,v,R.id.sw_panel,"widget");
        // Launchers often reapply a RemoteViews over its previous tree.
        // Always clear optional rows, even on a smaller layout or a new day.
        for(int row:ROWS)show(v,row,false);
        show(v,R.id.sw_details,false);
        show(v,R.id.sw_ally,false);
        boolean avatar=width>=134 && height>=92;
        if(!state.has("date")){
            show(v,R.id.sw_avatar,avatar);
            v.setImageViewResource(R.id.sw_avatar,R.mipmap.lockin);
            v.setTextViewText(R.id.sw_rank,"LOCK IN");
            v.setTextViewText(R.id.sw_xp,"เริ่มฝึก");
            v.setTextViewText(R.id.sw_status,"แตะเพื่อเปิดเควสวันนี้");
            v.setProgressBar(R.id.sw_bar,100,0,false);
            link(c,v,R.id.sw_avatar,"widget");
            return v;
        }
        boolean wide=width>=203,big=wide&&height>=222;
        int rank=Math.max(0,Math.min(5,state.optInt("rank")));
        String title="EDCBAS".substring(rank,rank+1)+" · LV."+state.optInt("level",1);
        boolean current=LocalDate.now().toString().equals(state.optString("date"));
        int pct=state.optInt("xp")%100;
        String xp=pct+" / 100 XP";
        int ally=current && big?state.optInt("companion",-1):-1;
        boolean companion=ally>=0 && ally<=6;
        // The launcher passes dp. Reserve the label widths before fitting optional art.
        DisplayMetrics metrics=c.getResources().getDisplayMetrics();
        int style=Typeface.BOLD_ITALIC;
        int needed=Math.max(labelWidth(metrics,title,14,style),labelWidth(metrics,xp,11,Typeface.NORMAL));
        int room=width-20; // 10dp panel padding on either side
        if (avatar && room>=51+needed) room-=51;
        else avatar=false;
        if (companion && room>=52+needed) room-=52;
        else companion=false;
        String branded="LOCK IN  /  "+title;
        show(v,R.id.sw_avatar,avatar);
        v.setTextViewText(R.id.sw_rank,wide && room>=labelWidth(metrics,branded,14,style)?branded:title);
        v.setTextViewText(R.id.sw_xp,xp);
        v.setProgressBar(R.id.sw_bar,100,pct,false);
        if(avatar)portrait(c,v,R.id.sw_avatar,"ranks.png",rank);
        link(c,v,R.id.sw_avatar,"widget-player");
        v.setTextViewText(R.id.sw_status,current?state.optInt("streak")+" วัน  ·  "+state.optInt("done")+"/"+state.optInt("total")+(wide?" เควสวันนี้":""):"แตะเพื่ออัปเดต");
        if(!current || !wide)return v;
        JSONArray items=state.optJSONArray("items");
        int count=height>=262?3:height>=(big?236:148)?2:1;
        for(int i=0;items!=null && i<Math.min(count,items.length());i++){
            JSONObject item=items.optJSONObject(i);
            if(item==null)continue;
            show(v,ROWS[i],true);
            v.setTextViewText(ROWS[i],(item.optBoolean("timed")?"▶  ":"＋  ")+item.optString("title")
                    +"   "+item.optString("amount")+"/"+item.optString("goal")+" "+item.optString("unit"));
            link(c,v,ROWS[i],"widget-item:"+item.optString("id"));
        }
        if(big){
            show(v,R.id.sw_details,true);
            v.setTextViewText(R.id.sw_boss,state.optString("boss"));
            String challenge=state.optString("challenge");
            v.setTextViewText(R.id.sw_challenge,challenge.isEmpty()?"Challenge 66 วัน · ยังไม่ได้เริ่ม":challenge);
            v.setTextViewText(R.id.sw_train,state.optBoolean("training")?"ฝึกเซตต่อ  ›":"ฝึกแบบแบ่งเซต  ›");
            link(c,v,R.id.sw_train,"widget-train");
            if(companion){
                show(v,R.id.sw_ally,true);
                portrait(c,v,R.id.sw_ally,ally==0?"relics.png":"wardens.png",Math.max(0,ally-1));
                link(c,v,R.id.sw_ally,"widget-player");
            }
        }
        return v;
    }
}
