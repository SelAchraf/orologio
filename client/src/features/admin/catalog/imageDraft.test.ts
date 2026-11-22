import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api';
import type { AdminProduct } from '@/types/admin';
import {
  activeImages,
  applyImageChange,
  applyProductImages,
  countImageSteps,
  draftFromSaved,
  draftSnapshot,
  imageChangeSnapshot,
  imageErrorKey,
  moveImage,
  pendingImagesSnapshot,
  removeImage,
  restoreImage,
  setImageVariant,
  withKnownVariants,
  type DraftImage,
  type ProductImageApi,
} from './imageDraft';

type Img = AdminProduct['images'][number];

const img = (id: string, variantId: string | null = null, sortOrder = 0): Img => ({
  id,
  url: `https://cdn.test/${id}.jpg`,
  altFr: null,
  altAr: null,
  sortOrder,
  variantId,
});

const file = (name: string) =>
  new File(['x'], name, { type: 'image/jpeg', lastModified: 1_700_000_000_000 });

const newTile = (key: string, variantId: string | null = null): DraftImage => ({
  key,
  url: `blob:${key}`,
  file: file(`${key}.jpg`),
  variantId,
});

const keys = (draft: DraftImage[]) => draft.map((i) => `${i.key}${i.removed ? '(x)' : ''}`);

describe('product image draft', () => {
  const saved = [img('a'), img('b', 'v1'), img('c')];

  it('starts from the saved images with nothing pending', () => {
    const draft = draftFromSaved(saved);
    expect(draft.map((i) => [i.key, i.variantId])).toEqual([
      ['a', null],
      ['b', 'v1'],
      ['c', null],
    ]);
    expect(pendingImagesSnapshot(saved, draft)).toBe('');
  });

  it('marks a saved image removed in place and restores it to the same slot', () => {
    const removed = removeImage(draftFromSaved(saved), 'b');
    expect(keys(removed)).toEqual(['a', 'b(x)', 'c']);
    expect(activeImages(removed).map((i) => i.key)).toEqual(['a', 'c']);
    expect(pendingImagesSnapshot(saved, removed)).not.toBe('');
    expect(pendingImagesSnapshot(saved, restoreImage(removed, 'b'))).toBe('');
  });

  it('drops a new file from the draft instead of marking it', () => {
    const draft = [...draftFromSaved(saved), newTile('n1')];
    expect(keys(removeImage(draft, 'n1'))).toEqual(['a', 'b', 'c']);
  });

  it('reorders kept and new images together, leaving removed slots alone', () => {
    let draft = [...draftFromSaved(saved), newTile('n1')];
    draft = removeImage(draft, 'b');
    // Kept: a, c, n1 — move n1 to the front.
    draft = moveImage(draft, 2, 0);
    expect(keys(draft)).toEqual(['n1', 'b(x)', 'a', 'c']);
    expect(moveImage(draft, 0, 5)).toBe(draft);
  });

  it('turns dirty off again when a change is undone', () => {
    const base = draftFromSaved(saved);
    const moved = moveImage(base, 0, 2);
    expect(pendingImagesSnapshot(saved, moved)).not.toBe('');
    expect(pendingImagesSnapshot(saved, moveImage(moved, 2, 0))).toBe('');

    const linked = setImageVariant(base, 'a', 'v2');
    expect(pendingImagesSnapshot(saved, linked)).not.toBe('');
    expect(pendingImagesSnapshot(saved, setImageVariant(linked, 'a', null))).toBe('');
  });

  it('identifies new files by name, size and date in the snapshot', () => {
    const snap = JSON.parse(draftSnapshot([newTile('n1', 'v1')])) as unknown[];
    expect(snap).toEqual([['new', 'n1.jpg', 1, 1_700_000_000_000, 'v1']]);
  });

  it('forgets links to variants that no longer exist', () => {
    const draft = draftFromSaved(saved);
    const next = withKnownVariants(draft, new Set(['v2']));
    expect(next.map((i) => i.variantId)).toEqual([null, null, null]);
    expect(withKnownVariants(draft, new Set(['v1']))).toBe(draft);
  });
});

/** In-memory server with the same rules as the image endpoints. */
function fakeServer(
  initial: Img[],
  failOn?: { step: keyof ProductImageApi; nth?: number },
  prefix = 's',
) {
  let images = [...initial];
  let seq = 0;
  const calls: string[] = [];
  const counts: Record<string, number> = {};
  const product = () => ({ images: [...images] }) as unknown as AdminProduct;
  const maybeFail = (step: keyof ProductImageApi) => {
    counts[step] = (counts[step] ?? 0) + 1;
    if (failOn?.step === step && counts[step] === (failOn.nth ?? 1)) {
      throw new ApiError(503, 'unavailable', 'Image uploads are not configured');
    }
  };
  const api: ProductImageApi = {
    remove: vi.fn(async (_p: string, id: string) => {
      calls.push(`remove ${id}`);
      maybeFail('remove');
      images = images.filter((i) => i.id !== id);
      return product();
    }),
    upload: vi.fn(async (_p: string, f: File, variantId: string | null) => {
      calls.push(`upload ${f.name} ${variantId ?? '-'}`);
      maybeFail('upload');
      if (images.length >= 12) throw new ApiError(409, 'conflict', 'limit');
      images = [...images, img(`${prefix}${++seq}`, variantId, images.length)];
      return product();
    }),
    link: vi.fn(async (_p: string, id: string, variantId: string | null) => {
      calls.push(`link ${id} ${variantId ?? '-'}`);
      maybeFail('link');
      images = images.map((i) => (i.id === id ? { ...i, variantId } : i));
      return product();
    }),
    reorder: vi.fn(async (_p: string, ids: string[]) => {
      calls.push(`reorder ${ids.join(',')}`);
      maybeFail('reorder');
      const sorted = [...images.map((i) => i.id)].sort().join();
      if ([...ids].sort().join() !== sorted) throw new ApiError(400, 'bad', 'every image');
      images = ids.map((id, i) => ({ ...images.find((x) => x.id === id)!, sortOrder: i }));
      return product();
    }),
  };
  return { api, calls, images: () => images };
}

describe('applyProductImages', () => {
  const saved = [img('a'), img('b', 'v1'), img('c')];

  it('deletes, uploads, relinks, then reorders with the uploaded ids', async () => {
    let draft = draftFromSaved(saved);
    draft = removeImage(draft, 'c');
    draft = [...draft, newTile('n1', 'v2')];
    draft = moveImage(draft, 2, 0); // n1, a, b
    draft = setImageVariant(draft, 'b', null);
    const server = fakeServer(saved);
    const onStep = vi.fn();

    expect(countImageSteps(saved, draft)).toBe(4);
    const result = await applyProductImages('p1', saved, draft, server.api, onStep);

    expect(server.calls).toEqual(['remove c', 'upload n1.jpg v2', 'link b -', 'reorder s1,a,b']);
    expect(onStep).toHaveBeenCalledTimes(4);
    expect(result.failure).toBeNull();
    expect(server.images().map((i) => [i.id, i.variantId])).toEqual([
      ['s1', 'v2'],
      ['a', null],
      ['b', null],
    ]);
    expect(pendingImagesSnapshot(result.saved, result.draft)).toBe('');
  });

  it('skips the reorder when uploads already land in the wanted order', async () => {
    const draft = [...draftFromSaved(saved), newTile('n1'), newTile('n2')];
    const server = fakeServer(saved);
    expect(countImageSteps(saved, draft)).toBe(2);
    await applyProductImages('p1', saved, draft, server.api);
    expect(server.calls).toEqual(['upload n1.jpg -', 'upload n2.jpg -']);
  });

  it('frees room before uploading when the gallery is full', async () => {
    const full = Array.from({ length: 12 }, (_, i) => img(`i${i}`));
    let draft = removeImage(draftFromSaved(full), 'i0');
    draft = [...draft, newTile('n1')];
    const result = await applyProductImages('p1', full, draft, fakeServer(full).api);
    expect(result.failure).toBeNull();
  });

  it('keeps what was not applied pending after a failed upload', async () => {
    let draft = removeImage(draftFromSaved(saved), 'a');
    draft = [...draft, newTile('n1'), newTile('n2')];
    draft = moveImage(draft, 3, 0); // n2, b, c, n1
    const server = fakeServer(saved, { step: 'upload', nth: 2 });

    const result = await applyProductImages('p1', saved, draft, server.api);

    // Uploads follow the draft order: n2 (moved first) succeeds, n1 fails.
    expect(server.calls).toEqual(['remove a', 'upload n2.jpg -', 'upload n1.jpg -']);
    expect(result.failure?.step).toBe('upload');
    expect(imageErrorKey(result.failure!.step, result.failure!.error)).toBe('uploadsUnavailable');
    // a is gone, n2 is now the saved image s1, n1 still waits with its file; no reorder was sent.
    expect(keys(result.draft)).toEqual(['s1', 'b', 'c', 'n1']);
    expect(result.draft[0]!.file).toBeUndefined();
    expect(result.draft[3]!.file).toBeDefined();
    expect(result.saved.map((i) => i.id)).toEqual(['b', 'c', 's1']);
    expect(pendingImagesSnapshot(result.saved, result.draft)).not.toBe('');

    // Retrying Save sends only the rest.
    const retry = fakeServer(result.saved, undefined, 'r');
    const second = await applyProductImages('p1', result.saved, result.draft, retry.api);
    expect(retry.calls).toEqual(['upload n1.jpg -', 'reorder s1,b,c,r1']);
    expect(second.failure).toBeNull();
  });

  it('stops before anything else when the first delete fails', async () => {
    const draft = [...removeImage(draftFromSaved(saved), 'a'), newTile('n1')];
    const server = fakeServer(saved, { step: 'remove' });
    const result = await applyProductImages('p1', saved, draft, server.api);
    expect(server.calls).toEqual(['remove a']);
    expect(result.draft).toBe(draft);
    expect(result.saved).toBe(saved);
  });
});

describe('single image change', () => {
  it('snapshots nothing when unchanged', () => {
    expect(imageChangeSnapshot(null)).toBe('');
    expect(imageChangeSnapshot({ remove: true })).toBe('["remove"]');
    expect(imageChangeSnapshot({ file: file('logo.png') })).toBe(
      '["new","logo.png",1,1700000000000]',
    );
  });

  it('uploads a replacement or removes the image, and reports a failure', async () => {
    const api = { upload: vi.fn(async () => ({})), remove: vi.fn(async () => ({})) };
    expect(await applyImageChange(null, api)).toBeNull();
    expect(await applyImageChange({ file: file('x.png') }, api)).toBeNull();
    expect(api.upload).toHaveBeenCalledTimes(1);
    expect(await applyImageChange({ remove: true }, api)).toBeNull();
    expect(api.remove).toHaveBeenCalledTimes(1);

    const error = new ApiError(422, 'bad', 'content');
    api.upload.mockRejectedValueOnce(error);
    expect(await applyImageChange({ file: file('x.png') }, api)).toEqual({
      step: 'upload',
      error,
    });
    expect(imageErrorKey('upload', error)).toBe('imageInvalid');
    expect(imageErrorKey('remove', new Error('network'))).toBeNull();
  });
});
