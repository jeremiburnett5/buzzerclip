"""Checks that the detector finds people, and draws what it sees.

    python check_people.py photo.jpg

Use a photo with several people in it. It saves photo.checked.jpg with an ellipse under each person.
"""
import os
import sys

os.environ.setdefault("TAPD_VISION_SECRET", "only-used-for-this-check")
import cv2
import supervision as sv

import app

image = cv2.imread(sys.argv[1])
if image is None:
    raise SystemExit("That picture couldn't be opened.")
people = app.find_people(image)
print(f'"person" is class {app.person_class()} in this version. Found {len(people)} people.')
out = os.path.splitext(sys.argv[1])[0] + ".checked.jpg"
cv2.imwrite(out, sv.EllipseAnnotator(color=sv.Color.from_hex("#8b5cf6"), color_lookup=sv.ColorLookup.INDEX).annotate(image.copy(), people))
print(f"Saved {out}")
if not len(people):
    raise SystemExit("Nobody was found. Don't turn the service on until this works.")
