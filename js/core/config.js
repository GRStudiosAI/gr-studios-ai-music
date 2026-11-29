export const config = await fetch('/data/public-config.json', {cache:'no-cache'}).then(r => {
  if (!r.ok) throw new Error('Public connection settings could not be loaded.');
  return r.json();
});
if (config.apiOrigin) {
  const url = new URL(config.apiOrigin);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Invalid public API origin.');
  config.apiOrigin = url.origin;
}
