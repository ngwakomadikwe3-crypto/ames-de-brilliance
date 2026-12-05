# SPDX-License-Identifier: GPL-3.0-or-later
"""Batch orders: one template across many sizes / metals / stones, or a CSV of client orders.

    # every size of one design
    blender -b --python order_batch.py -- specs/solitaire.json out/ --sizes H,J,L,N,P,R,T,V
    # a CSV of orders (columns: order, size, metal, stone_size, stone_cut, stone, prongs, melee; blanks keep the spec)
    blender -b --python order_batch.py -- specs/solitaire.json out/ --orders orders.csv
    (or: python3 order_batch.py ...  with the bpy module)

Writes each order's STL / GLB / sheet / .blend into out/, plus out/summary.csv. Exit code 2 if any order failed."""

import copy
import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import ames_order  # noqa: E402


def parse():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if len(a) < 2:
        sys.exit(__doc__)
    opts = {'spec': a[0], 'out': a[1], 'sizes': None, 'orders': None, 'metals': None, 'preview': True}
    i = 2
    while i < len(a):
        k = a[i]
        if k == '--sizes':
            opts['sizes'] = [s.strip() for s in a[i + 1].split(',')]; i += 2
        elif k == '--metals':
            opts['metals'] = [s.strip() for s in a[i + 1].split(',')]; i += 2
        elif k == '--orders':
            opts['orders'] = a[i + 1]; i += 2
        elif k == '--no-preview':
            opts['preview'] = False; i += 1
        else:
            sys.exit(f'unknown option {k}\n' + __doc__)
    return opts


def jobs(base, o):
    name = os.path.splitext(os.path.basename(o['spec']))[0]
    if o['orders']:
        with open(o['orders'], newline='') as f:
            for row in csv.DictReader(f):
                s = copy.deepcopy(base)
                if row.get('size'): s['size'] = row['size']
                if row.get('metal'): s['metal'] = row['metal']
                st = s.setdefault('stone', {})
                if row.get('stone_size'): st['size'] = float(row['stone_size'])
                if row.get('stone_cut'): st['cut'] = row['stone_cut'].upper()
                if row.get('stone'): st['stone'] = row['stone'].upper()
                if row.get('prongs'): s.setdefault('prongs', {})['count'] = int(row['prongs'])
                if row.get('melee'):
                    for k in ('halo', 'pave'):
                        s.setdefault(k, {})['melee'] = float(row['melee'])
                yield row.get('order') or f"{name}-{s.get('size', '')}", s
        return
    for size in o['sizes'] or [base.get('size', 'N')]:
        for metal in o['metals'] or [base.get('metal', 'Yellow Gold 18K')]:
            s = copy.deepcopy(base); s['size'] = size; s['metal'] = metal
            tag = f"{name}-{size.replace(' 1/2', 'half').replace(' ', '')}"
            if o['metals']:
                tag += '-' + metal.lower().replace(' ', '-')
            yield tag, s


def main():
    o = parse()
    with open(o['spec']) as f:
        base = json.load(f)
    os.makedirs(o['out'], exist_ok=True)
    rows, failed = [], 0
    for tag, spec in jobs(base, o):
        bpy.ops.wm.read_homefile(use_empty=True)   # empty scene, keeps add-ons (JewelCraft) enabled
        b, res, files, text = ames_order.build_order(spec, o['out'], tag, preview=o['preview'])
        failed += 0 if res['pass'] else 1
        rows.append({'order': tag, 'size': spec.get('size'), 'inner_d_mm': round(b.inner_d, 2) if b.inner_d else '',
                     'metal': spec['metal'], 'weight_g': res['weight_chosen_g'], 'volume_mm3': res['volume_mm3'],
                     'stones': res['stones'], 'carats': res['carats'], 'min_wall_mm': res['min_wall_mm'],
                     'prong_d_mm': round(getattr(b, 'prong_d', 0) or 0, 2) or '',
                     'ready': 'yes' if res['pass'] else 'NO: ' + '; '.join(res['errors'])})
        print(f"{tag}: {'ready' if res['pass'] else 'FIX'}  {res['weight_chosen_g']} g  min wall {res['min_wall_mm']} mm")
    with open(os.path.join(o['out'], 'summary.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    print(f"{len(rows) - failed}/{len(rows)} ready. summary.csv written.")
    sys.exit(2 if failed else 0)


if __name__ == '__main__':
    main()
