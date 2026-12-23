'use strict';
/**
 * Media metadata: supported file types, EXIF capture time (photos),
 * MP4/MOV header parsing (videos) and the capture-time fallback rules.
 */
const fs = require('fs');
const exifr = require('exifr');
const sharp = require('sharp');
const { wallToEpoch, parseOffset } = require('./time');

/** Supported extensions -> media type + MIME type. */
const TYPES = {
  '.jpg': { type: 'photo', mime: 'image/jpeg' },
  '.jpeg': { type: 'photo', mime: 'image/jpeg' },
  '.png': { type: 'photo', mime: 'image/png' },
  '.webp': { type: 'photo', mime: 'image/webp' },
  '.heic': { type: 'photo', mime: 'image/heic' },
  '.heif': { type: 'photo', mime: 'image/heif' },
  '.mp4': { type: 'video', mime: 'video/mp4' },
  '.mov': { type: 'video', mime: 'video/quicktime' },
};

const typeOf = (ext) => TYPES[String(ext).toLowerCase()] || null;

const EXIF_DATE = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/;

/** "2026:11:28 10:42:00" -> wall-clock parts, or null when missing / zeroed / invalid. */
function parseExifDate(v) {
  if (typeof v !== 'string') return null;
  const m = EXIF_DATE.exec(v.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map((x) => Number(x || 0));
  if (y < 1970 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return null;
  return { y, mo, d, h, mi, s };
}

/**
 * Capture time from EXIF. Returns { epochMs } or null.
 * EXIF times are local wall-clock times. If the camera also wrote an offset
 * (OffsetTimeOriginal) we use it; otherwise the time is taken as venue time.
 */
async function readExifTime(file, timezone) {
  let tags;
  try {
    tags = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: false,
      xmp: false,
      icc: false,
      iptc: false,
      jfif: false,
      ihdr: false,
      reviveValues: false,
      translateValues: false,
      pick: ['DateTimeOriginal', 'CreateDate', 'DateTimeDigitized', 'OffsetTimeOriginal', 'OffsetTimeDigitized', 'OffsetTime'],
    });
  } catch {
    tags = null;
  }
  // WebP / HEIC: exifr cannot open these containers, but Sharp can hand over the EXIF block.
  if (!tags) {
    try {
      const { exif } = await sharp(file).metadata();
      if (exif) tags = await exifr.parse(exif.subarray(0, 4).toString() === 'Exif' ? exif.subarray(6) : exif, { reviveValues: false, translateValues: false });
    } catch {
      /* no readable EXIF */
    }
  }
  if (!tags) return null; // no camera time -> the photo is listed without a time
  const candidates = [
    [tags.DateTimeOriginal, tags.OffsetTimeOriginal],
    [tags.CreateDate, tags.OffsetTimeDigitized],
    [tags.DateTimeDigitized, tags.OffsetTimeDigitized],
  ];
  for (const [value, offsetStr] of candidates) {
    const wall = parseExifDate(value);
    if (!wall) continue;
    const off = parseOffset(offsetStr ?? tags.OffsetTime);
    if (off !== null) {
      return { epochMs: Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s) - off * 60000 };
    }
    return { epochMs: wallToEpoch(wall, timezone) };
  }
  return null;
}

// ── MP4 / MOV header parsing (no ffmpeg needed) ─────────────────────────────

const MAC_EPOCH_OFFSET = 2082844800; // seconds between 1904-01-01 and 1970-01-01
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'udta']);
const MAX_MOOV_BYTES = 64 * 1024 * 1024;

async function readAt(fh, position, length) {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await fh.read(buf, 0, length, position);
  return buf.subarray(0, bytesRead);
}

/** Locate the top-level "moov" box and return its payload. */
async function readMoov(file) {
  const fh = await fs.promises.open(file, 'r');
  try {
    const { size: fileSize } = await fh.stat();
    let pos = 0;
    for (let guard = 0; pos + 8 <= fileSize && guard < 10000; guard++) {
      const head = await readAt(fh, pos, 16);
      if (head.length < 8) break;
      let size = head.readUInt32BE(0);
      const type = head.toString('latin1', 4, 8);
      let headerLen = 8;
      if (size === 1) {
        if (head.length < 16) break;
        size = Number(head.readBigUInt64BE(8));
        headerLen = 16;
      } else if (size === 0) {
        size = fileSize - pos;
      }
      if (size < headerLen) break;
      if (type === 'moov') {
        const len = Math.min(size - headerLen, MAX_MOOV_BYTES);
        return readAt(fh, pos + headerLen, len);
      }
      pos += size;
    }
    return null;
  } finally {
    await fh.close();
  }
}

function* boxes(buf, start = 0, end = buf.length) {
  let pos = start;
  while (pos + 8 <= end) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    let header = 8;
    if (size === 1) {
      if (pos + 16 > end) return;
      size = Number(buf.readBigUInt64BE(pos + 8));
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) return;
    yield { type, start: pos + header, end: pos + size };
    pos += size;
  }
}

function parseMoov(buf) {
  const out = { createdMs: null, width: null, height: null };
  const walk = (start, end) => {
    for (const b of boxes(buf, start, end)) {
      if (b.type === 'mvhd' && out.createdMs === null) {
        const version = buf[b.start];
        const secs = version === 1 ? Number(buf.readBigUInt64BE(b.start + 4)) : buf.readUInt32BE(b.start + 4);
        const unix = secs - MAC_EPOCH_OFFSET;
        // 0 or nonsense values mean "not set".
        if (secs > 0 && unix > 0 && unix < 4102444800) out.createdMs = unix * 1000;
      } else if (b.type === 'tkhd' && out.width === null) {
        const version = buf[b.start];
        const base = b.start + 4 + (version === 1 ? 32 : 20) + 8 + 8; // times/ids, reserved, layer..volume
        if (base + 36 + 8 > b.end) continue;
        const a = buf.readInt32BE(base);
        const bb = buf.readInt32BE(base + 4);
        const w = buf.readUInt32BE(base + 36) / 65536;
        const h = buf.readUInt32BE(base + 40) / 65536;
        if (w > 0 && h > 0) {
          const rotated = a === 0 && Math.abs(bb) === 65536; // 90° / 270° rotation matrix
          out.width = Math.round(rotated ? h : w);
          out.height = Math.round(rotated ? w : h);
        }
      } else if (CONTAINERS.has(b.type)) {
        walk(b.start, b.end);
      }
    }
  };
  walk(0, buf.length);
  return out;
}

/** { createdMs, width, height } from an MP4/MOV file; fields are null when unknown. */
async function readVideoMeta(file) {
  try {
    const moov = await readMoov(file);
    if (!moov) return { createdMs: null, width: null, height: null };
    return parseMoov(moov);
  } catch {
    return { createdMs: null, width: null, height: null };
  }
}

module.exports = { TYPES, typeOf, parseExifDate, readExifTime, readVideoMeta };
