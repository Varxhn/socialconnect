function noStore(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Pragma', 'no-cache');
  next();
}

function privateRevalidate(_req, res, next) {
  res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
  next();
}

function publicCache(maxAgeSeconds = 60, swrSeconds = 300) {
  return (_req, res, next) => {
    res.setHeader(
      'Cache-Control',
      `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${swrSeconds}`
    );
    next();
  };
}

module.exports = {
  noStore,
  privateRevalidate,
  publicCache,
};
