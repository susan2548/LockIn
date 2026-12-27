package th.studypace.app;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.TextView;

/** Exercise the real Android view with a fixed clock, no accessibility service or other apps. */
public final class Probe extends Activity {
    private static TextView find(View view, String prefix) {
        if (view instanceof TextView && ((TextView) view).getText().toString().startsWith(prefix))
            return (TextView)view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i=0; i<group.getChildCount(); i++) {
                TextView match = find(group.getChildAt(i), prefix);
                if (match!=null) return match;
            }
        }
        return null;
    }

    private static TextView expect(GuardPage page, String prefix) {
        TextView label = find(page, prefix);
        if (label==null) throw new AssertionError("Missing label " + prefix);
        return label;
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        GuardPage page = new GuardPage(this, getPackageName(), "แอปตัวอย่าง", "อ่านหนังสือ",
                true, 5, 0, n->{}, n->{}, this::finish);
        setContentView(page);
        page.post(()->{
            page.updateTime(8*60000);
            expect(page,"เลือกเวลาพักดู").performClick();
            expect(page,"ถ้าเริ่มตอนนี้ พักได้ถึง");
            expect(page,"เริ่มพักดู 5 นาที");
            page.updateTime(131500);
            expect(page,"พักได้อีก 2:12 นาที จนจบรอบ");
            if (!(expect(page,"พักจนจบรอบโฟกัส") instanceof Button)) throw new AssertionError();
            page.dismissDuration();
            page.updateTime(12*60000);
            expect(page,"เลือกเวลาพักดู").performClick();
            expect(page,"เริ่มพักดู 5 นาที");
            page.updateTime(131500);
            expect(page,"พักจนจบรอบโฟกัส");
            android.util.Log.i("LockInProbe","PASS focus break, capped countdown, dismiss and reopen");
        });
    }
}

// GuardArt only needs a sample rank. There is no user database in this package.
final class Store {
    static String section(android.content.Context context, String key) {
        return "{\"rank\":3}";
    }
}
