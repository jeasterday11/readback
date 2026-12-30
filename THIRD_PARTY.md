# Third-party references

Readback uses the unmodified [YOLOX-S ONNX model](https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_s.onnx) from [Megvii BaseDetection YOLOX](https://github.com/Megvii-BaseDetection/YOLOX) for general person detection. The model came from release 0.1.1rc0. The repository’s Apache 2.0 license is in [models/LICENSE](models/LICENSE). Readback uses its own tracking and football heuristics.

Model SHA-256 is `c5c2d13e59ae883e6af3b45daea64af4833a4951c92d116ec270d9ddbe998063`.

The source build uses [OpenCV](https://github.com/opencv/opencv-python), [ONNX Runtime](https://github.com/microsoft/onnxruntime), [SciPy](https://scipy.org/), [NumPy](https://numpy.org/) and [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg). The Mac bundle contains Python and PyInstaller components and includes package license texts in Contents/Resources/ThirdParty. Its separate [FFmpeg](https://ffmpeg.org/) executable is supplied by imageio-ffmpeg and reports GPL version 2 or later. [FFmpeg source](https://ffmpeg.org/download.html) and the [binary supplier’s build project](https://github.com/imageio/imageio-ffmpeg) are available online. The bundled app was prepared for this local pilot. Before broader binary distribution, review dependent component licenses, corresponding sources and platform signing requirements.

## College film collection

Readback’s guided HTML and MP4 are collections. Each segment retains the license indicated below. Keep the original author and license credits with the footage. The coaching decisions were written for Readback. The listed teams, athletes and broadcasters supplied no example responses and imply no endorsement.

### Michigan vs Northwestern

[Northwestern vs. Michigan — FOX College Football Highlights](https://www.youtube.com/watch?v=vQ7n7nGcTWE) by FOX Sports. [Wikimedia Commons copy and license record](https://commons.wikimedia.org/wiki/File:Northwestern_vs._Michigan_FOX-COLLEGE-FOOTBALL-HIGHLIGHTS.webm). Broadcast at approximately 1:23 and replay at 1:32. Readback trimmed, muted, paired, retimed, reframed and annotated the two views. The adapted segment is available under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Original broadcast graphics appear in the film. [Michigan’s play-by-play](https://mgoblue.com/sports/football/stats/2018/northwestern/boxscore/12084) lists the Patterson completion to Collins for 36 yards from the Northwestern 46.

### Washington State vs Oregon

[Oregon vs. Washington St — FOX College Football Highlights](https://www.youtube.com/watch?v=aNqkfJLBnVo) by FOX Sports. [Wikimedia Commons copy and license record](https://commons.wikimedia.org/wiki/File:Oregon_vs._Washington_St_-_FOX_COLLEGE_FOOTBALL_HIGHLIGHTS.webm). Broadcast at approximately 1:13 and replay at 1:32. Readback trimmed, muted, paired, retimed, reframed and annotated the two views. The adapted segment is available under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Original broadcast graphics appear in the film. [Washington State’s recap](https://wsucougars.com/news/2018/10/20/no-25-washington-state-beats-no-12-oregon-34-20) records the 16-yard scoring pass to Renard Bell.

### SMU vs Louisville

[Southern Methodist University vs. Louisville 2025 touchdown pass](https://commons.wikimedia.org/wiki/File:Southern_Methodist_University_vs._Louisville_2025_touchdown_pass.webm) by OutlawRun via Wikimedia Commons. The first 5.5 seconds were cropped, muted, retimed and annotated. The adapted segment is shared under the original [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license. [SMU’s gamebook](https://smumustangs.com/sports/football/stats/2025/louisville/boxscore/13991) confirms the scoring pass to Yamir Knight on third and six.

### First-person references

The QB POV menu links to [SMU Football’s Kevin Jennings practice video](https://www.youtube.com/watch?v=HweMZwBtaMk) and [RockAthletics’ Green–White game helmet video](https://www.youtube.com/watch?v=SBd9oSMmtTM). Those videos stay on their publishers’ pages and are outside the licensed offline collection.

### UCF vs FAU

[Milton Touchdown Pass to Davis](https://www.flickr.com/photos/127662106@N04/44891563481/) by [elisfkc](https://www.flickr.com/photos/127662106@N04/) was filmed on September 21, 2018. The [Wikimedia Commons copy](https://commons.wikimedia.org/wiki/File:Milton_Touchdown_Pass_to_Davis.webm) is available under [Creative Commons Attribution-ShareAlike 2.0 Generic](https://creativecommons.org/licenses/by-sa/2.0/). Readback trimmed, muted, reframed, rescaled and color-adjusted the play, then added receiver paths, estimated safety positions, slow motion, freeze frames, projected stop and go paths, side-by-side comparisons and captions. The adapted UCF footage and its segment in the guided demonstration, including the MP4, are offered under [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Retain the credit and license when sharing. The filming angle and sample corrections are described in the README. There is no endorsement by the creator or either school.

[FAU’s game report](https://fausports.com/news/2018/9/21/football-drops-friday-night-affair-to-no-16-ucf) supplies the scoring context. [Coach Hoover Football](https://coachhoover.blogspot.com/2013/07/4-verticals-and-some-rambling-on.html) discusses the outside receiver’s decision against corner cushion. Readback’s sample answers are original teaching examples. Neither school nor the athletes supplied these answers.

## Test sources

- [College example in Football 3D Reconstruction](https://github.com/pranav-datta/Football-3D-Reconstruction/blob/main/figures/play.mp4). This short play already has bounding boxes burned into part of the footage. The processor received video pixels alone.
- [Sideline example in Kaggle NFL helmet tracking](https://github.com/coldfir3/Kaggle-NFL-helmet). The test used the 57583_000082 Sideline MP4.

The test footage and generated test reviews are excluded from both deliverables. No affiliation with the teams or tool authors is implied.

## Additional teaching film

Each cut is a silent excerpt. Readback reframed or resized the film, inserted a short hold, added a discussion question and adjusted color on the field-level footage. Different angles can show the same snap. No assignment, route grade or undisclosed coverage call is inferred from these excerpts.

- Cuts 01–13 use [Michigan vs Northwestern](https://commons.wikimedia.org/wiki/File:Northwestern_vs._Michigan_FOX-COLLEGE-FOOTBALL-HIGHLIGHTS.webm) by FOX Sports. The adapted segments carry [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Cuts 14–22 use [Washington State vs Oregon](https://commons.wikimedia.org/wiki/File:Oregon_vs._Washington_St_-_FOX_COLLEGE_FOOTBALL_HIGHLIGHTS.webm) by FOX Sports. The adapted segments carry [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Cuts 23–32 use [125th Army–Navy Football Game B-Roll](https://www.dvidshub.net/video/947000/125th-army-navy-football-game-b-roll) by Sgt. James Stanfield, DVIDS, 2024. The source identifies the video as public domain.
- Cuts 33–36 use [Arizona Bowl B-Roll](https://www.dvidshub.net/video/506912/arizona-bowl-b-roll) by Staff Sgt. Samuel OBrien, DVIDS, 2016. The source identifies the video as public domain.

The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement. See the [DVIDS use guidance](https://www.dvidshub.net/about/copyright). Team and broadcaster names identify the source material. No team, player or broadcaster has endorsed Readback.

The full-game library links to [ACC Digital Network](https://www.youtube.com/channel/UC0hy7TcR1gGD8nQBqrF2FaA) replays on YouTube. Those games stay on the broadcaster’s channel and require an internet connection. Availability can change.
