"""Build a standalone test Activity with no service, permissions or real user data."""
from pathlib import Path
import shutil
import sys
import tempfile

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root.parents[1]))
import build_apk as apk

out = apk.ROOT / "work" / "shadow"
out.mkdir(parents=True, exist_ok=True)
source = apk.APP
with tempfile.TemporaryDirectory(dir=out) as temp:
    apk.ROOT = Path(temp)
    apk.APP = apk.ROOT / "probe"
    java = apk.APP / "java"
    java.mkdir(parents=True)
    for name in ("GuardPage.java", "GuardArt.java"):
        shutil.copy2(source / "java/th/studypace/app" / name, java)
    shutil.copy2(root / "Probe.java", java)
    (apk.APP / "assets").mkdir()
    shutil.copy2(source / "assets/ranks.png", apk.APP / "assets")
    (apk.APP / "AndroidManifest.xml").write_text("""<manifest xmlns:android="http://schemas.android.com/apk/res/android"
        package="local.lockin.guardpage" android:versionCode="1">
        <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="34"/>
        <application android:label="GuardPage test" android:theme="@android:style/Theme.Material.NoActionBar">
        <activity android:name="th.studypace.app.Probe" android:exported="true"/>
        </application></manifest>""", encoding="utf-8")
    apk.build(out / "guard-page-test.apk", "35", "35.0.0")
