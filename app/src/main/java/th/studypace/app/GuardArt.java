package th.studypace.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapRegionDecoder;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;

import org.json.JSONObject;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A decorative, read-only portrait. Only one 512px tile is kept between interruptions. */
final class GuardArt extends View {
    private static final ExecutorService loader = Executors.newSingleThreadExecutor();
    private static volatile Portrait cached;
    private static final int INK = 0xff030b18;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final float density;
    private final boolean compact;
    private final RectF image = new RectF();
    private final Path mark = new Path();
    private Portrait portrait;
    private int artAlpha = 255;
    private LinearGradient shade, base, edge;
    private final Typeface logo = Typeface.create("sans-serif-black", Typeface.ITALIC);
    private final Typeface strong = Typeface.create("sans-serif", Typeface.BOLD);

    private static final class Portrait {
        final Bitmap tile;
        final int rank;
        Portrait(int r, Bitmap b) { rank=r; tile=b; }
    }

    GuardArt(Context context, boolean compact) {
        super(context);
        density=getResources().getDisplayMetrics().density;
        this.compact=compact;
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        Context app=context.getApplicationContext();
        loader.execute(()->{
            int rank=-1;
            try {
                String game=Store.section(app,"realm");
                if (game.startsWith("{"))rank=new JSONObject(game).optInt("rank",-1);
            } catch (org.json.JSONException | RuntimeException ignored) {}
            if (rank<0 || rank>5)rank=-1;
            Portrait art=cached;
            if (art==null || art.rank!=rank) {
                int index=rank<0?3:rank;
                try(InputStream stream=app.getAssets().open("ranks.png")) {
                    BitmapRegionDecoder decoder=BitmapRegionDecoder.newInstance(stream,false);
                    try {
                        int s=decoder.getWidth()/3;
                        int x=index%3*s, y=index/3*s;
                        art=new Portrait(rank,decoder.decodeRegion(new Rect(x,y,x+s,y+s),null));
                        cached=art;
                    } finally { decoder.recycle(); }
                } catch (IOException | RuntimeException ignored) { return; }
            }
            final Portrait result=art;
            post(()->{
                portrait=result;
                if (!compact && ValueAnimator.areAnimatorsEnabled()) {
                    ValueAnimator glow = ValueAnimator.ofInt(135, 255);
                    glow.setDuration(330);
                    glow.addUpdateListener(a -> {
                        artAlpha = (int) a.getAnimatedValue();
                        invalidate();
                    });
                    glow.start();
                } else invalidate();
            });
        });
    }

    @Override protected void onMeasure(int w,int h) {
        int width=MeasureSpec.getSize(w);
        float screen=getResources().getConfiguration().screenHeightDp*density;
        float height=compact?Math.min(178*density,screen*.22f):
                Math.min(Math.min(width*.95f,screen*.44f),412*density);
        setMeasuredDimension(width,Math.round(height));
    }

    @Override protected void onSizeChanged(int w,int h,int oldWidth,int oldHeight) {
        super.onSizeChanged(w,h,oldWidth,oldHeight);
        float size=Math.min(w*.98f,h*(compact?1.65f:1.18f));
        float left=(w-size)/2f+Math.min(w*.075f,42*density), top=compact?-size*.025f:0;
        image.set(left,top,left+size,top+size);
        base=new LinearGradient(0,0,w,h,0xff061327,0xff0d3059,Shader.TileMode.CLAMP);
        shade=new LinearGradient(0,h*.54f,0,h,Color.TRANSPARENT,INK,Shader.TileMode.CLAMP);
        edge=new LinearGradient(left,0,left+size,0,
            new int[]{0xff061327,0xff061327,0x00061327,0x00061327,0xff061327},
            new float[]{0,.205f,.36f,.88f,1},Shader.TileMode.CLAMP);
    }

    @Override protected void onDraw(Canvas c) {
        super.onDraw(c);
        float w=getWidth(),h=getHeight(),d=density;
        pen.setStyle(Paint.Style.FILL);
        pen.setShader(base);
        c.drawRect(0,0,w,h,pen);
        pen.setShader(null);
        pen.setAlpha(artAlpha);
        if(portrait!=null && portrait.tile!=null)c.drawBitmap(portrait.tile,null,image,pen);
        pen.setAlpha(255);
        pen.setShader(edge);
        c.drawRect(0,0,w,h,pen);
        pen.setShader(null);
        pen.setStrokeWidth(d*.65f);
        pen.setColor(0x19269cea);
        for(float x=0;x<w*.28f;x+=19*d)c.drawLine(x,0,x,h,pen);
        for(float y=0;y<h;y+=19*d)c.drawLine(0,y,w*.28f,y,pen);
        pen.setAlpha(255);
        pen.setShader(shade);
        c.drawRect(0,0,w,h,pen);
        pen.setShader(null);
        float x=22*d,y=43*d;
        pen.setTypeface(logo);
        pen.setTextSize(27*d);
        pen.setFakeBoldText(true);
        pen.setLetterSpacing(-.046f);
        pen.setColor(0xff459be6);
        c.drawText("LOCK IN",x,y+1.5f*d,pen);
        pen.setColor(0xfff2faff);
        c.drawText("LOCK IN",x,y,pen);
        pen.setFakeBoldText(false);
        pen.setColor(0xff40eafa);
        pen.setStrokeWidth(d*1.3f);
        c.drawLine(x,y+7*d,x+65*d,y+7*d,pen);
        if (!compact) {
            float center=w/2, middle=h-8*d, radius=4*d;
            pen.setColor(0x8848caf5);
            c.drawLine(center-60*d,middle,center-11*d,middle,pen);
            c.drawLine(center+11*d,middle,center+60*d,middle,pen);
            pen.setColor(0xff40eafa);
            c.save();
            c.rotate(45,center,middle);
            c.drawRect(center-radius,middle-radius,center+radius,middle+radius,pen);
            c.restore();
        }
        if(!compact && portrait!=null && portrait.rank>=0) {
            float cy=y+38*d,cx=x+9*d,r=8*d;
            mark.rewind();mark.moveTo(cx,cy-r);mark.lineTo(cx+r,cy);mark.lineTo(cx,cy+r);
            mark.lineTo(cx-r,cy);mark.close();
            pen.setStyle(Paint.Style.STROKE);pen.setStrokeWidth(1.8f*d);
            c.drawPath(mark,pen);
            pen.setStyle(Paint.Style.FILL);
            pen.setLetterSpacing(.045f);
            pen.setTypeface(strong);
            pen.setTextSize(14*d);
            pen.setColor(0xffd5f4ff);
            c.drawText("RANK "+ "EDCBAS".charAt(portrait.rank),x+26*d,cy+5*d,pen);
        }
    }
}
