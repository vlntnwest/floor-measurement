/**
 * Euclidean distance between two points.
 * @param {{ x: number, y: number }} p1
 * @param {{ x: number, y: number }} p2
 * @returns {number} distance in pixels
 */
export function distance(p1, p2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Midpoint between two points.
 */
export function midpoint(p1, p2) {
  return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
}

/**
 * Centroid of a set of points.
 */
export function centroid(points) {
  const n = points.length;
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / n,
    y: points.reduce((sum, p) => sum + p.y, 0) / n,
  };
}

/**
 * Polygon area using the Shoelace formula.
 * @param {{ x: number, y: number }[]} points
 * @returns {number} area in square pixels
 */
export function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
}

/**
 * Total path length across consecutive points.
 * @param {{ x: number, y: number }[]} points
 * @returns {number} total distance in pixels
 */
export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distance(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Perimeter of a closed polygon (path length + closing segment).
 */
export function perimeter(points) {
  if (points.length < 2) return 0;
  return pathLength(points) + distance(points[points.length - 1], points[0]);
}
