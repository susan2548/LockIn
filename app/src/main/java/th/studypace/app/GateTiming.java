package th.studypace.app;

/**
 * One pending gate per uninterrupted visit. A link can briefly open several
 * activities; wait for a quiet window, bounded even if events keep arriving.
 * All times are monotonic and accessed on the service main thread.
 */
final class GateTiming {
    static final long QUIET_MS = 210, LIMIT_MS = 520;
    private String candidate = "", displaced = "";
    private long first, last, lostAt;
    private boolean crossing, redirected;

    void enteringFromApp(boolean value) { crossing = value; }

    void sameAppWindow(String pkg) {
        if (candidate.equals(pkg)) {
            crossing = true;
            redirected = true;
        }
    }

    void clear() {
        candidate = "";
        displaced = "";
        crossing = false;
        redirected = false;
    }

    void lost(String pkg, long time) {
        candidate = "";
        displaced = pkg;
        lostAt = time;
    }

    long delay(String pkg, long time, boolean windowChange) {
        if (!candidate.equals(pkg)) {
            candidate = pkg;
            first = last = time;
            redirected = false;
        } else if (windowChange) {
            if (time - first >= 90) redirected = true;
            last = time;
        }
        boolean retry = displaced.equals(pkg) && first - lostAt < 1500;
        long quiet = crossing ? (redirected ? 760 : 540) : retry ? 380 : QUIET_MS;
        long limit = crossing ? 1550 : retry ? 720 : LIMIT_MS;
        return Math.max(0, Math.min(first + limit, last + quiet) - time);
    }
}
