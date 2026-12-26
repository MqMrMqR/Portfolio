// The asset binding can return a full MP4 even for a two-byte media probe.
// Only these six public gallery clips are small enough to slice in memory.
export async function galleryVideo(request, path, response) {
  if (response.status !== 200 || !/^\/projects\/ios\/(feed|inbox|dm|profile|explore|reels)\.mp4$/.test(path) ||
      response.headers.get('Content-Type') !== 'video/mp4') return response;
  response.headers.set('Accept-Ranges', 'bytes');
  if (request.method !== 'GET' || request.headers.has('If-Range')) return response;
  const range = /^bytes=(\d{0,12})-(\d{0,12})$/i.exec(request.headers.get('Range') || '');
  if (!range || !(range[1] || range[2]) || Number(response.headers.get('Content-Length')) > 4 * 1024 * 1024) return response;

  const bytes = await response.arrayBuffer();
  const size = bytes.byteLength;
  const [, first, last] = range;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  const headers = new Headers(response.headers);
  if (start > end) {
    headers.set('Content-Length', '0');
    headers.set('Content-Range', 'bytes */' + size);
    return new Response(null, {status:416, headers});
  }
  const chunk = new Uint8Array(bytes, start, end - start + 1);
  headers.set('Content-Length', String(chunk.byteLength));
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  return new Response(chunk, {status:206, headers});
}
