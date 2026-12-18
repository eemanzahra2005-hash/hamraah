# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: unit tests of the numpy maths with small hand-made arrays."""

import numpy as np
import pytest
from PIL import Image

from app.processing import (
    LETTERBOX_COLOUR,
    Letterbox,
    class_aware_nms,
    decode_yolov8,
    iou,
    letterbox,
    nms,
    postprocess,
    to_original,
)


def yolo_output(rows: list[list[float]]) -> np.ndarray:
    """Rows of (cx, cy, w, h, score per class) -> the YOLOv8 (1, 4 + c, N) layout."""
    return np.array(rows, dtype=np.float32).T[np.newaxis]


# ---------- letterbox ----------
def test_letterbox_keeps_the_aspect_ratio_and_pads_with_grey():
    photo = Image.new("RGB", (1280, 640), (255, 0, 0))  # wide and red
    tensor, lb = letterbox(photo, 640)

    assert tensor.shape == (1, 3, 640, 640)
    assert tensor.dtype == np.float32
    assert lb == Letterbox(scale=0.5, pad_x=0, pad_y=160)
    # the top bar is grey 114, the middle is the red photo, values are 0..1
    assert tensor[0, :, 10, 320] == pytest.approx(np.array(LETTERBOX_COLOUR) / 255)
    assert tensor[0, :, 320, 320] == pytest.approx([1.0, 0.0, 0.0])


def test_letterbox_of_a_tall_photo_pads_left_and_right():
    _, lb = letterbox(Image.new("RGB", (300, 600)), 640)
    assert lb.scale == pytest.approx(640 / 600)
    assert lb.pad_y == 0
    assert lb.pad_x == (640 - 320) // 2


# ---------- decode ----------
def test_decode_turns_centres_into_corners_and_applies_the_threshold():
    output = yolo_output(
        [
            [100, 50, 20, 10, 0.9, 0.1],  # class 0
            [200, 80, 40, 40, 0.2, 0.7],  # class 1
            [300, 90, 10, 10, 0.1, 0.2],  # below 0.25
        ]
    )
    boxes, scores, class_ids = decode_yolov8(output, conf_threshold=0.25)

    assert boxes.tolist() == [[90, 45, 110, 55], [180, 60, 220, 100]]
    assert scores == pytest.approx([0.9, 0.7])
    assert class_ids.tolist() == [0, 1]


def test_decode_with_nothing_above_the_threshold_gives_empty_arrays():
    boxes, scores, class_ids = decode_yolov8(yolo_output([[1, 1, 1, 1, 0.1]] * 6), 0.25)
    assert boxes.shape == (0, 4)
    assert len(scores) == len(class_ids) == 0


def test_decode_rejects_a_wrong_shape():
    with pytest.raises(ValueError):
        decode_yolov8(np.zeros((1, 3, 8400), dtype=np.float32), 0.25)


# ---------- IoU and NMS ----------
def test_iou_of_same_half_overlapping_and_separate_boxes():
    box = np.array([0, 0, 10, 10], dtype=np.float32)
    others = np.array([[0, 0, 10, 10], [5, 0, 15, 10], [20, 20, 30, 30]], dtype=np.float32)
    # half overlap: intersection 50, union 150 -> 1/3
    assert iou(box, others) == pytest.approx([1.0, 1 / 3, 0.0])


def test_nms_keeps_the_best_of_overlapping_boxes():
    boxes = np.array([[0, 0, 10, 10], [1, 1, 11, 11], [50, 50, 60, 60]], dtype=np.float32)
    scores = np.array([0.6, 0.9, 0.5], dtype=np.float32)
    # box 1 (0.9) wins over box 0 (IoU 0.68); box 2 is far away
    assert nms(boxes, scores, iou_threshold=0.45).tolist() == [1, 2]


def test_nms_keeps_boxes_that_overlap_less_than_the_threshold():
    boxes = np.array([[0, 0, 10, 10], [5, 0, 15, 10]], dtype=np.float32)  # IoU 1/3
    scores = np.array([0.9, 0.8], dtype=np.float32)
    assert nms(boxes, scores, iou_threshold=0.45).tolist() == [0, 1]
    assert nms(boxes, scores, iou_threshold=0.3).tolist() == [0]


def test_class_aware_nms_never_lets_one_light_remove_another():
    boxes = np.array([[0, 0, 10, 10], [0, 0, 10, 10], [1, 1, 11, 11]], dtype=np.float32)
    scores = np.array([0.9, 0.8, 0.7], dtype=np.float32)
    class_ids = np.array([0, 1, 0])
    kept = class_aware_nms(boxes, scores, class_ids, iou_threshold=0.45, max_detections=20)
    # same spot, different classes: both stay; box 2 is a duplicate of box 0
    assert kept.tolist() == [0, 1]


def test_class_aware_nms_returns_at_most_max_detections_best_first():
    boxes = np.array([[i * 20, 0, i * 20 + 10, 10] for i in range(5)], dtype=np.float32)
    scores = np.array([0.3, 0.9, 0.5, 0.8, 0.4], dtype=np.float32)
    kept = class_aware_nms(boxes, scores, np.zeros(5, dtype=int), 0.45, max_detections=3)
    assert kept.tolist() == [1, 3, 2]


# ---------- back to the photo ----------
def test_to_original_undoes_the_letterbox_and_clips_to_the_photo():
    lb = Letterbox(scale=0.5, pad_x=0, pad_y=160)
    boxes = np.array([[80, 240, 120, 280], [600, 150, 700, 200]], dtype=np.float32)
    result = to_original(boxes, lb, width=1280, height=640)
    assert result[0].tolist() == [160, 160, 240, 240]
    # the 2nd box reached into the grey bar and past the right edge
    assert result[1].tolist() == [1200, 0, 1280, 80]


def test_postprocess_end_to_end_with_class_names():
    output = yolo_output(
        [
            [100, 260, 40, 40, 0.90, 0.00],
            [102, 260, 40, 40, 0.60, 0.00],  # duplicate -> removed
            [300, 300, 50, 30, 0.00, 0.80],
        ]
    )
    detections = postprocess(
        output,
        Letterbox(scale=0.5, pad_x=0, pad_y=160),
        (1280, 640),
        ["check_engine", "battery"],
        conf_threshold=0.25,
        iou_threshold=0.45,
        max_detections=20,
    )
    assert detections == [
        {
            "class": "check_engine",
            "classId": 0,
            "confidence": 0.9,
            "box": {"x1": 160.0, "y1": 160.0, "x2": 240.0, "y2": 240.0},
        },
        {
            "class": "battery",
            "classId": 1,
            "confidence": 0.8,
            "box": {"x1": 550.0, "y1": 250.0, "x2": 650.0, "y2": 310.0},
        },
    ]


def test_postprocess_names_an_unknown_class_id():
    output = yolo_output([[100, 100, 10, 10, 0.0, 0.0, 0.9]] * 6)
    detections = postprocess(output, Letterbox(1, 0, 0), (640, 640), ["a", "b"], 0.25, 0.45, 20)
    assert [d["class"] for d in detections] == ["class_2"]
