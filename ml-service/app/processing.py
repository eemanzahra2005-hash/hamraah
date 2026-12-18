# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: the maths around a YOLOv8 ONNX model, in plain numpy.

Why no ultralytics / PyTorch at runtime? They weigh about 2 GB. The trained
network itself is inside the .onnx file; onnxruntime runs it. What is left
is this file:
  1. letterbox()      photo  -> 640 x 640 tensor (the shape the model wants)
  2. decode_yolov8()  model output -> candidate boxes above the confidence
  3. class_aware_nms() keep the best box where several boxes overlap
  4. to_original()    640 x 640 coordinates -> pixels of the uploaded photo
Every function is pure (numbers in, numbers out), so the unit tests can
check them with small hand-made arrays, without any model.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

import numpy as np
from PIL import Image

# Ultralytics pads with this grey while training, so we pad with it too:
# the model then sees the same kind of picture it learned from.
LETTERBOX_COLOUR = (114, 114, 114)


@dataclass(frozen=True)
class Letterbox:
    """How the photo was squeezed into the square (needed to undo it)."""

    scale: float  # 1 photo pixel = `scale` model pixels
    pad_x: int  # grey border on the left, in model pixels
    pad_y: int  # grey border on top, in model pixels


def letterbox(image: Image.Image, size: int) -> tuple[np.ndarray, Letterbox]:
    """Resize WITHOUT stretching, then pad to size x size.

    A plain resize to 640 x 640 would squash a wide dashboard photo and the
    round symbols would turn into ovals the model never saw. So we keep the
    aspect ratio and fill the rest with grey bars ("letterbox", like a
    widescreen film on an old TV).
    Returns the NCHW float32 tensor (1 x 3 x size x size, values 0..1).
    """
    width, height = image.size
    scale = min(size / width, size / height)
    new_w = max(1, round(width * scale))
    new_h = max(1, round(height * scale))
    resized = image.convert("RGB").resize((new_w, new_h), Image.Resampling.BILINEAR)

    canvas = Image.new("RGB", (size, size), LETTERBOX_COLOUR)
    pad_x, pad_y = (size - new_w) // 2, (size - new_h) // 2  # centred
    canvas.paste(resized, (pad_x, pad_y))

    # HWC 0..255 (how images are stored) -> CHW 0..1 (how the model reads)
    array = np.asarray(canvas, dtype=np.float32) / 255.0
    tensor = array.transpose(2, 0, 1)[np.newaxis]  # add the batch axis: N=1
    return np.ascontiguousarray(tensor), Letterbox(scale, pad_x, pad_y)


def decode_yolov8(
    output: np.ndarray, conf_threshold: float
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """YOLOv8 output -> (boxes x1y1x2y2, scores, class ids) above the threshold.

    The output has shape (1, 4 + classes, N): for each of N candidate boxes
    (8400 for a 640 input) the centre x, centre y, width, height, then one
    score per class. YOLOv8 has no separate "objectness" score: the box's
    score is simply its best class score.
    """
    predictions = np.squeeze(np.asarray(output, dtype=np.float32), axis=0)
    if predictions.ndim != 2 or predictions.shape[0] < 5:
        raise ValueError(f"Unexpected YOLOv8 output shape {np.shape(output)}")
    predictions = predictions.T  # -> (N, 4 + classes): one row per candidate box

    class_scores = predictions[:, 4:]
    class_ids = class_scores.argmax(axis=1)
    scores = class_scores.max(axis=1)
    keep = scores >= conf_threshold  # most of the 8400 rows go here

    cx, cy, w, h = predictions[keep, :4].T
    # centre + size -> corners, which NMS and the canvas both need
    boxes = np.stack([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], axis=1)
    return boxes.reshape(-1, 4), scores[keep], class_ids[keep]


def iou(box: np.ndarray, others: np.ndarray) -> np.ndarray:
    """Intersection over Union of one box with many: 0 = apart, 1 = the same box."""
    x1 = np.maximum(box[0], others[:, 0])
    y1 = np.maximum(box[1], others[:, 1])
    x2 = np.minimum(box[2], others[:, 2])
    y2 = np.minimum(box[3], others[:, 3])
    intersection = np.clip(x2 - x1, 0, None) * np.clip(y2 - y1, 0, None)
    area = (box[2] - box[0]) * (box[3] - box[1])
    areas = (others[:, 2] - others[:, 0]) * (others[:, 3] - others[:, 1])
    return intersection / np.maximum(area + areas - intersection, 1e-9)


def nms(boxes: np.ndarray, scores: np.ndarray, iou_threshold: float) -> np.ndarray:
    """Non-Maximum Suppression: the indices of the boxes to keep, best first.

    The model usually finds the same warning light several times with
    slightly shifted boxes. Greedy NMS: take the best box, throw away every
    box that overlaps it by more than iou_threshold, repeat with what is left.
    """
    order = scores.argsort()[::-1]  # best score first
    keep: list[int] = []
    while order.size:
        best = int(order[0])
        keep.append(best)
        rest = order[1:]
        if rest.size == 0:
            break
        order = rest[iou(boxes[best], boxes[rest]) <= iou_threshold]
    return np.asarray(keep, dtype=np.int64)


def class_aware_nms(
    boxes: np.ndarray,
    scores: np.ndarray,
    class_ids: np.ndarray,
    iou_threshold: float,
    max_detections: int,
) -> np.ndarray:
    """NMS separately for every class, best `max_detections` overall.

    Warning lights sit close together on a dashboard: a "battery" box must
    never delete an overlapping "check engine" box, so boxes only compete
    with boxes of their own class.
    """
    keep: list[int] = []
    for class_id in np.unique(class_ids):
        members = np.flatnonzero(class_ids == class_id)
        keep.extend(members[nms(boxes[members], scores[members], iou_threshold)])
    kept = np.asarray(keep, dtype=np.int64)
    return kept[scores[kept].argsort()[::-1]][:max_detections]


def to_original(
    boxes: np.ndarray, lb: Letterbox, width: int, height: int
) -> np.ndarray:
    """Undo the letterbox: model pixels -> pixels of the uploaded photo."""
    result = np.asarray(boxes, dtype=np.float32).copy()
    result[:, [0, 2]] = (result[:, [0, 2]] - lb.pad_x) / lb.scale
    result[:, [1, 3]] = (result[:, [1, 3]] - lb.pad_y) / lb.scale
    # A box can stick out into the grey bars: keep it inside the photo
    result[:, [0, 2]] = result[:, [0, 2]].clip(0, width)
    result[:, [1, 3]] = result[:, [1, 3]].clip(0, height)
    return result


def postprocess(
    output: np.ndarray,
    lb: Letterbox,
    image_size: tuple[int, int],
    class_names: Sequence[str],
    conf_threshold: float,
    iou_threshold: float,
    max_detections: int,
) -> list[dict]:
    """Steps 2-4 together: the JSON-ready list the /predict route returns."""
    boxes, scores, class_ids = decode_yolov8(output, conf_threshold)
    if len(scores) == 0:
        return []
    kept = class_aware_nms(boxes, scores, class_ids, iou_threshold, max_detections)
    width, height = image_size
    original = to_original(boxes[kept], lb, width, height)

    detections = []
    for box, score, class_id in zip(original, scores[kept], class_ids[kept]):
        class_id = int(class_id)
        name = class_names[class_id] if class_id < len(class_names) else f"class_{class_id}"
        detections.append(
            {
                "class": name,
                "classId": class_id,
                "confidence": round(float(score), 4),
                "box": {
                    "x1": round(float(box[0]), 1),
                    "y1": round(float(box[1]), 1),
                    "x2": round(float(box[2]), 1),
                    "y2": round(float(box[3]), 1),
                },
            }
        )
    return detections
