import { NODE_MANAGER } from "../../../simulation/nodes/nodes";
import { pushNode } from "../../../simulation/nodes/data/operate";
import { cacheNode } from "../../../simulation/nodes/data/store";
import { getSelectedNodes, setSelection } from "../../../simulation/selection";
import { reinitSpwashi } from "../../../spwashi/simulation-state";
import { sayNearHandle } from "../../../ui/handle-said";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export const DEFAULT_IMAGE_NODE_RADIUS = 36;
export const MAX_PASTED_IMAGE_DIM = 512;

/** Return the first image File from a ClipboardEvent's DataTransfer, if any. */
export function extractClipboardImage(
  data: Pick<DataTransfer, "items" | "files"> | null | undefined,
): File | null {
  if (!data) return null;
  if (data.items) {
    for (let i = 0; i < data.items.length; i += 1) {
      const item = data.items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }
  if (data.files) {
    for (let i = 0; i < data.files.length; i += 1) {
      const file = data.files[i];
      if (file.type.startsWith("image/")) return file;
    }
  }
  return null;
}

/** Derive a concise node label from a pasted image filename. */
export function imageNodeLabel(fileName: string | undefined, fallback = "image"): string {
  const raw = String(fileName ?? "").trim();
  if (!raw) return fallback;
  const stem = raw.replace(/\.[^.]+$/, "").trim();
  if (!stem || /^image$/i.test(stem)) return fallback;
  return stem.slice(0, 40);
}

/** Scale dimensions proportionally so neither side exceeds maxDim. */
export function fitImageDimensions(
  width: number,
  height: number,
  maxDim = MAX_PASTED_IMAGE_DIM,
): { width: number; height: number; scaled: boolean } {
  if (width <= 0 || height <= 0 || maxDim <= 0) {
    return { width: Math.max(0, width), height: Math.max(0, height), scaled: false };
  }
  const largest = Math.max(width, height);
  if (largest <= maxDim) {
    return { width, height, scaled: false };
  }
  const ratio = maxDim / largest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}

/** Construct a simulation node representing a pasted local image. */
export function buildPastedImageNode(
  href: string,
  label: string,
  center?: { x: number; y: number },
  radius = DEFAULT_IMAGE_NODE_RADIUS,
): FactshiftSimulationNode {
  const id = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: label,
    kind: "image",
    r: radius,
    x: center?.x,
    y: center?.y,
    image: {
      href,
      r: radius,
      offsetX: 0,
      offsetY: 0,
    },
  };
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image data."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode pasted image."));
    img.src = src;
  });
}

/** Read a pasted image file into a compact local data URL, downsampling oversized rasters. */
export async function readImageFileAsDataUrl(
  file: Blob,
  maxDim = MAX_PASTED_IMAGE_DIM,
): Promise<string> {
  const rawUrl = await fileToDataUrl(file);
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return rawUrl;
  }
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return rawUrl;
  }
  try {
    const img = await loadImageElement(rawUrl);
    const { width, height, scaled } = fitImageDimensions(img.naturalWidth, img.naturalHeight, maxDim);
    if (!scaled) return rawUrl;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;
    ctx.drawImage(img, 0, 0, width, height);
    const mime = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const compact = mime === "image/jpeg" ? canvas.toDataURL(mime, 0.86) : canvas.toDataURL(mime, 0.88);
    return compact.startsWith("data:image/") && compact.length < rawUrl.length ? compact : rawUrl;
  } catch {
    return rawUrl;
  }
}

/** Handle a pasted image: attach to selected node(s), or add a new image node. */
export async function handlePastedImage(file: File): Promise<void> {
  const label = imageNodeLabel(file.name);
  try {
    const href = await readImageFileAsDataUrl(file);
    const selected = getSelectedNodes();
    if (selected.length > 0) {
      for (const node of selected) {
        const radius = Math.max(node.r ?? DEFAULT_IMAGE_NODE_RADIUS, 16);
        node.image = {
          ...(node.image ?? {}),
          href,
          r: node.image?.r && node.image.r >= 16 ? node.image.r : radius,
          offsetX: 0,
          offsetY: 0,
        };
        cacheNode(node);
      }
      reinitSpwashi();
      const target = selected.length === 1
        ? (selected[0].name || selected[0].id || "node")
        : `${selected.length} nodes`;
      sayNearHandle(`~paste[image] · ${target}`);
      return;
    }

    const svg = document.querySelector<SVGSVGElement>("#simulation");
    const box = svg?.getBoundingClientRect();
    const center = box ? { x: box.width / 2, y: box.height / 2 } : undefined;
    const node = buildPastedImageNode(href, label, center);
    NODE_MANAGER.processNode(node);
    pushNode(node);
    cacheNode(node);
    setSelection([node]);
    reinitSpwashi();
    sayNearHandle(`~paste[image] · added ${label}`);
  } catch {
    sayNearHandle("~paste[image] · could not read");
  }
}
