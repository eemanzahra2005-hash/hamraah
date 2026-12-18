<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Training guide – dashboard warning-light detector (Day 12, Part B)

You train the model **once**, in Google Colab (free GPU). It takes about
30–45 minutes in total, most of it waiting. At the end you have one file,
`warning_lights.onnx`, that the Hamraah ML service uses.

You need: a Google account (for Colab) and a free Roboflow account.

---

## Step 1 – Make a free Roboflow account

1. Go to <https://roboflow.com> → **Sign up** (Google sign-in is fine).
2. When it asks you to create a workspace, give it any name (e.g. `hamraah`).
   The free plan is enough.

## Step 2 – Pick a dataset

1. Go to <https://universe.roboflow.com> and search for
   **"car dashboard warning lights"** or **"car dashboard icons"**.
2. Open a project and check, on its page:
   - **Type = Object Detection** (boxes, not "classification").
   - **Enough images** – a few hundred or more is better than 50.
   - **Classes** – the lights you care about: check engine, battery, oil,
     temperature, brake, ABS, airbag, tyre pressure, fuel, … The backend
     understands common names (e.g. "Low Tire Pressure", "SRS-Airbag",
     "Engine Overheating"), and anything else is shown as "Unknown light"
     with safe advice.
   - **License** – CC BY 4.0 or public domain is fine for a university project.
3. The notebook's example is the public **Car Dashboard Icons** project
   (`ts-rek4f / car-dashboard-icons-gsrxy`, 13 classes including ABS, check
   engine, door ajar, low fuel and low oil pressure). Other good candidates:
   "Car Dashboard Icons" by start-yxp7s, "car dashboard sign" by miha.

## Step 3 – Copy the 3 values and your API key

1. On the dataset page click **Download Dataset** (or "Download this
   Dataset"), choose the format **YOLOv8**, then **Show download code**
   (not "Download zip").
2. You see code like:

   ```python
   rf = Roboflow(api_key="xxxxxxxxxxxxxxxx")
   project = rf.workspace("ts-rek4f").project("car-dashboard-icons-gsrxy")
   version = project.version(2)
   ```

   Write down the **workspace** (`ts-rek4f`), the **project**
   (`car-dashboard-icons-gsrxy`) and the **version number** (`2`).
3. Your **API key** is in that code too (or in Roboflow → Settings → API
   Keys → "Private API Key"). **Do not paste it into the notebook code** – the
   notebook asks for it in a hidden box. Never commit it to GitHub.

## Step 4 – Open the notebook in Colab

Either:

- **Upload it:** <https://colab.research.google.com> → **File → Upload
  notebook** → choose `ml-service/training/train_warning_lights.ipynb` from
  this project, **or**
- **From GitHub** (after the Day 12 commit is pushed and if the repository
  is public): Colab → **File → Open notebook → GitHub** → paste the
  repository URL → pick `ml-service/training/train_warning_lights.ipynb`.

## Step 5 – Switch on the GPU

**Runtime → Change runtime type → Hardware accelerator: T4 GPU → Save.**

(Without a GPU the training takes hours instead of minutes. The first cell
prints the GPU name; if it says "NO GPU", do this step again.)

## Step 6 – Set the dataset and run everything

1. In section **3. Settings**, replace the three lines marked
   `CHANGE THESE 3 LINES` with your workspace, project and version.
2. **Runtime → Run all.**
3. Section 4 shows a box: **paste your Roboflow API key** and press Enter
   (the text stays hidden).
4. Wait. The training log shows one line per epoch; `mAP50` should grow
   (0.7 or more is a good result for this kind of dataset).
   Keep the browser tab open – Colab stops if the tab is closed for long.
5. Look at the pictures it shows: `results.png` (curves), the confusion
   matrix and the sample predictions. Take screenshots for your report.

## Step 7 – Download the files

The last big cell downloads (click **Allow** if the browser asks about
multiple downloads):

| File                   | What it is                                                     |
| ---------------------- | -------------------------------------------------------------- |
| `best.onnx`            | the trained model (about 12 MB)                                |
| `classes.json`         | the class names in order (a backup; they are inside the .onnx too) |
| `hamraah_model.zip`    | both files + `results.png`, confusion matrices, sample predictions, `metrics.json` |

If a download does not start: click the **folder icon** on the left of
Colab → open `hamraah_model` → right-click a file → **Download**.
(Optional: set `SAVE_TO_DRIVE = True` in the last cell to keep a copy in
Google Drive – Colab deletes its files when the session ends.)

## Step 8 – Put the files in `ml-service/models/`

```
ml-service/
  models/
    warning_lights.onnx   <- best.onnx, renamed
    classes.json
```

Renaming is recommended; if you forget, the service also finds `best.onnx`.

## Step 9 – Check it works

```powershell
cd ml-service
.venv\Scripts\activate
uvicorn app.main:app --port 8000
```

Open <http://localhost:8000/health>: it must say `"modelLoaded": true` and
list your class names. (If the service was already running, the model is
loaded on the next request – no restart needed.)

Then, with the backend (`ML_SERVICE_URL=http://localhost:8000` in
`backend/.env`) and the frontend running, log in as a customer → **Warning
lights** → take or upload a dashboard photo. The boxes appear on the photo
with the meaning, severity and a "Book this service" button.

Should you commit the model? `warning_lights.onnx` (about 12 MB) is below
GitHub's 100 MB limit, so you may commit it – a deployed ML service then has
its model. The Roboflow API key is never committed.

---

## Problems?

| Problem                                       | Fix                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `RuntimeError: ... does not exist` at download | workspace / project / version typed wrong – copy them again from "Show download code" |
| `401` / "Unauthorized" at download            | wrong API key – copy the **Private** API key again                  |
| "NO GPU" or training is very slow             | Runtime → Change runtime type → T4 GPU, then Run all again           |
| "You cannot currently connect to a GPU"       | the free GPU quota is used up – try again later (a few hours)       |
| `CUDA out of memory`                          | set `BATCH = 8` in section 3 and run again                          |
| mAP stays low (under 0.4)                     | the dataset is too small or messy – pick a bigger one, or `EPOCHS = 100` |
| `/health` still says `modelLoaded: false`     | the file is not in `ml-service/models/` or has another name; the message on `/health` says why |
