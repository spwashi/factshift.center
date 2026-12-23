// A picture as it comes from a clipboard, a folder or a camera, made ready to
// be kept in this browser: no larger than a print is ever drawn, and nothing is
// sent anywhere to do it.

/** The longest side a picture is kept at. */
export const LONGEST_SIDE = 640;
// A file this light is kept as it came, and so is one that moves, up to this.
const LIGHT = 90_000;
const LIGHT_AND_MOVING = 400_000;

type Carried = Pick<DataTransfer, "items" | "files"> | null | undefined;

/** The first picture a paste or a drop carries. */
export function pictureFileIn(data: Carried): File | null {
  for (const item of Array.from(data?.items ?? [])) {
    if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
    const file = item.getAsFile();
    if (file) return file;
  }
  return Array.from(data?.files ?? []).find(file => file.type.startsWith("image/")) ?? null;
}

/**
 * Whether what is held over the page may be a picture. Some browsers say only
 * that there are files until they are let go.
 */
export function mayHoldPicture(data: Pick<DataTransfer, "items" | "types"> | null | undefined): boolean {
  const files = Array.from(data?.items ?? []).filter(item => item.kind === "file");
  return files.length ? files.some(file => file.type.startsWith("image/")) : Array.from(data?.types ?? []).includes("Files");
}

/** The word a file's name says, when it says one: "corn-husk.png" does, "IMG_2043.jpg" and a screenshot's do not. */
export function wordInFileName(name: string | undefined): string {
  const stem = String(name ?? "").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  const isPlain = /^\p{L}[\p{L}' ]*$/u.test(stem) && stem.length <= 24 && stem.split(/\s+/).length <= 3;
  return isPlain && !/^(?:image|img|picture|photo|screenshot|untitled|download|unnamed)\b/i.test(stem) ? stem : "";
}

/** A size brought within `most` on its longest side, its shape kept. */
export function fitWithin(width: number, height: number, most: number): { width: number; height: number } {
  const by = Math.min(1, most / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * by)), height: Math.max(1, Math.round(height * by)) };
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This browser cannot read that picture."));
    image.src = src;
  });

const asData = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("That picture could not be read."));
    reader.readAsDataURL(file);
  });

function isOpaque(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = context.getImageData(0, 0, width, height);
  for (let at = 3; at < data.length; at += 4 * 7) if (data[at] < 250) return false;
  return true;
}

/** Read a picture into what is kept of it: its data, and its width over its height. */
export async function readPicture(file: Blob): Promise<{ href: string; ratio: number }> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    // A drawing may come without a size of its own.
    const [width, height] = [image.naturalWidth || LONGEST_SIDE, image.naturalHeight || LONGEST_SIDE];
    const ratio = width / height;
    if (file.size <= (file.type === "image/gif" ? LIGHT_AND_MOVING : LIGHT)) return { href: await asData(file), ratio };
    const size = fitWithin(width, height, LONGEST_SIDE);
    const canvas = Object.assign(document.createElement("canvas"), size);
    const context = canvas.getContext("2d");
    if (!context) return { href: await asData(file), ratio };
    context.drawImage(image, 0, 0, size.width, size.height);
    // A browser that cannot write webp answers with a png, many times as heavy.
    const webp = canvas.toDataURL("image/webp", 0.84);
    const href = webp.startsWith("data:image/webp") || !isOpaque(context, size.width, size.height) ? webp : canvas.toDataURL("image/jpeg", 0.86);
    return { href, ratio };
  } finally {
    URL.revokeObjectURL(url);
  }
}
