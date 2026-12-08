// Indexed PNG scanlines carry only palette colors, with no series or text metadata.
const palette = Uint8Array.of(
  255, 254, 248,  // paper
  221, 226, 216,  // grid
  154, 164, 149,  // reference
  87, 126, 34,    // token
  115, 128, 119,  // SOL
  146, 169, 117,  // first-half volume
);

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return value;
});

function pngChunk(type, data) {
  const chunk = new Uint8Array(data.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode(type), 4);
  chunk.set(data, 8);
  let crc = 0xffffffff;
  for (const byte of chunk.subarray(4, -4)) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  view.setUint32(chunk.length - 4, crc ^ 0xffffffff);
  return chunk;
}

export class Plot {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    // Each row starts with PNG's zero filter byte.
    this.rows = new Uint8Array((width + 1) * height);
  }

  rect(x1, y1, x2, y2, color) {
    const left = Math.max(0, Math.round(x1));
    const right = Math.min(this.width, Math.round(x2) + 1);
    const top = Math.max(0, Math.round(y1));
    const bottom = Math.min(this.height - 1, Math.round(y2));
    for (let y = top; y <= bottom; y++) {
      const offset = y * (this.width + 1) + 1;
      this.rows.fill(color, offset + left, offset + right);
    }
  }

  line(x1, y1, x2, y2, color, radius = 1) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let step = 0; step <= steps; step++) {
      const x = Math.round(x1 + (x2 - x1) * step / steps);
      const y = Math.round(y1 + (y2 - y1) * step / steps);
      this.rect(x - radius, y - radius, x + radius, y + radius, color);
    }
  }

  async png() {
    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, this.width);
    view.setUint32(4, this.height);
    header[8] = 8; // Eight-bit palette index
    header[9] = 3; // Indexed color
    const compressed = new Blob([this.rows]).stream().pipeThrough(new CompressionStream('deflate'));
    const data = new Uint8Array(await new Response(compressed).arrayBuffer());
    return new Blob([
      Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
      pngChunk('IHDR', header), pngChunk('PLTE', palette),
      pngChunk('IDAT', data), pngChunk('IEND', new Uint8Array()),
    ], { type: 'image/png' });
  }
}
