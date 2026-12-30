# Readback · College football film room


Readback helps a coach compare how a quarterback and a receiver read the same play. The Mac film room analyzes clips locally. The cloud team dashboard collects independent responses from players’ phones and brings the pair back to the coach.

[Run the Mac film room](#run-from-source) · [Cloud dashboard and local setup](cloud/README.md) · [Staff guide](docs/STAFF_GUIDE.md) · [Film and model credits](THIRD_PARTY.md)

Choose **Play demo** to study the included college film, or **Team room** to start a local library. Cloud sync is optional. The staff guide also describes the pilot’s separate presentation exports.

## Start with the film

**Play demo** on the Mac, the dashboard’s `/demo` page and **Readback-Demo.html** open on the UCF vs FAU touchdown. The six-slide opening lasts 72 seconds at the default pace. The standalone file plays offline. The host site follows its current account access settings.

- Use **Film**, **Pre-snap**, **Routes**, **Post-snap**, **Target** and **TD** to jump to any part of the breakdown. The shell estimates describe the defenders in view.
- Select **Read check** for the same play with sample QB and WR answers. Choose **More games** for the four-game reel with the alternate camera angles. **Film demo** returns to the opening layout.
- Choose **Team room** on the hosted demo for assignments. Player links skip the demo and go directly to the assigned check. Use a different rep for a blind test if the players have seen the finish.
- Set **Slide time** to **10s**, **12s** or **15s**. A change keeps your place in the current slide. The demo remembers your choice in the browser when available. **Play all** advances through 70 slides and starts over. Select it to switch to **Loop one** and repeat a single breakdown, read check or cutup. Space pauses or resumes the demo.
- **Film library** opens 36 coaching cutups. Search by team or keyword, or filter for pass game, goal line or open field. A short hold gives you time to ask the question before the finish. Use the arrow keys or **Previous** and **Next** to change cuts. **Guided plays** returns to the opening or any read check.
- Six camera views cover the four guided plays. The 36 extra cutups include alternate angles and finishes. The complete collection covers six games. The cutups are for discussion. The sample QB and WR answers belong to the four guided plays.
- **Full games** lists 36 ACC Digital Network replays on YouTube, including [Louisville vs SMU](https://www.youtube.com/watch?v=KvpMbDv7ujg). Each opens in a separate tab, requires internet and plays without Readback annotations. Close the library to resume the demo.
- **Readback-Film-Demo.mp4** is the silent 72-second opening. **Readback-Pitch.mp4** includes all 70 slides with 12 seconds per chapter. Use the interactive demo for a different pace. The full loop runs 11 minutes 40 seconds at 10 seconds per slide, 14 minutes at 12 seconds, and 17 minutes 30 seconds at 15 seconds.

| Pitch time | Segment |
| --- | --- |
| 0:00 | UCF vs FAU · Film, shell, releases and score |
| 1:12 | Michigan vs Northwestern · Broadcast and behind QB |
| 2:36 | Washington State vs Oregon · Broadcast and tight replay |
| 4:00 | SMU vs Louisville · Goal line |
| 5:24 | UCF vs FAU · Read check |
| 6:48 | Michigan vs Northwestern · 13 cuts |
| 9:24 | Washington State vs Oregon · 9 cuts |
| 11:12 | Army vs Navy · 10 cuts |
| 13:12 | Air Force vs South Alabama · 4 cuts |

## Add clips and study the read

**To show a built-in play**, open **Study**. It pauses the presentation at the coaching frame for the current play. Both colored rings anchor to this frame. Their numbered labels match the two buttons beside the question. Select either label to return to the evidence. **Hide markers** removes the rings and explanation for an independent read. **Show markers** takes you back to the marked frame. The annotations do not identify the players’ actual assignments.

- **Replay to key** starts up to 2.25 seconds earlier and stops at the marked frame. **Play** continues through the finish. Choose ¼×, ½× or 1×. The small arrow buttons move in 1/24-second increments. That is one frame on the 24 fps demo cuts. Use **K** to return to the key when a text field is not active.
- In **Film library** search by team, coverage clue, action or label. Check **Open on the marked frame** to go directly to Study. **Previous** and **Next** switch plays without leaving Study. A second camera is available for the Michigan and Washington State guided reads.
- **Save frame** downloads the marked still, question, observation, timestamp and credit as a PNG for a meeting slide. The time is elapsed clip time. A marker disappears when the clip moves, so it cannot drift onto another player.
- **Play slide** returns to the timed demo. Each of the 36 discussion clips holds the key frame for at least three seconds. A short timer may trim the start or finish. Study has the whole clip.

**To add your own film**, select **+ Add clips** or drop one or more browser-compatible files onto the demo. Try an H.264 MP4 if a clip will not play. Select a frame, tap the first player or space, then choose **Play my clip**. One marker is enough. A second tap adds the second key. Select 1 or 2 to move that marker. **New frame** clears both pins so you can choose a different moment. **Undo pin** restores the previous placement. Add a short question and what the film shows if useful.

Your personal loop includes only the clips you have marked. For longer video, the timed slide uses a window around the marked play. Study can scrub the entire source. **Film demo** returns to the built-in collection. Access your clips through **Film library → My clips**.

**Storage.** Quick study uses the local browser. It does not send the video, notes or pins to the team dashboard. Closing the tab clears unsaved clips. **Keep this clip on this device** saves the entire file with its markers and notes in this browser’s local storage. Use it only on an approved device and browser profile. Anyone using that profile could reopen it. Browser storage limits, a different origin or clearing site data can make saved clips unavailable. **Remove clip** clears that entry after confirmation and leaves the original video alone. Downloaded frames are separate files.

**Mac analysis.** Choose one short play on the home screen for automatic route and shell estimates. On a paused review, **Study frame** can suggest an on-screen tracked route and deep defender. Verify the estimates, especially if the camera loses the deep field. Select a marker to correct it or use **New frame** to choose your own. **Use frame** places the markers in that review. **Key frame** returns to it, including in a saved interactive review. To skip analysis, use **Quick study** or choose several clips at once.

**For a presentation**, the Readback-Clips folder includes 36 individual marked videos in Cutups and 42 PNGs in Key Frames. Match the cut number on a still to its MP4. The six filenames starting with Read correspond to the four guided matchups. Keep the original credits with the files.

## Run a phone session

Open `/?team=1` on your configured Readback dashboard. This is the address to give a coach who wants to create their own sets. **Outside phones require a public site entrance.** An owner-only site can be tried in the owner’s signed-in browser. It will block outside coaches, anonymous players and pairing from the Mac.

1. Sign in with ChatGPT and select **New read check**. Enter different QB and WR aliases. For a quick pitch, select just **Mike carries**. For two film angles, add **Michigan vs Northwestern**. The film is for discussion because the team’s rule is unknown.
2. Choose an expiration of 24 hours, 7 days or 14 days. Select **Create player links**. Send **Copy QB link** to the quarterback and **Copy WR link** to the receiver through separate private messages. On supported phones, use the share icon. Anyone holding an active link can respond once for that role. The player’s identity is self-reported.
3. To share a set you prepared, open **Coach sharing & access** → **Create coach invite** → **Copy coach link**. Send it privately to the coach. They sign in, accept within 24 hours and can distribute both links and review this set only. One coach can join per set. The browser address of an open assignment does not grant another account access.
4. Each player opens their link in a phone browser, replays the look, marks the defender’s feet or flags a hidden key, answers and chooses **Lock and send to coach**. A receipt confirms the save. Keep the page open until then. A dropped connection allows retry in the same tab. Refreshing before submission clears unsent picks.
5. The open dashboard checks about every five seconds. It shows each receipt time and keeps answers hidden until both arrive. The reads stay available when the coach returns. Compare marks, shell change, key reaction, branch and QB decision. Verify the actual execution against the full film. The result goes to the dashboard, with no email or text alerts.

**Pitch example.** Ask both players to mark both safeties on Mike carries and choose 2 high at the set and the decision, Safety pair and Middle open. Have the QB select Bend, Mike carries and Check down. Have the WR select Stay vertical. The first disagreement is the conversion. The QB can expect a bend while correctly coming off that throw.

**Your film.** In the dashboard choose **Connect Mac** and generate a one-time code. Within 15 minutes, open an unanswered set in Mac **Team room** → **Assignments** → **Sync to cloud**. Paste the code and choose **Upload this set**. The code pairs this set to the account that issued it. Use only a trusted staff account. Allow 12 MB per angle and up to 12 reps. The hosted copy includes aliases, relevant teaching rules, player choices, spots and muted cuts through the decision. Full working film stays on the Mac. The initial links last seven days. Return to the dashboard for both player links.

**Results on the Mac.** The cloud dashboard receives answers even with the Mac off. Reopen the paired assignment to retrieve the pair automatically, or choose **Check now**. The Mac imports both answers together and any staff review already saved at that point. Further staff edits are independent. A web-only set stays in the cloud.

**Control access.** The owner can close or replace links, revoke the second coach or delete the cloud set. Replacement links last seven days and preserve any locked read. Rotate outstanding player links after revoking a coach who had them. Expiry stops new submissions. It does not erase the set. Remove the cloud set in the dashboard and the local copy separately. Earlier downloads and exports cannot be recalled. Keep player links, connection codes, backups and staff exports private. For a pilot, use aliases and film you have permission to share.

## A 3-minute walkthrough without an upload

1. Choose **Load practice example**. Open **Demo · Late spin**. Both sample players choose Bend, but the tag calls for Stay vertical. Check **Agreement**, **Assignment**, **QB decision** and **Execution** separately. Use Staff, QB, WR and Compare at the decision to see the marks. The example is a teaching diagram.
2. Open the second rep. The bend matches this tag. A carrying Mike closes the window. The quarterback has a free back and should check down. Review the correction in **Practice**.
3. Open the queued retest in **Assignments**. Take the QB and receiver turns separately. In this simplified tag, field #2 bends against an open post. On the held-out Mike-sits look, both safeties stay split, the middle stays open and the QB can target the receiver. Each player must independently mark both safeties. Only use this answer guide in a demonstration.
4. See the new result in **Pair history**. One fresh look is reserved per missed rep, so a second miss waits for another unused look. Return to **Film library** and choose **Try Michigan** to analyze real college film from two views. If the library is empty, use **Analyze Michigan film**. Click the feet of the near-side crossing receiver and the deep defender. This film stays discussion-only. The actual assignments and player answers are unknown.

## Using staff film

**Installs.** Start with New install. Add your terminology with the | separator. Set a default picture, conversion key, cue, branch, window and decision. Save a new version when the rule changes. Each rep keeps its own answer key. The player sees the formation, receiver tag, question, available terms and camera name, so keep clues and protection rules out of those fields. Player aliases identify the same pair over time.

**Film library.** Add one primary clip per rep. Use a 1.5–18 second landscape clip, up to 180 MB. High sideline with both safeties in view works best. From a fresh upload in Film room you can also choose Track WR & defender. Set the snap and decision separately. Freeze before the break or release. The depth estimate uses the closest tracking sample at or before that freeze. An estimate of visible depth cannot establish the coverage call.

**Tracks.** Select Receiver, Defender 1 or Defender 2 and click the player's feet on a clear frame. A selected detection fills its existing track backward and forward. Use Join a fragment to add a disconnected track, Trace from feet for a short optical-flow estimate, or Correct one frame. Dashes are inferred points. Gaps are left blank. Undo an incorrect association. Scrub back and forth to verify the actual player. Mark A / B creates optional predicted finish landmarks for the staff reveal. Track numbers are internal IDs, separate from jersey numbers.

**Second camera.** Select Add angle. Scrub the second view to the snap and choose Match snap. For a different playback speed, set that view to the same decision and choose Match decision too. This maps two time references linearly. Check alignment before saving. Use the primary view for defender marks. Secondary coverage can help staff resolve a question. A missing or ambiguous key still needs verification.

**Staff key.** Select Verified install only for a clean rep with confirmed evidence. Enter the actual rule for this look. Accept alternatives per field where appropriate. Use a separate rep when a different combination changes the rule. Confirm the receiver, keys and visible shell. Unknown assignments, missing evidence, missed scout looks and compromised plays hold grades. Save the rep. Use Edit a copy if you need to revise it. Leave at least one other fresh verified rep on the same version for a retest.

**Offline assignments.** Select up to 12 reps. Enter distinct QB and WR aliases. Give each role a separate turn using Start here, or use Save player file for each role. The offline HTML contains the cropped time window on both cameras. It omits the finish after the cutoff, staff answers, coaching notes and the other player's response. Players open the files in Safari or Chrome, mark the actual key at Decision, lock their answers and return their JSON response. Use the corresponding Import JSON button. Staff should supervise handoffs and check that each file goes to the right player. The files identify the role and set, not the human sender. No message is sent automatically.

**Review.** When both players finish, compare their marks. A mismatched or ambiguous track needs a staff decision. Review the full rep before choosing Clean, Needs work or Unclear for each player's execution. Save staff review. The assignment grade uses the staff rule. Agreement uses reported answers and verified marks. A shared mistake and a QB-only miss are distinct. Reports cannot infer eye direction or mental intent.

**Practice and history.** A confirmed miss generates a coaching cue and queues a fresh rep for the same pair and install version. The system skips identical normalized primary clips already assigned to either player in the same role, including archived sets. A differently cropped or re-encoded copy of the same play can look new, so use genuinely different film. When no eligible look remains, add one from Practice. New completed retests track whether the original cue was missed again. A cleared cue can coexist with a new problem. Pair history counts misses by role and field. Held reads stay separate. Deleting a set removes its history, so archive it to retain the record.

## Handling film and results

- **Staff report, card and practice plan** are printable HTML. They contain player responses and staff notes without video. **Save staff replay** includes full film or diagrams, the comparison and staff notes. These are staff-only files.
- This build uses a loopback server and the signed-in Mac user's local storage. Saved reps and results are persisted under `~/Library/Application Support/Readback`. Unsaved working uploads expire. For a separate pilot, run the source with `--data-dir` and a dedicated folder. Quit the app before copying the whole data folder for backup.
- Remove an assignment before removing a referenced play. Removing the last reference to a saved film removes its library copy. Independent exports and backups remain. Exports are unencrypted and cannot be revoked. Use authorized clips and approved transfer methods. The offline files work independently of the hosted dashboard.
- Use the standalone pitch for an overview of six real games. It does not process uploads. Prepare your own film in the Mac app. The web dashboard has its own practice looks. For original film sources and licenses see THIRD_PARTY.md in the source folder.

## Show the read check on college film

[Start the guided read checks](http://127.0.0.1:8765/?demo=1&play=michigan) with Readback running, or open **Readback-Demo.html** and choose **More games**. The four read checks use six camera views. The table gives their start times in the 14-minute **Readback-Pitch.mp4**. The short address works on the host Mac. Send the HTML or MP4 file for use on another computer.

| Start | Play | Available views | Ask the room |
| --- | --- | --- | --- |
| 1:12 | [Michigan vs Northwestern](http://127.0.0.1:8765/?demo=1&play=michigan) | TV broadcast and behind QB | Does #4 work across the post safety or climb behind him? |
| 2:36 | [Washington State vs Oregon](http://127.0.0.1:8765/?demo=1&play=wsu) | Broadcast and tight replay | If both see inside leverage, do they agree on sitting or breaking out? |
| 4:00 | [SMU vs Louisville](http://127.0.0.1:8765/?demo=1&play=smu) | Goal-line sideline | How would the near receiver and QB adjust for a corner in phase? The target is on the opposite side. |
| 5:24 | [UCF vs FAU](http://127.0.0.1:8765/?demo=1&play=ucf) | Low sideline | Is far #1 gaining on the corner? Stop or go? |

**Start a meeting with a blind rep.** Pick [Michigan](http://127.0.0.1:8765/?try=1&play=michigan), [Washington State](http://127.0.0.1:8765/?try=1&play=wsu), [SMU](http://127.0.0.1:8765/?try=1&play=smu) or [UCF](http://127.0.0.1:8765/?try=1&play=ucf). In the guided demo, choose **Read check** or **More games**, then **Try it live** for the active game. The QB reviews the clip to the decision, selects a cue and predicts the route. Lock the response and pass the device to the WR. After both answer, choose **Play comparison**. The replay uses their submissions. **Read card** in the guided demo shows the illustrative answers.

**Compare the cameras.** Michigan and Washington State each have two views of a single play. Use **Auto** for guided cuts or **Split** to see the two views together. **Freeze** pauses on the common decision. The time is relative to the estimated snap. Select **Behind QB** on Michigan to see the throwing lane. The elevated replay starts at the snap. Its dark arrow is a FOX graphic. On Washington State, use the tight camera for the QB’s release and the finish at the pylon. The slot is outside that frame at the decision. During the live read the view button under the film switches cameras at the current time. Compare distinguishes the two roles. In split mode the first card uses the second camera and the WR card keeps the broadcast.

**Inspect play** on the three new games switches to film time. Scrub or jump to the snap, decision, throw, catch and finish. Use the arrow keys to move one output frame at a time. **Back to demo** returns to the walkthrough. In the UCF example **Inspect play** opens the original editor with live trails and shell corrections. **Play all** cycles the games. Click it for **Loop one** to keep a particular rep on screen. Space pauses or resumes the guided player.

**QB POV** opens two optional links to team-published helmet and GoPro film. These separate practice and spring-game reps require an internet connection. The offline behind-QB camera is an elevated replay of the Michigan game. All 42 camera views and cuts are local in the standalone file. The offline package makes no request to the external video sites during the loop.

The footage is real. All sample responses, conversion rules, decision points and projected routes are teaching examples. The actual assignments and player reads are unknown. The camera pairs were hand-aligned at football events and retimed to a common clock. Small differences in the timing of the replays can persist. Use them for discussion and check the original film for precise timing. Public reps have no assignment grade. The shell notes describe the visible defenders. Off-screen help and coverage calls remain unconfirmed. The multi-camera comparison is prepared for the demo. For your own film, Team room accepts a primary clip and one synchronized secondary view.

### UCF sideline example

The [UCF–FAU footage](https://commons.wikimedia.org/wiki/File:Milton_Touchdown_Pass_to_Davis.webm) is real. [FAU’s game report](https://fausports.com/news/2018/9/21/football-drops-friday-night-affair-to-no-16-ucf) records a 19-yard touchdown from Milton to Davis. We wrote both responses as a teaching exercise inspired by [a coaching discussion of outside receiver reads](https://coachhoover.blogspot.com/2013/07/4-verticals-and-some-rambling-on.html). UCF’s play call and the players’ actual reads are unknown. This clip carries no assignment grade. Readback compares reported answers. Even a touchdown cannot establish whether two players used the same rule.

The low sideline angle required manual review. The detector missed parts of the receiver paths. Player identities, the far-side route, near-side contact and the shell snapshots were checked or corrected ahead of time. The estimated shift from one high to two high describes visible depth. The coverage call is unverified. Use an upload to assess automatic tracking accuracy.

## Compare the QB and receiver on other looks

Choose **Practice with drawn reps** from the home screen or [open the three examples](http://127.0.0.1:8765/?room=1). From the UCF results, choose **Open drawn reps**. Try **Mike carries**, **Mike sits**, then **Late spin**. Each uses the same 2×2 presentation. Use Set, Decision and Finish to compare them. These are original coaching diagrams with sample answers.

The teaching rule borrows the 13–15 yard decision range and deep Mike checkdown from [A.J. Smith’s four verticals discussion](https://blogs.usafootball.com/blog/7368/here). The illustration freezes at +14. For this simplified tag, field #2 bends under split safeties with the post open, or stays vertical against a closed post. The QB has reached this read with time and a free back. The apex carries the seam in the spin example. Another offense can have different keys, landmarks, protection or answers.

**Run blind rep** changes the drawn look. Give the QB the device first. Lock the read and pass the screen to the receiver. Both name the shell at the set and decision, the defender controlling the route, the reaction and the expected branch. The QB also identifies the throwing window and action. The shared screen hides previous answers during the handoff. This is a supervised meeting tool. It has no identity verification or separate logins.

**Quick comparison** on an upload opens the temporary single-rep exercise. **Read check** opens the saved Team room workflow. Pause where you want to ask the question before opening it, or scrub and choose **Use current frame**. Confirm a post-snap cutoff before the play gives away the answer. Use staff setup privately. Choose a discussion, a missed scout look, a compromised rep or a verified clean install. Only the last option takes an answer key. Use one rep with a single shared route rule. Unclear and Other hold the grade. The key is a staff entry and the comparison uses declared answers. Marks on film are visual references and never infer eye direction. All public examples remain discussion-only inside the demo.

Use **Log execution after the reveal** to record actual timing or technique separately. **Save card** creates printable HTML with answers, coaching notes and practice prompts. Uploaded video stays out of the card. **Play comparison** replays the paired answers over the decision frame before revealing the finish. On your own film the comparison uses your reported keys and any player marks. The projected branches are specific to the prepared drills.

**Save replay** creates Readback-Paired-Replay.html for a desktop browser. The file embeds the full muted clip, drill title, shared responses, player marks if entered, grade status and next practice prompt. Written role notes stay out of the replay. Share only with authorized viewers. **Save review** is separate and omits the drill answers. Save the card before another rep, changing examples or closing. File exports are unencrypted. Quick comparison is temporary. The separate Team room keeps pair history and imports role-specific response files.

## Run a live session

**On the Mac used for this build**, open **Readback.app**. It opens a browser tab. Use Readback in the Mac menu bar to reopen the film room or quit the processor. The usual address is [127.0.0.1:8765](http://127.0.0.1:8765/). If that port is busy the launcher chooses a free one. The address works on this Mac only. No separate Python setup, account or cloud upload is required for the bundled application.

1. Choose a **landscape, high sideline** clip with one pass play. Include a second or two before the snap. Keep the wideouts and deep safeties in view. Use MP4, MOV, M4V or WebM, 1.5 to 18 seconds, up to 180 MB. Avoid cuts and replays in the primary feed. Add the end-zone view separately in Team room.
2. Check **Play setup**. The first view shows the estimated snap and full paths. If the offense points the wrong way or the snap is off, choose **Adjust**. Set the direction, pause at the snap, choose **Use current frame**, optionally mark the ball on the line, then **Recalculate**. This replaces path and safety edits while retaining notes.
3. Click **Pre-snap** and **Post-snap** to see the actual frames. Pre is two tracking samples before the snap if available. Post defaults to 1.5 seconds after the snap, capped at the last sampled frame. Choose **Edit shell** to correct the count or place safety markers. Use **Unclear** for missing evidence.
4. Switch between **Full routes**, **Live trails** and **Film only**. Blue S rings mark estimated deep defenders. Lettered paths show observed movement. A dashed partial path uses a brief motion estimate when the detector loses the player. The first 5.5 seconds after the snap are traced by default. Pause and choose **End here** to stop traces before a scramble or tackle. Use the time controls or arrow keys for frames. The video is muted.
5. **Select players** toggles tracked people at the snap. A pencil redraws a path. For a missing route, click **Draw a route**, then the start, each break and the endpoint. Scrub between points if needed. Choose **Done**. Hand drawings stay visible in trail mode. Click a route in the list to isolate it.
6. Add **Coach’s notes**, then choose **Save review** before a refresh, closing the app or changing clips. **Interactive review** produces one HTML file containing the video, paths, shell estimates, edits and notes. Download it and open it in a modern desktop browser. A recipient can edit overlays and save a copy. New analysis requires the processor. **Still frame** produces a PNG. Some mail and preview tools block interactive HTML attachments.

## What to ask in the pilot

Have a staff member independently name the two shells before showing the read. On each rep, log how many routes were right, missing or extra, whether each safety was visible, how many corrections were needed, and seconds to a usable clip. Ask which edit took longest and whether they would use the saved play in a position meeting. Repeat on both directions, motion, trips, a rotating safety and at least one partial view.

## What the estimate means

A general person detector samples eight observations per second. Yard lines and background motion help stabilize the view. Tracks are associated using position, velocity, size and torso color. A short optical-flow pass may recover a release after a missed detection. The system infers a likely snap from group movement and estimates offense, route candidates and deep safety count from alignment and movement. Offense is assumed to go left or right across the screen.

A one-high or two-high shell describes visible depth. It does not establish a coverage call, assignment, play design or intended route. Paths stop at lost tracking. Stacks, occlusion, motion, sideline personnel, officials, throws to the flat, tight shots and zooms can change the result. It can miss tight ends or backs, include blockers, or swap identities. An unseen safety can change a count. Use the film and coach overrides. This pilot has no validated accuracy rate.

**Validation.** Two public test videos were used locally, one college sideline example with baked-in tracking graphics and one clean professional sideline example. The college example produced five candidate paths including one partial trace and a two-high read at both samples. The other produced one clear path and a one-high estimate at both samples. These are observed outputs from those clips. Simulated player coordinates test one-to-two and two-to-one changes in both directions. Those two validation clips are excluded from the bundle.

**Privacy and storage.** The server binds to IPv4 loopback. Analysis uses the local detector. A temporary working copy is transcoded without audio. New clip requests clear the prior review from the session. The server clears idle jobs after about an hour and cleans up on normal shutdown. A crash or forced exit may leave temporary files. The Team room retains saved film and results. Exports can contain film and are unencrypted. Share them only with staff authorized to receive that film.

## Run from source

The repository includes the detection model and demo film. Use standard CPython 3.12 with pip. The initial dependency installation needs internet access. From the folder containing `server.py` run the following commands.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python test_reads.py -v
.venv/bin/python server.py
```

For Windows use `py -3.12 -m venv .venv` and replace `.venv/bin/python` with `.venv\Scripts\python.exe`. The tested system was an Apple Silicon Mac. Other operating systems were not tested. Use Control-C in the terminal to stop a source launch. The Mac build is locally signed for this machine and has no Apple notarization. For a source rebuild on an Apple Silicon Mac with command line tools, activate the environment, install `pyinstaller==6.22.3` and run `bash mac/build.sh`.

### Connect a team dashboard

After deploying your own [cloud dashboard](cloud/README.md), put its HTTPS origin on one line in `cloud-origin.txt` in the Mac app’s data directory. The default location is `~/Library/Application Support/Readback/`. A source launch with `--data-dir DIR` uses that directory instead. Restart Readback, open **Team room**, and pair the assignment with a code from your dashboard. Without the file, the film room runs locally.

Pairings belong to the dashboard that issued them. Use the original app for an older pairing, or disconnect it on this Mac before pairing again.

## Project files

- `room.py` persists the staff library and prepares the blind cuts. `trace_player.py` follows a user seed.
- `node test_team.cjs` covers defender identity, incorrect agreement, execution, history and retests. Run `python test_room.py` for local storage tests.

- `vision.py` decodes clips, detects people and estimates field and camera transforms.
- `football.py` associates tracks and estimates snap, direction, routes and defensive shell.
- `recovery.py` checks short lost tracks using point motion.
- `server.py` accepts loopback uploads, analyzes one play at a time and streams video with range support.
- `web/` holds the browser interface. `mac/` contains the menu bar launcher and build tools.
- `test_reads.py` checks simulated movements, insufficient evidence, calibration and UI identifiers.
- `node test_readcheck.cjs` exercises the drawn cases, role comparison, exceptions and rendering. Node is needed for the JavaScript tests only.
- Run `node test_replay.cjs` to exercise the UCF sequence, compare submissions and validate the standalone replay builder.
- Run `node test_pace.cjs` to check all three demo speeds, freeze points and the library index.
- Run `node test_angles.cjs` to test the new camera views, decision cutoffs, player choices and paired replay exports.

See [Third-party references](THIRD_PARTY.md) for model and sample provenance.
