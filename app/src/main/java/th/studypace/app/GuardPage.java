package th.studypace.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.inputmethod.InputMethodManager;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.content.pm.PackageManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.Locale;
import java.util.function.IntConsumer;

/** Interruption page above the selected app. The system navigation stays accessible. */
final class GuardPage extends FrameLayout {
    private static final int MIDNIGHT = 0xff030b18;
    private static final int PAPER = 0xfff9faff;
    private static final int BLUE = 0xff3df3ff;
    private static final int MUTED = 0xffc0cce2;
    private final TextView remaining;
    private final boolean activeFocus;
    private ScrollView durationPane;
    private Button durationTrigger;
    private long focusMillisLeft;
    private Runnable refreshBreakSummary;

    GuardPage(Context context, String pkg, String appName, String task, boolean inFocus, int minutes, int questMinutes,
              IntConsumer backToTask, IntConsumer allow, Runnable goHome) {
        super(context);
        activeFocus = inFocus;
        setBackgroundColor(MIDNIGHT);
        setClickable(true);
        ScrollView scroll = new ScrollView(context);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        addView(scroll, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout layout = new LinearLayout(context);
        layout.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(layout, new ScrollView.LayoutParams(-1, -2));
        layout.addView(new GuardArt(context, false), new LinearLayout.LayoutParams(-1, -2));
        LinearLayout column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER_HORIZONTAL);
        int inset = Math.max(dp(22), (getResources().getDisplayMetrics().widthPixels - dp(460)) / 2);
        column.setPadding(inset, 0, inset, dp(14));
        layout.addView(column, new LinearLayout.LayoutParams(-1, -2, 1));
        spacer(column, 10, 1);
        LinearLayout appLine = new LinearLayout(context);
        appLine.setGravity(Gravity.CENTER);
        GradientDrawable badge = new GradientDrawable();
        badge.setColor(0xff0b203a);
        badge.setStroke(dp(1), 0xff244c70);
        badge.setCornerRadius(dp(22));
        appLine.setBackground(badge);
        appLine.setPadding(dp(12), dp(7), dp(14), dp(7));
        ImageView appIcon = new ImageView(context);
        try {
            appIcon.setImageDrawable(context.getPackageManager().getApplicationIcon(pkg));
            appLine.addView(appIcon, new LinearLayout.LayoutParams(dp(24), dp(24)));
        } catch (PackageManager.NameNotFoundException ignored) {}
        TextView contextLabel = label("พักก่อนเข้า " + appName, 15, PAPER, false);
        contextLabel.setPadding(dp(8), 0, 0, 0);
        appLine.addView(contextLabel);
        column.addView(appLine, new LinearLayout.LayoutParams(-2, -2));
        String[] prompts = {"รอบนี้จะพิชิตเควสไหน?", "กลับไปลุยเควสกันไหม?", "ให้เวลากับสิ่งที่สำคัญ"};
        int prompt = (int) ((System.currentTimeMillis() / 60000L) % prompts.length);
        TextView heading = label(inFocus ? "กลับไปโฟกัสต่อไหม?" : prompts[prompt], 25, PAPER, true);
        heading.setPadding(0, dp(16), 0, dp(6));
        column.addView(heading, new LinearLayout.LayoutParams(-1, -2));
        if (!task.isEmpty()) {
            TextView goal = label("สิ่งที่ตั้งใจไว้ · " + task, 16, BLUE, false);
            goal.setMaxLines(3);
            goal.setEllipsize(android.text.TextUtils.TruncateAt.END);
            column.addView(goal);
        }
        remaining = label(inFocus ? "" : "เลือกเวลาโฟกัส หรือพักดูสักครู่", 15, inFocus ? BLUE : MUTED, inFocus);
        column.addView(remaining);
        spacer(column, 22, 2);

        addButton(column, inFocus ? "กลับไปทำต่อ" : questMinutes > 0 ? "ทำเควสต่อ · " + questMinutes + " นาที" : "เลือกเวลาโฟกัส", true,
                () -> { if (inFocus) backToTask.accept(0); else chooseDuration(true, questMinutes > 0 ? questMinutes : 5, backToTask); });
        spacer(column, 10, 0);
        addButton(column, "เลือกเวลาพักดู", false, () -> chooseDuration(false, minutes, allow));
        spacer(column, 6, 0);
        Button home = button("กลับหน้าหลักโทรศัพท์", goHome);
        home.setTextColor(MUTED);
        home.setTypeface(Typeface.DEFAULT);
        home.setBackground(new RippleDrawable(ColorStateList.valueOf(0x225975a0), null, null));
        column.addView(home, new LinearLayout.LayoutParams(-1, -2));
    }

    private void chooseDuration(boolean forFocus, int initial, IntConsumer commit) {
        if (durationPane != null) return;
        View focused = findFocus();
        durationTrigger = focused instanceof Button ? (Button) focused : null;
        getChildAt(0).setVisibility(GONE);
        Context ctx = getContext();
        durationPane = new ScrollView(ctx);
        durationPane.setFillViewport(true);
        addView(durationPane, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout layout = new LinearLayout(ctx);
        layout.setOrientation(LinearLayout.VERTICAL);
        durationPane.addView(layout, new ScrollView.LayoutParams(-1, -2));
        layout.addView(new GuardArt(ctx, true), new LinearLayout.LayoutParams(-1, -2));
        LinearLayout body = new LinearLayout(ctx);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setGravity(Gravity.CENTER_HORIZONTAL);
        body.setFocusableInTouchMode(true);
        int inset = Math.max(dp(22), (getResources().getDisplayMetrics().widthPixels - dp(460)) / 2);
        body.setPadding(inset, dp(6), inset, dp(20));
        layout.addView(body, new LinearLayout.LayoutParams(-1, -2, 1));
        TextView title = label(forFocus ? "เวลาโฟกัส" : "เวลาพักดู", 27, PAPER, true);
        body.addView(title);
        title.setPadding(0, 0, 0, dp(6));
        String description = forFocus ? "เลือกเวลาสำหรับรอบที่กำลังจะเริ่ม"
                : activeFocus ? "พักได้เฉพาะแอปนี้ เวลาพักยังนับเป็นเวลาโฟกัส" : "ใช้เวลาพักนี้ร่วมกันระหว่างแอปที่เลือกคั่น";
        body.addView(label(description, 15, MUTED, false));
        spacer(body, 18, 1);
        int limit = forFocus ? 240 : 120;
        body.addView(label("แตะตัวเลขเพื่อกำหนดเวลาเอง", 15, MUTED, false));
        EditText amount = new EditText(ctx);
        amount.setSingleLine(true);
        amount.setInputType(InputType.TYPE_CLASS_NUMBER);
        amount.setFilters(new InputFilter[]{new InputFilter.LengthFilter(3)});
        amount.setSelectAllOnFocus(true);
        amount.setContentDescription("ระยะเวลาเป็นนาที");
        amount.setGravity(Gravity.CENTER);
        amount.setTextSize(44);
        amount.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        amount.setTextColor(forFocus ? BLUE : 0xffd1baff);
        amount.setText(String.valueOf(Math.max(1, Math.min(initial, limit))));
        amount.setBackground(null);
        amount.setPadding(0, 0, 0, 0);
        int diameter = dp(Math.min(200, Math.max(154, getResources().getConfiguration().screenHeightDp * .24f)));
        FrameLayout dial = durationDial(ctx, forFocus);
        FrameLayout.LayoutParams digits = new FrameLayout.LayoutParams(diameter * 3 / 4, diameter / 2, Gravity.CENTER);
        digits.bottomMargin = dp(10);
        dial.addView(amount, digits);
        FrameLayout.LayoutParams unit = new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER);
        unit.topMargin = dp(30);
        dial.addView(label("นาที", 15, MUTED, false), unit);
        spacer(body, 10, 0);
        body.addView(dial, new LinearLayout.LayoutParams(diameter, diameter));
        spacer(body, 15, 0);
        LinearLayout choices = new LinearLayout(ctx);
        body.addView(choices, new LinearLayout.LayoutParams(-1, -2));
        int[] presets = forFocus ? new int[]{5,15,25,50} : new int[]{5,10,15,30};
        Button[] chips = new Button[presets.length];
        for (int i = 0; i < presets.length; i++) {
            int value = presets[i];
            Button chip = button(String.valueOf(value), () -> {
                amount.setText(String.valueOf(value));
                amount.setSelection(amount.length());
                body.requestFocus();
                hideKeyboard(amount);
            });
            chips[i] = chip;
            chip.setContentDescription(value + " นาที");
            LinearLayout.LayoutParams cell = new LinearLayout.LayoutParams(0, dp(48), 1);
            if (i > 0) cell.leftMargin = dp(6);
            choices.addView(chip, cell);
        }
        spacer(body, 8, 0);
        String range = "เลือกได้ 1–" + limit + " นาที";
        TextView hint = label(range, 14, MUTED, false);
        body.addView(hint);
        spacer(body, 20, 1);
        Button confirm = addButton(body, forFocus ? "เริ่มโฟกัส" : "เริ่มพักดู", true, () -> {
            int minutes = readMinutes(amount);
            if (minutes < 1 || minutes > limit) return;
            hideKeyboard(amount);
            commit.accept(minutes);
        });
        if (!forFocus) styleButton(confirm, true, true);
        spacer(body, 8, 0);
        addButton(body, "ย้อนกลับ", false, () -> dismissDuration());
        // Only an in-focus break uses wall-clock time. Outside a focus round the
        // shared allowance counts time in the selected apps, so it has no fixed end.
        if (activeFocus && !forFocus) {
            refreshBreakSummary = () -> {
                int value = readMinutes(amount);
                boolean valid = value >= 1 && value <= limit;
                boolean capped = valid && focusMillisLeft <= value * 60000L;
                String summary = range;
                if (capped) {
                    long seconds = (focusMillisLeft + 999) / 1000;
                    summary = String.format(Locale.US, "พักได้อีก %d:%02d นาที จนจบรอบ", seconds / 60, seconds % 60);
                } else if (valid) {
                    long until = System.currentTimeMillis() + value * 60000L;
                    summary = "ถ้าเริ่มตอนนี้ พักได้ถึง " + android.text.format.DateFormat.format("HH:mm", until) + " น.";
                }
                if (!summary.contentEquals(hint.getText())) {
                    hint.setTextColor(valid ? 0xffd1baff : MUTED);
                    hint.setText(summary);
                }
                String action = capped ? "พักจนจบรอบโฟกัส" : "เริ่มพักดู" + (valid ? " " + value + " นาที" : "");
                if (!action.contentEquals(confirm.getText())) confirm.setText(action);
            };
        }
        Runnable sync = () -> {
            int value = readMinutes(amount);
            boolean valid = value >= 1 && value <= limit;
            confirm.setEnabled(valid);
            confirm.setAlpha(valid ? 1f : .5f);
            if (refreshBreakSummary != null) refreshBreakSummary.run();
            else confirm.setText((forFocus ? "เริ่มโฟกัส" : "เริ่มพักดู") + (valid ? " " + value + " นาที" : ""));
            for (int i = 0; i < chips.length; i++) {
                boolean checked = value == presets[i];
                chips[i].setSelected(checked);
                styleButton(chips[i], checked, !forFocus);
            }
        };
        amount.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { sync.run(); }
            public void afterTextChanged(Editable s) {}
        });
        body.requestFocus();
        sync.run();
        title.sendAccessibilityEvent(android.view.accessibility.AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED);
    }

    /** Static clock face for the minute editor. Its central EditText stays editable. */
    private FrameLayout durationDial(Context context, boolean focus) {
        FrameLayout dial = new FrameLayout(context) {
            private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c) {
                super.onDraw(c);
                float center = getWidth() / 2f, radius = center - dp(6);
                stroke.setStyle(Paint.Style.STROKE);
                stroke.setStrokeWidth(dp(1));
                stroke.setColor(focus ? 0xff26608b : 0xff574580);
                c.drawCircle(center, center, center - dp(1), stroke);
                stroke.setColor(focus ? BLUE : 0xffc2a4ff);
                stroke.setStrokeWidth(dp(3));
                c.drawCircle(center, center, radius, stroke);
                stroke.setStrokeWidth(dp(1));
                c.save();
                for (int i = 0; i < 60; i++) {
                    stroke.setAlpha(i % 5 == 0 ? 220 : 110);
                    c.drawLine(center, dp(13), center, dp(i % 5 == 0 ? 21 : 17), stroke);
                    c.rotate(6, center, center);
                }
                c.restore();
            }
        };
        GradientDrawable face = new GradientDrawable();
        face.setShape(GradientDrawable.OVAL);
        face.setColor(focus ? 0xff08233c : 0xff171938);
        dial.setBackground(face);
        dial.setWillNotDraw(false);
        return dial;
    }

    private int readMinutes(EditText input) {
        try { return Integer.parseInt(input.getText().toString()); }
        catch (NumberFormatException invalid) { return 0; }
    }

    private void hideKeyboard(View anchor) {
        InputMethodManager keyboard = getContext().getSystemService(InputMethodManager.class);
        if (keyboard != null) keyboard.hideSoftInputFromWindow(anchor.getWindowToken(), 0);
    }

    boolean dismissDuration() {
        if (durationPane == null) return false;
        hideKeyboard(durationPane);
        removeView(durationPane);
        durationPane = null;
        refreshBreakSummary = null;
        getChildAt(0).setVisibility(VISIBLE);
        if (durationTrigger != null) durationTrigger.requestFocus();
        durationTrigger = null;
        return true;
    }

    void updateTime(long millis) {
        if (!activeFocus) return;
        focusMillisLeft = Math.max(0, millis);
        if (refreshBreakSummary != null) refreshBreakSummary.run();
        long seconds = (focusMillisLeft + 999) / 1000;
        remaining.setText(String.format(Locale.US, "เหลือเวลา %d:%02d นาที", seconds / 60, seconds % 60));
    }

    private void spacer(LinearLayout parent, int height, int weight) {
        parent.addView(new View(getContext()), new LinearLayout.LayoutParams(1, dp(height), weight));
    }

    private TextView label(String message, int size, int color, boolean bold) {
        TextView t = new TextView(getContext());
        t.setText(message);
        t.setTextColor(color);
        t.setTextSize(size);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private Button button(String title, Runnable click) {
        Button button = new Button(getContext());
        button.setText(title);
        button.setTextSize(17);
        button.setAllCaps(false);
        button.setTypeface(Typeface.DEFAULT_BOLD);
        button.setGravity(Gravity.CENTER);
        button.setPadding(dp(12), dp(10), dp(12), dp(10));
        button.setMinHeight(dp(52));
        button.setStateListAnimator(null);
        button.setOnClickListener(v -> click.run());
        return button;
    }

    private Button addButton(LinearLayout column, String title, boolean primary, Runnable action) {
        Button button = button(title, action);
        styleButton(button, primary, false);
        column.addView(button, new LinearLayout.LayoutParams(-1, -2));
        return button;
    }

    private void styleButton(Button button, boolean primary, boolean rest) {
        int[] colors = new int[]{0xff102942, 0xff0a1930};
        if (primary) colors = rest ? new int[]{0xffe3d8ff, 0xffc5acff, 0xffa889ff}
                                  : new int[]{0xff80fcff, BLUE, 0xff37bff9};
        GradientDrawable shape = new GradientDrawable(GradientDrawable.Orientation.TL_BR, colors);
        float r = dp(12), s = dp(4);
        shape.setCornerRadii(new float[]{r,r, s,s, r,r, s,s});
        shape.setStroke(dp(1), primary ? (rest ? 0xffdecfff : 0xff8afaff) : 0xff416387);
        button.setTextColor(primary ? MIDNIGHT : PAPER);
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x445975a0), shape, null));
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
