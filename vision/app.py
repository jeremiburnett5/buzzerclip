"""Follows one basketball player through a few seconds of film.

Tapd sends a short clip and a guess at where the player is. This finds the people in each frame, links them
from frame to frame, and answers with the one nearest the guess. It never looks at faces: people are told
apart only by where they are and the color of their shirt.
"""
import base64
import hmac
import os
import tempfile
import threading
import time
from pathlib import Path

import cv2
import numpy as np
import supervision as sv
from fastapi import FastAPI, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

SECRET = os.environ.get("TAPD_VISION_SECRET", "")
if len(SECRET) < 16:
    raise SystemExit("Set TAPD_VISION_SECRET to a long random text, the same one as in the app.")
# A folder both programs can read. Only needed to send a path instead of the clip itself.
SHARED = os.environ.get("TAPD_VISION_SHARED", "")
MODEL = os.environ.get("TAPD_VISION_MODEL", "small").lower()
DEVICE = os.environ.get("TAPD_VISION_DEVICE", "cpu")
MAX_BYTES = 80 * 2**20
MAX_SECONDS = 20
# A request that runs longer than this stops with an error, so a slow computer can't build up a queue.
MAX_WORK = float(os.environ.get("TAPD_VISION_MAX_WORK", "110"))

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
one_at_a_time = threading.Lock()
_detector = _person = _teams = None


@app.middleware("http")
async def only_tapd(request: Request, call_next):
    """Checks the secret before reading anything that was sent."""
    given = request.headers.get("authorization", "").encode()
    if not hmac.compare_digest(given, f"Bearer {SECRET}".encode()):
        return JSONResponse({"error": "Not allowed."}, 401)
    if request.method == "POST":
        size = request.headers.get("content-length", "")
        if not size.isdigit() or int(size) > MAX_BYTES:
            return JSONResponse({"error": "Send a clip under 80 MB."}, 413)
    return await call_next(request)


def person_class() -> int:
    """The number for "person" in the installed RF-DETR, looked up by name since it isn't 0."""
    from rfdetr.assets.coco_classes import COCO_CLASSES

    names = COCO_CLASSES.items() if isinstance(COCO_CLASSES, dict) else enumerate(COCO_CLASSES)
    return next(int(i) for i, name in names if name == "person")


def detector():
    global _detector, _person
    if _detector is None:
        import rfdetr

        kinds = {"nano": "RFDETRNano", "small": "RFDETRSmall", "medium": "RFDETRMedium", "large": "RFDETRLarge"}
        _person = person_class()
        _detector = getattr(rfdetr, kinds.get(MODEL, "RFDETRSmall"))(device=DEVICE)
    return _detector


def find_people(frame: np.ndarray) -> sv.Detections:
    """Everyone in one OpenCV frame, with boxes in pixels."""
    seen = detector().predict(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB), threshold=0.3)
    mine = seen.class_id == _person
    return sv.Detections(xyxy=seen.xyxy[mine], confidence=seen.confidence[mine], class_id=seen.class_id[mine])


def shirt(frame: np.ndarray, box: np.ndarray) -> np.ndarray:
    """The part of a person's box where the shirt is. It starts below the head."""
    h, w = frame.shape[:2]
    x1, y1, x2, y2 = box
    bw, bh = x2 - x1, y2 - y1
    left, right = int(max(0, x1 + bw * 0.15)), int(min(w, x2 - bw * 0.15))
    top, bottom = int(max(0, y1 + bh * 0.17)), int(min(h, y1 + bh * 0.58))
    return frame[top:bottom, left:right]


# Typical shirt colors as red, green, blue.
COLORS = {
    "white": (225, 225, 225), "black": (35, 35, 38), "gray": (135, 135, 138), "red": (190, 35, 40), "maroon": (105, 25, 40),
    "blue": (35, 80, 185), "navy": (28, 38, 80), "green": (25, 115, 60), "yellow": (235, 210, 50), "gold": (205, 160, 45),
    "orange": (230, 110, 30), "purple": (95, 45, 145),
}


def lab(rgb) -> np.ndarray:
    pixel = np.array([[rgb]], dtype=np.float32) / 255
    return cv2.cvtColor(pixel, cv2.COLOR_RGB2LAB)[0, 0]


def average(crops: list[np.ndarray]) -> np.ndarray:
    """The middle color of some shirts. The median ignores numbers, trim and a bit of floor."""
    pixels = [cv2.cvtColor(cv2.resize(c, (24, 24)), cv2.COLOR_BGR2RGB).reshape(-1, 3) for c in crops]
    return lab(np.median(np.concatenate(pixels), axis=0))


def which_team(all_crops: list[np.ndarray], chosen: list[np.ndarray], color: str) -> str:
    """Splits the shirts into two groups, then says whether the chosen player is in the one nearest `color`."""
    global _teams
    want = COLORS.get(color.strip().lower())
    if want is None or len(all_crops) < 24 or not chosen:
        return "unsure"
    from team import TeamClassifier

    if _teams is None:
        _teams = TeamClassifier(device=DEVICE)
    _teams.fit(all_crops)
    groups = _teams.predict(all_crops)
    sides = [[c for c, g in zip(all_crops, groups) if g == n] for n in (0, 1)]
    if min(len(s) for s in sides) < 5:
        return "unsure"
    away = [float(np.linalg.norm(average(s) - lab(want))) for s in sides]
    # Two shirts about as close to the color as each other say nothing. Neither does a color nobody is wearing.
    if abs(away[0] - away[1]) < 12 or min(away) > 60:
        return "unsure"
    target = int(np.argmin(away))
    share = float(np.mean(np.array(_teams.predict(chosen)) == target))
    return "target" if share >= 0.7 else "other" if share <= 0.3 else "unsure"


def read_frames(path: str) -> tuple[list[np.ndarray], float]:
    video = cv2.VideoCapture(path)
    fps = video.get(cv2.CAP_PROP_FPS) or 15.0
    frames = []
    try:
        while len(frames) <= fps * MAX_SECONDS:
            ok, frame = video.read()
            if not ok:
                break
            frames.append(frame)
    finally:
        video.release()
    if not frames:
        raise HTTPException(400, "That clip couldn't be read.")
    if len(frames) > fps * MAX_SECONDS:
        raise HTTPException(400, f"Send a clip of {MAX_SECONDS} seconds or less.")
    return frames, fps


def follow(path: str, t: float, x: float, y: float, color: str) -> dict:
    from trackers import ByteTrackTracker

    began = time.monotonic()
    frames, fps = read_frames(path)
    height, width = frames[0].shape[:2]
    tracker, seen = ByteTrackTracker(), []
    for frame in frames:
        if time.monotonic() - began > MAX_WORK:
            raise HTTPException(503, "This took too long.")
        people = tracker.update(find_people(frame))
        ids = people.tracker_id if people.tracker_id is not None else []
        # A person the tracker isn't sure of yet has no number.
        seen.append([(int(i), box) for i, box in zip(ids, people.xyxy) if i is not None and int(i) >= 0])

    answer = {"confidence": 0.0, "track": None, "team": "unsure", "crops": [], "frames": [
        {"t": round(n / fps, 3), "boxes": [{"id": i, "x1": float(b[0] / width), "y1": float(b[1] / height), "x2": float(b[2] / width), "y2": float(b[3] / height)} for i, b in people]}
        for n, people in enumerate(seen)]}

    # The guess is for one moment. Look a few frames either side, since people overlap and drop out.
    at, px, py = round(t * fps), x * width, y * height
    near: dict[int, list[float]] = {}
    for n in range(max(0, at - 3), min(len(seen), at + 4)):
        for i, b in seen[n]:
            # Distance from the middle of the person, counted in their own size.
            off = np.hypot((px - (b[0] + b[2]) / 2) / max(1, b[2] - b[0]), (py - (b[1] + b[3]) / 2) / max(1, b[3] - b[1]))
            near.setdefault(i, []).append(float(off))
    ranked = sorted((float(np.median(v)), i) for i, v in near.items())
    if not ranked or ranked[0][0] > 1.5:
        return answer
    off, track = ranked[0]
    clear = min(1.0, (ranked[1][0] - off) / 0.6) if len(ranked) > 1 else 1.0

    everyone, mine = [], []
    for n, people in enumerate(seen):
        for i, b in people:
            crop = shirt(frames[n], b)
            if crop.shape[0] < 8 or crop.shape[1] < 8:
                continue
            if i == track:
                mine.append((crop.shape[0] * cv2.Laplacian(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var() ** 0.5, n, crop))
            if n % max(1, round(fps / 3)) == 0:
                everyone.append(crop)
    team = "unsure"
    if time.monotonic() - began < MAX_WORK * 0.7:
        team = which_team(everyone, [c for _, _, c in mine[:: max(1, len(mine) // 12)]], color)

    # Near the guess, clearly nearer than anyone else, and in the right shirt.
    confidence = max(0.0, 1 - off / 1.5) * (0.5 + 0.5 * clear) * {"target": 1.0, "unsure": 0.85, "other": 0.35}[team]

    # The biggest, sharpest looks at the shirt, at least a third of a second apart.
    picked: list[int] = []
    for _, n, crop in sorted(mine, key=lambda m: -m[0]):
        if len(picked) == 5:
            break
        if any(abs(n - p) < fps / 3 for p in picked):
            continue
        picked.append(n)
        by = 320 / max(crop.shape[:2])
        big = cv2.resize(crop, None, fx=by, fy=by, interpolation=cv2.INTER_CUBIC)
        ok, jpeg = cv2.imencode(".jpg", big, [cv2.IMWRITE_JPEG_QUALITY, 88])
        if ok:
            answer["crops"].append({"data": base64.b64encode(jpeg.tobytes()).decode(), "w": big.shape[1], "h": big.shape[0]})
    return {**answer, "track": track, "team": team, "confidence": round(float(confidence), 3)}


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL, "device": DEVICE, "loaded": _detector is not None}


@app.post("/track")
def track(t: float = Form(), x: float = Form(ge=0, le=1), y: float = Form(ge=0, le=1), color: str = Form(""),
          jersey: str = Form(""), clip: UploadFile | None = None, path: str = Form("")):
    # The number isn't read here. The shirt pictures go back to Tapd, which reads them and compares.
    del jersey
    if not one_at_a_time.acquire(timeout=30):
        raise HTTPException(503, "Busy with another clip.")
    try:
        if clip is not None:
            with tempfile.TemporaryDirectory() as folder:
                file = Path(folder) / "clip.mp4"
                file.write_bytes(clip.file.read(MAX_BYTES))
                return follow(str(file), t, x, y, color)
        root = Path(SHARED).resolve() if SHARED else None
        file = (root / path).resolve() if root and path else None
        if not file or not file.is_relative_to(root) or not file.is_file():
            raise HTTPException(400, "Send a clip.")
        return follow(str(file), t, x, y, color)
    finally:
        one_at_a_time.release()
