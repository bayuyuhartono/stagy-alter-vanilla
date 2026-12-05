function required<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element: ${selector}`);
  return element;
}

export function getUI() {
  return {
    video: required<HTMLVideoElement>("#webcam"),
    canvas: required<HTMLCanvasElement>("#overlay"),
    background: required<HTMLCanvasElement>("#background"),
    funkyWindow: required<HTMLCanvasElement>("#funky-window"),
    button: required<HTMLButtonElement>("#toggle-camera"),
    status: required<HTMLParagraphElement>("#status"),
    idlePrompt: required<HTMLParagraphElement>("#idle-prompt"),
    filterButtons: [
      ...document.querySelectorAll<HTMLButtonElement>("[data-filter]"),
    ],
  };
}
