# Player tracking (optional)

Tapd works without this. With it, the app sends a few seconds of film around each possible play and gets back where that player was in every frame, which team's shirt they wear, and close-ups of the shirt so the number can be read. That makes the circle in a reel land on the right player more often.

It has not been run yet. It was written on a computer without Python, so start with the check in step 3.

It never looks at faces. Players are told apart by where they are, their shirt color and their jersey number.

## Run it on your own computer

You need Python 3.11 (scikit-learn and PyTorch are pinned to versions that support it) and about 5 GB of free space. The first run downloads the two models.

1. In this folder:

       python -m venv .venv
       .venv\Scripts\activate          (Windows)
       source .venv/bin/activate       (Mac or Linux)
       pip install -r requirements.txt

2. Pick a long random text for the secret, 16 letters or more, and set it as `TAPD_VISION_SECRET` in this window.
3. Check that it can see people. Use any photo with a few people in it:

       python check_people.py photo.jpg

   It should print how many people it found and save a picture with an ellipse under each one. If it finds nobody, stop here.
4. Start it:

       uvicorn app:app --host 127.0.0.1 --port 8200

5. Put these in Tapd's `.env.local` and restart Tapd:

       TAPD_VISION_URL=http://127.0.0.1:8200
       TAPD_VISION_SECRET=the same secret

On a normal computer without a graphics card, expect this to be slow. If it takes too long, Tapd gives up on that play and uses the position the AI model gave. `TAPD_VISION_TIMEOUT` in Tapd (120 seconds unless set) is how long it waits.

## Settings

- `TAPD_VISION_SECRET`: required, the same in both places. Every request must carry it.
- `TAPD_VISION_MODEL`: `nano`, `small` (default), `medium` or `large`. Bigger finds small, far-away players better and runs slower.
- `TAPD_VISION_DEVICE`: `cpu` (default) or `cuda`.
- `TAPD_VISION_MAX_WORK`: the most seconds to spend on one clip, 110 unless set.
- `TAPD_VISION_SHARED`: a folder both programs can read, for sending a path instead of a clip. Tapd always sends the clip, so it isn't needed.

## Requests

`GET /health` says whether it's up. `POST /track` takes a form with `clip` (a video of 20 seconds or less), `t` (seconds into the clip), `x` and `y` (the guess, from 0 to 1 across and down), `color` and `jersey`. Both need the header `Authorization: Bearer <secret>`. The answer has `frames` (every person's box and track number), `track` (the chosen one), `team` (`target`, `other` or `unsure`), `crops` (shirt close-ups) and `confidence`.

The service doesn't read jersey numbers. It sends the close-ups back, and Tapd asks Claude to read them, which counts toward the game's spending limit.

## Hosting it later

Nothing is set up or paid for. If you want it on a graphics card without leaving one running, Modal is one choice: it bills by the second and drops to zero when nothing is happening. On Dec 28, 2026 its price page listed a T4 at $0.000150 a second (about $0.54 an hour) and an L4 at $0.000206 a second (about $0.74 an hour), plus CPU and memory. Its Starter plan includes $30 of computing a month. Prices change, so check before you start.

Use the Dockerfile here, keep `min_containers` at 0, keep the idle time (`scaledown_window`) short, such as 60 seconds, and store the secret in Modal's own secrets. Serve it over https only.

## What it uses

- RF-DETR, Apache 2.0. Install plain `rfdetr`, never `rfdetr[plus]`, which adds models under a different license.
- Roboflow Trackers, Apache 2.0, and Supervision, MIT
- `team.py`, copied from Roboflow Sports, MIT. Its notice is at the top of the file. It uses Google's SigLIP model, Apache 2.0.
