// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 12: the contract between the backend and any warning-light detector.

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// One light the model found. `class` is the model's own class name (it
// depends on the Roboflow dataset, e.g. "Low Tire Pressure").
export interface MlDetection {
  class: string;
  confidence: number; // 0 to 1
  box: BoundingBox; // pixels of the uploaded photo
}

export interface MlPrediction {
  detections: MlDetection[];
  image: { width: number; height: number };
  model: string | null; // e.g. "warning_lights.onnx"
}

// READY = it can detect; MODEL_NOT_TRAINED = the service runs but has no
// model file yet; UNAVAILABLE = not configured, down or not answering
export type DetectorStatus = 'READY' | 'MODEL_NOT_TRAINED' | 'UNAVAILABLE';

export interface MlHealth {
  status: DetectorStatus;
  message: string;
  classes: string[]; // the lights the model knows (empty unless READY)
}

// A result instead of an exception: "the detector is down" is a normal,
// expected answer that the caller must handle, not a crash.
//   OK        -> the prediction
//   BAD_IMAGE -> the ML service could not read the photo (customer's fault: 400)
//   the rest  -> no detection possible right now (503)
export type MlResult =
  | { status: 'OK'; prediction: MlPrediction }
  | {
      status: 'BAD_IMAGE' | 'MODEL_NOT_TRAINED' | 'UNAVAILABLE';
      message: string;
    };

export interface MlService {
  health(): Promise<MlHealth>;
  predict(image: Buffer, mimeType: string): Promise<MlResult>;
}
