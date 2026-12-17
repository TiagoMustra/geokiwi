// Orthographic projection is a rotation of unit-sphere coordinates. During a
// drag reuse those coordinates and round to screen pixels. D3 handles polygons
// that touch the horizon, where clipping can split a ring into several parts.
const radians = Math.PI / 180;
const vectors = new WeakMap();
function unitVectors(ring) {
  if (!vectors.has(ring)) {
    const points = new Float64Array(ring.length * 3);
    let offset = 0;
    for (const [lon, lat] of ring) {
      const cos = Math.cos(lat * radians);
      points[offset++] = cos * Math.cos(lon * radians);
      points[offset++] = cos * Math.sin(lon * radians);
      points[offset++] = Math.sin(lat * radians);
    }
    vectors.set(ring, points);
  }
  return vectors.get(ring);
}

export function movingGlobePath(projection, clippedPath) {
  const [lon, lat] = projection.rotate().map(angle => angle * radians);
  const a = Math.cos(lon), b = Math.sin(lon), c = Math.cos(lat), d = Math.sin(lat);
  const [cx, cy] = projection.translate(), scale = projection.scale();
  function drawPolygon(coordinates) {
    let path = '', front = false, back = false;
    for (const ring of coordinates) {
      const points = unitVectors(ring);
      let previousX, previousY;
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i], y = points[i + 1], z = points[i + 2];
        const horizontal = a * x - b * y;
        const depth = c * horizontal - d * z;
        front ||= depth >= -.001;
        back ||= depth <= .001;
        if (front && back) return clippedPath({ type: 'Polygon', coordinates }) || '';
        if (back) continue;
        const px = Math.round(cx + scale * (a * y + b * x));
        const py = Math.round(cy - scale * (d * horizontal + c * z));
        if (px !== previousX || py !== previousY) path += (i ? 'L' : 'M') + px + ',' + py;
        previousX = px;
        previousY = py;
      }
      if (front) path += 'Z';
    }
    return path;
  }
  return ({ geometry }) => geometry.type === 'Polygon'
    ? drawPolygon(geometry.coordinates)
    : geometry.coordinates.map(drawPolygon).join('');
}
