# An alarm and a reminder in lifeos: what can be promised (W-281, a plan, nothing built)

26 Dec 2026, for the master. The user's words: «nel caso che siano quelle per per svegliarmi non serve che suonino se sono già sveglio, mentre altre sono semplicemente
reminder»; «quella della sveglia non è molto intelligente se sono già sveglio». Sources, each opened: `alarm-android.md` (S1 to S38), `alarm-web.md`; the band: research R-44.
**Nothing was tried on a phone.** Marks: seen (opened at its source), guess (ours).

## The answer
1. **lifeos as a website cannot wake anyone.** Its timers freeze with the screen off, a push has no promised hour, its sound cannot loop, and planned notifications were
   given up by Chrome (seen). In the browser it is not even a sure reminder.
2. **lifeos as its own Android app can ring as surely as any alarm app one installs, never more.** Not as surely as the phone's own clock, which Samsung does not put
   to sleep (guess). It needs native code: the page and Capacitor's notifications plugin are not enough (the plugin's code never calls the alarm-clock door; seen).
3. **So: a reminder, yes. An alarm, yes, but never the only one.** Something that is not lifeos must stand behind it for good, not for a week alone.
4. **«Already awake» costs nothing in safety if a sign never cancels the ring, only puts a question first.** Then the worst a wrong sign costs is two minutes.

## When it would not ring
| Case | lifeos's app | What rings instead |
|---|---|---|
| Doze, battery saver, app swiped away, killed for memory | rings (Android's own code; Samsung's version not found) | |
| Phone restarted in the night (Samsung's auto restart and emergency updates do it; seen) | only if it books again before the first unlock, from storage readable then | the phone's clock |
| Clock, time zone or summer time changed | only if it books again | the phone's clock |
| Lifeos force-stopped, or its data cleared | **no**, till it is opened | the phone's clock |
| Lifeos crashing again and again | **no**: Android then drops it in silence | the phone's clock |
| Samsung's «sleeping» list (3 days unused), «deep sleeping» | not known; assume **no** | the phone's clock; lifeos put in «never sleeping apps» |
| Do not disturb on «total silence» | **no** sound nor buzz, for any app | only another device |
| Phone off or empty | **no**, Samsung's clock neither (Samsung's own page) | only another device |

**What must ring when nothing else does: a thing with its own battery.** The band's own alarm, set by hand on the band, rings with no phone (Xiaomi; seen). It needs no
code. It is a buzz: one owner says too weak, one wakes with it. For a morning that matters: a bedside clock too.

## The wake-up alarm, as I would build it
At bedtime two rings are booked with `setAlarmClock`: the hour (T), and T + 2 minutes. Both from native code, with their own sound and screen; no page, no network.
| At T | What happens |
|---|---|
| no sign of being awake, or anything unclear, or any error | it rings |
| a sign in the last 30 minutes: a tap «Sono sveglio», or something logged by hand in lifeos | a short buzz and «Sei in piedi?». «Sì» cancels T + 2. No answer: at T + 2 it rings |
| the same, but the sign is less than 10 minutes old | the same question; its «Sì» also books one more, 10 minutes later, that rings 2 minutes after if not answered |
- Only a «Sì» given to that question cancels, and it cancels only that ring; a new ring is booked before an old one is taken off. So silence, a dead app, a lost link, a cleared notice: it rings.
- The band's «woke up» is no sign at all: it comes at no known hour, may not come, and is often followed by more sleep (R-44, counted). At most, one day, it could put
  the question first; never in the first version.
- **What this changes in R-44's design:** one question instead of two, since a person who is up should be asked once. The later check stays only where the sign is fresh.
- **The hole left:** a tap, then a «Sì» ten minutes later, both half asleep. No design closes it without ringing at people who are up. The band's alarm covers it.
- A ring stops by a tap on its screen, or after 10 minutes; then it says «not answered» and rings again at T + 15. It never ends the morning by itself.

## The clash in the rule, said plainly
While the present alarm stands beside ours, it rings also when the user is up, so in the trial week **the wish is not met yet**; the week only shows that ours never misses.
After it, the phone's clock moves to T + 15 as the one behind. When the user says «Sì», lifeos asks the clock to skip it (`ACTION_DISMISS_ALARM`, allowed while lifeos is on
the screen). Whether Samsung's clock obeys is **not found**: trial 1. If it does not, the one behind is the band's buzz, and the phone's clock stays off only by the user's word.

**Cheaper, today, no code:** woken early, one switches the alarm off in Samsung's clock; for a repeating one users say it asks whether to turn it on again the next day (search
results only, not opened). Worth telling the user first: if it does, most of the wish is already there and the alarm of lifeos may not be worth its risk.

## The reminder
Always comes, knows nothing of sleep. Native, booked on the phone: it needs no network. `setExactAndAllowWhileIdle` lets each app fire once per 9 minutes when the phone
sleeps (seen): enough. Missed while the phone was off: shown at the next start with its hour. «Only if it is not logged yet» comes second: it must read the phone's own store
(W-237), and when that cannot be read, the reminder comes.

## Each evening lifeos looks, and speaks only when something is wrong
Exact alarms allowed · full screen allowed · alarm volume over 0 · do not disturb lets alarms through · lifeos not restricted nor put to sleep · two rings booked · the
phone's own alarm there too (`getNextAlarmClock` tells the next one and whose it is; an earlier one of another app hides it: then «not known», never «not set»).

## How «never missed» is shown
- Each booked ring writes a row before and at the moment it sounds. A booked row with no «sounded» is a miss; the phone cannot hide it, since the row was there first.
- **Seven mornings alone prove little:** 0 misses in 7 is compatible with a true rate of up to 35 % (95 % bound). So the same path also fires silently each night at 2, 3, 4 and 5, only
  a row, no sound: 35 in a week with the mornings, up to 8 %. And the gym's pause end uses it by day: 100 rings with no miss, up to 3 %.
- The week starts again after one miss, and after any change to that code. During it the present alarm is not touched.

## The order, if the master says go
1. **Trials on the phone, by day, about 15 minutes, a small test app or a hidden page:** (1) does Samsung's clock skip its alarm when asked; (2) ring after a swipe; (3) after a restart, before the
   unlock; (4) in «sleeping apps»; (5) in total silence; (6) with the band's link down. A «no» on 2 or 3 ends the alarm: reminder only.
2. **The end of a gym pause with the screen off** (W-237 (6)): the first use of the native ring. It is wanted anyway, it rings many times a day, a miss costs nothing.
3. **The reminder**, on the same piece. 4. **The alarm**, silent nights first, then the week beside the present one. 5. The band's buzz through Gadgetbridge, a second bell only.

**Size:** one Java file for booking and restarting, one for ringing, one screen; four permissions; a door for the page like `Band.java`. The kit's look for the ring is the user's to see first.
**It waits on:** the app being on the phone at all (made 23 Dec, not seen there), and the end of version one.
**Refused here:** cancelling on the band's word, on an unlock, or on usual hours; a web push as an alarm; an alarm with no other behind it.

## For the master to decide
1. **Go on after version one, in the order above?** My pick: yes to steps 1 to 3; the alarm (4) only after the trials, and never as the only one.
2. **Tell the user the free way first** (switching off the next one in Samsung's clock)? My pick: yes, and ask if that is enough.
Not found: Samsung on sleeping apps and `setAlarmClock`; its clock's answer to other apps; the least alarm volume; a pre-Android 17 limit that would hit this. Stale after 31 March 2027.
