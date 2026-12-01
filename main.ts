// Tiny Robot Coffee Buddy Art Jam — coffee-buddy-3 (entry pengganti ronde final).
//
// Program ini TIDAK menggambar apa pun saat jalan: gambar entry sudah dibuat
// sebelumnya (lihat VARIANTS.md — varian A terpilih) dan dikirim bersama repo
// sebagai `entry.png`. Tugas program ini hanya tiga hal, semuanya deterministik:
//   1. baca `entry.png` yang dikirim bersama repo,
//   2. validasi gate make.fun (PNG utuh, persegi, <= 1024x1024, <= 1 MiB),
//   3. salin byte-identik ke /output/entry.png.
//
// Tanpa network, tanpa randomness, tanpa ketergantungan luar — dua kali jalan
// menghasilkan file yang byte-nya persis sama.

import { copyFileSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_DIM = 1024;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function fail(message: string): never {
  console.error(`coffee-buddy-3: ${message}`);
  process.exit(1);
}

// Dimensi PNG dibaca dari chunk IHDR (byte 16..23, big-endian), tanpa library.
function pngDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
    fail("entry.png bukan file PNG yang utuh (magic bytes tidak cocok)");
  }
  if (buf.toString("ascii", 12, 16) !== "IHDR") {
    fail("entry.png tidak punya chunk IHDR di posisi yang diharapkan");
  }
  // PNG yang utuh diakhiri chunk IEND (length 0 + "IEND" + CRC = 12 byte).
  // Tanpa ini, file yang terpotong di tengah tetap lolos cek magic + IHDR.
  if (buf.length < 12 || buf.toString("ascii", buf.length - 8, buf.length - 4) !== "IEND") {
    fail("entry.png terpotong: tidak ada chunk IEND di akhir file");
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const target = "/output/entry.png";

let bytes: Buffer;
try {
  bytes = readFileSync(source);
} catch {
  fail(`tidak bisa membaca ${source}`);
}

const { width, height } = pngDimensions(bytes);
if (width !== height) fail(`gambar harus persegi, dapat ${width}x${height}`);
if (width > MAX_DIM || height > MAX_DIM) {
  fail(`dimensi ${width}x${height} melebihi batas ${MAX_DIM}x${MAX_DIM}`);
}
if (bytes.length > MAX_BYTES) {
  fail(`ukuran ${bytes.length} byte melebihi batas ${MAX_BYTES} byte`);
}

try {
  copyFileSync(source, target);
} catch (err) {
  fail(`tidak bisa menulis ${target}: ${(err as Error).message}`);
}

// Verifikasi pasca-salin: file tujuan harus byte-identik dengan sumber.
const written = readFileSync(target);
if (!written.equals(bytes)) {
  fail("file tujuan tidak byte-identik dengan sumber");
}
const writtenStat = statSync(target);
if (writtenStat.size !== bytes.length) {
  fail("ukuran file tujuan tidak sama dengan sumber");
}

console.log(
  `coffee-buddy-3: OK — entry.png ${width}x${height}, ${bytes.length} byte, disalin byte-identik ke ${target}`,
);
