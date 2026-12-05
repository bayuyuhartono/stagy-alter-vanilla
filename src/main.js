import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { findGestureFrame, getLCorner } from './gesture.js';
import { createAnimeFilter } from './anime-filter.js';
import { createCyberpunkFilter } from './cyberpunk-filter.js';
import './style.css';

const video = document.querySelector('#webcam');
const canvas = document.querySelector('#overlay');
let filterRenderer;
const button = document.querySelector('#toggle-camera');
const status = document.querySelector('#status');
const filterButtons = document.querySelectorAll('[data-filter]');
const filters = { anime: createAnimeFilter, cyberpunk: createCyberpunkFilter };
let selectedFilter = 'cyberpunk';

const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
let landmarker;
let stream;
let frameId;
let lastVideoTime = -1;
let busy = false;
let disposed = false;
let filterFrame = null;
let lastGestureTime = 0;
let previousFrameTime = 0;
const gestureHint = 'Make an L with each thumb and index finger. Hold them at opposite corners, pointing inward.';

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
  filterRenderer?.clear();
  lastVideoTime = -1;
  filterFrame = null;
  lastGestureTime = 0;
  previousFrameTime = 0;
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
      filterRenderer?.clear();
      const target = findGestureFrame(result.landmarks, canvas.width, canvas.height);
      const elapsed = previousFrameTime ? start - previousFrameTime : 33;
      previousFrameTime = start;
      if (target) {
        const blend = 1 - Math.exp(-elapsed / 30);
        if (!filterFrame) filterFrame = { ...target };
        else for (const key of ['x', 'y', 'width', 'height']) {
          filterFrame[key] += (target[key] - filterFrame[key]) * blend;
        }
        lastGestureTime = start;
      } else if (start - lastGestureTime > 200) {
        filterFrame = null;
      }
      if (filterFrame) filterRenderer.draw(video, filterFrame, start);
      const lCount = result.landmarks.filter((hand) => getLCorner(hand, canvas.width, canvas.height)).length;
      const hint = filterFrame
        ? `${selectedFilter === 'anime' ? 'Chakra' : 'Cyberpunk'} mode on. Move your hands to resize the window.`
        : result.landmarks.length < 2
          ? `${result.landmarks.length}/2 hands visible. Keep both hands inside the camera view.`
          : lCount < 2
            ? `${lCount}/2 L gestures ready. Extend both thumbs and index fingers; curl the other fingers.`
            : 'L gestures ready. Move your hands to opposite corners and point your fingers inward.';
      if (status.textContent !== hint) status.textContent = hint;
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
    filterRenderer ??= filters[selectedFilter](canvas);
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
    status.textContent = gestureHint;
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

filterButtons.forEach((filterButton) => {
  filterButton.addEventListener('click', () => {
    const nextFilter = filterButton.dataset.filter;
    if (nextFilter === selectedFilter) return;
    try {
      if (filterRenderer) {
        const nextRenderer = filters[nextFilter](canvas);
        filterRenderer.dispose();
        filterRenderer = nextRenderer;
        filterRenderer.clear();
      }
      selectedFilter = nextFilter;
      filterButtons.forEach((option) => option.setAttribute('aria-pressed', String(option.dataset.filter === selectedFilter)));
      if (!stream && !busy) status.textContent = `${filterButton.textContent} selected. Start the camera to begin.`;
    } catch (error) {
      console.error(error);
      stopCamera('Could not switch filters. Reload the page and try again.');
    }
  });
});

function dispose() {
  disposed = true;
  stopCamera();
  landmarker?.close();
  filterRenderer?.dispose();
}
window.addEventListener('pagehide', dispose, { once: true });
window.addEventListener('pageshow', (event) => { if (event.persisted) window.location.reload(); });
if (import.meta.hot) import.meta.hot.dispose(dispose);
