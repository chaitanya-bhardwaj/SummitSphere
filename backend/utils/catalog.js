const seed = require('../treksSeed.json');
const extras = require('../trailExtras.json');
const { isValidObjectId } = require('../middleware/validate');

const slug = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byId = new Map(seed.map(t => [t._id, slug(t.name)]));
const bySlug = new Map([...byId].map(([id, name]) => [name, id]));

function resolveId(key) {
  if (bySlug.has(key)) return bySlug.get(key);
  const id = key.split('-').at(-1);
  return isValidObjectId(id) ? id : null;
}
function pathFor(trek) {
  return byId.get(String(trek._id)) || [slug(trek.name), trek._id].filter(Boolean).join('-');
}
function thumbFor(trek) {
  return byId.has(String(trek._id)) ? `/treks/${trek._id}.webp` : trek.imageUrl;
}
function decorate(trek) {
  return { ...trek, slug: pathFor(trek), thumb: thumbFor(trek), ...extras[String(trek._id)] };
}

async function catalogue(_req, res) {
  const Trek = require('../models/Trek');
  res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
  const treks = await Trek.find({ isModerated: true })
    .select('name state difficulty duration imageUrl geometry maxAltitude trackName startPoint endPoint sourceUrl createdAt +guide')
    .sort({ _id: 1 }).lean();
  res.json(treks.map(({ guide, ...t }) => {
    const { season, distance, highPointM, budget } = guide || {};
    return { ...t, slug: pathFor(t), thumb: thumbFor(t), facts: { season, distance, highPointM, budget } };
  }));
}

module.exports = { resolveId, decorate, catalogue, pathFor, thumbFor };
