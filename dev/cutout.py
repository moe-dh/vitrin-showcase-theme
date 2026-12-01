import sys
from rembg import remove, new_session
from PIL import Image, ImageDraw
import numpy as np
src, out = sys.argv[1:3]
im = Image.open(src).convert("RGB")
cut = remove(im, session=new_session("isnet-general-use"), post_process_mask=True)
a = np.array(cut)
solid = Image.fromarray(((a[..., 3] > 30) * 255).astype('uint8'))
ff = solid.copy(); ImageDraw.floodfill(ff, (0, 0), 128); ImageDraw.floodfill(ff, (ff.width - 1, 0), 128)
holes = np.array(ff) == 0
rgb = np.array(im)
a[holes, :3] = rgb[holes]; a[holes, 3] = 255
res = Image.fromarray(a, 'RGBA'); res = res.crop(res.getbbox()); res.save(out); print('holes filled', int(holes.sum()), res.size)
