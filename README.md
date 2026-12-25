# BuzzerClip

Turns game film or sideline recordings into coach breakdowns, recruiting reels (16:9) and social reels (9:16).

## Run it

Needs Node 20.9 or newer and FFmpeg on your PATH.

    npm install
    npm run dev

Open http://localhost:3100. Create a team, add players, add a game, tag plays, make a reel.

- **YouTube links** need yt-dlp: `winget install yt-dlp.yt-dlp` (Windows) or `brew install yt-dlp` (Mac), then restart.
- **AI play finding** is off until `ANTHROPIC_API_KEY` is in `.env.local`. See `.env.example`. Tagging by hand never needs it.
- **Recording from a phone** needs https, because phones block the camera otherwise. Run `npm run dev:phone`, then open `https://<this computer's IP>:3100` on the same wifi. The first run creates a local certificate and may ask for permission; the phone will show a warning to accept.

## Before you put this online

There is no login yet. Anyone who can reach the app can see and change everything, and import by file path or link. Keep it on your own computer or trusted wifi until accounts exist. Player pages hold minors' names and GPAs: they use unguessable links and are hidden from search engines, but anyone with the link can open them.

## Where things are

- `src/lib/ingest.ts` brings video in and joins live chunks
- `src/lib/reels.ts` picks clips and renders reels
- `src/lib/ai.ts` is the vision hook; replace `detect()` to use another model
- `data/` holds the database and all video (not in git)

## Test

    npm run build && npm run test:e2e

Runs the whole pipeline with generated video in a throwaway folder, `.testdata`.
