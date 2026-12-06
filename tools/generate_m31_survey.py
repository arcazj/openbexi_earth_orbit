"""Rebuild the bundled M31 WCS cutouts. Requires Pillow, NumPy and Astropy."""

import io
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import numpy as np
from astropy.io import fits
from PIL import Image


OUT = Path(__file__).resolve().parents[1] / "textures" / "m31"
CENTRE = (10.685, 41.269)
DISK = (11.0447921, 41.534378)
DSS = "CDS/P/DSS2/color"
PHAT = "CDS/P/HST/PHAT/"


def cutout(survey, centre, size, scale, fmt):
    ra, dec = centre
    wcs = dict(NAXIS=2, NAXIS1=size, NAXIS2=size, CTYPE1="RA---TAN", CTYPE2="DEC--TAN",
               RADESYS="ICRS", CRVAL1=ra, CRVAL2=dec, CRPIX1=(size+1)/2, CRPIX2=(size+1)/2,
               CDELT1=-scale/3600, CDELT2=scale/3600)
    query = urlencode(dict(hips=survey, format=fmt, wcs=json.dumps(wcs, separators=(",", ":"))))
    with urlopen("https://alasky.cds.unistra.fr/hips-image-services/hips2fits?" + query, timeout=90) as response:
        return response.read()


def nucleus(red, blue):
    bands = []
    for raw in (red, blue):
        values = fits.getdata(io.BytesIO(raw)).astype(float)
        low, high = np.nanpercentile(values, [.5, 99.95])
        bands.append(np.arcsinh(3*np.clip((values-low)/(high-low), 0, 1))/np.arcsinh(3))
    r, b = bands
    valid = np.isfinite(r) & np.isfinite(b)
    rgba = np.stack([r, (r+b)/2, b, valid], axis=-1)
    # FITS starts at the bottom of the image, conventional rasters at the top.
    return Image.fromarray(np.rint(np.nan_to_num(rgba[::-1])*255).astype("uint8"))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, scale in [("overview", 2048, 12.8832), ("inner", 1536, 3.2)]:
        (OUT / f"dss2-{name}.jpg").write_bytes(cutout(DSS, CENTRE, size, scale, "jpg"))
    for name, size, scale in [("context", 1024, .45), ("stars", 1536, .05)]:
        image = Image.open(io.BytesIO(cutout(PHAT+"color", DISK, size, scale, "png")))
        image.save(OUT / f"phat-disk-{name}.webp", quality=95)
    core = nucleus(*(cutout(PHAT+band, CENTRE, 1536, .05, "fits") for band in ["F814W", "F475W"]))
    core.save(OUT / "phat-nucleus.webp", quality=95)


if __name__ == "__main__":
    main()
