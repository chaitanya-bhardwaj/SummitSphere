const degrees = 180 / Math.PI;

function distances(line) {
  const km = [0];
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1];
    const [u, v] = line[i];
    const dx = (u - x) * Math.cos((y + v) / 2 / degrees);
    km.push(km[i - 1] + 111.195 * Math.hypot(dx, v - y));
  }
  return km;
}

// Sample existing vertices along the longest unbroken section, never across a gap.
function profilePoints(lines) {
  const sections = lines.map(line => ({ line, km: distances(line) }));
  const { line, km } = sections.sort((a, b) => b.km.at(-1) - a.km.at(-1))[0];
  const length = km.at(-1);
  const points = [];
  let i = 0;
  for (let n = 0; n < 80; n++) {
    while (i < line.length - 1 && km[i] < n / 79 * length) i++;
    if (km[i] !== points.at(-1)?.km) points.push({ coordinates: line[i], km: km[i] });
  }
  return points;
}
module.exports = { profilePoints };
