// ADR-0032: where a hidden address (#218) is shown on a map. The position is
// snapped to the middle of a cell of a fixed grid, so everyone sees the same
// point for it and no number of requests says more than "somewhere in this
// cell". It is computed when read and never stored: the exact position stays
// the only one in the database.

// A cell is 1/100° of latitude (about 1.1 km) by 1/64° of longitude (about
// 1.1 km in Czechia). Counting cells per degree keeps the arithmetic exact
// enough that the SQL in the repository lands in the same cell.
export const APPROXIMATE_LAT_CELLS_PER_DEGREE = 100;
export const APPROXIMATE_LNG_CELLS_PER_DEGREE = 64;

const METRES_PER_DEGREE = 111_320;
const ROUND_RADIUS_TO_M = 100;

export type ApproximatePosition = {
  latitude: number;
  longitude: number;
  // A circle of this radius around the point covers the whole cell, so the
  // exact place is always inside the area a map draws.
  radiusM: number;
};

const cellMiddle = (degrees: number, cellsPerDegree: number): number =>
  // Six decimals are about 10 cm: enough, and free of floating-point tails.
  Number(
    ((Math.floor(degrees * cellsPerDegree) + 0.5) / cellsPerDegree).toFixed(6),
  );

export const approximatePosition = (
  latitude: number,
  longitude: number,
): ApproximatePosition => {
  const middle = {
    latitude: cellMiddle(latitude, APPROXIMATE_LAT_CELLS_PER_DEGREE),
    longitude: cellMiddle(longitude, APPROXIMATE_LNG_CELLS_PER_DEGREE),
  };
  const halfHeightM = METRES_PER_DEGREE / APPROXIMATE_LAT_CELLS_PER_DEGREE / 2;
  const halfWidthM =
    (METRES_PER_DEGREE * Math.cos((middle.latitude * Math.PI) / 180)) /
    APPROXIMATE_LNG_CELLS_PER_DEGREE /
    2;
  const halfDiagonalM = Math.hypot(halfHeightM, halfWidthM);
  return {
    ...middle,
    radiusM: Math.ceil(halfDiagonalM / ROUND_RADIUS_TO_M) * ROUND_RADIUS_TO_M,
  };
};
