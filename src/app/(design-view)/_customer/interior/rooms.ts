/**
 * Room photos for Interior View. Each has a transparent floor; the carpet is
 * drawn underneath in perspective, fully covering the floor.
 *
 * Scale comes from the real size of the floor in each photo:
 *  - floorWidth:  metres across the floor at the bottom edge of the photo
 *  - floorLength: metres from the bottom edge to the far end of the floor
 *  - floorFarY:   the photo row (in its own pixels) where the floor ends
 *  - horizonY:    the eye-level line, where the floor would vanish
 *  - centerX:     the point straight ahead of the camera
 * The camera (focal length and height) is worked out from these, so the
 * design repeats at its true size: Picks/MTR pixels of the design = 1 metre.
 *
 * To add a room: put a PNG with a transparent floor in
 * public/images/interior-design and add an entry to ROOM_PHOTOS.
 */
type RoomPhoto = {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  floorWidth: number;
  floorLength: number;
  floorFarY: number;
  horizonY: number;
  centerX: number;
};

export type Room = RoomPhoto & {
  /** Focal length in photo pixels. */
  focal: number;
  /** Camera height above the floor, in metres. */
  cameraHeight: number;
};

const ROOM_PHOTOS: RoomPhoto[] = [
  {
    id: "aircraft",
    name: "Aircraft cabin",
    src: "/images/interior-design/aircraft-highquality.png",
    width: 2250,
    height: 3000,
    floorWidth: 2.5,
    floorLength: 7.5,
    floorFarY: 1306,
    horizonY: 571,
    centerX: 1130,
  },
  {
    id: "living",
    name: "Living room",
    src: "/images/interior-design/interior-highquality.png",
    width: 3000,
    height: 2000,
    floorWidth: 2.8,
    floorLength: 2.08,
    floorFarY: 1621,
    horizonY: 990,
    centerX: 1500,
  },
];

/**
 * For a flat floor seen by a level camera, a photo row y lies at distance
 * z = focal × height / (y − horizon), and spans (photo width) × height / (y − horizon)
 * metres across. Fitting the bottom row to floorWidth gives the height; fitting
 * the far row to floorLength gives the focal length.
 */
function withCamera(p: RoomPhoto): Room {
  const near = p.height - p.horizonY;
  const far = p.floorFarY - p.horizonY;
  const cameraHeight = (p.floorWidth * near) / p.width;
  const focal = p.floorLength / (cameraHeight * (1 / far - 1 / near));
  return { ...p, cameraHeight, focal };
}

export const ROOMS: Room[] = ROOM_PHOTOS.map(withCamera);

/** "2.5 × 7.5 m" */
export const floorSizeLabel = (r: Room) => `${r.floorWidth} × ${r.floorLength} m`;

/** Used when a design has no Picks/MTR: about 300 pixels per metre. */
export const FALLBACK_PIXELS_PER_METRE = 300;
