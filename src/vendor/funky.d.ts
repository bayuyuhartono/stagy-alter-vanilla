export interface FunkyEffect {
  events: Record<
    string,
    Array<(image: ImageData, callback: () => void) => void>
  >;
  videoBound: { width: number; height: number };
  frontCanvas: HTMLCanvasElement;
  effectRandomOffset(enabled: boolean): void;
  emit(event: "draw", image: ImageData, callback: () => void): void;
}

declare global {
  interface Window {
    funky: { prototype: FunkyEffect };
  }
}
