"""Create a disposable launcher host separately from the user APK."""
from pathlib import Path
import sys
import shutil
import tempfile
root = Path(__file__).resolve().parent
sys.path.insert(0, str(root.parents[1]))
import build_apk as apk
out = apk.ROOT / "work/shadow"
out.mkdir(exist_ok=True, parents=True)
with tempfile.TemporaryDirectory(dir=out) as tmp:
    apk.APP = Path(tmp)
    shutil.copytree(root/"java", apk.APP/"java")
    shutil.copy(root/"AndroidManifest.xml", apk.APP)
    (apk.APP/"assets").mkdir()
    apk.build(out/"widget-test.apk", "35", "35.0.0")
