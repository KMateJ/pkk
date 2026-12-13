# Dia-kivagasok az eloadasbol (PKK_oprisk_krizis_20261020.pdf): 11. dia (onertekeles hoterkepe), 31. dia (valsaggorbe)
import pymupdf
doc = pymupdf.open("../../PKK_oprisk_krízis_20261020.pdf")
for pno, (x0, y0, x1, y1), name in [(11, (0.03, 0.20, 0.745, 0.95), "slide11_rcsa.png"),
                                     (31, (0.13, 0.12, 0.84, 0.92), "slide31_valsag.png")]:
    page = doc[pno - 1]
    r = page.rect
    clip = pymupdf.Rect(r.x0 + x0 * r.width, r.y0 + y0 * r.height, r.x0 + x1 * r.width, r.y0 + y1 * r.height)
    page.get_pixmap(dpi=220, clip=clip).save(name)
    print(name, page.rect)
