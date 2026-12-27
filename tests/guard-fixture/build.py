"""Build offline Android link fixtures. Use only on a disposable test AVD."""
from pathlib import Path
import os, sys, shutil, tempfile, secrets, subprocess
src=Path(__file__).resolve().parent
sys.path.insert(0,str(src.parents[1]))
import build_apk as apk
out=apk.ROOT / "work" / "shadow" / "fixtures"
out.mkdir(exist_ok=True,parents=True)
def fixture_key(work):
    key=out/"fixture.jks"
    password=out/"fixture.pass"
    if not key.exists():
        password.write_text(secrets.token_hex(12))
        subprocess.run(["keytool","-genkeypair","-keystore",str(key),"-storepass",password.read_text(),"-alias","demo","-keyalg","RSA","-validity","20","-dname","CN=Local Test"],check=True)
    return key,"demo",dict(os.environ,STUDYPACE_STORE_PASS=password.read_text())
apk.get_signer=fixture_key
for role in ["source","destination"]:
    with tempfile.TemporaryDirectory(dir=out) as root:
        apk.APP=Path(root)
        shutil.copytree(src/"java",apk.APP/"java")
        (apk.APP/"assets").mkdir()
        link="" if role=="source" else """<intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="lockintest" android:host="post"/></intent-filter>"""
        (apk.APP/"AndroidManifest.xml").write_text(f"""<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="local.lockin.{role}" android:versionCode="1">
        <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="34"/>
        <application android:label="Test {role}" android:theme="@android:style/Theme.Material.NoActionBar">
         <activity android:name="local.lockin.demo.Route" android:exported="true">
          <intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>{link}
         </activity>
         <activity android:name="local.lockin.demo.Route$Redirect" android:exported="false"/>
         <activity android:name="local.lockin.demo.Route$Post" android:exported="false"/>
        </application></manifest>""")
        apk.build(out/(role+".apk"),"35","35.0.0")
