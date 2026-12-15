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
