import JSZip from 'jszip';

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function fetchBlob(url) {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return res.blob();
}

/** Download one original photo/video. Falls back to opening it in a new tab. */
export async function downloadMedia(media) {
  try {
    // Videos can be hundreds of MB: let the browser stream them straight to disk
    // (the server sends Content-Disposition: attachment) instead of buffering in memory.
    if (media.type === 'video') throw new Error('direct');
    saveBlob(await fetchBlob(media.originalUrl), media.filename || `${media.id}`);
  } catch {
    // CORS blocked the blob fetch: fall back to a direct link to the untouched original file.
    const a = document.createElement('a');
    a.href = media.originalUrl;
    a.download = media.filename || '';
    if (media.type !== 'video') a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

/** Bundle several originals into a single ZIP. */
export async function downloadZip(items, zipName = 'my-photos.zip', onProgress) {
  const zip = new JSZip();
  let done = 0;
  for (const m of items) {
    try {
      zip.file(m.filename || `${m.id}`, await fetchBlob(m.originalUrl));
    } catch {
      /* skip files that fail */
    }
    done += 1;
    onProgress?.(done / items.length);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  saveBlob(blob, zipName);
}

export async function shareMedia(media) {
  try {
    if (navigator.canShare) {
      const blob = await fetchBlob(media.originalUrl);
      const file = new File([blob], media.filename || 'photo', { type: blob.type });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My photo' });
        return true;
      }
    }
  } catch {
    /* user cancelled or unsupported */
  }
  return false;
}

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
