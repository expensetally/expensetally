export interface GaugeVals {
  w1: string; w2: string; w3: string
  lx1: string; ly1: string; lx2: string; ly2: string
  prx: string; pry: string; ptx: string; pty: string
}

export function computeGaugeVals(opts: { gap?: number; cx?: number; cy?: number; r?: number; fractions?: [number, number, number] } = {}): GaugeVals {
  const gap = opts.gap ?? 2
  const cx = opts.cx ?? 130
  const cy = opts.cy ?? 140
  const R = opts.r ?? 118
  const [f1, f2, f3] = opts.fractions ?? [0.45, 0.25, 0.3]
  const pt = (deg: number): [string, string] => {
    const r = (deg * Math.PI) / 180
    return [(cx + R * Math.cos(r)).toFixed(1), (cy - R * Math.sin(r)).toFixed(1)]
  }
  const avail = 180 - 2 * gap
  const s1 = 180, e1 = s1 - f1 * avail
  const s2 = e1 - gap, e2 = s2 - f2 * avail
  const s3 = e2 - gap, e3 = s3 - f3 * avail
  const wedge = (a: number, b: number): string => {
    const [x1, y1] = pt(a); const [x2, y2] = pt(b)
    return `M${cx},${cy} L${x1},${y1} A${R} ${R} 0 0 1 ${x2},${y2} Z`
  }
  const at = (deg: number, r: number): [number, number] => {
    const rad = (deg * Math.PI) / 180
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)]
  }
  const [l1x, l1y] = at((s1 + e1) / 2, 68)
  const [l2x, l2y] = at((s2 + e2) / 2, 66)
  const [pcx, pcy] = at((s3 + e3) / 2, 70)
  return {
    w1: wedge(s1, e1), w2: wedge(s2, e2), w3: wedge(s3, e3),
    lx1: l1x.toFixed(1), ly1: (l1y + 6).toFixed(1),
    lx2: l2x.toFixed(1), ly2: (l2y + 6).toFixed(1),
    prx: (pcx - 23).toFixed(1), pry: (pcy - 13).toFixed(1),
    ptx: pcx.toFixed(1), pty: (pcy + 5).toFixed(1),
  }
}
