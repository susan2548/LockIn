package th.studypace.app;

public final class GateTimingTest {
    private static void expect(long actual, long expected) {
        if(actual!=expected)throw new AssertionError("Expected "+expected+" but got "+actual);
    }
    public static void main(String[] args) {
        GateTiming t = new GateTiming();
        expect(t.delay("reader",0,true),210);
        expect(t.delay("reader",125,false),85);
        expect(t.delay("reader",210,false),0);
        t.clear();
        // Two redirects. The first callback and polling must not start a second gate.
        expect(t.delay("social",300,true),210);
        expect(t.delay("social",430,true),210);
        expect(t.delay("social",560,true),210);
        expect(t.delay("social",700,false),70);
        expect(t.delay("social",770,false),0);
        t.clear();
        for(int i=0;i<520;i+=10) if(t.delay("busy",1000+i,true)<=0)throw new AssertionError();
        expect(t.delay("busy",1520,true),0);
        expect(t.delay("different",1530,true),210);
        t.lost("different",1700);
        expect(t.delay("different",1710,false),380);
        expect(t.delay("different",1800,true),380);
        expect(t.delay("different",2180,false),0);
        t.clear();
        expect(t.delay("same",3100,true),210);
        t.clear();
        expect(t.delay("same",3220,false),210);
        t.lost("same",3300);
        expect(t.delay("same",6000,true),210);
        t.clear();
        t.enteringFromApp(true);
        expect(t.delay("link",7000,true),540);
        expect(t.delay("link",7410,true),760);
        expect(t.delay("link",7860,true),690);
        expect(t.delay("link",8550,true),0);
        t.clear();
        expect(t.delay("launcher",8500,true),210);
        t.sameAppWindow("launcher");
        expect(t.delay("launcher",8650,true),760);
        expect(t.delay("launcher",9410,false),0);
        System.out.println("PASS direct / redirects / bounded delay / switch / displacement / cancel / return");
    }
}
