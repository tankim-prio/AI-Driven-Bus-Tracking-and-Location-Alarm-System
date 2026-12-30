"""Draws the launcher icon from the bundled bus glyph."""
from PIL import Image, ImageDraw, ImageFont
import json
cp = json.load(open('src/ui/icons.json'))['directions_bus']
for d, n in dict(mdpi=48, hdpi=72, xhdpi=96, xxhdpi=144, xxxhdpi=192).items():
    for name, r in (('ic_launcher', .22), ('ic_launcher_round', .5)):
        k = 4 * n; im = Image.new('RGBA', (k, k)); g = ImageDraw.Draw(im)
        g.rounded_rectangle((0, 0, k - 1, k - 1), int(k * r), fill='#194FC0')
        g.text((k / 2, k / 2), chr(cp), font=ImageFont.truetype('android/app/src/main/assets/fonts/BtlasIcons.ttf', int(k * .62)), fill='white', anchor='mm')
        im.resize((n, n), Image.LANCZOS).save(f'android/app/src/main/res/mipmap-{d}/{name}.png')
