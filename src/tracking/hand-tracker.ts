import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { HandLandmarkerOptions } from "@mediapipe/tasks-vision";

const modelAssetPath =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export async function loadHandTracker(): Promise<HandLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(
    `${import.meta.env.BASE_URL}wasm`,
  );
  const options: HandLandmarkerOptions = {
    baseOptions: { modelAssetPath, delegate: "GPU" },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };
  try {
    return await HandLandmarker.createFromOptions(vision, options);
  } catch {
    return HandLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath, delegate: "CPU" },
    });
  }
}
