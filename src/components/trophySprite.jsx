// Build one SVG path per colour, once when the module loads.
export function sprite(x, y, grid, colors) {
  const paths = {};
  grid.trim().split('\n').forEach((line, j) => {
    [...line].forEach((color, i) => {
      if (color === '.') return;
      paths[color] = (paths[color] || '') + `M${x+i} ${y+j}h1v1h-1z`;
    });
  });
  return Object.entries(paths).map(([color,d]) => <path key={color} fill={colors[color]} d={d}/>);
}
