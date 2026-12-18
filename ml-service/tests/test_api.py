# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: the two routes, without a model and with the fake model."""

import io
import json

from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app
from tests.conftest import FAKE_CLASSES, build_fake_model, image_bytes, settings_for


def upload(client, data: bytes, name: str = "dash.png", mime: str = "image/png"):
    return client.post("/predict", files={"file": (name, data, mime)})


# ---------- No model yet (before the Colab training) ----------
def test_health_without_a_model_says_not_trained(client_without_model):
    res = client_without_model.get("/health")
    assert res.status_code == 200  # the service itself is up
    body = res.json()
    assert body["modelLoaded"] is False
    assert body["classes"] == []
    assert body["message"].startswith("Model not trained yet")


def test_predict_without_a_model_is_503(client_without_model):
    res = upload(client_without_model, image_bytes())
    assert res.status_code == 503
    assert res.json() == {"detail": "Model not trained yet"}


def test_a_model_copied_in_later_is_loaded_without_a_restart(client_without_model, models_dir):
    assert client_without_model.get("/health").json()["modelLoaded"] is False
    build_fake_model(models_dir / "warning_lights.onnx")
    assert client_without_model.get("/health").json()["modelLoaded"] is True


def test_a_broken_model_file_does_not_crash_the_service(client_without_model, models_dir):
    (models_dir / "warning_lights.onnx").write_bytes(b"not an onnx file")
    body = client_without_model.get("/health").json()
    assert body["modelLoaded"] is False
    assert "could not be loaded" in body["message"]
    assert upload(client_without_model, image_bytes()).status_code == 503


# ---------- With the (fake) model ----------
def test_health_lists_the_class_names_from_the_onnx_metadata(client_with_model):
    body = client_with_model.get("/health").json()
    assert body["modelLoaded"] is True
    assert body["model"] == "warning_lights.onnx"
    assert body["classes"] == FAKE_CLASSES
    assert body["inputSize"] == 640


def test_predict_returns_boxes_in_photo_pixels_after_nms(client_with_model):
    res = upload(client_with_model, image_bytes(1280, 640))
    assert res.status_code == 200
    body = res.json()
    assert body["image"] == {"width": 1280, "height": 640}
    # 6 candidates -> 1 below the threshold, 1 duplicate, 1 empty: 3 left
    assert [(d["class"], d["confidence"]) for d in body["detections"]] == [
        ("check_engine", 0.9),
        ("battery", 0.8),
        ("low_fuel", 0.7),
    ]
    assert body["detections"][0]["box"] == {"x1": 160, "y1": 160, "x2": 240, "y2": 240}
    assert body["inferenceMs"] >= 0


def test_predict_accepts_jpeg_and_webp(client_with_model):
    for fmt, mime in [("JPEG", "image/jpeg"), ("WEBP", "image/webp")]:
        res = upload(client_with_model, image_bytes(1280, 640, fmt), f"dash.{fmt.lower()}", mime)
        assert res.status_code == 200, fmt


def test_predict_turns_a_sideways_phone_photo_upright(client_with_model):
    # Stored 640 x 1280 with the EXIF note "rotate 90°" (orientation 6)
    buffer = io.BytesIO()
    exif = Image.Exif()
    exif[0x0112] = 6
    Image.new("RGB", (640, 1280)).save(buffer, format="JPEG", exif=exif)
    res = upload(client_with_model, buffer.getvalue(), "phone.jpg", "image/jpeg")
    assert res.json()["image"] == {"width": 1280, "height": 640}


def test_predict_refuses_a_text_file_even_if_called_png(client_with_model):
    res = upload(client_with_model, b"hello, I am not a picture", "fake.png", "image/png")
    assert res.status_code == 415
    assert "JPG, PNG or WEBP" in res.json()["detail"]


def test_predict_refuses_a_gif(client_with_model):
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buffer, format="GIF")
    assert upload(client_with_model, buffer.getvalue(), "a.gif", "image/gif").status_code == 415


def test_predict_refuses_a_damaged_png(client_with_model):
    damaged = image_bytes()[:200]  # the header is fine, the pixels are cut off
    res = upload(client_with_model, damaged)
    assert res.status_code == 400
    assert "damaged" in res.json()["detail"]


def test_predict_refuses_more_than_5_mb(client_with_model):
    # just over 5 MB: refused by the exact check inside /predict
    just_over = image_bytes()[:8] + b"\0" * (5 * 1024 * 1024)
    assert upload(client_with_model, just_over).status_code == 413
    # far over: refused from the Content-Length header, before it is read
    far_over = b"\0" * (6 * 1024 * 1024)
    res = upload(client_with_model, far_over)
    assert res.status_code == 413
    assert res.json() == {"detail": "The photo must be 5 MB or smaller"}


def test_predict_without_a_file_is_422(client_with_model):
    assert client_with_model.post("/predict").status_code == 422


def test_class_names_fall_back_to_classes_json(models_dir):
    build_fake_model(models_dir / "best.onnx", with_names=False)  # not renamed
    (models_dir / "classes.json").write_text(json.dumps(["abs", "airbag", "brake"]))
    client = TestClient(create_app(settings_for(models_dir)))

    body = client.get("/health").json()
    assert body["model"] == "best.onnx"
    assert body["classes"] == ["abs", "airbag", "brake"]
    assert upload(client, image_bytes()).json()["detections"][0]["class"] == "abs"
