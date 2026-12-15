/**
 * Room photos for Interior View. Each has a transparent floor; the carpet is
 * drawn underneath in perspective. The camera numbers were measured from the
 * photos (furniture of known size), in the photo's own pixels:
 *  - horizonY:     the eye-level line, where the floor would vanish
 *  - focal:        lens focal length in pixels (how quickly the floor shrinks)
 *  - cameraHeight: camera height above the floor, in metres
 *  - centerX:      the point straight ahead of the camera
 * To add a room: put a PNG with a transparent floor in public/images/interior-design
 * and add an entry here.
 */
export type Room = {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  horizonY: number;
  focal: number;
  cameraHeight: number;
  centerX: number;
};

export const ROOMS: Room[] = [
  {
    id: "aircraft",
    name: "Aircraft cabin",
    src: "/images/interior-design/aircraft-highquality.png",
    width: 2250,
    height: 3000,
    horizonY: 571,
    focal: 1500,
    cameraHeight: 1.56,
    centerX: 1130,
  },
  {
    id: "living",
    name: "Living room",
    src: "/images/interior-design/interior-highquality.png",
    width: 3000,
    height: 2000,
    horizonY: 990,
    focal: 3600,
    cameraHeight: 0.78,
    centerX: 1500,
  },
];

/** Used when a design has no Picks/MTR: about 300 pixels per metre. */
export const FALLBACK_PIXELS_PER_METRE = 300;
