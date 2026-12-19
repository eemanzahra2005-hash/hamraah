<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah ML service – dashboard warning-light detector (Day 12)

A small **Python FastAPI** service. It receives a photo of a car dashboard and
answers with the warning lights it sees (class, confidence, box). The NestJS
backend is its only client: it adds the meaning of each light, saves the scan
and suggests a Hamraah service.

```
React page ──photo──▶ NestJS backend ──photo──▶ ML service (this folder)
  (canvas boxes)       POST /api/warning-lights/scan   POST /predict
                       + meaning, severity, Gemini      YOLOv8n in ONNX Runtime
```

## How to run

Needs Python 3.11 or 3.12 (`python --version`).

```powershell
cd ml-service
py -3.11 -m venv .venv                 # once: a private Python just for this service
.venv\Scripts\activate                 # (PowerShell) every new terminal
pip install -r requirements-dev.txt    # once (requirements.txt = runtime only)
uvicorn app.main:app --port 8000       # http://localhost:8000/docs
```

Then in `backend/.env`: `ML_SERVICE_URL=http://localhost:8000`.

Tests: `pytest` (27 tests, no model and no internet needed).

| Variable         | Default                     | Meaning                                       |
| ---------------- | --------------------------- | --------------------------------------------- |
| `MODEL_PATH`     | `models/warning_lights.onnx` (then `models/best.onnx`) | the trained model |
| `CLASSES_PATH`   | `models/classes.json`       | class names if the .onnx file has none inside |
| `CONF_THRESHOLD` | `0.25`                      | boxes below this confidence are dropped       |
| `IOU_THRESHOLD`  | `0.45`                      | NMS overlap limit (same class)                |
| `MAX_DETECTIONS` | `20`                        | at most this many lights per photo            |

## Routes

| Method | Path       | Answer                                                                                     |
| ------ | ---------- | ------------------------------------------------------------------------------------------ |
| GET    | `/health`  | `{ status, modelLoaded, model, classes, inputSize, message }` – always 200 if the service runs |
| POST   | `/predict` | multipart field `file` (JPG/PNG/WEBP, max 5 MB) → `{ detections: [{ class, classId, confidence, box: {x1,y1,x2,y2} }], image: {width,height}, model, inferenceMs }` |

Errors: **503 "Model not trained yet"** (no model file), 413 over 5 MB,
415 not a JPG/PNG/WEBP (checked from the file's bytes, not its name),
400 damaged image or too many pixels, 422 no file.

**The service starts even without a model.** Copy the trained
`warning_lights.onnx` into `models/` and the next request loads it – no
restart needed. How to train it: [training/TRAINING_GUIDE.md](training/TRAINING_GUIDE.md).

## The trained model (Day 12B)

`models/warning_lights.onnx` (12 MB) was trained in Google Colab with
`training/train_warning_lights.ipynb`: **YOLOv8n, 50 epochs, 640 × 640**.
The notebook's results are in [training/results/](training/results/).

| Metric (test split, `metrics.json`) | Value | What it means |
| ------------------------------------- | ----- | ------------- |
| Precision | **0.84** | of the boxes the model draws, 84 % are the right light |
| Recall | **0.43** | it finds 43 % of the lights in the test photos |
| mAP@50 | **0.59** | average precision over all classes, a box counts if it overlaps the true box by ≥ 50 % |
| mAP@50-95 | 0.39 | the same, averaged over stricter overlaps (50 % … 95 %) |

**How to read it:** high precision, low recall. When the model names a light
it is usually right, but it misses more than half of them (small or blurry
symbols). That is why the customer page always shows the **light guide**
below the scan (a missed light can still be looked up by hand), and a
symbol the backend does not know gets safe default advice.

![Sample predictions on test photos](training/results/sample_predictions.png)

*Sample predictions of the trained model on test photos (from the Colab
notebook). The last photo also shows digit boxes ("3", "9"): see below.*

**Metric images.** The Colab download (`hamraah_model.zip`, git-ignored)
held `best.onnx`, `classes.json`, `metrics.json` and `sample_predictions.png`;
the last two are in `training/results/` (byte-for-byte the same files). The
training curves (`results.png`), the confusion matrix and the PR / F1 curves
were not in it: the notebook looked for them by fixed names in a folder
worked out by hand. Day 13 changed the notebook to ask Ultralytics where it
saved the run (`model.trainer.save_dir`, `metrics.save_dir`) and to copy
**every** chart it drew (test-split charts get the prefix `test_`), so the
next training run brings them all. The numbers above come from
`metrics.json`, not from the images.

### Its 19 classes

| Model class | Backend light (`backend/data/warning-lights.json`) |
| ----------- | ------------------------------------------------- |
| ABS | `ABS` |
| Braking System Issue | `BRAKE` |
| Charging System Issue | `BATTERY` |
| Check Engine | `CHECK_ENGINE` |
| ESP | `TRACTION_CONTROL` |
| Engine Temperature Warning | `COOLANT_TEMPERATURE` |
| Low Oil Pressure | `OIL_PRESSURE` |
| Master warning light | `MASTER_WARNING` (new in Day 12B) |
| SRS-Airbag | `AIRBAG` |
| Tire Pressure Warning | `TYRE_PRESSURE` |
| `0` `1` `2` `3` `4` `6` `7` `8` `9` | **ignored** – the dataset also labels the digits of the speedometer and odometer. They are not warning lights, so the backend drops them (`ignoredClasses` in the JSON) before anything is matched, saved or shown. |

This service stays generic: it returns every class the model knows. The
decision "a digit is not a warning light" belongs to the backend's
knowledge file, and a unit test there checks that every class in
`models/classes.json` is either ignored or matched to a light – so a
retrained model with a new class name fails the test instead of showing
"Unknown light" to customers.

**Checked locally:** `GET /health` → `modelLoaded: true`, 19 classes,
input 640. `POST /predict` with `backend/postman/sample-dashboard.jpg`
finds the red battery symbol as *Charging System Issue* (0.83).
Day 13 re-check through the backend (`POST /api/warning-lights/scan` as a
customer): status READY with the 10 light classes (no digits); a dashboard
with only speedometer digits → "no lights" (the digits are hidden); a tyre +
ABS dashboard → *Tyre pressure* 0.52 and *ABS* 0.32; the sample dashboard →
*Battery / charging* 0.83. No photo was saved.

**Dataset:** [Roboflow Universe – "Car Dashboard Icons"](https://universe.roboflow.com),
licensed **CC BY 4.0** (free to use with credit). Some photos in the dataset
carry stock-photo watermarks; they are the dataset's own images.

## How it works (for the viva)

1. **Training (once, in Google Colab, on a GPU)** – `training/train_warning_lights.ipynb`
   downloads a labelled dashboard dataset from Roboflow, fine-tunes **YOLOv8n**
   (the "nano" model, 3 million weights, made for phones and small servers)
   and **exports it to ONNX**.
2. **ONNX** = an open file format for a trained network. The export contains
   the network AND the class names (in its metadata). **ONNX Runtime** runs it
   on a plain CPU, so the server needs no PyTorch (about 2 GB) and no GPU.
3. **Letterbox** (`app/processing.py`): the model wants exactly 640 × 640.
   The photo is resized *keeping its shape* and the rest is filled with grey
   (114) – the same grey used in training – so round symbols stay round.
4. **Decode**: YOLOv8 answers with 8400 candidate boxes; each has centre x/y,
   width, height and one score per class. A box's score = its best class
   score; boxes under 25 % are dropped.
5. **NMS (Non-Maximum Suppression)**: the same light is usually found several
   times. Keep the best box, remove the boxes of the same class that overlap
   it by more than 45 % (IoU = overlap area ÷ combined area), repeat.
   It is done *per class*, so a "battery" box never deletes a neighbouring
   "check engine" box.
6. **Back to photo pixels**: subtract the grey border, divide by the scale,
   clip to the photo. The React page draws these boxes on a canvas.

### Design decisions

- **Separate service** instead of ML inside NestJS: Python has the ML
  libraries, and the detector can be scaled or redeployed on its own. The
  backend reaches it through the `ML_SERVICE` injection token, with a fallback
  that answers "detector unavailable" if it is down – same idea as
  OSRM → Haversine (Day 4) and Gemini → keyword rules (Day 6).
- **Never trust the upload**: file type from magic bytes, 5 MB limit, pixel
  limit before decoding (decompression bombs), EXIF rotation applied.
- **Lazy model loading** with a lock: starts without a model, loads it once,
  a broken model file gives a clear message instead of crashing.
- **Sync route = worker thread**: `/predict` is a normal `def`, so FastAPI
  runs it in a thread pool and `/health` stays responsive during inference.
- **Tests without a model**: `tests/conftest.py` builds a tiny fake YOLOv8
  ONNX file with fixed answers, so the whole path is tested.

## Files

```
ml-service/
  app/main.py          FastAPI app, routes, upload checks
  app/detector.py      loads the ONNX model and its class names
  app/processing.py    letterbox, decode, IoU, NMS, scale back (numpy only)
  app/config.py        settings from environment variables
  models/              warning_lights.onnx + classes.json (the trained model)
  training/            Colab notebook + step-by-step training guide
  training/results/    metrics.json + sample_predictions.png from Colab
  tests/               pytest
```
