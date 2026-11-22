import { ApiError } from '@/services/api';
import type { AdminProduct } from '@/types/admin';

/**
 * Image changes kept in the browser until the page's Save button is pressed (D-035). The image
 * fields only edit these drafts; the pages apply them after saving the form fields.
 */

type SavedImage = AdminProduct['images'][number];

/** One tile of the product gallery draft: a saved image or a file picked on this page. */
export interface DraftImage {
  /** Saved images: the image id. New files: a random key. */
  key: string;
  /** Saved URL, or an object URL for a new file (revoked when the file leaves the draft). */
  url: string;
  /** Present only for a file that is not uploaded yet. */
  file?: File;
  /** The variant the image shows, null when shared by every variant (D-029). */
  variantId: string | null;
  /** A saved image marked for deletion; it stays in place, dimmed, until Save or restore. */
  removed?: boolean;
}

export function draftFromSaved(images: SavedImage[]): DraftImage[] {
  return images.map((i) => ({ key: i.id, url: i.url, variantId: i.variantId ?? null }));
}

export function newDraftImage(file: File): DraftImage {
  return { key: crypto.randomUUID(), url: URL.createObjectURL(file), file, variantId: null };
}

/** Images that will exist after Save, in their final order. */
export function activeImages(draft: DraftImage[]) {
  return draft.filter((i) => !i.removed);
}

function fileId(file: File) {
  return [file.name, file.size, file.lastModified];
}

/**
 * Stable text for what Save would produce: the kept images in order, each with its variant, and
 * new files by name, size and date. Equal snapshots mean there is nothing to save.
 */
export function draftSnapshot(draft: DraftImage[]) {
  return JSON.stringify(
    activeImages(draft).map((i) =>
      i.file ? ['new', ...fileId(i.file), i.variantId] : [i.key, i.variantId],
    ),
  );
}

/** '' when the draft matches the saved images, otherwise the draft snapshot (for `useFormDirty`). */
export function pendingImagesSnapshot(saved: SavedImage[], draft: DraftImage[]) {
  const next = draftSnapshot(draft);
  return next === draftSnapshot(draftFromSaved(saved)) ? '' : next;
}

/** Drops variant links to variants that no longer exist (a deleted variant shares its images). */
export function withKnownVariants(draft: DraftImage[], variantIds: Set<string>) {
  return draft.some((i) => i.variantId && !variantIds.has(i.variantId))
    ? draft.map((i) =>
        i.variantId && !variantIds.has(i.variantId) ? { ...i, variantId: null } : i,
      )
    : draft;
}

/**
 * Moves the kept image at position `from` to `to` (positions among kept images). Removed images
 * keep their slots, so restoring one puts it back where it was.
 */
export function moveImage(draft: DraftImage[], from: number, to: number) {
  const active = activeImages(draft);
  if (from === to || from < 0 || to < 0 || from >= active.length || to >= active.length) {
    return draft;
  }
  const [item] = active.splice(from, 1);
  active.splice(to, 0, item!);
  let next = 0;
  return draft.map((i) => (i.removed ? i : active[next++]!));
}

/** A new file leaves the draft (the caller revokes its URL); a saved image is marked removed. */
export function removeImage(draft: DraftImage[], key: string) {
  const image = draft.find((i) => i.key === key);
  if (!image) return draft;
  return image.file
    ? draft.filter((i) => i.key !== key)
    : draft.map((i) => (i.key === key ? { ...i, removed: true } : i));
}

export function restoreImage(draft: DraftImage[], key: string) {
  return draft.map((i) => (i.key === key ? { ...i, removed: false } : i));
}

export function setImageVariant(draft: DraftImage[], key: string, variantId: string | null) {
  return draft.map((i) => (i.key === key ? { ...i, variantId } : i));
}

/** Revokes the object URLs of new files that are in `prev` but not in `next`. */
export function revokeDropped(prev: DraftImage[], next: DraftImage[]) {
  const kept = new Set(next.map((i) => i.url));
  for (const i of prev) if (i.file && !kept.has(i.url)) URL.revokeObjectURL(i.url);
}

export interface ProductImageApi {
  remove: (productId: string, imageId: string) => Promise<AdminProduct>;
  upload: (productId: string, file: File, variantId: string | null) => Promise<AdminProduct>;
  link: (productId: string, imageId: string, variantId: string | null) => Promise<AdminProduct>;
  reorder: (productId: string, imageIds: string[]) => Promise<AdminProduct>;
}

export type ImageStep = 'remove' | 'upload' | 'link' | 'reorder';

export interface ApplyResult {
  /** Images on the server after the steps that succeeded. */
  saved: SavedImage[];
  /**
   * What is still pending: uploaded files have become saved images (their real id and URL),
   * deleted images are gone, and anything after a failure is kept as it was.
   */
  draft: DraftImage[];
  /** Set when a step failed; later steps were not tried. */
  failure: { step: ImageStep; error: unknown } | null;
}

/** Number of requests `applyProductImages` will send, for a progress label. */
export function countImageSteps(saved: SavedImage[], draft: DraftImage[]) {
  const savedById = new Map(saved.map((i) => [i.id, i]));
  const active = activeImages(draft);
  const removes = saved.filter((s) => !active.some((i) => i.key === s.id)).length;
  const uploads = active.filter((i) => i.file).length;
  const links = active.filter(
    (i) => !i.file && (savedById.get(i.key)?.variantId ?? null) !== i.variantId,
  ).length;
  // Uploads are added at the end, after the kept images in their saved order.
  const afterUploads = [
    ...saved.filter((s) => active.some((i) => i.key === s.id)).map((s) => s.id),
    ...active.filter((i) => i.file).map((i) => i.key),
  ];
  const reorder = active.map((i) => i.key).join() === afterUploads.join() ? 0 : 1;
  return removes + uploads + links + reorder;
}

/**
 * Sends the gallery draft to the server in a safe order: delete removed images (frees room under
 * the image limit), upload new files with their variant, update changed variant links, then set
 * the final order when it differs from the server's. Stops at the first failure.
 */
export async function applyProductImages(
  productId: string,
  saved: SavedImage[],
  draft: DraftImage[],
  api: ProductImageApi,
  onStep?: () => void,
): Promise<ApplyResult> {
  let current = saved;
  let pending = draft;
  const replace = (key: string, image: DraftImage) => {
    pending = pending.map((i) => (i.key === key ? image : i));
  };
  const fail = (step: ImageStep, error: unknown): ApplyResult => ({
    saved: current,
    draft: pending,
    failure: { step, error },
  });

  const active = activeImages(draft);
  const keep = new Set(active.map((i) => i.key));
  for (const image of saved.filter((s) => !keep.has(s.id))) {
    try {
      current = (await api.remove(productId, image.id)).images;
    } catch (error) {
      return fail('remove', error);
    }
    pending = pending.filter((i) => i.key !== image.id);
    onStep?.();
  }

  for (const image of active.filter((i) => i.file)) {
    const before = new Set(current.map((i) => i.id));
    try {
      current = (await api.upload(productId, image.file!, image.variantId)).images;
    } catch (error) {
      return fail('upload', error);
    }
    const added = current.find((i) => !before.has(i.id));
    if (added) replace(image.key, { key: added.id, url: added.url, variantId: image.variantId });
    onStep?.();
  }

  for (const image of activeImages(pending)) {
    const server = current.find((i) => i.id === image.key);
    if (!server || (server.variantId ?? null) === image.variantId) continue;
    try {
      current = (await api.link(productId, image.key, image.variantId)).images;
    } catch (error) {
      return fail('link', error);
    }
    onStep?.();
  }

  const ids = activeImages(pending).map((i) => i.key);
  if (ids.length && ids.join() !== current.map((i) => i.id).join()) {
    try {
      current = (await api.reorder(productId, ids)).images;
    } catch (error) {
      return fail('reorder', error);
    }
    onStep?.();
  }

  return { saved: current, draft: draftFromSaved(current), failure: null };
}

/** A pending change to a single image (category picture, brand logo); null = unchanged. */
export type ImageChange = { file: File } | { remove: true } | null;

/** '' when nothing is pending, otherwise a stable text for `useFormDirty`. */
export function imageChangeSnapshot(change: ImageChange) {
  if (!change) return '';
  return JSON.stringify('file' in change ? ['new', ...fileId(change.file)] : ['remove']);
}

/** Uploads the replacement or removes the image. Returns the error, or null on success. */
export async function applyImageChange(
  change: ImageChange,
  api: { upload: (file: File) => Promise<unknown>; remove: () => Promise<unknown> },
): Promise<{ step: 'upload' | 'remove'; error: unknown } | null> {
  if (!change) return null;
  const step = 'file' in change ? 'upload' : 'remove';
  try {
    await ('file' in change ? api.upload(change.file) : api.remove());
    return null;
  } catch (error) {
    return { step, error };
  }
}

/** Dictionary key of the message for a failed image step (the existing admin messages). */
export function imageErrorKey(step: ImageStep, error: unknown) {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 503) return 'uploadsUnavailable' as const;
  if (status === 409) return 'imageLimit' as const;
  if (step === 'upload' && status >= 400 && status < 500) return 'imageInvalid' as const;
  return null;
}
