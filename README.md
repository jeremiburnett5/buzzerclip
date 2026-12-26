# Tapd

Turns basketball game film into a coach reel (16:9), a social reel (9:16) and a list of colleges that fit.

## Run it

Needs Node 22.18 or newer and FFmpeg on your PATH.

    npm install --ignore-scripts
    npm run dev

Open http://localhost:3100. Athletes and parents start at `/athlete`, coaches at `/dashboard`.

**Demo data:** `npm run seed` adds a sample team, a drawn sample game, reels, college outreach and promo codes. It takes about a minute. Run it while no video is processing. `npm run seed -- --reset` rebuilds the demo team only. To use real footage instead of the drawn game, put a wide clip at `public/demo/game.mp4` and, if you like, a tall one at `public/demo/social.mp4`, then rebuild the demo. That folder stays off GitHub. Set `TAPD_BASE_URL` in `.env.local` to change the address in the demo emails.


- **YouTube links** need yt-dlp: `winget install yt-dlp.yt-dlp` (Windows) or `brew install yt-dlp` (Mac), then restart.
- **AI play finding** is off until `ANTHROPIC_API_KEY` is in `.env.local`. See `.env.example`. Tagging by hand never needs it.
- **Recording from a phone** needs https, because phones block the camera otherwise. Run `npm run dev:phone`, then open `https://<this computer's IP>:3100` on the same wifi. The first run creates a local certificate and may ask for permission; the phone will show a warning to accept.

## What is not real yet

- **Payments.** The prices and refund guarantee are text. Promo codes are counted when a profile is created, not when someone pays.
- **College contacts.** Schools are real, with separate men's and women's programs; coach names and emails are made up and marked as samples. Conferences, divisions and academic tiers are a starter list to check.
- **Match scores** use height for position, region and GPA. They say nothing about skill.
- **Email.** Tapd writes it; you send it. "Viewed" means someone opened that email's film link, which could be anyone with the link.

## Before you put this online

There is no login yet. Anyone who can reach the app can see and change everything, and import by file path or link. Keep it on your own computer or trusted wifi until accounts exist. Player pages hold minors' names and GPAs: they use unguessable links and are hidden from search engines, but anyone with the link can open them.

### The view-only demo

This is the only version meant for the public. It holds just the made-up demo team, and refuses every upload, edit and delete. It is hosted from the `demo` branch, which is `master` plus a `demo-data` folder holding the sample database and videos. To update it, merge `master` into `demo` and push. `render.yaml` sets it up on Render's free plan: in Render, choose New > Blueprint, connect this repo and deploy. It sleeps after 15 idle minutes and takes about a minute to wake.

## Where things are

- `src/lib/ingest.ts` brings video in and joins live chunks
- `src/lib/reels.ts` picks clips and renders reels
- `src/lib/programs.ts` is the college list, `src/lib/match.ts` scores it, `src/lib/email.ts` writes the email
- `src/lib/ai.ts` is the vision hook; replace `detect()` to use another model
- `data/` holds the database, player photos and all video (not in git). Waitlist signups are in its `waitlist` table

## Test

    npm run build && npm run test:e2e

Runs the whole pipeline with generated video in a throwaway folder, `.testdata`.
