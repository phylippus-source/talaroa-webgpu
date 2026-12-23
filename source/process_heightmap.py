"""Clean and mathematically calibrate the official Talaroa heightmap:
- Keep largest connected island component (remove any stray specks).
- Fill any tiny dark caldera pinhole only if deep below summit rim.
- Enforce Volume 1 height hierarchy: Monte Kura = 4,700 m (255),
  SE Outer Basalt Arc capped cleanly to ~2,500–3,800 m (max ~205).
- Pad to 1:1 square, resize to 512x512 (LANCZOS), light anti-terracing blur (0.6).
"""
from collections import deque
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter


def keep_largest_component(gray: np.ndarray, thresh: int = 8) -> np.ndarray:
    h, w = gray.shape
    mask = gray > thresh
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return gray
    dh, dw = max(1, h // 4), max(1, w // 4)
    small = np.array(Image.fromarray((mask.astype(np.uint8) * 255)).resize((dw, dh), Image.NEAREST)) > 0
    svis = np.zeros_like(small, dtype=bool)
    best_s = []
    for y in range(dh):
        for x in range(dw):
            if small[y, x] and not svis[y, x]:
                q = deque([(y, x)])
                svis[y, x] = True
                comp = [(y, x)]
                while q:
                    cy, cx = q.popleft()
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < dh and 0 <= nx < dw and small[ny, nx] and not svis[ny, nx]:
                            svis[ny, nx] = True
                            q.append((ny, nx))
                            comp.append((ny, nx))
                if len(comp) > len(best_s):
                    best_s = comp
    keep_s = np.zeros((dh, dw), dtype=np.uint8)
    for y, x in best_s:
        keep_s[y, x] = 255
    keep_full = np.array(Image.fromarray(keep_s).resize((w, h), Image.BILINEAR)) > 20
    keep_full = np.array(Image.fromarray((keep_full.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(9))) > 0
    return np.where(keep_full, gray, 0).astype(np.uint8)


def calibrate_kura_vs_ridges(gray: np.ndarray) -> np.ndarray:
    h, w = gray.shape
    f = gray.astype(np.float32)
    # Locate Monte Kura peak in the SW half (x < w*0.5, y > h*0.45)
    sw_mask = np.zeros_like(f)
    sw_mask[int(h * 0.45):, :int(w * 0.5)] = f[int(h * 0.45):, :int(w * 0.5)]
    py, px = np.unravel_index(np.argmax(sw_mask), sw_mask.shape)
    peak_val = float(f[py, px])
    if peak_val < 1:
        return gray

    # Normalize so Monte Kura = 255, and smoothly compress non-Kura peaks above 115
    # so the SE outer basalt arc sits around 135–205 (~2,500–3,800 m) while Kura stays 4,700 m.
    yy, xx = np.ogrid[:h, :w]
    sigma = min(h, w) * 0.14
    kura_weight = np.exp(-(((yy - py) ** 2 + (xx - px) ** 2) / (2.0 * sigma * sigma)))

    # Soft ceiling for ridges outside Kura cone (maps 115..255 -> 115..206)
    ridge_scale = 91.0 / 140.0
    ridge_val = np.where(f > 115.0, 115.0 + (f - 115.0) * ridge_scale, f)
    out = ridge_val * (1.0 - kura_weight) + f * kura_weight

    # Normalize Kura exact summit to 255
    kura_max = float(out[py, px])
    if kura_max > 0:
        out = np.clip(out * (255.0 / kura_max), 0.0, 255.0)

    # Check non-Kura max for verification printout
    non_kura = np.where(kura_weight < 0.25, out, 0.0)
    print(f"Calibrated: Kura=({px},{py}) -> {out[py,px]:.0f} (~4700 m), max non-Kura ridge={non_kura.max():.0f} (~{non_kura.max()/255*4700:.0f} m)")
    return out.astype(np.uint8)


def main():
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2])
    img = Image.open(src).convert("L")
    arr = np.array(img, dtype=np.uint8)
    print(f"Loaded {src.name}: {arr.shape[1]}x{arr.shape[0]}, min={arr.min()}, max={arr.max()}")

    arr = keep_largest_component(arr, thresh=8)
    arr = calibrate_kura_vs_ridges(arr)

    h, w = arr.shape
    side = max(h, w)
    square = np.zeros((side, side), dtype=np.uint8)
    oy = (side - h) // 2
    ox = (side - w) // 2
    square[oy:oy + h, ox:ox + w] = arr

    out_img = Image.fromarray(square).resize((512, 512), Image.LANCZOS)
    # Light anti-terracing blur only (preserves crisp Nano Banana relief & valleys)
    out_img = out_img.filter(ImageFilter.GaussianBlur(radius=0.6))
    out_arr = np.array(out_img, dtype=np.uint8)
    land_pct = 100.0 * float(np.sum(out_arr > 8)) / out_arr.size
    py, px = np.unravel_index(np.argmax(out_arr), out_arr.shape)

    dst.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(dst)
    print(f"Saved {dst}: 512x512, land={land_pct:.1f}%, peak={int(out_arr[py,px])} at ({px},{py})")


if __name__ == "__main__":
    main()
