export interface ExifMetadataInput {
  make: string;
  model: string;
  software: string;
  artist: string;
  copyright: string;
  orientation: number; // 1 = normal, 3 = 180, 6 = 90 CW, 8 = 270 CW
  dateTimeOriginal: string; // "YYYY:MM:DD HH:MM:SS"
  exposureTimeSec: number; // e.g. 0.008 for 1/125s
  fNumber: number; // e.g. 1.7
  iso: number; // e.g. 100
  focalLengthMm: number; // e.g. 6.9
  focalLength35mm: number; // e.g. 24
  exposureBiasEv: number; // e.g. 0
  flash: number; // 0 = off, 16 = off compulsory
  whiteBalance: number; // 0 = auto, 1 = manual
  width: number;
  height: number;
  lensMake: string;
  lensModel: string;
  gpsEnabled: boolean;
  latitude: number; // decimal degrees (-90..90)
  longitude: number; // decimal degrees (-180..180)
  altitudeMeters: number;
}

export interface ParsedExifSummary {
  make?: string;
  model?: string;
  software?: string;
  artist?: string;
  copyright?: string;
  orientation?: number;
  dateTimeOriginal?: string;
  exposureTime?: string;
  fNumber?: number;
  iso?: number;
  focalLengthMm?: number;
  focalLength35mm?: number;
  lensMake?: string;
  lensModel?: string;
  width?: number;
  height?: number;
  latitude?: number;
  longitude?: number;
  altitudeMeters?: number;
  gpsDateStamp?: string;
  hasExifSegment: boolean;
}

export const EXIF_DEVICE_PRESETS: Array<{
  id: string;
  label: string;
  make: string;
  model: string;
  lensMake: string;
  lensModel: string;
  focalLengthMm: number;
  focalLength35mm: number;
  fNumber: number;
}> = [
  {
    id: 'pixel-10-pro-xl',
    label: 'Pixel 10 Pro XL',
    make: 'Google',
    model: 'Pixel 10 Pro XL',
    lensMake: 'Google',
    lensModel: 'Pixel 10 Pro XL back camera 6.9mm f/1.68',
    focalLengthMm: 6.9,
    focalLength35mm: 24,
    fNumber: 1.68,
  },
  {
    id: 'galaxy-s25-ultra',
    label: 'Galaxy S25 Ultra',
    make: 'samsung',
    model: 'SM-S938B',
    lensMake: 'samsung',
    lensModel: 'SM-S938B Wide Camera 6.3mm f/1.7',
    focalLengthMm: 6.3,
    focalLength35mm: 23,
    fNumber: 1.7,
  },
  {
    id: 'xiaomi-15-ultra',
    label: 'Xiaomi 15 Ultra',
    make: 'Xiaomi',
    model: '25010PN30G',
    lensMake: 'Leica',
    lensModel: 'Summilux 23mm f/1.63 ASPH',
    focalLengthMm: 8.7,
    focalLength35mm: 23,
    fNumber: 1.63,
  },
  {
    id: 'iphone-16-pro',
    label: 'iPhone 16 Pro',
    make: 'Apple',
    model: 'iPhone 16 Pro',
    lensMake: 'Apple',
    lensModel: 'iPhone 16 Pro back triple camera 6.765mm f/1.78',
    focalLengthMm: 6.765,
    focalLength35mm: 24,
    fNumber: 1.78,
  },
  {
    id: 'sony-a7iv',
    label: 'Sony A7 IV (DSLR)',
    make: 'SONY',
    model: 'ILCE-7M4',
    lensMake: 'SONY',
    lensModel: 'FE 35mm F1.4 GM',
    focalLengthMm: 35,
    focalLength35mm: 35,
    fNumber: 1.4,
  },
];

export function formatExifDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function decimalToDms(decimal: number): [number, number, number] {
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Number(((minFloat - min) * 60).toFixed(4));
  return [deg, min, sec];
}

function toRational(value: number, denom = 1000): [number, number] {
  return [Math.round(value * denom), denom];
}

function encodeAscii(str: string): Uint8Array {
  const clean = str.replace(/[^\x20-\x7E]/g, '?');
  const out = new Uint8Array(clean.length + 1);
  for (let i = 0; i < clean.length; i++) out[i] = clean.charCodeAt(i);
  out[clean.length] = 0;
  return out;
}

class BinaryWriter {
  private bytes: number[] = [];

  get length(): number {
    return this.bytes.length;
  }

  writeU8(v: number) {
    this.bytes.push(v & 0xff);
  }

  writeU16BE(v: number) {
    this.bytes.push((v >>> 8) & 0xff, v & 0xff);
  }

  writeU32BE(v: number) {
    this.bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  }

  writeI32BE(v: number) {
    this.writeU32BE(v >>> 0);
  }

  writeBytes(arr: Uint8Array | number[]) {
    for (let i = 0; i < arr.length; i++) this.bytes.push(arr[i] & 0xff);
  }

  patchU32BE(offset: number, v: number) {
    this.bytes[offset] = (v >>> 24) & 0xff;
    this.bytes[offset + 1] = (v >>> 16) & 0xff;
    this.bytes[offset + 2] = (v >>> 8) & 0xff;
    this.bytes[offset + 3] = v & 0xff;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

interface TiffEntry {
  tag: number;
  type: number; // 1=BYTE, 2=ASCII, 3=SHORT, 4=LONG, 5=RATIONAL, 10=SRATIONAL
  count: number;
  data: Uint8Array;
}

function makeAsciiEntry(tag: number, value: string): TiffEntry {
  const bytes = encodeAscii(value);
  return { tag, type: 2, count: bytes.length, data: bytes };
}

function makeShortEntry(tag: number, value: number): TiffEntry {
  const buf = new Uint8Array(2);
  buf[0] = (value >>> 8) & 0xff;
  buf[1] = value & 0xff;
  return { tag, type: 3, count: 1, data: buf };
}

function makeLongEntry(tag: number, value: number): TiffEntry {
  const buf = new Uint8Array(4);
  buf[0] = (value >>> 24) & 0xff;
  buf[1] = (value >>> 16) & 0xff;
  buf[2] = (value >>> 8) & 0xff;
  buf[3] = value & 0xff;
  return { tag, type: 4, count: 1, data: buf };
}

function makeRationalEntry(tag: number, pairs: Array<[number, number]>): TiffEntry {
  const buf = new Uint8Array(pairs.length * 8);
  const dv = new DataView(buf.buffer);
  pairs.forEach(([num, den], idx) => {
    dv.setUint32(idx * 8, Math.max(0, Math.round(num)), false);
    dv.setUint32(idx * 8 + 4, Math.max(1, Math.round(den)), false);
  });
  return { tag, type: 5, count: pairs.length, data: buf };
}

function makeSRationalEntry(tag: number, num: number, den: number): TiffEntry {
  const buf = new Uint8Array(8);
  const dv = new DataView(buf.buffer);
  dv.setInt32(0, Math.round(num), false);
  dv.setUint32(4, Math.max(1, Math.round(den)), false);
  return { tag, type: 10, count: 1, data: buf };
}

function makeByteEntry(tag: number, bytes: number[]): TiffEntry {
  return { tag, type: 1, count: bytes.length, data: new Uint8Array(bytes) };
}

function writeIfdBlock(writer: BinaryWriter, entries: TiffEntry[]): Map<number, number> {
  const sorted = [...entries].sort((a, b) => a.tag - b.tag);
  const patchOffsets = new Map<number, number>();
  writer.writeU16BE(sorted.length);

  const overflowQueue: Array<{ valueOffsetPos: number; data: Uint8Array }> = [];

  for (const e of sorted) {
    writer.writeU16BE(e.tag);
    writer.writeU16BE(e.type);
    writer.writeU32BE(e.count);
    if (e.data.length <= 4) {
      patchOffsets.set(e.tag, writer.length);
      writer.writeBytes(e.data);
      for (let i = e.data.length; i < 4; i++) writer.writeU8(0);
    } else {
      overflowQueue.push({ valueOffsetPos: writer.length, data: e.data });
      writer.writeU32BE(0); // placeholder
    }
  }

  writer.writeU32BE(0); // next IFD offset = 0

  for (const item of overflowQueue) {
    const dataOffset = writer.length;
    writer.patchU32BE(item.valueOffsetPos, dataOffset);
    writer.writeBytes(item.data);
    if (item.data.length % 2 === 1) writer.writeU8(0);
  }

  return patchOffsets;
}

export function buildExifApp1Segment(meta: ExifMetadataInput): Uint8Array {
  const tiff = new BinaryWriter();
  // Big-endian TIFF header ("MM", 0x002A, offset to IFD0 = 8)
  tiff.writeBytes([0x4d, 0x4d, 0x00, 0x2a]);
  tiff.writeU32BE(8);

  const ifd0Entries: TiffEntry[] = [
    makeAsciiEntry(0x010f, meta.make || 'Google'),
    makeAsciiEntry(0x0110, meta.model || 'Pixel'),
    makeShortEntry(0x0112, meta.orientation || 1),
    makeAsciiEntry(0x0131, meta.software || 'Android'),
    makeAsciiEntry(0x0132, meta.dateTimeOriginal || formatExifDate(new Date())),
    makeLongEntry(0x8769, 0), // ExifIFDPointer (patched below)
  ];
  if (meta.artist?.trim()) ifd0Entries.push(makeAsciiEntry(0x013b, meta.artist.trim()));
  if (meta.copyright?.trim()) ifd0Entries.push(makeAsciiEntry(0x8298, meta.copyright.trim()));
  if (meta.gpsEnabled) ifd0Entries.push(makeLongEntry(0x8825, 0)); // GPSInfoIFDPointer

  const ifd0Patches = writeIfdBlock(tiff, ifd0Entries);

  // Exif SubIFD
  const exifIfdOffset = tiff.length;
  tiff.patchU32BE(ifd0Patches.get(0x8769)!, exifIfdOffset);

  const expDenom = meta.exposureTimeSec > 0 && meta.exposureTimeSec < 1
    ? Math.max(1, Math.round(1 / meta.exposureTimeSec))
    : 1;
  const expNum = meta.exposureTimeSec > 0 && meta.exposureTimeSec < 1
    ? 1
    : Math.max(1, Math.round(meta.exposureTimeSec || 1));

  const exifEntries: TiffEntry[] = [
    makeRationalEntry(0x829a, [[expNum, expDenom]]),
    makeRationalEntry(0x829d, [toRational(meta.fNumber || 1.7, 100)]),
    makeShortEntry(0x8827, Math.max(25, Math.min(102400, Math.round(meta.iso || 100)))),
    makeAsciiEntry(0x9003, meta.dateTimeOriginal || formatExifDate(new Date())),
    makeAsciiEntry(0x9004, meta.dateTimeOriginal || formatExifDate(new Date())),
    makeSRationalEntry(0x9204, Math.round((meta.exposureBiasEv || 0) * 10), 10),
    makeShortEntry(0x9209, meta.flash || 0),
    makeRationalEntry(0x920a, [toRational(meta.focalLengthMm || 6.9, 1000)]),
    makeShortEntry(0xa001, 1), // sRGB
    makeLongEntry(0xa002, Math.max(1, Math.round(meta.width || 1080))),
    makeLongEntry(0xa003, Math.max(1, Math.round(meta.height || 1920))),
    makeShortEntry(0xa403, meta.whiteBalance || 0),
    makeShortEntry(0xa405, Math.max(1, Math.round(meta.focalLength35mm || 24))),
  ];
  if (meta.lensMake?.trim()) exifEntries.push(makeAsciiEntry(0xa433, meta.lensMake.trim()));
  if (meta.lensModel?.trim()) exifEntries.push(makeAsciiEntry(0xa434, meta.lensModel.trim()));

  writeIfdBlock(tiff, exifEntries);

  // GPS SubIFD
  if (meta.gpsEnabled) {
    const gpsOffset = tiff.length;
    tiff.patchU32BE(ifd0Patches.get(0x8825)!, gpsOffset);

    const [latD, latM, latS] = decimalToDms(meta.latitude);
    const [lngD, lngM, lngS] = decimalToDms(meta.longitude);
    const datePart = (meta.dateTimeOriginal || formatExifDate(new Date())).slice(0, 10);
    const timePart = (meta.dateTimeOriginal || formatExifDate(new Date())).slice(11, 19);
    const [hh = 12, mm = 0, ss = 0] = timePart.split(':').map((n) => Number(n) || 0);

    const gpsEntries: TiffEntry[] = [
      makeByteEntry(0x0000, [2, 3, 0, 0]),
      makeAsciiEntry(0x0001, meta.latitude >= 0 ? 'N' : 'S'),
      makeRationalEntry(0x0002, [
        [latD, 1],
        [latM, 1],
        [Math.round(latS * 10000), 10000],
      ]),
      makeAsciiEntry(0x0003, meta.longitude >= 0 ? 'E' : 'W'),
      makeRationalEntry(0x0004, [
        [lngD, 1],
        [lngM, 1],
        [Math.round(lngS * 10000), 10000],
      ]),
      makeByteEntry(0x0005, [meta.altitudeMeters < 0 ? 1 : 0]),
      makeRationalEntry(0x0006, [[Math.round(Math.abs(meta.altitudeMeters) * 100), 100]]),
      makeRationalEntry(0x0007, [
        [hh, 1],
        [mm, 1],
        [ss, 1],
      ]),
      makeAsciiEntry(0x001d, datePart),
    ];

    writeIfdBlock(tiff, gpsEntries);
  }

  const tiffBytes = tiff.toUint8Array();
  const payload = new Uint8Array(6 + tiffBytes.length);
  payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0); // "Exif\0\0"
  payload.set(tiffBytes, 6);

  // Wrap in APP1 marker (0xFF 0xE1 <len_be16> <payload>)
  const seg = new Uint8Array(4 + payload.length);
  seg[0] = 0xff;
  seg[1] = 0xe1;
  const len = payload.length + 2;
  seg[2] = (len >>> 8) & 0xff;
  seg[3] = len & 0xff;
  seg.set(payload, 4);
  return seg;
}

/**
 * Strips any existing APP1 Exif segments from a JPEG and injects a freshly encoded EXIF APP1 segment.
 */
export function injectExifIntoJpeg(jpegBytes: Uint8Array, meta: ExifMetadataInput): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    throw new Error('Input is not a valid JPEG file (missing SOI marker).');
  }

  const app1 = buildExifApp1Segment(meta);
  const chunks: Uint8Array[] = [new Uint8Array([0xff, 0xd8]), app1];

  let pos = 2;
  while (pos < jpegBytes.length - 1) {
    if (jpegBytes[pos] !== 0xff) {
      chunks.push(jpegBytes.subarray(pos));
      break;
    }
    const marker = jpegBytes[pos + 1];
    // Start of Scan -> copy remainder verbatim
    if (marker === 0xda) {
      chunks.push(jpegBytes.subarray(pos));
      break;
    }
    if (marker === 0xd9) {
      chunks.push(jpegBytes.subarray(pos, pos + 2));
      break;
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(jpegBytes.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }
    if (pos + 4 > jpegBytes.length) {
      chunks.push(jpegBytes.subarray(pos));
      break;
    }
    const segLen = (jpegBytes[pos + 2] << 8) | jpegBytes[pos + 3];
    const nextPos = pos + 2 + segLen;
    // Skip previous APP1 Exif segment so we never duplicate EXIF blocks
    const isExistingExif =
      marker === 0xe1 &&
      segLen >= 8 &&
      jpegBytes[pos + 4] === 0x45 &&
      jpegBytes[pos + 5] === 0x78 &&
      jpegBytes[pos + 6] === 0x69 &&
      jpegBytes[pos + 7] === 0x66;
    if (!isExistingExif) {
      chunks.push(jpegBytes.subarray(pos, Math.min(nextPos, jpegBytes.length)));
    }
    pos = nextPos;
  }

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

function readAscii(dv: DataView, start: number, offset: number, count: number): string {
  const bytes: number[] = [];
  for (let i = 0; i < count; i++) {
    const pos = start + offset + i;
    if (pos >= dv.byteLength) break;
    const b = dv.getUint8(pos);
    if (b === 0) break;
    bytes.push(b);
  }
  return String.fromCharCode(...bytes);
}

function readIfdEntries(
  dv: DataView,
  tiffStart: number,
  ifdOffset: number,
  littleEndian: boolean
): Map<number, { type: number; count: number; valueOffset: number; rawPos: number }> {
  const map = new Map<number, { type: number; count: number; valueOffset: number; rawPos: number }>();
  const abs = tiffStart + ifdOffset;
  if (abs + 2 > dv.byteLength) return map;
  const num = dv.getUint16(abs, littleEndian);
  for (let i = 0; i < num; i++) {
    const entryPos = abs + 2 + i * 12;
    if (entryPos + 12 > dv.byteLength) break;
    const tag = dv.getUint16(entryPos, littleEndian);
    const type = dv.getUint16(entryPos + 2, littleEndian);
    const count = dv.getUint32(entryPos + 4, littleEndian);
    const valueOffset = dv.getUint32(entryPos + 8, littleEndian);
    map.set(tag, { type, count, valueOffset, rawPos: entryPos + 8 });
  }
  return map;
}

/**
 * Parses key EXIF + GPS metadata directly from a JPEG binary buffer to verify injected bytes.
 */
export function readExifFromJpeg(jpegBytes: Uint8Array): ParsedExifSummary {
  const summary: ParsedExifSummary = { hasExifSegment: false };
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return summary;

  let pos = 2;
  while (pos < jpegBytes.length - 4) {
    if (jpegBytes[pos] !== 0xff) break;
    const marker = jpegBytes[pos + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const segLen = (jpegBytes[pos + 2] << 8) | jpegBytes[pos + 3];
    if (
      marker === 0xe1 &&
      segLen >= 16 &&
      jpegBytes[pos + 4] === 0x45 &&
      jpegBytes[pos + 5] === 0x78 &&
      jpegBytes[pos + 6] === 0x69 &&
      jpegBytes[pos + 7] === 0x66
    ) {
      summary.hasExifSegment = true;
      const tiffStart = pos + 10;
      const dv = new DataView(jpegBytes.buffer, jpegBytes.byteOffset, jpegBytes.byteLength);
      const byteOrder = dv.getUint16(tiffStart, false);
      const le = byteOrder === 0x4949;
      const ifd0Offset = dv.getUint32(tiffStart + 4, le);
      const ifd0 = readIfdEntries(dv, tiffStart, ifd0Offset, le);

      const getStr = (map: ReturnType<typeof readIfdEntries>, tag: number): string | undefined => {
        const e = map.get(tag);
        if (!e || e.type !== 2) return undefined;
        return e.count <= 4
          ? readAscii(dv, 0, e.rawPos, e.count)
          : readAscii(dv, tiffStart, e.valueOffset, e.count);
      };

      const getNum = (map: ReturnType<typeof readIfdEntries>, tag: number): number | undefined => {
        const e = map.get(tag);
        if (!e) return undefined;
        if (e.type === 3) return dv.getUint16(e.rawPos, le);
        if (e.type === 4) return dv.getUint32(e.rawPos, le);
        if (e.type === 5) {
          const off = tiffStart + e.valueOffset;
          if (off + 8 > dv.byteLength) return undefined;
          const n = dv.getUint32(off, le);
          const d = dv.getUint32(off + 4, le) || 1;
          return n / d;
        }
        return undefined;
      };

      summary.make = getStr(ifd0, 0x010f);
      summary.model = getStr(ifd0, 0x0110);
      summary.orientation = getNum(ifd0, 0x0112);
      summary.software = getStr(ifd0, 0x0131);
      summary.artist = getStr(ifd0, 0x013b);
      summary.copyright = getStr(ifd0, 0x8298);

      const exifPtr = ifd0.get(0x8769)?.valueOffset;
      if (exifPtr) {
        const exifIfd = readIfdEntries(dv, tiffStart, exifPtr, le);
        summary.dateTimeOriginal = getStr(exifIfd, 0x9003);
        const expEntry = exifIfd.get(0x829a);
        if (expEntry && expEntry.type === 5) {
          const off = tiffStart + expEntry.valueOffset;
          const n = dv.getUint32(off, le);
          const d = dv.getUint32(off + 4, le) || 1;
          summary.exposureTime = d === 1 ? `${n}s` : `${n}/${d}s`;
        }
        summary.fNumber = getNum(exifIfd, 0x829d);
        summary.iso = getNum(exifIfd, 0x8827);
        summary.focalLengthMm = getNum(exifIfd, 0x920a);
        summary.focalLength35mm = getNum(exifIfd, 0xa405);
        summary.width = getNum(exifIfd, 0xa002);
        summary.height = getNum(exifIfd, 0xa003);
        summary.lensMake = getStr(exifIfd, 0xa433);
        summary.lensModel = getStr(exifIfd, 0xa434);
      }

      const gpsPtr = ifd0.get(0x8825)?.valueOffset;
      if (gpsPtr) {
        const gpsIfd = readIfdEntries(dv, tiffStart, gpsPtr, le);
        const readDms = (tag: number): number | undefined => {
          const e = gpsIfd.get(tag);
          if (!e || e.type !== 5 || e.count < 3) return undefined;
          const off = tiffStart + e.valueOffset;
          const d = dv.getUint32(off, le) / (dv.getUint32(off + 4, le) || 1);
          const m = dv.getUint32(off + 8, le) / (dv.getUint32(off + 12, le) || 1);
          const s = dv.getUint32(off + 16, le) / (dv.getUint32(off + 20, le) || 1);
          return Number((d + m / 60 + s / 3600).toFixed(6));
        };
        const latRef = getStr(gpsIfd, 0x0001);
        const lngRef = getStr(gpsIfd, 0x0003);
        const latAbs = readDms(0x0002);
        const lngAbs = readDms(0x0004);
        if (latAbs !== undefined) summary.latitude = latRef === 'S' ? -latAbs : latAbs;
        if (lngAbs !== undefined) summary.longitude = lngRef === 'W' ? -lngAbs : lngAbs;
        const altRef = gpsIfd.get(0x0005);
        const altAbs = getNum(gpsIfd, 0x0006);
        if (altAbs !== undefined) {
          const sign = altRef && dv.getUint8(altRef.rawPos) === 1 ? -1 : 1;
          summary.altitudeMeters = Number((sign * altAbs).toFixed(2));
        }
        summary.gpsDateStamp = getStr(gpsIfd, 0x001d);
      }

      break;
    }
    pos += 2 + segLen;
  }

  return summary;
}
