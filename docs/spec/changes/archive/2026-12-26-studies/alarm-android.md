# What a sideloaded `setAlarmClock()` alarm can promise (S22, Android 16, One UI 8), 26 Dec 2026

Reading only; nothing tried. **seen** = opened at its source (AOSP = main/master branch, not Samsung's build); **one** = one person or report; **guess** = ours, including inferences; **not found**.

Assumed app: `USE_EXACT_ALARM`, `setAlarmClock()`, native receiver, foreground service, own `USAGE_ALARM` player.

## Table

| # | Case | Rings? | Why (quote) | Src | Mark |
|---|---|---|---|---|---|
|1a| Doze | yes | "Alarms set with setAlarmClock() continue to fire normally." | S1 | seen |
|1b| App Standby, "restricted" bucket | yes (AOSP) | `isExemptFromAppStandby`: `return a.alarmClock != null \|\| ...`. The doc table says restricted gets "One alarm per day". USE_EXACT_ALARM apps "always stay in the WORKING_SET or lower standby bucket" | S2 S3 S4 | seen |
|1c| Battery saver | yes (AOSP) | `if (alarm.alarmClock != null) { // Don't defer alarm clocks` | S2 | seen; Samsung's saver: not found |
|1d| User sets app battery to "Restricted" | only if not | Code exempts alarm clocks, but the Android 13 page lists "Can't launch foreground services ... Alarms aren't triggered" | S2 S5 | seen, sources conflict |
|2a| Swiped from recents | yes (AOSP) | Kills the process, not a force stop; keeps a process with a foreground service. An alarm starts "the target application if it is not already running" | S6 S7 | seen; One UI: not found |
|2b| Killed for memory, or stopped from Task Manager | yes | Task Manager: "Alarms go off at their scheduled time" | S7 S8 | seen (memory kill: S7) |
|2c| Crash | only if no crash loop | After a quick second crash (under 2 min), or 12 in 12 h, the process is marked "bad". Alarms are sent `FLAG_FROM_BACKGROUND`, and then "if this process is bad... we will just silently fail" | S9 S2 | seen (code); effect untried |
|3a| Force stop | **no** | "the system also cancels all pending intents when the app enters the stopped state". AOSP removes its alarms on `ACTION_PACKAGE_RESTARTED`. `BOOT_COMPLETED` comes only when the user reopens it | S10 S2 | seen |
|3b| Samsung sleeping app (about 3 days unused) | only if | "A bucket restriction applies ... features such as Job, Alarm, and Foreground-service are restricted." Whether alarm clocks are exempt: not said | S11 | seen; exemption not found |
|3c| Samsung deep sleeping (16 days) | **assume no** | "only become active when the user opens them" | S11 | seen; effect on a set alarm: guess |
|4a| Reboot, unlocked | only if re-set at boot | Alarms "will be cleared if it is turned off and rebooted" | S7 | seen |
|4b| Reboot, not yet unlocked | only if Direct Boot aware | "By default, apps don't run during Direct Boot mode." Needs `directBootAware`, `LOCKED_BOOT_COMPLETED`, device-protected storage | S12 | seen. Ring path must not need the WebView's data: guess |
|5| Off or battery empty | **no** | Samsung: "Your Samsung Android device cannot activate any alarm you set on it if it is turned off." So Samsung Clock does not either | S13 | seen |
|6a| App updated | yes, AOSP | "This package is being updated; don't kill its alarms." Exact-alarm permission is rechecked. Re-set on `MY_PACKAGE_REPLACED` anyway | S2 | seen |
|6b| Data cleared | **no** | "clear data" force-stops the package, then "Clear its pending alarms" | S14 S2 | seen |
|6c| Uninstalled | **no** | `ACTION_PACKAGE_REMOVED` removes its alarms | S2 | seen |
|7| Clock, zone, DST change | only if recomputed | `RTC_WAKEUP` is "wall clock time in UTC", so a 07:00 alarm keeps the old instant after a zone change. Re-set on `TIME_SET`, `TIMEZONE_CHANGED` | S7 S15 | seen. DST is right if computed with zone rules: guess |
|8a| `USE_EXACT_ALARM` | yes | "Granted automatically", "Cannot be revoked by the user"; protection level `normal`. Its limit is Play policy, which sideloading does not meet | S16 S4 | seen (sideload point: guess) |
|8b| `SCHEDULE_EXACT_ALARM` revoked | **no** | "your app stops, and all future exact alarms are canceled". Not pre-granted on Android 13+ targets; user "and the system" can revoke | S16 | seen |
|8c| Hibernation ("months" unused) | **no** | It force-stops (`forceStopPackage`); "Schedules alarms" does not count as use. No exact-alarm exemption seen in `HibernationPolicy.kt`. The same page says any invoked component counts as use | S17 S18 | seen, partly conflicting |
|8d| `POST_NOTIFICATIONS` denied | sound yes; screen likely not | Apps need not have it "to launch a foreground service", but its notice is not in the drawer | S19 | seen; no full-screen: guess |
|8e| Full-screen intent | yes by default | "enabled by default. Upon installation, the Google Play Store revokes" it for non-qualifying apps, so sideloaded keeps it. User can revoke: then only a heads-up ("persistent for 60 seconds") | S20 S21 | seen; sideload: guess |
|9a| DND priority | only if alarms allowed | `muteAlarms = zenPriorityOnly && !allowAlarms` | S22 S23 | seen |
|9b| DND alarms only | yes | `CATEGORY_ALARM` passes | S24 | seen |
|9c| DND total silence | **no sound, no vibration** | "all audio streams (except those used for phone calls) and vibrations are muted" | S24 S22 | seen. Samsung exposes this mode?: not found |
|9d| Alarm volume 0 | AOSP minimum is 1 | `MIN_STREAM_VOLUME` alarm = 1, but device config can set 0; DeskClock: "Do not play alarms if stream volume is 0" | S25 S28 | seen; S22 minimum: not found |
|9e| Bluetooth headset | yes, AOSP: speaker and headset | Alarm is in `STRATEGY_SONIFICATION`, which adds the media device to the speaker | S26 | seen (code); One UI: not found |
|9f| During a call | only quietly, or in the call's device | In call, sonification is routed as `STRATEGY_PHONE`; DeskClock plays a special sound at volume 0.125 | S26 S28 | seen; audible?: guess |

## Sound and service

- **Foreground service from the alarm: allowed.** Exemption: "Your app invokes an exact alarm to complete an action that the user requests" (S27, seen). The Android 15 ban on `mediaPlayback` is for `BOOT_COMPLETED` receivers only (S29, seen): a boot-time "missed alarm" must not start it directly. No new Android 16 alarm or audio limit on the two behaviour-change pages (searched by keyword).
- **It is needed.** After `onReceive()` returns "the system can kill the entire process" (S30, seen). Apps targeting 15+ "must be the top app or running a foreground service in order to request audio focus" (S29, seen).
- Type: `mediaPlayback`, or `systemExempted`, open to exact-alarm holders (S31, seen).
- Android 17 adds background-audio hardening, silent on failure, with an exception for exact-alarm apps on alarm streams (S32, seen). Matters only if the S22 gets 17 (not checked).

## Night restarts

- Samsung Auto restart: on a schedule or on high memory; only with the screen off and battery at least 30% (S33, seen).
- One UI 8 Inactivity restart: after 72 h locked and unused, "Enabled by default" (S33, seen). Not a nightly risk for a used phone (guess).
- "Emergency security updates may restart the device automatically" (S33, seen).
- So 4b can happen.

## What real apps do

| | AOSP DeskClock (S28) | Simple AlarmClock (S34) | BlackyHawky Clock (S35) |
|---|---|---|---|
|Receivers| boot, locked boot, time, zone, locale, package replaced | boot, time, zone, locale, replaced, exact-permission change; no locked boot | locked boot, time, zone, replaced |
|Ringing call| `setExactAndAllowWhileIdle`; a separate `setAlarmClock` only shows the icon | `setAlarmClock` | not read |
|Service| foreground, no type (targets SDK 30: old) | foreground service, no type in manifest | `systemExempted`, `specialUse` |
|Fallbacks| built-in ringtone, "missed" state, in-call sound, all Direct Boot aware | built-in ring, in-call ring | not read |

User faults (each one report, **one**):
- Alarm silent under DND; maintainer blamed DND settings (S36, #468). Battery saver plus DND, next alarm empty; not reproduced (#471).
- Stopped ringing before first unlock after an app update; maintainer traced it to a commit (S37, #369).
- App freezes on start and the alarm does not ring, several users including Pixel (S38, chrono #448). Late or missing on OnePlus (#183).
- Opposite claim "setAlarmClock did not fire": no confirmed Samsung or Android 16 platform fault found.

## What to build from this (guess)
Set with `setAlarmClock` + `USE_EXACT_ALARM`; pure-Java, Direct Boot aware ring path with fallback tone; re-set on locked boot, boot, replaced, time, zone, app open; check DND filter, alarm volume, full-screen permission and battery setting each evening and warn; ask for "Never sleeping apps". Promise: "rings if the phone is on, not force-stopped or put to sleep by Samsung, and not in total silence". Test on the S22: sleeping list, swipe, BFU reboot, Bluetooth, call.

## Not found
Samsung's handling of an alarm clock in sleeping or deep sleeping apps; One UI behaviour on swipe, total silence, minimum alarm volume, Bluetooth and call routing; a Samsung-specific third-party `setAlarmClock` failure; a first-source page on overnight scheduled OS updates.

## Sources
D = https://developer.android.com · B = https://raw.githubusercontent.com/aosp-mirror/platform_frameworks_base/master · G = https://android.googlesource.com/platform
- S1 D/training/monitoring-device-state/doze-standby
- S2 B/apex/jobscheduler/service/java/com/android/server/alarm/AlarmManagerService.java
- S3 D/topic/performance/power/power-details
- S4 B/core/res/AndroidManifest.xml
- S5 D/about/versions/13/behavior-changes-all
- S6 B/services/core/java/com/android/server/wm/ActivityTaskSupervisor.java
- S7 D/reference/android/app/AlarmManager
- S8 D/develop/background-work/services/fgs/handle-user-stopping
- S9 B/services/core/java/com/android/server/am/ (ProcessList.java, AppErrors.java, ActivityManagerConstants.java)
- S10 D/about/versions/15/behavior-changes-all
- S11 https://developer.samsung.com/mobile/app-management.html
- S12 D/privacy-and-security/direct-boot
- S13 https://web.archive.org/web/20260112023234/https://www.samsung.com/ae/support/mobile-devices/will-the-alarm-turn-on-in-my-samsung-phone-or-tablet-if-the-device-is-turned-off/
- S14 B/services/core/java/com/android/server/am/ActivityManagerService.java
- S15 D/reference/android/content/Intent
- S16 D/develop/background-work/services/alarms/schedule
- S17 D/topic/performance/app-hibernation
- S18 B/services/core/java/com/android/server/apphibernation/AppHibernationService.java ; G/packages/modules/Permission/+/refs/heads/main/PermissionController/src/com/android/permissioncontroller/hibernation/HibernationPolicy.kt
- S19 D/develop/ui/views/notifications/notification-permission
- S20 https://source.android.com/docs/core/permissions/fsi-limits
- S21 D/reference/android/app/Notification.Builder
- S22 B/services/core/java/com/android/server/notification/ZenModeHelper.java
- S23 https://www.samsung.com/us/support/answer/ANS10002889
- S24 D/reference/android/app/NotificationManager
- S25 B/services/core/java/com/android/server/audio/AudioService.java
- S26 G/frameworks/av/+/refs/heads/main/services/audiopolicy/ (enginedefault/src/Engine.cpp, engine/common/src/EngineDefaultConfig.h)
- S27 D/develop/background-work/services/fgs/restrictions-bg-start
- S28 G/packages/apps/DeskClock/+/refs/heads/main (AndroidManifest.xml, AlarmStateManager.kt, AlarmService.kt, AlarmInitReceiver.kt, AsyncRingtonePlayer.kt)
- S29 D/about/versions/15/behavior-changes-15
- S30 D/develop/background-work/background-tasks/broadcasts
- S31 D/develop/background-work/services/fgs/service-types
- S32 D/about/versions/17/changes/bg-audio
- S33 https://www.samsung.com/us/support/troubleshoot/TSG10013116/
- S34 https://github.com/yuriykulikov/AlarmClock (manifest, AlarmSetter.kt, KlaxonPlugin.kt)
- S35 https://github.com/BlackyHawky/Clock (manifest)
- S36 https://github.com/yuriykulikov/AlarmClock/issues/468 , /471
- S37 https://github.com/BlackyHawky/Clock/issues/369
- S38 https://github.com/vicolo-dev/chrono/issues/448 , /183

## Search log
- Web: Android 17 background audio; setAlarmClock not firing One UI 8; Samsung alarm with phone off; S22 auto/inactivity restart; Play services auto-restart (leads only); Bluetooth/DND on Samsung; third-party alarm and sleeping apps; Android 16 AlarmManager bug (leads not opened).
- GitHub issues: three alarm apps, plus global "setAlarmClock not firing".
- Failed: androidauthority 403; Samsung article now redirects (read in web.archive); Google release notes showed no matching text.
