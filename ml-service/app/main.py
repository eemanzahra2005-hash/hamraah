# Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
"""Day 12: Hamraah ML service - the dashboard warning-light detector.

A small FastAPI app with two routes:
  GET  /health   is the model loaded? which lights does it know?
  POST /predict  one photo in -> the warning lights found, with boxes
The NestJS backend is its only client (HttpMlService). Customers never call
it directly: the backend checks who they are, saves the scan and adds the
meaning of each light.

Run:  uvicorn app.main:app --port 8000      (docs at /docs)
"""

from __future__ import annotations

import io
import logging
import time

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field

from .config import MAX_UPLOAD_MB, Settings
from .detector import ModelHolder

logger = logging.getLogger("ml-service")

MODEL_NOT_TRAINED = "Model not trained yet"
# Pillow decides the format from the file's first bytes (its "magic
# number"), not from the file name or the Content-Type the client claims.
ALLOWED_FORMATS = ["JPEG", "PNG", "WEBP"]


# ---------- Response shapes (also shown on the /docs page) ----------
class Box(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


class Detection(BaseModel):
    # "class" is a Python keyword, so the field is class_name and the JSON
    # key is set with an alias
    model_config = ConfigDict(populate_by_name=True)
    class_name: str = Field(alias="class", examples=["check_engine"])
    classId: int
    confidence: float = Field(ge=0, le=1)
    box: Box = Field(description="Corners in pixels of the uploaded photo")


class ImageSize(BaseModel):
    width: int
    height: int


class PredictResponse(BaseModel):
    detections: list[Detection]
    image: ImageSize
    model: str
    inferenceMs: float


class HealthResponse(BaseModel):
    status: str
    modelLoaded: bool
    model: str | None
    classes: list[str]
    inputSize: int | None
    message: str


def create_app(settings: Settings | None = None) -> FastAPI:
    """App factory: the tests build an app with their own settings (a temp
    model folder); uvicorn uses the module-level `app` below."""
    settings = settings or Settings.from_env()
    models = ModelHolder(settings)

    app = FastAPI(
        title="Hamraah ML service",
        description="Dashboard warning-light detector (YOLOv8n, ONNX Runtime)",
        version="1.0.0",
    )
    app.state.models = models

    @app.middleware("http")
    async def refuse_huge_uploads(request: Request, call_next):
        # Refuse a too-large body from its Content-Length header BEFORE it is
        # read. The exact 5 MB check on the file itself is in /predict.
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > settings.max_upload_bytes + 64 * 1024:
            return JSONResponse(
                status_code=413,
                content={"detail": f"The photo must be {MAX_UPLOAD_MB} MB or smaller"},
            )
        return await call_next(request)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        detector = models.get()
        if detector is None:
            return HealthResponse(
                status="ok",  # the SERVICE is up, only the model is missing
                modelLoaded=False,
                model=None,
                classes=[],
                inputSize=None,
                message=models.error or f"{MODEL_NOT_TRAINED}: put warning_lights.onnx in models/",
            )
        return HealthResponse(
            status="ok",
            modelLoaded=True,
            model=detector.model_path.name,
            classes=detector.class_names,
            inputSize=detector.input_size,
            message="Ready",
        )

    # A plain `def` (not async): FastAPI runs it in a worker thread, so the
    # CPU-heavy inference never blocks other requests (e.g. /health).
    @app.post(
        "/predict",
        response_model=PredictResponse,
        responses={
            400: {"description": "Damaged image or too many pixels"},
            413: {"description": f"Over {MAX_UPLOAD_MB} MB"},
            415: {"description": "Not a JPG, PNG or WEBP image"},
            503: {"description": MODEL_NOT_TRAINED},
        },
    )
    def predict(file: UploadFile = File(description="Dashboard photo")) -> PredictResponse:
        detector = models.get()
        if detector is None:
            # 503 Service Unavailable: "try again later", not "you did
            # something wrong". The backend turns it into a friendly message.
            raise HTTPException(status_code=503, detail=MODEL_NOT_TRAINED)

        # Read at most 5 MB + 1 byte: one byte more = too big
        data = file.file.read(settings.max_upload_bytes + 1)
        if len(data) > settings.max_upload_bytes:
            raise HTTPException(413, f"The photo must be {MAX_UPLOAD_MB} MB or smaller")
        image = open_image(data, settings.max_pixels)

        started = time.perf_counter()
        detections = detector.predict(image)
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        logger.info("Predicted %s lights in %s ms", len(detections), elapsed_ms)
        return PredictResponse(
            detections=[Detection.model_validate(d) for d in detections],
            image=ImageSize(width=image.width, height=image.height),
            model=detector.model_path.name,
            inferenceMs=elapsed_ms,
        )

    return app


def open_image(data: bytes, max_pixels: int) -> Image.Image:
    """Bytes -> an upright RGB picture, or a clear 4xx error."""
    try:
        image = Image.open(io.BytesIO(data), formats=ALLOWED_FORMATS)
    except UnidentifiedImageError:
        raise HTTPException(415, "Only JPG, PNG or WEBP photos are allowed") from None
    # Image.open only read the header so far: check the size BEFORE decoding
    if image.width * image.height > max_pixels:
        raise HTTPException(400, "The photo has too many pixels")
    try:
        image.load()  # now decode every pixel (a broken file fails here)
        # Phones save photos sideways plus an EXIF "rotate me" note. The
        # browser shows them upright, so we turn them too, or the boxes
        # would not line up with what the customer sees.
        image = ImageOps.exif_transpose(image)
        return image.convert("RGB")
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, "The photo is damaged and cannot be read") from None


app = create_app()
