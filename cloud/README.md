# Readback · Team room

A small college football pilot. Staff sign in through Sites with ChatGPT. Each assignment belongs to one coach, who can invite one authenticated collaborator for that set. Anonymous readers need a separate expiring QB or WR link. The link authorizes a role without proving the player's identity.

## Film demo

The site opens the six-slide UCF vs FAU film breakdown at /demo. Choose Read check for the same play, More games for the multi-angle reel, or Team room to create an assignment. Staff can also open /?team=1 directly. Player links, assignments and invitations enter the corresponding screen directly. The self-contained demo document in app/demo/screen.html references only the public demo videos in public/film. It contains no credentials or staff film.

### Timing

Play all runs 70 slides. At the default 12 seconds each it runs for 14 minutes before looping. The slide timer also offers 10 and 15 seconds. The order is the opening film breakdown, four guided read checks, then 36 discussion cutups. Use Loop one to repeat the current breakdown, read or cutup. Only the guided examples contain prepared read comparisons.

- /demo?seconds=15 starts the opening breakdown with 15 seconds per slide.
- /demo?library=1 opens the cutup list. Use /demo?clip=23 to start with Army vs Navy.
- /demo?library=games opens 36 full-game replay links. External videos play on YouTube. No external player loads automatically.

## Add clips and study the read

**To show a built-in play**, open **Study**. It pauses the presentation at the coaching frame for the current play. Both colored rings anchor to this frame. Their numbered labels match the two buttons beside the question. Select either label to return to the evidence. **Hide markers** removes the rings and explanation for an independent read. **Show markers** takes you back to the marked frame. The annotations do not identify the players’ actual assignments.

- **Replay to key** starts up to 2.25 seconds earlier and stops at the marked frame. **Play** continues through the finish. Choose ¼×, ½× or 1×. The small arrow buttons move in 1/24-second increments. That is one frame on the 24 fps demo cuts. Use **K** to return to the key when a text field is not active.
- In **Film library** search by team, coverage clue, action or label. Check **Open on the marked frame** to go directly to Study. **Previous** and **Next** switch plays without leaving Study. A second camera is available for the Michigan and Washington State guided reads.
- **Save frame** downloads the marked still, question, observation, timestamp and credit as a PNG for a meeting slide. The time is elapsed clip time. A marker disappears when the clip moves, so it cannot drift onto another player.
- **Play slide** returns to the timed demo. Each of the 36 discussion clips holds the key frame for at least three seconds. A short timer may trim the start or finish. Study has the whole clip.

**To add your own film**, select **+ Add clips** or drop one or more browser-compatible files onto the demo. Try an H.264 MP4 if a clip will not play. Select a frame, tap the first player or space, then choose **Play my clip**. One marker is enough. A second tap adds the second key. Select 1 or 2 to move that marker. **New frame** clears both pins so you can choose a different moment. **Undo pin** restores the previous placement. Add a short question and what the film shows if useful.

Your personal loop includes only the clips you have marked. For longer video, the timed slide uses a window around the marked play. Study can scrub the entire source. **Film demo** returns to the built-in collection. Access your clips through **Film library → My clips**.

**Storage.** Quick study uses the local browser. It does not send the video, notes or pins to the team dashboard. Closing the tab clears unsaved clips. **Keep this clip on this device** saves the entire file with its markers and notes in this browser’s local storage. Use it only on an approved device and browser profile. Anyone using that profile could reopen it. Browser storage limits, a different origin or clearing site data can make saved clips unavailable. **Remove clip** clears that entry after confirmation and leaves the original video alone. Downloaded frames are separate files.

Demo links support /demo?clip=8&study=1, /demo?play=michigan&study=1 and /demo?library=mine. My clips uses browser storage on the current device. Those links contain no coach video or study data.

## Flow

1. Sign in and choose **New read check**. Enter aliases. Use the diagrams for a graded practice session or use the Michigan film for discussion.
2. For your own authorized film use the companion Mac app, **Connect Mac** and then **Sync to cloud** on an unanswered assignment. A single-use code pairs one set within 15 minutes. The Mac sends only selected teaching material and muted clips through the decision. Allow up to 12 reps and 12 MB per angle.
3. Share the player links privately. They expire after 1, 7 or 14 days. Replacing them grants 7 days while preserving locked results. The coach sees completion as each athlete finishes. The comparison is hidden until both finish. Responses go to the dashboard without email or SMS.
4. Under **Coach sharing & access**, an owner can generate a one-use invitation valid for 24 hours. Revoking a coach ends dashboard access. Rotate any open player links they might have copied as well. Deleting the cloud set removes the cloud records and its private media. Copies already made on the Mac and earlier exports are separate.

## Development

The public checkout uses the `DB` and `BUCKET` bindings in [.openai/hosting.example.json](.openai/hosting.example.json) for local development. To connect your own Sites deployment, supply its configuration as `.openai/hosting.json`. Git ignores that file and the local database and media stores.

Use Node 24 or newer, npm ci, and the Sites Vinext toolchain. The project uses D1 binding DB and R2 binding BUCKET. Run node tests/access.mjs and npx tsc --noEmit. The tests use SQLite in memory and synthetic principals. For a new local database, build once with the Sites build script, run the following from the checkout once per new database, then npm run dev.

    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_fresh_doctor_octopus.sql

Production uses the Sites authentication helper and D1 migrations. Never deploy the local preview as a production server. Public sign-in page access is needed for anonymous player devices and the outside Mac relay. Do not place team film in public/. Role tokens are held in URL fragments and sent to the API in POST bodies. Protect links and backups like private film. Avoid real student records during evaluation.

## Demo footage

[FOX Sports, Michigan vs Northwestern](https://www.youtube.com/watch?v=vQ7n7nGcTWE) under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The two demonstration views are cropped, muted, retimed and cut at the decision. No claim of a known team call or player intent. The diagrams use a simplified teaching rule for field #2 on four verticals.

The public demo uses existing Readback game cuts and reviewed overlays. Each segment retains its own license. The camera views have been excerpted, muted, resized, annotated and, where relevant, retimed.

- [Milton Touchdown Pass to Davis](https://commons.wikimedia.org/wiki/File:Milton_Touchdown_Pass_to_Davis.webm) by elisfkc via Wikimedia Commons, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- [Oregon vs Washington State](https://www.youtube.com/watch?v=aNqkfJLBnVo) by FOX Sports, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- [Southern Methodist University vs Louisville](https://commons.wikimedia.org/wiki/File:Southern_Methodist_University_vs._Louisville_2025_touchdown_pass.webm) by OutlawRun via Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Additional teaching film

Each cut is a silent excerpt. Readback reframed or resized the film, inserted a short hold, added a discussion question and adjusted color on the field-level footage. Different angles can show the same snap. No assignment, route grade or undisclosed coverage call is inferred from these excerpts.

- Cuts 01–13 use [Michigan vs Northwestern](https://commons.wikimedia.org/wiki/File:Northwestern_vs._Michigan_FOX-COLLEGE-FOOTBALL-HIGHLIGHTS.webm) by FOX Sports. The adapted segments carry [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Cuts 14–22 use [Washington State vs Oregon](https://commons.wikimedia.org/wiki/File:Oregon_vs._Washington_St_-_FOX_COLLEGE_FOOTBALL_HIGHLIGHTS.webm) by FOX Sports. The adapted segments carry [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Cuts 23–32 use [125th Army–Navy Football Game B-Roll](https://www.dvidshub.net/video/947000/125th-army-navy-football-game-b-roll) by Sgt. James Stanfield, DVIDS, 2024. The source identifies the video as public domain.
- Cuts 33–36 use [Arizona Bowl B-Roll](https://www.dvidshub.net/video/506912/arizona-bowl-b-roll) by Staff Sgt. Samuel OBrien, DVIDS, 2016. The source identifies the video as public domain.

The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement. See the [DVIDS use guidance](https://www.dvidshub.net/about/copyright). Team and broadcaster names identify the source material. No team, player or broadcaster has endorsed Readback.

The full-game library links to [ACC Digital Network](https://www.youtube.com/channel/UC0hy7TcR1gGD8nQBqrF2FaA) replays on YouTube. Those games stay on the broadcaster’s channel and require an internet connection. Availability can change.
