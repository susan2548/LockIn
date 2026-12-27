package local.lockin.widgets;
import android.app.Activity;
import android.appwidget.*;
import android.content.ComponentName;
import android.os.Bundle;
import android.widget.*;

/** Test AVD only. Host three copies of the shipping RemoteViews and expose real click targets. */
public final class Host extends Activity {
    AppWidgetHost host;
    public void onCreate(Bundle saved){
        super.onCreate(saved);
        host=new AppWidgetHost(this,240);
        host.deleteHost();
        AppWidgetManager manager=AppWidgetManager.getInstance(this);
        ComponentName widget=new ComponentName("th.studypace.shadow","th.studypace.app.ShadowWidget");
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(18,15,18,15);
        setContentView(box);
        final float density = getResources().getDisplayMetrics().density;
        int[][] sizes = getIntent().getBooleanExtra("narrow",false)
                ? new int[][]{{134,110},{203,130},{203,288}}
                : new int[][]{{158,140},{339,158},{339,288}};
        for(int[] size:sizes){
            int id=host.allocateAppWidgetId();
            Bundle options=new Bundle();
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,size[0]);
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH,size[0]);
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,size[1]);
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,size[1]);
            if(!manager.bindAppWidgetIdIfAllowed(id,widget,options)){
                TextView text=new TextView(this);text.setText("Widget unavailable");box.addView(text);return;
            }
            AppWidgetHostView view=host.createView(this,id,manager.getAppWidgetInfo(id));
            view.setPadding(0,0,0,0);
            // Launcher options are in dp. LayoutParams are physical pixels.
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(
                    Math.round(size[0]*density), Math.round(size[1]*density));
            lp.topMargin=18;
            box.addView(view,lp);
        }
    }
    protected void onStart(){super.onStart();host.startListening();}
    protected void onStop(){host.stopListening();super.onStop();}
    protected void onDestroy(){host.deleteHost();super.onDestroy();}
}
