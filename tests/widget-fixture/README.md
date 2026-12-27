# Android widget host test

Use a disposable test emulator with the signed Shadow app installed, a test character and at least two unfinished quests. This fixture hosts three Android RemoteViews. It is separate from the shipping APK.

```powershell
python tests/widget-fixture/build.py
adb -s emulator-5572 emu avd name
# Check this is the LockIn_Test AVD before continuing
adb -s emulator-5572 install -r work/shadow/widget-test.apk
adb -s emulator-5572 shell appwidget grantbind --package local.lockin.widgets --user 0
adb -s emulator-5572 shell am start -W -n local.lockin.widgets/.Host
```

Use an emulator with at least 390 × 844 dp of space. Sizes are converted at the current screen density. Tap an unfinished quantity row, complete the quest and bring the same host task to the front. Verify the count and XP change and the completed row disappears where previously visible. Tap a timed row and check it opens a focus session. The large training link should open the set editor or resume the current workout.

Relaunch the fixture with `adb -s emulator-5572 shell am start -S -W -n local.lockin.widgets/.Host --ez narrow true` to check rank and XP labels at the 134 dp and 203 dp layout thresholds. After the test, revoke the fixture grant and uninstall the host.

```powershell
adb -s emulator-5572 shell appwidget revokebind --package local.lockin.widgets --user 0
adb -s emulator-5572 uninstall local.lockin.widgets
```
