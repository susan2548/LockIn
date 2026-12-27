package local.lockin.demo;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.util.Log;
import android.widget.TextView;

/** Local, offline app-link scenarios. The same code runs as two separate packages. */
public class Route extends Activity {
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Intent in=getIntent();
        String mode=in.getStringExtra("route");
        if(mode==null)mode="direct";
        int step=in.getIntExtra("step",0);
        boolean source=getPackageName().endsWith(".source");
        final String name=source?"Message":step==0?"Link":step==1?"Redirect":"Post 42";
        TextView view=new TextView(this);
        view.setText(name+" "+mode);
        view.setGravity(17);
        view.setTextSize(25f);
        setContentView(view);
        Log.i("RouteCase",name+" "+mode);
        if(saved!=null)return;
        if(source){
            if("stay".equals(mode))return;
            Intent link=new Intent(Intent.ACTION_VIEW,Uri.parse("lockintest://post/42"));
            link.setPackage("local.lockin.destination");
            link.putExtra("route",mode);
            if("external".equals(mode))link.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            new Handler().postDelayed(()->startActivity(link),350);
        }else if(step<2 && !"direct".equals(mode)){
            Intent hop=new Intent(this,step==0?Redirect.class:Post.class);
            hop.putExtra("step",step+1);
            hop.putExtra("route",mode);
            if("bounce".equals(mode)&&step==0){
                Intent other=new Intent().setClassName("local.lockin.source",Route.class.getName());
                other.putExtra("route","stay");
                new Handler().postDelayed(()->startActivity(other),80);
                return;
            }
            new Handler().postDelayed(()->startActivity(hop),"slow".equals(mode)?440:130);
        }
    }
    public static final class Redirect extends Route {}
    public static final class Post extends Route {}
}
