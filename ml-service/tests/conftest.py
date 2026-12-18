# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: shared test helpers.

The real model is trained later in Colab, so the API tests build a TINY
fake YOLOv8 model with the `onnx` package: it has the same input
(1 x 3 x 640 x 640) and output layout (1, 4 + classes, N) as a real export,
but always "finds" the same hand-made boxes. That way the whole path
(upload -> letterbox -> onnxruntime -> decode -> NMS -> JSON) is tested
without a GPU or a dataset.
"""

from __future__ import annotations

import io
from pathlib import Path

import numpy as np
import onnx
import pytest
from fastapi.testclient import TestClient
from onnx import TensorProto, helper, numpy_helper
from PIL import Image

from app.config import Settings
from app.main import create_app

FAKE_CLASSES = ["check_engine", "battery", "low_fuel"]

# The fake model's answer, one COLUMN per candidate box:
#   cx, cy, w, h (in the 640 x 640 letterboxed square), then 3 class scores.
# For a 1280 x 640 photo: scale 0.5, grey bars of 160 px on top and bottom.
FAKE_CANDIDATES = np.array(
    [
        # 1. check_engine 0.90 -> photo box (160, 160, 240, 240)
        [100, 260, 40, 40, 0.90, 0.00, 0.00],
        # 2. the same light again, shifted 2 px: NMS removes it
        [102, 260, 40, 40, 0.60, 0.00, 0.00],
        # 3. battery 0.80
        [300, 300, 50, 30, 0.00, 0.80, 0.00],
        # 4. low_fuel 0.70, on top of the battery box: a DIFFERENT class, kept
        [305, 300, 50, 30, 0.00, 0.00, 0.70],
        # 5. below the 0.25 confidence threshold: dropped
        [500, 400, 20, 20, 0.10, 0.00, 0.00],
        # 6. empty row
        [0, 0, 0, 0, 0.00, 0.00, 0.00],
    ],
    dtype=np.float32,
).T[np.newaxis]  # -> (1, 7, 6), the YOLOv8 layout


def build_fake_model(path: Path, with_names: bool = True) -> Path:
    """A valid ONNX file: output = FAKE_CANDIDATES + 0 * mean(input)."""
    images = helper.make_tensor_value_info("images", TensorProto.FLOAT, [1, 3, 640, 640])
    output = helper.make_tensor_value_info("output0", TensorProto.FLOAT, list(FAKE_CANDIDATES.shape))
    nodes = [
        helper.make_node("ReduceMean", ["images"], ["mean"], keepdims=0),
        helper.make_node("Mul", ["mean", "zero"], ["nothing"]),
        helper.make_node("Add", ["candidates", "nothing"], ["output0"]),
    ]
    graph = helper.make_graph(
        nodes,
        "fake_yolov8",
        [images],
        [output],
        initializer=[
            numpy_helper.from_array(FAKE_CANDIDATES, "candidates"),
            numpy_helper.from_array(np.array(0, dtype=np.float32), "zero"),
        ],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 12)])
    model.ir_version = 8  # readable by every onnxruntime 1.x
    if with_names:
        # Exactly how ultralytics stores the class names in its export
        names = {i: name for i, name in enumerate(FAKE_CLASSES)}
        helper.set_model_props(model, {"names": str(names), "imgsz": "[640, 640]"})
    onnx.checker.check_model(model)
    onnx.save(model, str(path))
    return path


def image_bytes(width: int = 1280, height: int = 640, fmt: str = "PNG") -> bytes:
    """An in-memory dashboard 'photo' (just a dark rectangle)."""
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), (20, 24, 32)).save(buffer, format=fmt)
    return buffer.getvalue()


def settings_for(models_dir: Path) -> Settings:
    return Settings(
        model_candidates=(models_dir / "warning_lights.onnx", models_dir / "best.onnx"),
        classes_path=models_dir / "classes.json",
    )


@pytest.fixture
def models_dir(tmp_path: Path) -> Path:
    folder = tmp_path / "models"
    folder.mkdir()
    return folder


@pytest.fixture
def client_without_model(models_dir: Path) -> TestClient:
    return TestClient(create_app(settings_for(models_dir)))


@pytest.fixture
def client_with_model(models_dir: Path) -> TestClient:
    build_fake_model(models_dir / "warning_lights.onnx")
    return TestClient(create_app(settings_for(models_dir)))
