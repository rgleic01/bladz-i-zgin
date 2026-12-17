# Voiced lines (Google Cloud Text-to-Speech)

Every line in `/content` with a `voice` and a `text` is rendered to an MP3 in
`public/audio/`, plus `public/audio/manifest.json` (`"voice|text"` → file). The game
plays a line's recording if the manifest lists it, and falls back to the browser's
Polish voice otherwise. The MP3s are committed, so deploys need no key.

File names hash the text and the voice's settings. Edit a line (e.g. after review), or a
voice in `content/voices.json`, and the next run generates only what changed and deletes
files nothing uses any more.

## One-time setup (about 10 minutes)

The Google Cloud console changes its menus from time to time; the names below may
differ slightly.

1. Open https://console.cloud.google.com and create a project (e.g. `bladz-i-zgin`).
2. Billing has to be enabled on the project for the API to work. The free tier covers
   far more than this game needs (all of Area 1 is about 38,000 characters), but set a
   budget alert anyway: **Billing → Budgets & alerts**, e.g. 1 €/month.
3. **APIs & Services → Library**: find **Cloud Text-to-Speech API** and enable it.
4. **APIs & Services → Credentials → Create credentials → API key**. Then edit the key and
   under **API restrictions** allow only **Cloud Text-to-Speech API**.
5. In the repo root create a file `.env` (it is in `.gitignore`; never commit it):

   ```
   GOOGLE_TTS_API_KEY=your-key-here
   ```

## Usage

```
npm run audio -- --list-voices        # Google's Polish voices (name, gender)
npm run audio -- --sample "Tekst."    # that text in every game voice → audio-samples/ (not committed)
npm run audio -- --dry-run            # what would be generated, no requests
npm run audio -- --limit 5            # generate 5 lines to try it out
npm run audio                         # generate everything missing, remove unused files
```

Then play the game, and commit `public/audio/` together with the content change.

## Choosing voices

`content/voices.json` maps the game's voices (old-man, creature, …) to a Google voice,
with pitch (semitones) and speaking rate. Listen with `--sample`, adjust, repeat. A
change there re-renders all of that voice's lines on the next full run.

If Google answers that API keys are not allowed for this API, the script needs a service
account instead; ask for that change rather than loosening the key.

# Music and ambience

**Songs from Suno (2026-12-17):** most music is now Rob's Suno songs. A track with `source` (a WAV outside
the repo, `../suno/`) is encoded, not synthesized: leading silence cut, loudness matched to −15 LUFS, 96 kbps
stereo MP3 (needs `ffmpeg`), split into parts under 800 KB because pushes over ~1 MB fail. The manifest
lists the parts; the game fetches and joins them, plays the song through and crossfades its last
`crossfade` seconds (default 6) into a new pass. Without the WAV on the machine, the encoded parts are kept.
`moments` in sound.json give music to things on top of a map: `campfire` (a companion's talk at a kapliczka)
and `nawia` (the death trial and Weles's bargain). Priority: moment, then battle, then the map.

Music and ambience are synthesized by our own script, so there are no samples and no licences. Tunes are
public-domain melodies stored as LilyPond notation in `content/music/tunes.json` (with their source).
`content/sound.json` arranges them (voices, drone, drum, reverb), defines ambience layers (wind, birds, owl,
drips, bell), and says what plays on each map and in battle (bosses can have their own track).

```
npm run music                          # render what changed, remove unused files
npm run music -- --dry-run             # what would be rendered
npm run music -- --only a1-boss --force   # render one track again
```

Needs `lame` (`brew install lame`). Output: looping MP3s in `public/music/` plus `manifest.json`
(track id → file, exact loop length). File names hash the arrangement, the tune and the bitrate, so an
edit renders only that track. Commit `public/music/` with the content change; pushes over about 1 MB
fail here, so push large renders in batches under 900 KB, the manifest last.

In the game (`src/audio/sound.ts`): sound starts on the first click or key press (browsers block it
before that); maps crossfade; battles switch to battle music and back; every voiced line ducks music and
ambience to `volume.duck` (listening first); **M** mutes (kept in the save flag `sound-muted`).

**Trying arrangements:** candidates live in `content/music/samples.json` (a track id or an inline track, plus
ambience). `npm run music:samples` renders each to `../music-samples/<id>.mp3` (outside the repo), mixed with
its ambience as in the game, for Rob to approve. An approved one is copied into `content/sound.json`.

To add a tune: paste a LilyPond melody in the subset `scripts/music/lily.mjs` reads (`\relative`, note
names, octave marks, durations, dots, ties, `\times`, grace notes, `\fermata`), cite its source, and
check `npm test` (every tune must parse).
