# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: settings of the ML service, read once from environment variables.

Like backend/.env, nothing is hard-coded: the same code runs on a laptop
and on a server, only the variables change. Every value has a default, so
`uvicorn app.main:app --port 8000` works with no setup at all.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

# ml-service/ (this file is ml-service/app/config.py)
BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"

# The same rule as the backend's ParseFilePipe: photos up to 5 MB
MAX_UPLOAD_MB = 5
# A 40-megapixel photo is already more than any phone takes. Bigger
# "images" are usually decompression bombs (a tiny file that unpacks into
# gigabytes of pixels), so they are refused before decoding.
MAX_PIXELS = 40_000_000


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    # Where the trained model is looked for, in this order. The notebook's
    # file is called best.onnx: it is accepted too if it was not renamed.
    model_candidates: tuple[Path, ...] = (
        MODELS_DIR / "warning_lights.onnx",
        MODELS_DIR / "best.onnx",
    )
    # Fallback for the class names when the .onnx file has none inside
    classes_path: Path = MODELS_DIR / "classes.json"
    # A box below 25% confidence is not shown (ultralytics' own default)
    conf_threshold: float = 0.25
    # Two boxes of the same class overlapping more than 45% = one light
    iou_threshold: float = 0.45
    # A dashboard has at most a dozen lights on at once
    max_detections: int = 20
    max_upload_bytes: int = MAX_UPLOAD_MB * 1024 * 1024
    max_pixels: int = MAX_PIXELS

    @classmethod
    def from_env(cls) -> "Settings":
        model_path = os.environ.get("MODEL_PATH")
        classes_path = os.environ.get("CLASSES_PATH")
        defaults = cls()
        return cls(
            model_candidates=(Path(model_path),) if model_path else defaults.model_candidates,
            classes_path=Path(classes_path) if classes_path else defaults.classes_path,
            conf_threshold=_float("CONF_THRESHOLD", defaults.conf_threshold),
            iou_threshold=_float("IOU_THRESHOLD", defaults.iou_threshold),
            max_detections=int(_float("MAX_DETECTIONS", defaults.max_detections)),
        )
