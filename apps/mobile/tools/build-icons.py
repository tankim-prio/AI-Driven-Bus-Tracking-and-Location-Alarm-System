"""Subsets Material Icons Round (Apache-2.0) to the glyphs the app uses."""
from fontTools.ttLib import TTFont
from fontTools import subset
import json
names="home map receipt_long chat person notifications menu arrow_back arrow_forward chevron_right directions_bus warning check_circle schedule alarm qr_code_scanner sos play_arrow pause skip_next gps_off gps_fixed translate dark_mode light_mode send swap_horiz restart_alt settings grid_view groups call close bar_chart verified format_size touch_app logout traffic my_location lock mail visibility visibility_off add dns badge login route".split()
f=TTFont('node_modules/material-icons/iconfont/material-icons-round.woff')
inv={}
for cp,g in f.getBestCmap().items(): inv.setdefault(g,cp)
lig={}
for lk in f['GSUB'].table.LookupList.Lookup:
    for st in lk.SubTable:
        st=getattr(st,'ExtSubTable',st)
        for first,ls in getattr(st,'ligatures',{}).items():
            for l in ls:
                try: lig[''.join(chr(inv[g]) for g in [first]+l.Component)]=l.LigGlyph
                except KeyError: pass
m={}
for n in names:
    g=lig.get(n)
    if g and g in inv: m[n]=inv[g]
    else: print('missing',n)
o=subset.Options(); o.layout_features=[]; o.flavor=None
s=subset.Subsetter(o); s.populate(unicodes=list(m.values())); s.subset(f)
f.flavor=None; f.save('android/app/src/main/assets/fonts/BtlasIcons.ttf')
json.dump(m,open('src/ui/icons.json','w'),indent=0); print(len(m),'icons')
