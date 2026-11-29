# How we make a motion video (idea → MP4)

This is the exact process used for the three films so far:

| Film | Format | Length | Scene code | Frame page |
| --- | --- | --- | --- | --- |
| «Το TheHunt επιστρέφει» | 16:9 + 9:16 | 23.8 s | `components/returns/*` | `/returnsfilm` |
| «Δύο διαδρομές, ένα στέμμα» | 16:9 + 9:16 | 71.6 s | `components/crown/film/scene.tsx` | `/crownfilm` |
| «The Hunt × Καλαματιανό Καρναβάλι» | 9:16 only | 30 s | `components/films/carnival-announce/scene.tsx` | `/announcefilm` |

The video is **built in code**, not edited in a video app. One React component draws any moment of the film from a single number `t` (seconds). A script then opens that component in a headless browser, steps through it frame by frame, and joins the screenshots with the soundtrack into an MP4.

**To start a new film, the user only needs to say:** the idea, where it will be used (site, Instagram, admin only), and the format (16:9, 9:16 or both). Everything below follows from that. The newest film (`carnival-announce`) is the template to copy.

---

## The order of work, and who does what

The order matters: **words → voice → music → sound mix → picture → MP4**. The picture is built last, because every animation is timed to the sound.

| # | Step | Who | Stop and wait for the user? |
| --- | --- | --- | --- |
| 1 | Write the voice-over words | v0 drafts, user approves | Yes |
| 2 | Record the voice in ElevenLabs, send the mp3 | User | Yes |
| 3 | Measure the voice, write the Suno prompt | v0 | Yes |
| 4 | Make the music in Suno, send the mp3 | User | Yes |
| 5 | Measure the music, set the cue times, build the mix | v0 | No |
| 6 | Build the scene and its frame page | v0 | No |
| 7 | Check it frame by frame and fix | v0 | No |
| 8 | Record the MP4 and poster | v0 | No |
| 9 | Add it to the admin «Βίντεο» tab (and the site, if asked) | v0 | No |
| 10 | Feedback rounds | User, then v0 | Yes |

Do not push. The user says when to push.

---

## Step 1. The words

Draft the narration from the idea. Keep it short: about 2.3 words per second of Greek speech, so 30 s is roughly 60 to 65 words.

- One idea per sentence. Each sentence becomes one scene.
- Open with a hook, close with one clear action (visit the site, repost, and so on).
- Check the Greek by hand (natural Greek rule, name declensions such as «της Ιζαμπώ»).
- Give the final text in one code block so the user can paste it into ElevenLabs.

Then wait for the mp3.

## Step 2. Measure the voice

ffmpeg is not installed in the sandbox. Install a temporary copy once per session:

```bash
npm i --no-save --prefix /tmp/ff ffmpeg-static ffprobe-static
F=$(node -e "console.log(require('/tmp/ff/node_modules/ffmpeg-static'))")
```

Save the user's mp3 (Write tool with the blob URL) to `assets/films/<id>/voiceover.mp3`, then find its length and the pause between each sentence:

```bash
$F -i assets/films/<id>/voiceover.mp3 -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1 | grep -E "Duration|silence_(start|end)"
```

Each `silence_end` is the moment the next sentence starts. Write these down: they become the cue table.

## Step 3. The Suno prompt

**Length of the music = voice length + about 1 to 2.5 s of lead-in + about 2 to 3 s of tail.** A 26 s voice-over got a 30 s track.

Give the user exactly this, in the same layout every time:

- Settings line: **Custom mode, Instrumental OFF** (this keeps the Lyrics box open for the section tags; the `[Instrumental]` tag stops it from singing), plus a song title.
- **Lyrics** code block: section tags with what happens and when, matched to the voice times.
- **Styles** code block: genre, BPM, instruments, mood, and always "clean mix with space for voice-over, short".
- **Exclude Styles** line: always "vocals, singing, choir, lyrics", plus the moods to avoid.
- One sentence saying which spoken line each musical moment should land on.

Example that was accepted (the 30 s announcement):

```
[Instrumental]
[Intro: sneaky playful pizzicato strings and finger snaps, curious, 0:00-0:05]
[Build: quick drum fill and rising strings, excited, 0:03-0:05]
[Break: sudden stop, one funny low hit and a short silence, 0:05-0:07]
[Verse: bouncy upbeat groove, light drums, pizzicato, glockenspiel, playful, 0:07-0:11]
[Chorus: big happy drop, punchy drums, bright horns, full and fun, 0:11-0:16]
[Verse 2: same bouncy groove, lighter, whistle-like melody on top, 0:16-0:20]
[Build: groove gets bigger, rising energy, inviting, 0:20-0:26]
[Outro: one final happy hit with a little sparkle, then ring out, 0:26-0:30]
[End]
```

```
playful adventure, fun heist movie, upbeat treasure hunt, instrumental, 118 BPM, sneaky pizzicato strings, finger snaps, bouncy drums, glockenspiel, bright horns, light and cheeky, sudden stop, big happy drop, feel-good, modern, clean mix with space for voice-over, short
```

Suno does not follow the seconds exactly, and the first mood is often wrong (this one went "too carnival" → "too serious" → accepted). Expect to rewrite the two blocks once or twice. Then wait for the mp3.

## Step 4. Measure the music and set the cues

Save it as `assets/films/<id>/music.mp3`. Check its length, then print its loudness every 0.25 s to find the hits, drops and quiet parts:

```bash
$F -v error -i assets/films/<id>/music.mp3 -af "aresample=8000,asetnsamples=n=2000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-" -f null - 2>/dev/null | grep RMS | awk -F= '{printf "%.2f:%d ", (NR-1)*0.25, int($2)} END{print ""}'
```

A jump of 10 dB or more between two neighbours is a hit (in the announcement: -33 at 2.00 s, -14 at 2.25 s, so the first hit is at 2.25 s).

Now choose how the voice sits on the music. Two ways were used:

- **One delay for the whole voice** (announcement). Pick the delay so the most important line lands on the biggest hit. There the voice starts 1.2 s in, so «Το TheHunt ενώνει…» lands on the 2.25 s hit. Then: **film time = voice time + delay**.
- **Each sentence placed on its own** (crown film). Cut the voice at the pauses and put every sentence on its own film second. Use this when the picture needs more time than the pauses give. See the `SEGS` table in `scripts/crown-film-mix.mjs`.

Write the result as one table at the top of the scene file. Every animation reads its timing from this table and from nowhere else:

```ts
/** Voice-over and music cues, in film seconds. */
const CUE = { ready: 1.2, hit: 2.25, joins: 2.45, surge: 6.25, means: 6.7, /* … */ end: 27.1 } as const
```

## Step 5. The sound mix

Copy `scripts/carnival-announce-mix.mjs` to `scripts/<id>-mix.mjs` and change the paths, length, delay and effect times. It writes `assets/films/<id>/mix.mp3`.

```bash
node scripts/<id>-mix.mjs $F            # build the mix
node scripts/<id>-mix.mjs $F /tmp/stems # also write voice.wav, music.wav, sfx.wav to check levels
```

What the script does, and the levels the user asked for:

- Voice: light compressor so quiet words are not lost.
- Music: dips under the voice automatically (sidechain), but only by about **8 to 10 dB**. Earlier it dropped 14 to 27 dB and the user said the music had vanished. Measure the stems with the loudness command from step 4 to confirm.
- If the track opens very quietly, lift the opening and hand over to full level on the first hit.
- Sound effects are generated in code (no files): whoosh on scene changes, boom and chime on the big number, ticks, tap click, pops. Their times come from `CUE`. Keep them well under the voice.
- Final loudness: `loudnorm=I=-14` (the Instagram and web standard).

If the film also plays live on the site, put the audio under `public/` and **give every new mix a new file name** (`film-v2.mp3`, `film-v3.mp3`), otherwise browsers keep playing the cached old one.

## Step 6. The scene

Create `components/films/<id>/scene.tsx`. Copy the top of `components/films/carnival-announce/scene.tsx` (cue table, image list, colours, helpers, building blocks) and write new scenes.

Hard rules:

- **Every frame is a pure function of `t`.** No CSS animations or transitions, no `useEffect`, no timers, no `Math.random()`, no `Date`. For scattered things (dust, coins, sparks) use the seeded `rand(i, n)` helper. Without this the recording will not match the preview.
- **Fixed stage in pixels:** 900 × 1600 for 9:16, 1600 × 900 for 16:9. A film in both formats takes a `portrait` prop and has one layout per format (see `getLayout` in `components/crown/film/scene.tsx`).
- Export the size and length (`export const X_FILM = { duration, width, height }`) and the list of every image used (`export const X_IMAGES`), so the frame page can load them all before the first frame.
- Instagram safe area for 9:16: keep text and logos between y 200 and y 1340.
- Colours and fonts come from the hunt the film is about. Use hex values inside the scene.

Building blocks that already exist in the template (reuse, do not rewrite):

| Block | What it does |
| --- | --- |
| `prog`, `lerp`, `clamp`, `win`, `easeIn`, `easeOut`, `easeInOut`, `back` | Timing maths |
| `Scene` | A whole scene that drifts in and lifts away in a soft blur, so the next one takes over without a hard cut |
| `Rise`, `Words` | A block rising out of blur; text appearing word by word as it is spoken |
| `Photo`, `Card` | Photo with tint and a slow zoom anchored on a focus point |
| `Medallion`, `Chip`, `Ornament`, `Promises` | Icon badge, label pill, divider, bars that fill as each promise is spoken |
| `Rays`, `Shock`, `Burst`, `Dust`, `Shade` | Light rays, shockwave ring, spark burst, floating dust, dark layer for legibility |
| `Logos`, `Clock`, `EndCard` | Logo lock-up, clock, closing card |

Then the frame page. Copy `app/announcefilm/page.tsx` and `frame.tsx` to `app/<id>film/` and swap the imports. It gives:

- `/<id>film?at=12` one frame at 12 s
- `/<id>film?at=0&play=1` plays in real time (no sound)
- `/<id>film?grid=2,6,10,14&cols=4` contact sheet of several moments
- `&p=1` portrait, for films that have both formats
- `window.__filmSetT(t)`, which the recorder uses to step through the film
- 404 in production, and it waits for every image before drawing

## Step 7. Check it frame by frame

Use the `agent-browser` skill. Screenshots always go to `/tmp/agent-browser/`. Run browser commands and file commands in **separate** Bash calls (agent-browser has its own sandbox).

1. Contact sheet of the whole film, one frame per scene plus the moments just before and after each cut.
2. Then single frames at full size for anything that looks off.
3. Fix, look again. Repeat until every scene holds up on its own.

What to look for (all of these came back as feedback at least once):

- **Logos squashed or stretched.** Always give logos a fixed width and height at the file's real ratio, with `flexShrink: 0` and `maxWidth: "none"`.
- **Clutter.** Sparks, coins and the tap dot go behind or beside text, never over it. Add a dark layer behind logos and text when the background is busy.
- **Empty space.** Centre each scene's stack; do not leave the lower third empty.
- **Transitions too fast.** Each idea needs time on screen before the next takes over.
- **Cheap-looking effects.** Falling coins, basic clocks and glints were all rejected. One well-made object (a real chest image with a light beam) beats many small ones.
- **Random stock-looking pictures.** Use the real hunt images and the user's own uploads. If the user sends a photo, use that one and only that one.
- **Wrong facts.** Check every number and name against the brief (the prize is €2,000).
- CSS `mask-image` shine on logos renders doubled in Chromium. Use a glow instead.

## Step 8. Record the MP4

Recorder setup, once per sandbox:

```bash
mkdir -p /tmp/ffs && cd /tmp/ffs && npm init -y >/dev/null && npm i playwright-core playwright ffmpeg-static >/dev/null 2>&1
npx playwright install chromium && npx playwright install-deps chromium
```

Record (the dev server must be running; arguments are frame page, length, portrait 0 or 1, soundtrack, output):

```bash
cd /vercel/share/v0-project
CH=$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | head -1)
FF=$(node -e "console.log(require('/tmp/ffs/node_modules/ffmpeg-static'))")
PW=/tmp/ffs/node_modules CHROME=$CH FFMPEG=$FF node scripts/render-film.mjs /<id>film 30 1 assets/films/<id>/mix.mp3 /tmp/<id>-portrait.mp4 30
```

- Output is 1080 × 1920 (portrait) or 1920 × 1080 (landscape), 30 fps, H.264 + AAC.
- **Do not edit any file while it records.** A hot reload breaks the run.
- It takes several times the film's length. Use a 10 minute timeout; run films longer than a minute in the background.
- Record to `/tmp` first, check it, then copy into `public/downloads/films/<id>-<landscape|portrait>.mp4`.
- A film in both formats is recorded twice (portrait 0 and 1).

Check the result and make the poster from the end card:

```bash
$FF -i /tmp/<id>-portrait.mp4 2>&1 | grep -E "Duration|Stream"
$FF -v error -y -ss 29.2 -i /tmp/<id>-portrait.mp4 -frames:v 1 -q:v 3 public/downloads/films/<id>-portrait.jpg
```

Also pull two or three frames from the MP4 itself and look at them, to confirm the recording matches the preview.

**After any change to the scene or the mix, record again.** The MP4 does not update by itself.

## Step 9. Publish

- **Admin «Βίντεο» tab (always):** add an entry to `ADMIN_FILMS` in `lib/admin-films.ts` (id, title, where it is used, duration, date, download name, files). A portrait-only film lists only `portrait`; the tab hides the format switch by itself.
- **On the site (only if asked):** the film plays live from the scene component, not from the MP4. Follow `components/crown/film/player.tsx`: full-screen dialog, audio element as the clock, scrub bar, play/pause, mute, close, controls that hide while playing, a silent clock when the browser blocks sound, and all images loaded before it starts. Add tracking events for every button (rule 5 in `AGENTS.md`).
- Show the finished MP4 to the user in the chat.

## Step 10. Feedback rounds

Every film went through two or three rounds. The user's short phrases mean:

- **"smooth it out"**: softer handovers between scenes, shorter intro, no hard cuts, no fade to black at the end.
- **"clean it up"**: fewer things on screen, darker backdrop behind text and logos, nothing overlapping text.
- **"flesh it out"**: each scene gets its own made-for-it animation tied to the words (bars filling, a hand tapping, a day turning on a clock), not generic text on a background.
- **"balance volumes"**: measure the stems, bring the music to about 8 to 10 dB under the voice.

After each round: fix → check frames → rebuild the mix if the sound changed → record again → update the poster and the `updated` date in `lib/admin-films.ts`.

---

## Files for a new film

```
assets/films/<id>/voiceover.mp3      from the user (ElevenLabs)
assets/films/<id>/music.mp3          from the user (Suno)
assets/films/<id>/mix.mp3            built by scripts/<id>-mix.mjs
scripts/<id>-mix.mjs                 copy of carnival-announce-mix.mjs
components/films/<id>/scene.tsx      the film (CUE table at the top)
app/<id>film/page.tsx, frame.tsx     dev frame page
public/<folder>/*.webp               images made or uploaded for the film
public/downloads/films/<id>-<format>.mp4 and .jpg
lib/admin-films.ts                   one new entry
```

`scripts/render-film.mjs` is shared by all films and does not change.
