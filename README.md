# Tapd

Turns basketball game film into a coach reel (16:9), a social reel (9:16) and a list of colleges that fit.

## Run it

Needs Node 22.18 or newer and FFmpeg on your PATH.

    npm install --ignore-scripts
    npm run dev

Open http://localhost:3100. Make an account at `/signup`. The sample team is open to anyone, but only to look at.

**Demo data:** the sample team (Maya Hill, #3) ships in the `sample` folder and the app adds it by itself, so `/sample?preview=1`, `/p/maya-hill?preview=1` and `/sample/film` open on any server, signed out, even after its disk is wiped. `npm run seed -- --reset` puts a fresh copy back. To rebuild the folder, put the Pexels clips listed in `sample/CREDITS.md` in `public/demo/film` and run `npm run sample:build`. Those raw clips stay off GitHub. Set `TAPD_BASE_URL` in `.env.local` to change the address in the demo emails.


- **YouTube links** need yt-dlp: `winget install yt-dlp.yt-dlp` (Windows) or `brew install yt-dlp` (Mac), then restart.
- **AI play finding** is off until `ANTHROPIC_API_KEY` is in `.env.local`. See `.env.example`. Tagging by hand never needs it.
- **Recording from a phone** needs https, because phones block the camera otherwise. Run `npm run dev:phone`, then open `https://<this computer's IP>:3100` on the same wifi. The first run creates a local certificate and may ask for permission; the phone will show a warning to accept.

## Accounts and payments

Copy `.env.example` to `.env.local` and fill in the first section. Without Stripe keys everything else works, and paid buttons show a setup notice.

1. In Stripe's dashboard, stay in test mode and copy the secret key (`sk_test_...`) into `STRIPE_SECRET_KEY`.
2. Under Settings > Billing > Customer portal, turn the portal on. That is the page where people cancel or change cards.
3. Once the app has a public address, add a webhook for `<address>/api/billing/webhook` with the events listed in `.env.example`, and copy its signing secret. On your own computer you can skip this: the plan is also switched on when the buyer lands back on the billing page.
4. Pay with Stripe's test card, 4242 4242 4242 4242. When it all works, swap in the live key and a live webhook.

A free account can upload and tag one game. A First-Game Pass covers every reel from one game, chosen at its first export, and opens the recruiting page. The other plans cover all exports and college outreach. Recruiting pages stay up after a plan ends. An ambassador's code counts when someone pays with it, or signed up with it and pays later. It takes $2 off a First-Game Pass only. The Ambassadors page also counts who went on to buy a full year of All-Season.

**Refunds.** For 7 days after someone buys their first player plan, their Billing page has a Request First-Reel Refund button. It sends the money back through Stripe, ends the plan, and takes the purchase off the ambassador's count. It covers one purchase per account. Refund anything else from the Stripe dashboard, which does not change the plan in Tapd.

**Trying everything without paying.** Put `TAPD_DEV_UNLOCK=1` in `.env.local` and restart `npm run dev`. Your signed-in account can then export and use outreach freely. Take it out to test Stripe checkout and the locked screens. A production build ignores it.

**Emails.** Password reset links, "Your game is ready to tag" and "Your highlight reel is ready" all need email set up. Add a [Resend](https://resend.com) key, a from address on a domain you verified there, and `NEXT_PUBLIC_APP_URL`. Until then, no email is sent and the Forgot password page points to the contact form.

**Contact form.** Messages from `/contact` are saved in the database. Set `TAPD_OWNER_EMAIL` to the email you sign in with to read them at `/admin/messages`. Until email is set up, that page also makes password links you can send to someone who asks. It lists accounts far past normal use too, without stopping them.

Each team has one owner, and only they can open its film. Share with Team on a game makes a view-only link: anyone who has it can watch, filter and read the box score without an account, until the owner resets it or turns it off. Recruiting pages, reels and photos open for anyone with the link.

## College coaches

The app comes with about 1,350 schools and no coach contacts. To fill them in from each school's own athletics site:

```
npm run coaches -- --limit=100
```

Leave off `--limit` for every program (roughly an hour or two). `--division=D3`, `--state=VA`, `--squad=women`, `--school=davidson` and `--ids=` narrow it down. A program is read again once it's 30 days old, or right away with `--stale=0`. It can be stopped and run again at any point.

An email is saved only if the school prints it next to that coach, with the page and date it came from. Nothing is guessed. Sites that refuse automated visits are skipped, and the app links to their staff page instead. The contacts stay in `data/` and are never part of the code.

## Finding plays automatically

Off unless `.env.local` has both `ANTHROPIC_API_KEY` and `TAPD_AUTOCLIP=on`. The limits are in `.env.example`. Basketball only.

- **Highlights.** Give a jersey number and color with the upload. As soon as the upload is in, a fast model looks through the game, then takes a closer look at each possible play. The plays wait on a review screen, and nothing is tagged until someone keeps it.
- **Scouting.** Coaches can pick "Scout an opponent" and a jersey color. The clips go straight into albums on the Scouting page, which only that coach can open. Albums also work by hand with all of this off. Clips that need a second look get one.
- **The fast model decides.** It settles a play when its closer look agrees with the first one, or when a second opinion, asked without being told what the others said, agrees with one of them. The stronger model, which costs about 20 times as much, only sees plays where that fails. To read a jersey number it first has to find the player, so the fast model looks twice, separately, at the seconds around the play. If the two looks point at different players, the stronger model takes a short look. The number is then read from full-size crops that follow that player before and after the play. The stronger model reads it too, unless at least three of the fast model's readings agree. One reading by the fast model alone is never used, so a number is usually left blank rather than guessed.
- **Reading the scoreboard.** If the score is visible, in a TV graphic or on the gym wall, Tapd reads it on your own computer for free and lines it up with the plays: which team scored, how many points, baskets the first look missed, and shots that never counted. The text reader is PaddleOCR's PP-OCRv4 (Apache 2.0) from `@gutenye/ocr-models` (MIT), run by `onnxruntime-node` (MIT). All three allow business use.
- **No scoreboard, no search.** Tapd checks for a scoreboard first, for free. Without one, nothing is sent or paid for, the game doesn't count toward the month's searches, and the Film Room says that automatic clipping works best when the scoreboard is visible. Tagging by hand works as always.
- **Experiment: Gemini for film with no scoreboard.** Off by default. With `TAPD_NOBOARD_FINDER=gemini` and a `GEMINI_API_KEY`, film with no scoreboard goes to Google's Gemini as video, in silent two-minute pieces at 3 pictures a second. It lists every made basket and free throw, and Claude then works out the team, the kind of shot and the jersey number. Only baskets and free throws are found this way. The cost counts toward the same limit per game. `TAPD_NOBOARD_FINDER=claude` brings back an older search through still frames, which found 2 of 8 baskets for about $10 a game. It's only there to compare with.
- **Ready by morning.** Each game can be "Ready in about 20 minutes" or "Ready by morning". Overnight games go through Anthropic's Message Batches at half the price. Most batches are answered within an hour, but it can take longer, so after 8 hours (`TAPD_AUTOCLIP_NIGHT_HOURS`) the rest is asked the normal way. A restart picks up where it was. Batches are deleted at Anthropic as soon as they've been read. `TAPD_AUTOCLIP_SPEED` sets the default, for everyone (`night`) or per plan (`free:night,athlete:fast`).
- **Fewer pictures when nothing is happening.** Before anything is sent, FFmpeg measures how much the picture moves. Play gets a picture every second, slow play every 2 seconds, and a camera that stands still for 36 seconds or more (a timeout or halftime) every 10. It can't read a stopped clock, and it does nothing on film from a camera that never moves. Anything under 70% sure is marked "Check this".
- **No waiting for conversion.** Video that browsers can't play, such as most iPhone recordings, is converted first. Tapd tries reading a few pictures straight from the upload, and if that works it finds plays while the conversion runs. If the upload can't be read, now or partway, it uses the converted video. Clips can be watched once the conversion is done. 4K film is slow to read either way.
- **Free throws.** They are never counted as baskets. For every score the models say whether players were lined up along the lane, how much the scoreboard went up and for which team. One point is always a free throw, and the other team's free throws are left out.
- **Several parts at once.** Pictures are cut for up to 4 parts of the game while up to 8 requests are with the AI (`TAPD_AUTOCLIP_CUTS` and `TAPD_AUTOCLIP_AT_ONCE`). When Anthropic says to slow down, everything waits as long as it asks, then carries on with fewer at once and builds back up. A part is only given up on after about 10 minutes of trying. Games are searched one after another. The server log shows how long cutting, uploading and waiting for the AI took.

Each game is searched once. It stops at its spending limit and keeps what it found, and it carries on after a restart. What each call cost is in the `ai_usage` table and the server log. Costs never show in the app outside development.

**What leaves your computer.** Still frames from the game film are sent to Anthropic, the company behind the Claude models. Game film can show minors, including players on the other team, so get whatever permission your school or league asks for first. Anthropic's terms for the API decide how long it keeps them. The newest models need a 30-day retention setting on the account, so expect up to about 30 days and check the current terms. Tapd deletes its own copy of the frames as soon as each game is done. If you turn on the Gemini experiment, pieces of the video itself go to Google, for film with no scoreboard only. Tapd deletes each piece there as soon as it has been watched, and Google deletes any it missed after 48 hours. On Gemini's free tier Google may use what you send to improve its products, so use a key from a project with billing turned on. The film, clips and notes stay in `data/` until you delete the game or opponent. Players are told apart only by jersey number, jersey color and where they are on the court. There is no face recognition.

If you turn on the optional tracking service, short clips go to wherever you run it. See `vision/README.md`.

### Measure it on a real game

1. Upload a game and tag 10 to 15 minutes of it by hand in the Film Room. The more careful the tags, the more the numbers mean.
2. Copy the game's id from the end of the Film Room's address, then run:

       npm run eval:autoclip -- --game <game id> --start 10:00 --minutes 15 --target-jersey 23 --target-color white

It shows the most it could cost and asks before it sends anything. It stops at `--max-usd` (3 unless you change it). It prints a table and saves the details to an `eval-….json` file. `--models haiku,hybrid,opus` compares the cheap setup, the one the app uses (hybrid) and the old single pass. `--within 5` accepts plays up to 5 seconds off. `--yes` skips the question. Most of the wait is sending pictures, so a slow upload speed makes a slow run. It prints how long cutting, uploading and waiting for the AI took, and an estimate for the whole video on a server with a 100 Mbit/s line. The saved file lists each request.

For a video that isn't in Tapd, use `--video game.mp4 --tags tags.json`. Times are seconds into the whole video, or "12:34":

    [
      { "t": 612.5, "type": "three", "jersey": "23" },
      { "t": "14:05", "type": "steal" }
    ]

For scouting, add `--mode scout --target-color white`. Tags take one or more labels, and the rest is optional:

    [
      { "t": 640, "labels": ["scoring", "fastbreak"], "shot": "rim", "jersey": "4" },
      { "t": 702, "labels": ["turnover"] }
    ]

Labels are `scoring`, `turnover`, `fastbreak`, `allowed` and `freethrow`. Shots are `three`, `rim` and `midrange`. With `--game`, it uses the clips you added to that opponent's albums by hand.

## What is not real yet

- **Email checks.** Nobody has to prove they own the email they sign up with.
- **Plan limits** such as "1 roster, up to 15 players" are shown but not enforced.
- **Academic tiers and size ranges** in the college list are estimates for ranking, not admission or roster requirements.
- **Match scores** use height for position, region and GPA. They say nothing about skill.
- **Email.** Tapd writes it; you send it. "Viewed" means someone opened that email's film link, which could be anyone with the link.

## Before you put this online

Set `SESSION_SECRET` and `NEXT_PUBLIC_APP_URL`, serve it over https, and back up `data/`. Free accounts keep one game, and one video can be up to `MAX_UPLOAD_MB` (8 GB unless you change it). Paid accounts can add as many games as they like, so watch the disk. Player pages hold minors' names and GPAs: they use unguessable links and are hidden from search engines, but anyone with the link can open them.

### Hosting the real app

`Dockerfile.prod` builds the full app. It needs a permanent disk at `/data`, one running copy only, and the settings in the first section of `.env.example`.

- **Railway:** make a separate project from this repo on the `master` branch. Add the variable `RAILWAY_DOCKERFILE_PATH=Dockerfile.prod`, attach a volume at `/data`, and set the health check path to `/login`. Railway ends any request over 15 minutes, which doesn't stop long uploads because film is sent in 10 MB pieces.
- **Render:** choose New > Blueprint and set the path to `render.prod.yaml`. It uses paid plans.

### The view-only demo

This is the only version meant for the public. It holds just the made-up demo team, and refuses every upload, edit and delete. It is hosted from the `demo` branch, which is `master` plus a `demo-data` folder the build no longer uses. To update it, merge `master` into `demo` and push. On Railway, make a project from this repo, set the service's branch to `demo`, generate a domain under Settings > Networking, then deploy once more so the sample emails link to it. Railway finds the `Dockerfile` by itself. Set the health check path to `/athlete` in the service settings. `render.yaml` sets it up on Render's free plan: in Render, choose New > Blueprint, connect this repo and deploy. It sleeps after 15 idle minutes and takes about a minute to wake.

## Where things are

- `src/lib/auth.ts` handles passwords and sessions, `src/lib/access.ts` decides who may open or change what, `src/lib/billing.ts` talks to Stripe, `src/lib/plans.ts` has the prices, `src/lib/mail.ts` sends email
- `src/lib/ingest.ts` brings video in and joins live chunks
- `src/lib/reels.ts` picks clips and renders reels. The recruiting link on the end card needs a public `NEXT_PUBLIC_APP_URL`, and is left off without one
- `src/lib/recover.ts` restarts video work that a server restart cut off, `src/lib/notify.ts` sends the "ready" emails
- `src/lib/music.ts` handles reel music. The beats in `public/audio/beats` are made from scratch by `scripts/make-beats.mjs` (`npm run beats`)
- `src/lib/catalog.ts` is the college list, `src/lib/programs.ts` has its divisions and search, `scripts/import-coaches.mjs` finds the coaches, `src/lib/match.ts` scores it, `src/lib/email.ts` writes the email
- `src/lib/sports.ts` has the play types, clip lengths and what the AI is asked for. `src/lib/plays.ts` finds and checks plays, `src/lib/autoclip.ts` runs that in the background, `src/lib/model.ts` makes the AI calls within the budget, `src/lib/cost.ts` has the prices
- `src/lib/review.ts` turns kept plays into tags, `src/lib/albums.ts` has the scouting albums and their exports, `src/lib/target.ts` reads who to look for
- `src/lib/ai.ts` reads roster photos. `vision/` is the optional tracking service
- `data/` holds the database, player photos and all video (not in git). Early access signups (sport, girls' or boys', who they are) and sports people typed in are in its `early_access` table. The ad or link that brought each new account is in `users.utm`

## Test

    npm run build && npm run test:e2e

Runs the whole pipeline with generated video in a throwaway folder, `.testdata`. The second half checks automatic clipping and scouting in `.testdata-clips`, with made-up answers in place of the AI, so it costs nothing.
