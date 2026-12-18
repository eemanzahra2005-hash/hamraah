# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: the warning-light detector = one ONNX model + its class names."""

from __future__ import annotations

import ast
import json
import logging
import threading
from pathlib import Path

import onnxruntime as ort
from PIL import Image

from .config import Settings
from .processing import letterbox, postprocess

logger = logging.getLogger("ml-service")

DEFAULT_INPUT_SIZE = 640  # what the notebook trains and exports with


def names_from_metadata(metadata: dict[str, str]) -> list[str] | None:
    """Class names that ultralytics writes INTO the .onnx file.

    The export stores them as the text of a Python dict, e.g.
    "{0: 'check_engine', 1: 'battery'}". ast.literal_eval reads that text
    safely: it only accepts plain values (numbers, strings, dicts), it can
    never run code the way eval() could.
    """
    raw = metadata.get("names")
    if not raw:
        return None
    try:
        names = ast.literal_eval(raw)
    except (ValueError, SyntaxError):
        return None
    return _as_list(names)


def names_from_file(path: Path) -> list[str] | None:
    """The fallback: models/classes.json written by the training notebook.

    Accepts ["a", "b"], {"0": "a", "1": "b"} or {"names": [...]}.
    """
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        logger.warning("Could not read %s", path)
        return None
    if isinstance(data, dict) and "names" in data:
        data = data["names"]
    return _as_list(data)


def _as_list(names: object) -> list[str] | None:
    """{0: 'a', 1: 'b'} or ['a', 'b'] -> ['a', 'b'] (ordered by class id)."""
    if isinstance(names, dict):
        try:
            ordered = sorted(names.items(), key=lambda item: int(item[0]))
        except (TypeError, ValueError):
            return None
        return [str(name) for _, name in ordered]
    if isinstance(names, list):
        return [str(name) for name in names]
    return None


class WarningLightDetector:
    """Loads the ONNX model once; predict() is then safe to call from many threads."""

    def __init__(self, model_path: Path, settings: Settings):
        self.model_path = model_path
        self.settings = settings
        # CPU only: a free server has no GPU, and yolov8n is small enough
        # (about 50-150 ms per photo on a laptop CPU)
        self.session = ort.InferenceSession(
            str(model_path), providers=["CPUExecutionProvider"]
        )
        model_input = self.session.get_inputs()[0]
        self.input_name = model_input.name
        metadata = self.session.get_modelmeta().custom_metadata_map
        self.input_size = self._input_size(model_input.shape, metadata)

        output_shape = self.session.get_outputs()[0].shape
        class_count = self._class_count(output_shape)
        names = names_from_metadata(metadata) or names_from_file(settings.classes_path)
        if names is None:
            # No names anywhere: still usable, the backend shows "Unknown light"
            names = [f"class_{i}" for i in range(class_count or 0)]
            logger.warning("No class names found: using class_0, class_1, ...")
        elif class_count and len(names) != class_count:
            logger.warning(
                "The model has %s classes but %s names were found", class_count, len(names)
            )
        self.class_names = names

    @staticmethod
    def _input_size(shape: list, metadata: dict[str, str]) -> int:
        """640 from the input shape [1, 3, 640, 640] (or the 'imgsz' metadata)."""
        if len(shape) == 4 and isinstance(shape[2], int) and shape[2] > 0:
            return shape[2]
        try:
            imgsz = ast.literal_eval(metadata.get("imgsz", ""))
            return int(imgsz[0] if isinstance(imgsz, (list, tuple)) else imgsz)
        except (ValueError, SyntaxError, TypeError, IndexError):
            return DEFAULT_INPUT_SIZE

    @staticmethod
    def _class_count(shape: list) -> int | None:
        """[1, 4 + classes, 8400] -> classes (None when the shape is dynamic)."""
        if len(shape) == 3 and isinstance(shape[1], int):
            return shape[1] - 4
        return None

    def predict(self, image: Image.Image) -> list[dict]:
        tensor, lb = letterbox(image, self.input_size)
        output = self.session.run(None, {self.input_name: tensor})[0]
        return postprocess(
            output,
            lb,
            image.size,
            self.class_names,
            self.settings.conf_threshold,
            self.settings.iou_threshold,
            self.settings.max_detections,
        )


class ModelHolder:
    """Finds and loads the model LAZILY.

    The service must start even before the model is trained (the backend
    and the UI then show "not trained yet"). When the student later copies
    warning_lights.onnx into models/, the next request loads it: no restart.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self._detector: WarningLightDetector | None = None
        self._failed: tuple[Path, float] | None = None  # (file, its mtime)
        self.error: str | None = None
        # Two requests arriving together must not load the model twice
        self._lock = threading.Lock()

    def get(self) -> WarningLightDetector | None:
        if self._detector is not None:
            return self._detector
        with self._lock:
            if self._detector is None:
                self._try_load()
        return self._detector

    def _try_load(self) -> None:
        path = next((p for p in self.settings.model_candidates if p.is_file()), None)
        if path is None:
            return
        mtime = path.stat().st_mtime
        if self._failed == (path, mtime):
            return  # the same broken file: do not retry on every request
        try:
            self._detector = WarningLightDetector(path, self.settings)
        except Exception as error:  # a corrupt or wrong file must not crash the API
            self._failed = (path, mtime)
            self.error = f"{path.name} could not be loaded: {error}"
            logger.error(self.error)
            return
        self.error = None
        logger.info(
            "Loaded %s (%s classes, input %s)",
            path.name,
            len(self._detector.class_names),
            self._detector.input_size,
        )
