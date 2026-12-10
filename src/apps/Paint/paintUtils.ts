import { ActiveTextBox, PaintTool, Point, ShapeFillMode } from './paintTypes';

export function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

export function rgbaToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Fast iterative scanline flood fill with color tolerance.
 */
export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 24,
): boolean {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);

  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = hexToRgba(fillHex);

  if (sr === fr && sg === fg && sb === fb && sa === fa) {
    return false;
  }

  const visited = new Uint8Array(width * height);
  const matchesTarget = (pixelOffset: number): boolean => {
    const idx = pixelOffset * 4;
    return (
      Math.abs(data[idx] - sr) <= tolerance &&
      Math.abs(data[idx + 1] - sg) <= tolerance &&
      Math.abs(data[idx + 2] - sb) <= tolerance &&
      Math.abs(data[idx + 3] - sa) <= tolerance
    );
  };

  const stack: number[] = [sx, sy];
  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    let currX = x;
    let offset = y * width + currX;

    if (visited[offset] || !matchesTarget(offset)) continue;

    while (currX > 0 && !visited[y * width + (currX - 1)] && matchesTarget(y * width + (currX - 1))) {
      currX -= 1;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (currX < width) {
      offset = y * width + currX;
      if (visited[offset] || !matchesTarget(offset)) break;

      visited[offset] = 1;
      const rgbaIdx = offset * 4;
      data[rgbaIdx] = fr;
      data[rgbaIdx + 1] = fg;
      data[rgbaIdx + 2] = fb;
      data[rgbaIdx + 3] = fa;

      if (y > 0) {
        const upOffset = (y - 1) * width + currX;
        const upMatch = !visited[upOffset] && matchesTarget(upOffset);
        if (!spanAbove && upMatch) {
          stack.push(currX, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downOffset = (y + 1) * width + currX;
        const downMatch = !visited[downOffset] && matchesTarget(downOffset);
        if (!spanBelow && downMatch) {
          stack.push(currX, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }

      currX += 1;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

export function snapPointWithShift(start: Point, current: Point, tool: PaintTool): Point {
  const dx = current.x - start.x;
  const dy = current.y - start.y;

  if (tool === 'line') {
    const angle = Math.atan2(dy, dx);
    const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
    const dist = Math.hypot(dx, dy);
    return {
      x: Math.round(start.x + Math.cos(snappedAngle) * dist),
      y: Math.round(start.y + Math.sin(snappedAngle) * dist),
    };
  }

  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x: start.x + (dx >= 0 ? size : -size),
    y: start.y + (dy >= 0 ? size : -size),
  };
}

export function drawShapeOnContext(
  ctx: CanvasRenderingContext2D,
  tool: PaintTool,
  start: Point,
  end: Point,
  strokeColor: string,
  fillColor: string,
  lineWidth: number,
  fillMode: ShapeFillMode,
): void {
  ctx.save();
  ctx.lineWidth = Math.max(1, lineWidth);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  if (tool === 'line') {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.beginPath();

  if (tool === 'rect') {
    ctx.rect(left, top, width, height);
  } else if (tool === 'roundrect') {
    const r = Math.min(28, Math.min(width, height) * 0.22);
    ctx.roundRect(left, top, width, height, r);
  } else if (tool === 'ellipse') {
    ctx.ellipse(
      left + width / 2,
      top + height / 2,
      Math.max(0.5, width / 2),
      Math.max(0.5, height / 2),
      0,
      0,
      Math.PI * 2,
    );
  } else if (tool === 'triangle') {
    ctx.moveTo(left + width / 2, top);
    ctx.lineTo(left + width, top + height);
    ctx.lineTo(left, top + height);
    ctx.closePath();
  } else if (tool === 'hexagon') {
    const cx = left + width / 2;
    const cy = top + height / 2;
    const rx = width / 2;
    const ry = height / 2;
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + rx * Math.cos(a);
      const py = cy + ry * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (tool === 'star') {
    const cx = left + width / 2;
    const cy = top + height / 2;
    const outerRx = width / 2;
    const outerRy = height / 2;
    const innerRx = outerRx * 0.42;
    const innerRy = outerRy * 0.42;
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rx = i % 2 === 0 ? outerRx : innerRx;
      const ry = i % 2 === 0 ? outerRy : innerRy;
      const px = cx + rx * Math.cos(a);
      const py = cy + ry * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  if (fillMode === 'filled' || fillMode === 'both') {
    ctx.fill();
  }
  if (fillMode === 'outline' || fillMode === 'both') {
    ctx.stroke();
  }

  ctx.restore();
}

export function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  strokeColor: string,
  fillColor: string,
  lineWidth: number,
  fillMode: ShapeFillMode,
  closeShape: boolean,
): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineWidth = Math.max(1, lineWidth);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  if (closeShape) {
    ctx.closePath();
    if (fillMode === 'filled' || fillMode === 'both') {
      ctx.fill();
    }
    if (fillMode === 'outline' || fillMode === 'both') {
      ctx.stroke();
    }
  } else {
    ctx.stroke();
  }
  ctx.restore();
}

export function commitTextBoxToCanvas(
  ctx: CanvasRenderingContext2D,
  box: ActiveTextBox,
  color: string,
): boolean {
  const clean = box.text.replace(/\r\n/g, '\n');
  if (!clean.trim()) return false;

  ctx.save();
  const weight = box.bold ? 'bold' : 'normal';
  const style = box.italic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${box.fontSize}px "${box.fontFamily}", sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';

  const lineHeight = Math.round(box.fontSize * 1.25);
  const lines = clean.split('\n');
  lines.forEach((line, idx) => {
    ctx.fillText(line, box.x, box.y + idx * lineHeight);
  });
  ctx.restore();
  return true;
}

export function createImageDataCanvas(imageData: ImageData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = imageData.width;
  c.height = imageData.height;
  const ctx = c.getContext('2d');
  if (ctx) ctx.putImageData(imageData, 0, 0);
  return c;
}

export function resizeImageData(
  imageData: ImageData,
  targetW: number,
  targetH: number,
): ImageData {
  const safeW = Math.max(1, Math.round(targetW));
  const safeH = Math.max(1, Math.round(targetH));
  const srcCanvas = createImageDataCanvas(imageData);
  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = safeW;
  dstCanvas.height = safeH;
  const dctx = dstCanvas.getContext('2d');
  if (!dctx) return imageData;
  dctx.imageSmoothingEnabled = true;
  dctx.imageSmoothingQuality = 'high';
  dctx.drawImage(srcCanvas, 0, 0, safeW, safeH);
  return dctx.getImageData(0, 0, safeW, safeH);
}

/**
 * Encodes a Canvas into a standard 24-bit uncompressed Windows BMP Blob.
 */
export function encodeCanvasToBmpBlob(canvas: HTMLCanvasElement): Blob {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo leer el lienzo para exportar BMP.');

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // bottom-up
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  for (let y = 0; y < height; y += 1) {
    const srcRow = height - 1 - y;
    const dstRowOffset = 54 + y * rowSize;
    for (let x = 0; x < width; x += 1) {
      const srcIdx = (srcRow * width + x) * 4;
      const dstIdx = dstRowOffset + x * 3;
      const a = rgba[srcIdx + 3] / 255;
      // Composite over white if alpha < 255
      const r = Math.round(rgba[srcIdx] * a + 255 * (1 - a));
      const g = Math.round(rgba[srcIdx + 1] * a + 255 * (1 - a));
      const b = Math.round(rgba[srcIdx + 2] * a + 255 * (1 - a));
      bytes[dstIdx] = b;
      bytes[dstIdx + 1] = g;
      bytes[dstIdx + 2] = r;
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

export async function exportCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpg' | 'jpeg' | 'bmp',
): Promise<Blob> {
  if (format === 'bmp') {
    return encodeCanvasToBmpBlob(canvas);
  }

  if (format === 'jpg' || format === 'jpeg') {
    // Composite on white background for JPEG
    const tmp = document.createElement('canvas');
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, tmp.width, tmp.height);
      tctx.drawImage(canvas, 0, 0);
      return new Promise((resolve, reject) => {
        tmp.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo exportar JPEG.'))),
          'image/jpeg',
          0.93,
        );
      });
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo exportar PNG.'))),
      'image/png',
    );
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
