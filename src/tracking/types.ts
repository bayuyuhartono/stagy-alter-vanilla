export interface Point {
  x: number;
  y: number;
}

export type HandLandmarks = readonly Point[];

export interface FrameRect extends Point {
  width: number;
  height: number;
}
