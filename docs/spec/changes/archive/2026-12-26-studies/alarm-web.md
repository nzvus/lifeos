# Can lifeos wake a person? (web study, 26 Dec 2026)

Marks: **seen** = opened at the source; **one** = one report; **snip** = search snippet only; **guess** = my inference; **nf** = not found. Nothing was tried on the phone. Extends `awake-and-alarms.md` § 4.

## Verdicts
- **A, website:** no dependable alarm. Only a page left open, screen on (guess).
- **B, own app:** yes, if native code owns the alarm with `setAlarmClock()` and its own ringing screen. The Capacitor notification plugin is not that.
- **C, phone's clock:** readable, with the creator app, but only the *next* alarm of any app.
- **D:** a phone that is off does not ring; needs a separate device.

## A1. Timers
| Claim | Mark, source |
|---|---|
| Hidden page, chained timers: "the browser will check timers in this group once per minute" (after 5 min hidden, 30 s silent) | seen, [Chrome 88](https://developer.chrome.com/blog/timer-throttling-in-chrome-88) |
| Frozen page: "things like JavaScript timers and fetch callbacks don't run" | seen, [Page Lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) |
| Android: "Shortens the time to freezing background pages (and associated workers) from 5 minutes to 1 minute" (Chrome 139; full rollout nf) | seen, [PSA](https://groups.google.com/a/chromium.org/g/blink-dev/c/NXZ_aTNzR2w) |
| Service worker likely closed if "idle for 30 seconds" or `waitUntil` over 5 minutes | seen, [MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation) |
| Opposite: a page kept visible can hold the screen on; the lock is released when the document is not visible or battery is low. Sound may autoplay after a tap or for an installed PWA | seen, [Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API), [autoplay](https://developer.chrome.com/blog/autoplay) |

## A2. Web push at the hour
No time is promised.

| Claim | Mark, source |
|---|---|
| 201 "does not indicate that the message was delivered"; after TTL "MUST NOT attempt to deliver"; TTL 0 and device away: "never delivered" | seen, [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.txt) |
| Urgency defaults to "normal"; "high" is for "time-sensitive alert" | seen, same § 5.3 |
| FCM "attempts to deliver high priority messages immediately"; if messages show no notification they "may be deprioritized" | seen, [FCM](https://firebase.google.com/docs/cloud-messaging/android-message-priority) |
| How Chrome maps Urgency to FCM priority | nf |
| Doze "Suspends network access"; no network = no push | seen, [Doze](https://developer.android.com/training/monitoring-device-state/doze-standby) |
| Quotas are far above one alarm a day; Chrome's limit on disruptive sites is still "no less than 1000 per minute" | seen, [quotas](https://firebase.google.com/docs/cloud-messaging/throttling-and-quotas), [Chrome](https://developer.chrome.com/blog/web-push-rate-limits) |
| Opposite: Android wakes the browser "regardless of whether the app is closed or not" | seen, [web.dev](https://web.dev/articles/push-notifications-faq) |
| Force-stop: apps leave the stopped state only by "direct or indirect user action" (Android 15). So a force-stopped Chrome gets no push | rule seen, [Android 15](https://developer.android.com/about/versions/15/behavior-changes-all); Chrome case guess |
| Samsung sleeping apps: see § 4 of the earlier note. Whether Chrome can be put to sleep | nf |

**Sound.** The standard has `silent` but no sound member, and none for loop, volume stream or full screen ([Notifications](https://notifications.spec.whatwg.org/), seen). `requireInteraction` speaks of "sufficiently large screen" devices. Chrome on Android makes one channel per site "with default importance" ([SiteChannelsManager](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/chrome/browser/notifications/android/java/src/org/chromium/chrome/browser/notifications/channels/SiteChannelsManager.java), seen); the user may change its sound in Settings (guess). Passing Do Not Disturb: a channel's bypass is for apps with policy access, "Otherwise... only modifiable by the system" ([NotificationChannel](https://developer.android.com/reference/android/app/NotificationChannel), seen), so a site cannot ask (guess). Full screen is for "calling and alarm" apps ([AOSP](https://source.android.com/docs/core/permissions/fsi-limits), seen); the web API has no way to ask.

## A3. Scheduling APIs
| API | State | Mark, source |
|---|---|---|
| Notification Triggers | "development... has ended" | seen, [Chrome](https://developer.chrome.com/docs/web-platform/notification-triggers) |
| Periodic Background Sync | installed app only; "timing of synchronizations are not controlled by developers"; needs engagement | seen, [Chrome](https://developer.chrome.com/docs/capabilities/periodic-background-sync) |
| A 2026 replacement | none found (two searches) | nf |

## A4. Handing over to the clock
- Chrome opens only activities with `android.intent.category.BROWSABLE`, and not without a user gesture ([intents](https://developer.chrome.com/docs/android/intents), seen).
- AOSP Clock's `SET_ALARM` filter has only DEFAULT and VOICE, and requires the `SET_ALARM` permission ([manifest](https://android.googlesource.com/platform/packages/apps/DeskClock/+/refs/heads/main/AndroidManifest.xml), seen). So an `intent:` link cannot set it (guess, strong). Samsung Clock's manifest: nf.
- `.ics`: this makes a calendar event, not a clock alarm (guess). One report says Google Calendar drops VALARM on import ([thread](https://support.google.com/calendar/thread/9627602?hl=en), snip; the body did not load). Samsung Calendar's handling: nf.

## B1. @capacitor/local-notifications 9.0.1 (18 Dec 2026), Kotlin read from the npm tarball
| Question | Code | Mark |
|---|---|---|
| Call | `setExactAndAllowWhileIdle` only with `allowWhileIdle: true` **and** exact permission. Default `false` gives `setExact`, which Doze defers. No permission: `set`/`setAndAllowWhileIdle`. Repeats: `setRepeating` (inexact). Never `setAlarmClock` | seen |
| Permission | declares `SCHEDULE_EXACT_ALARM`; not pre-granted on fresh installs | seen, [alarms](https://developer.android.com/develop/background-work/services/alarms/schedule) |
| Reboot | restores on BOOT_COMPLETED; a missed one fires 15 s later | seen |
| Before first unlock | registered for LOCKED_BOOT_COMPLETED but `if (!um.isUserUnlocked) return` : **nothing rings** | seen |
| App update | no MY_PACKAGE_REPLACED receiver; AOSP keeps alarms: "being updated; don't kill its alarms" | seen, [AlarmManagerService](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/apex/jobscheduler/service/java/com/android/server/alarm/AlarmManagerService.java) |
| Force stop | Android 15 "cancels all pending intents" | seen, Android 15 page |
| Ringing | no full-screen intent, no looping flag, `setOnlyAlertOnce`, default importance | seen |

## B2. Alarm plugins
| Plugin | How | Judgement |
|---|---|---|
| [@capgo/capacitor-alarm](https://github.com/Cap-go/capacitor-alarm) 9.0.3, 23 Dec | `ACTION_SET_ALARM` / `SHOW_ALARMS` to the clock app | maintained; not its own alarm (seen) |
| @capawesome/capacitor-alarm 0.2.0, 14 Dec | "create system alarms and timers" | clock hand-off (registry text) |
| [Pictalk alarm-plugin](https://github.com/Pictalk-speech-made-easy/alarm-plugin), pushed 6 Nov, 1 star | `setExactAndAllowWhileIdle`, `USE_EXACT_ALARM`, foreground service, looping on STREAM_ALARM, sets volume, full-screen activity; boot receiver only BOOT_COMPLETED (no direct boot, no update) | closest real alarm; young; npm `@pictalk-speech-made-easy/alarm` 8.5.1 (seen) |
| @scalejet / capacitor-alarm-notification-plugin, June 2025 | full-screen claim | no native source in repo; skip (seen tree) |

## B3. What must be native
The page is not needed at ring time if all of this is on the phone when the alarm is set (guess from the code): the time, a `setAlarmClock()` PendingIntent (Doze: "continue to fire normally"), receiver, foreground service, bundled sound, native stop/snooze screen, and a copy in device-protected storage restored on LOCKED_BOOT_COMPLETED ([Direct Boot](https://developer.android.com/privacy-and-security/direct-boot), seen). Also restore on MY_PACKAGE_REPLACED (cheap safety). Setting it still needs the page loaded once; Capacitor says `server.url` "is not intended for use in production" ([config](https://capacitorjs.com/docs/config), seen). A sideloaded app is outside Play's limit on `USE_EXACT_ALARM` (guess).

## C. The phone's clock
| Claim | Mark, source |
|---|---|
| `getNextAlarmClock()` covers alarms "scheduled by any application" via `setAlarmClock`; one result only | seen, [AlarmManager](https://developer.android.com/reference/android/app/AlarmManager) |
| `getShowIntent().getCreatorPackage()` is system-supplied, may be null | seen, [PendingIntent](https://developer.android.com/reference/android/app/PendingIntent); Home Assistant does exactly this ([code](https://github.com/home-assistant/android/blob/HEAD/common/src/main/kotlin/io/homeassistant/companion/android/common/sensors/NextAlarmManager.kt)) |
| Samsung Clock shows as `com.sec.android.app.clockpackage`; its Sleep-mode schedule adds its own entry under the same package | one, [HA #3806](https://github.com/home-assistant/android/issues/3806) |
| Others hide the user's alarm: Find My Mobile (S22 Ultra), Routines, Reminder | one each, [#6565](https://github.com/home-assistant/android/issues/6565), [#2811](https://github.com/home-assistant/android/issues/2811) |
| Samsung times sometimes differ by minutes | one, same threads |

So: a match (right package, right time) is good evidence; an earlier other alarm means "unknown", never "not set" (guess). A limit new in Android 14: nf.

- `ACTION_SET_ALARM` creates or enables; `EXTRA_SKIP_UI` is a request. `DISMISS_ALARM` on a repeating alarm skips only the next ring. Both need `SET_ALARM` ([AlarmClock](https://developer.android.com/reference/android/provider/AlarmClock), seen).
- Both start an activity: from the background only with an exception such as a visible window, a notification tap or overlay permission ([rules](https://developer.android.com/guide/components/activities/background-starts), seen).
- Whether Samsung Clock obeys them: nf.

## D. Phone off or empty
Samsung: "Your Samsung Android device cannot activate any alarm you set on it if it is turned off" ([support, 2024, archive copy](https://web.archive.org/web/20260112023234/https://www.samsung.com/ae/support/mobile-devices/will-the-alarm-turn-on-in-my-samsung-phone-or-tablet-if-the-device-is-turned-off/), seen). Opposite: users say some other brands power up to ring (snip). The cover is a device with its own power: the band's alarm works without Bluetooth ([Xiaomi FAQ](https://www.mi.com/global/support/faq/details/KA-579104/), seen in the earlier note), or a bedside clock with a backup that keeps the alarm, not just the time (check per model; snip).

## Search log
Web searches: Chrome freezing 5 min/1 min; SW 30 s lifetime; Urgency to FCM (twice); TTL "not guaranteed"; force-stop FCM; web notification sound/DND; full-screen intent; 2026 scheduled notifications (twice); SET_ALARM from website (twice); .ics VALARM (twice); Capacitor alarm plugin; Samsung Clock in getNextAlarmClock (twice); phone off alarm (three); Samsung sleeping/force-stop alarm; DND alarms default; Chrome push rate limits; Chrome force-stop Samsung; Samsung push delay 2026; shaker clock. Also npm registry and GitHub search.
Opposite claims: A wake lock and web.dev "closed or not"; B app update keeps alarms; C Home Assistant works / others hide; D other brands ring when off.
Failed: Home Assistant forum 403 (blocked); Samsung live page empty (archive used); Google thread body missing.
