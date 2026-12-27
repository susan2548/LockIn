param([string]$tag="guard",[string[]]$modes=@("same","direct","external","bounce","slow","browser"))
$ErrorActionPreference="Stop"
$sdk="$env:LOCALAPPDATA\Android\Sdk"
$adb="$sdk\platform-tools\adb.exe"
function Invoke-ShadowAdb {& $adb -s emulator-5572 @args}
if("$(Invoke-ShadowAdb emu avd name)" -notmatch 'LockIn_Test'){ throw "Use only the test AVD" }
if("$(Invoke-ShadowAdb shell settings get secure enabled_accessibility_services)" -notmatch "th.studypace.shadow"){throw "Test AVD requires the Shadow service"}
$issues=@()
foreach ($m in $modes){
    Invoke-ShadowAdb shell input keyevent 3
    Invoke-ShadowAdb shell am force-stop local.lockin.source
    Invoke-ShadowAdb shell am force-stop local.lockin.destination
    Start-Sleep -Milliseconds 1200
    $time="$(Invoke-ShadowAdb shell date +%s)".Trim()
    $pkg=if($m -eq "direct"){"destination"}else{"source"}
    if($m -eq "browser"){
        Invoke-ShadowAdb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d lockintest://post/42 --es route browser |Out-Null
    }else{
        Invoke-ShadowAdb shell am start -n "local.lockin.$pkg/local.lockin.demo.Route" --es route $m |Out-Null
    }
    Start-Sleep -Milliseconds 7800
    $events=Invoke-ShadowAdb logcat -d -b events -T "$time.000" -s wm_create_activity wm_resume_activity wm_task_to_front wm_pause_activity wm_new_intent wm_finish_activity wm_restart_activity
    $events=$events|Where-Object {$_ -match "lockin.demo|GateActivity|lockin.destination|lockin.source"}
    $events|Set-Content -Encoding utf8 "work/shadow/$tag-$m.txt"
    $gateStarts=@($events|Where-Object {$_ -match "wm_(create_activity|new_intent).*GateActivity"}).Count
    $posts=@($events|Where-Object {$_ -match 'wm_create_activity.*Route\$Post'}).Count
    $top=Invoke-ShadowAdb shell dumpsys activity activities |Select-String 'topResumedActivity=|mResumedActivity='|Select-Object -First 1
    Write-Output "$tag $m gate=$gateStarts post=$posts top=$top"
    if($m -eq "bounce"){
        if($gateStarts -ne 0 -or "$top" -notmatch "local.lockin.source"){$issues+=$m}
    }elseif($gateStarts -ne 1 -or "$top" -notmatch "GateActivity" -or ($m -ne "direct" -and $posts -ne 1)){
        $issues+=$m
    }
}
if($issues.Count){throw "Mismatched gate count or final activity for $issues"}
