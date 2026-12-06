const videoIdPattern = /^[\w-]{11}$/;
const youtubeHosts = new Set([
  'youtu.be',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com'
]);

export function youtubeVideoId(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !youtubeHosts.has(url.hostname)) return null;

    const segments = url.pathname.split('/').filter(Boolean);
    const id = url.hostname === 'youtu.be'
      ? segments[0]
      : url.searchParams.get('v') ?? (['shorts', 'embed', 'live', 'v'].includes(segments[0]) ? segments[1] : null);
    return videoIdPattern.test(id ?? '') ? id : null;
  } catch {
    return null;
  }
}
