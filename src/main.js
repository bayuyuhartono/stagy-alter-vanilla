import { DrawingUtils, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import './style.css';

const video = document.querySelector('#webcam');
const canvas = document.querySelector('#overlay');
const context = canvas.getContext('2d');
const drawing = new DrawingUtils(context);
const button = document.querySelector('#toggle-camera');
const status = document.querySelector('#status');

const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
let landmarker;
let stream;
let frameId;
let lastVideoTime = -1;
let busy = false;
let disposed = false;

async function loadModel() {
  if (landmarker) return;
  status.textContent = 'Loading hand tracking model…';
  const vision = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}wasm`);
  const options = {
    baseOptions: { modelAssetPath, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };
  try {
    landmarker = await HandLandmarker.createFromOptions(vision, options);
  } catch {
    // Some browsers/devices cannot initialize the GPU delegate.
    landmarker = await HandLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath, delegate: 'CPU' },
    });
  }
}

function stopCamera(message = 'Camera stopped. Start again to continue.') {
  cancelAnimationFrame(frameId);
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.pause();
  video.srcObject = null;
  context.clearRect(0, 0, canvas.width, canvas.height);
  lastVideoTime = -1;
  button.textContent = 'Start camera';
  status.textContent = message;
}

function renderFrame() {
  if (!stream) return;
  try {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const start = performance.now();
      const result = landmarker.detectForVideo(video, start);
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const landmarks of result.landmarks) {
        drawing.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, { color: '#c7e99a', lineWidth: 3 });
        drawing.drawLandmarks(landmarks, { color: '#ffffff', fillColor: '#c7e99a', radius: 4, lineWidth: 1 });
      }
      // Extend your project here using result.landmarks / result.handedness.
    }
    frameId = requestAnimationFrame(renderFrame);
  } catch (error) {
    console.error(error);
    stopCamera('Tracking failed. Try restarting the camera.');
  }
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = 'Camera unavailable. Use localhost or HTTPS in a browser that supports webcams.';
    return;
  }
  busy = true;
  button.disabled = true;
  button.textContent = 'Getting ready…';
  try {
    await loadModel();
    if (disposed) return;
    status.textContent = 'Waiting for camera permission…';
    const nextStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    if (disposed) {
      nextStream.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = nextStream;
    video.srcObject = stream;
    await video.play();
    stream.getVideoTracks()[0].addEventListener('ended', () => stopCamera('Camera disconnected. Start again to reconnect.'), { once: true });
    button.textContent = 'Stop camera';
    status.textContent = 'Hold your hands in view with good lighting.';
    renderFrame();
  } catch (error) {
    console.error(error);
    const messages = {
      NotAllowedError: 'Camera permission denied. Allow camera access in your browser, then try again.',
      NotFoundError: 'No webcam found. Connect a camera and try again.',
      NotReadableError: 'Camera unavailable. Close other apps using your webcam and try again.',
    };
    stopCamera(messages[error.name] ?? 'Could not start. Check your internet connection to load the model, then try again.');
  } finally {
    busy = false;
    button.disabled = false;
  }
}

button.addEventListener('click', () => {
  if (busy) return;
  if (stream) stopCamera();
  else void startCamera();
});

function dispose() {
  disposed = true;
  stopCamera();
  landmarker?.close();
}
window.addEventListener('pagehide', dispose, { once: true });
window.addEventListener('pageshow', (event) => { if (event.persisted) window.location.reload(); });
if (import.meta.hot) import.meta.hot.dispose(dispose);
