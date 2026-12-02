// Image helper for extracting interim art from design/approved-day-night.png.
// Usage: swift scripts/refimg.swift <command> ...   (see `usage` below)
// Interim assets only: see src/assets/reference/README.md for provenance.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

struct Img { var w: Int; var h: Int; var px: [UInt8] } // RGBA straight alpha

func load(_ path: String) -> Img {
    let url = URL(fileURLWithPath: path) as CFURL
    guard let src = CGImageSourceCreateWithURL(url, nil), let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("cannot load \(path)") }
    let w = cg.width, h = cg.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let cs = CGColorSpace(name: CGColorSpace.sRGB)!
    px.withUnsafeMutableBytes { p in
        let ctx = CGContext(data: p.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
    return Img(w: w, h: h, px: px)
}
func save(_ im: Img, _ path: String) {
    let cs = CGColorSpace(name: CGColorSpace.sRGB)!
    let data = Data(im.px) as CFData
    let prov = CGDataProvider(data: data)!
    let cg = CGImage(width: im.w, height: im.h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: im.w * 4, space: cs,
                     bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue), provider: prov, decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
    let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, cg, nil); CGImageDestinationFinalize(dest)
}
func crop(_ im: Img, _ x: Int, _ y: Int, _ w: Int, _ h: Int) -> Img {
    var out = Img(w: w, h: h, px: [UInt8](repeating: 0, count: w * h * 4))
    for j in 0..<h { for i in 0..<w {
        let sx = min(max(x + i, 0), im.w - 1), sy = min(max(y + j, 0), im.h - 1)
        let s = (sy * im.w + sx) * 4, d = (j * w + i) * 4
        for k in 0..<4 { out.px[d + k] = im.px[s + k] }
    } }
    return out
}
func scale(_ im: Img, _ f: Double) -> Img {
    if f == 1 { return im }
    let nw = Int(Double(im.w) * f), nh = Int(Double(im.h) * f)
    let cs = CGColorSpace(name: CGColorSpace.sRGB)!
    var src = im.px
    let sctx = src.withUnsafeMutableBytes { p in CGContext(data: p.baseAddress, width: im.w, height: im.h, bitsPerComponent: 8, bytesPerRow: im.w * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)! }
    let cg = sctx.makeImage()!
    var out = [UInt8](repeating: 0, count: nw * nh * 4)
    out.withUnsafeMutableBytes { p in
        let ctx = CGContext(data: p.baseAddress, width: nw, height: nh, bitsPerComponent: 8, bytesPerRow: nw * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        ctx.interpolationQuality = .high
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: nw, height: nh))
    }
    return Img(w: nw, h: nh, px: out)
}
func lum(_ r: UInt8, _ g: UInt8, _ b: UInt8) -> Double { 0.2126 * Double(r) + 0.7152 * Double(g) + 0.0722 * Double(b) }
func hex(_ r: Int, _ g: Int, _ b: Int) -> String { String(format: "#%02X%02X%02X", r, g, b) }
func avg(_ im: Img, _ x: Int, _ y: Int, _ rad: Int) -> (Int, Int, Int) {
    var r = 0, g = 0, b = 0, n = 0
    for j in (y - rad)...(y + rad) { for i in (x - rad)...(x + rad) where i >= 0 && j >= 0 && i < im.w && j < im.h {
        let s = (j * im.w + i) * 4; r += Int(im.px[s]); g += Int(im.px[s + 1]); b += Int(im.px[s + 2]); n += 1 } }
    return (r / n, g / n, b / n)
}
func dist(_ a: (Int, Int, Int), _ r: UInt8, _ g: UInt8, _ b: UInt8) -> Double {
    let dr = Double(a.0) - Double(r), dg = Double(a.1) - Double(g), db = Double(a.2) - Double(b)
    return (dr * dr + dg * dg + db * db).squareRoot()
}
/// Remove the background by flood fill from the border. `extra` lists more colours that count as
/// background (for example a card border line). `erode` shrinks the object by n pixels, then the
/// edge is feathered, and small stray islands are removed.
func cutout(_ im: Img, tol: Double, extra: [((Int, Int, Int), Double)] = [], erode: Int = 0, feather: Int = 1,
            minRatio: Double = 0.2, keepSaturated: Bool = false) -> Img {
    var borderColors: [(Int, Int, Int)] = []
    for i in 0..<im.w { borderColors.append(avg(im, i, 0, 0)); borderColors.append(avg(im, i, im.h - 1, 0)) }
    for j in 0..<im.h { borderColors.append(avg(im, 0, j, 0)); borderColors.append(avg(im, im.w - 1, j, 0)) }
    let bgc = (borderColors.map { $0.0 }.sorted()[borderColors.count / 2], borderColors.map { $0.1 }.sorted()[borderColors.count / 2], borderColors.map { $0.2 }.sorted()[borderColors.count / 2])
    var isBg = [Bool](repeating: false, count: im.w * im.h)
    var queue: [Int] = []
    func matches(_ s: Int) -> Bool {
        if dist(bgc, im.px[s], im.px[s + 1], im.px[s + 2]) <= tol { return true }
        for (c, t) in extra where dist(c, im.px[s], im.px[s + 1], im.px[s + 2]) <= t { return true }
        return false
    }
    func tryAdd(_ i: Int, _ j: Int) {
        guard i >= 0, j >= 0, i < im.w, j < im.h else { return }
        let idx = j * im.w + i
        if isBg[idx] { return }
        if matches(idx * 4) { isBg[idx] = true; queue.append(idx) }
    }
    for i in 0..<im.w { tryAdd(i, 0); tryAdd(i, im.h - 1) }
    for j in 0..<im.h { tryAdd(0, j); tryAdd(im.w - 1, j) }
    var head = 0
    while head < queue.count {
        let idx = queue[head]; head += 1
        let i = idx % im.w, j = idx / im.w
        tryAdd(i + 1, j); tryAdd(i - 1, j); tryAdd(i, j + 1); tryAdd(i, j - 1)
    }
    for _ in 0..<erode {
        var nb = isBg
        for j in 0..<im.h { for i in 0..<im.w where !isBg[j * im.w + i] {
            for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let x = i + di, y = j + dj
                if x >= 0, y >= 0, x < im.w, y < im.h, isBg[y * im.w + x] { nb[j * im.w + i] = true } }
        } }
        isBg = nb
    }
    var label = [Int](repeating: -1, count: im.w * im.h)
    var comps: [(area: Int, sat: Double, members: [Int])] = []
    for start in 0..<(im.w * im.h) where !isBg[start] && label[start] < 0 {
        var stack = [start]; label[start] = comps.count
        var members: [Int] = [], satSum = 0.0
        while let cur = stack.popLast() {
            members.append(cur)
            let s4 = cur * 4, mx = Double(max(im.px[s4], im.px[s4 + 1], im.px[s4 + 2])), mn = Double(min(im.px[s4], im.px[s4 + 1], im.px[s4 + 2]))
            satSum += mx > 0 ? (mx - mn) / mx : 0
            let i = cur % im.w, j = cur / im.w
            for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let x = i + di, y = j + dj
                if x >= 0, y >= 0, x < im.w, y < im.h { let n = y * im.w + x; if !isBg[n], label[n] < 0 { label[n] = comps.count; stack.append(n) } } }
        }
        comps.append((members.count, satSum / Double(members.count), members))
    }
    let largest = comps.map { $0.area }.max() ?? 0
    for c in comps {
        let cy = Double(c.members.reduce(0) { $0 + $1 / im.w }) / Double(c.members.count)
        // small saturated bits (the orange sparks) are kept only in the upper part of the crop
        let keep = Double(c.area) >= minRatio * Double(largest) || (keepSaturated && c.sat > 0.55 && c.area >= 12 && cy < 0.6 * Double(im.h))
        if !keep { for m in c.members { isBg[m] = true } }
    }
    var alpha = isBg.map { $0 ? 0.0 : 255.0 }
    for _ in 0..<feather {
        var nxt = alpha
        for j in 0..<im.h { for i in 0..<im.w {
            var sum = 0.0, n = 0.0
            for dj in -1...1 { for di in -1...1 { let x = i + di, y = j + dj; if x >= 0, y >= 0, x < im.w, y < im.h { sum += alpha[y * im.w + x]; n += 1 } } }
            nxt[j * im.w + i] = sum / n
        } }
        alpha = nxt
    }
    var out = im
    for k in 0..<(im.w * im.h) { out.px[k * 4 + 3] = UInt8(max(0, min(255, alpha[k]))) }
    return out
}
/// Normal ghost cut from a busy scene (the ghost sits on the fridge). The background is not one
/// colour, so a border flood fill does not work. Instead the ghost body is picked by colour
/// (light and not warm: fridge, wall and towel are warm), the largest piece is kept, small gaps are
/// closed, holes (eyes, cheeks, pocket, rosemary) are filled, the thin outline is included by a
/// small dilation, and the edge is feathered.
func ghostCut(_ im: Img, minLum: Double, close: Int, grow: Int, feather: Int) -> Img {
    let w = im.w, h = im.h, n = w * h
    var m = [Bool](repeating: false, count: n)
    for k in 0..<n {
        let r = Double(im.px[k * 4]), b = Double(im.px[k * 4 + 2])
        let l = lum(im.px[k * 4], im.px[k * 4 + 1], im.px[k * 4 + 2])
        let mx = max(r, Double(im.px[k * 4 + 1]), b), sat = mx > 0 ? (mx - min(r, Double(im.px[k * 4 + 1]), b)) / mx : 0
        // body: ivory (light, low saturation) or the cool blue-white lobes; the fridge, wall and towel are warmer or darker
        m[k] = (l >= minLum && b >= r - 6) || (l >= minLum + 25 && sat < 0.30) || (l >= minLum - 10 && sat < 0.10)
    }
    func dilate(_ a: [Bool], _ rad: Int) -> [Bool] {
        var o = a
        for _ in 0..<rad { var nx = o
            for j in 0..<h { for i in 0..<w where !o[j * w + i] {
                for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)] { let x = i + di, y = j + dj
                    if x >= 0, y >= 0, x < w, y < h, o[y * w + x] { nx[j * w + i] = true; break } } } }
            o = nx }
        return o
    }
    func erode(_ a: [Bool], _ rad: Int) -> [Bool] {
        var inv = a.map { !$0 }
        // pad: outside the crop counts as set
        inv = dilate(inv, rad)
        return inv.map { !$0 }
    }
    // largest component
    var label = [Int](repeating: -1, count: n), best = -1, bestArea = 0, id = 0
    for s in 0..<n where m[s] && label[s] < 0 {
        var stack = [s], area = 0; label[s] = id
        while let c = stack.popLast() { area += 1
            let i = c % w, j = c / w
            for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let x = i + di, y = j + dj
                if x >= 0, y >= 0, x < w, y < h { let q = y * w + x; if m[q], label[q] < 0 { label[q] = id; stack.append(q) } } } }
        if area > bestArea { bestArea = area; best = id }
        id += 1
    }
    var body = (0..<n).map { label[$0] == best }
    body = erode(dilate(body, close), close)
    // fill holes: background = not-body pixels reachable from the border
    var bg = [Bool](repeating: false, count: n), q: [Int] = []
    func add(_ i: Int, _ j: Int) { guard i >= 0, j >= 0, i < w, j < h else { return }; let k = j * w + i; if !body[k], !bg[k] { bg[k] = true; q.append(k) } }
    for i in 0..<w { add(i, 0); add(i, h - 1) }
    for j in 0..<h { add(0, j); add(w - 1, j) }
    var head = 0
    while head < q.count { let k = q[head]; head += 1; let i = k % w, j = k / w; add(i + 1, j); add(i - 1, j); add(i, j + 1); add(i, j - 1) }
    var filled = bg.map { !$0 }
    filled = dilate(filled, grow)
    var alpha = filled.map { $0 ? 255.0 : 0.0 }
    for _ in 0..<feather { var nxt = alpha
        for j in 0..<h { for i in 0..<w { var sum = 0.0, c = 0.0
            for dj in -1...1 { for di in -1...1 { let x = i + di, y = j + dj; if x >= 0, y >= 0, x < w, y < h { sum += alpha[y * w + x]; c += 1 } } }
            nxt[j * w + i] = sum / c } }
        alpha = nxt }
    var out = im
    for k in 0..<n { out.px[k * 4 + 3] = UInt8(max(0, min(255, alpha[k]))) }
    return out
}
/// Line art to a single-colour alpha mask. dark=true: dark strokes on a light ground.
/// The ground level is the median of the crop border, so a lighter or darker patch inside the
/// crop does not leave a box. A dead zone removes faint paper texture, and a soft edge-fade
/// clears the outermost pixels.
func lineMask(_ im: Img, dark: Bool, color: (UInt8, UInt8, UInt8)) -> Img {
    var ls: [Double] = []
    for k in 0..<(im.w * im.h) { ls.append(lum(im.px[k * 4], im.px[k * 4 + 1], im.px[k * 4 + 2])) }
    var border: [Double] = []
    for i in 0..<im.w { border.append(ls[i]); border.append(ls[(im.h - 1) * im.w + i]) }
    for j in 0..<im.h { border.append(ls[j * im.w]); border.append(ls[j * im.w + im.w - 1]) }
    let bgL = border.sorted()[border.count / 2]
    let sorted = ls.sorted()
    let fgL = dark ? sorted[Int(Double(sorted.count) * 0.02)] : sorted[Int(Double(sorted.count) * 0.98)]
    var out = im
    let dead = 0.25
    let margin = 2
    for j in 0..<im.h { for i in 0..<im.w {
        let k = j * im.w + i
        var t = max(0, min(1, (ls[k] - bgL) / (fgL - bgL)))
        t = max(0, (t - dead) / (1 - dead))
        if !dark { t = min(1, t * 2.2) } // light art on a coloured ground: make the filled body solid
        if i < margin || j < margin || i >= im.w - margin || j >= im.h - margin { t = 0 }
        out.px[k * 4] = color.0; out.px[k * 4 + 1] = color.1; out.px[k * 4 + 2] = color.2
        out.px[k * 4 + 3] = UInt8(t * 255)
    } }
    return out
}
/// Header scene: a soft band above (for the status bar) and a soft fade below.
func header(_ im: Img, band: Int, rampTop: Int, fadeBottom: Int) -> Img {
    let h2 = im.h + band
    var out = Img(w: im.w, h: h2, px: [UInt8](repeating: 0, count: im.w * h2 * 4))
    // band colour per column: top rows averaged, then blurred horizontally
    var colr = [(Double, Double, Double)](repeating: (0, 0, 0), count: im.w)
    for i in 0..<im.w { let a = avg(im, i, 3, 2); colr[i] = (Double(a.0), Double(a.1), Double(a.2)) }
    var blur = colr
    let rad = 28
    for i in 0..<im.w { var r = 0.0, g = 0.0, b = 0.0, n = 0.0
        for d in -rad...rad { let x = i + d; if x >= 0, x < im.w { r += colr[x].0; g += colr[x].1; b += colr[x].2; n += 1 } }
        blur[i] = (r / n, g / n, b / n) }
    for j in 0..<band { for i in 0..<im.w { let d = (j * im.w + i) * 4
        out.px[d] = UInt8(blur[i].0); out.px[d + 1] = UInt8(blur[i].1); out.px[d + 2] = UInt8(blur[i].2); out.px[d + 3] = 255 } }
    for j in 0..<im.h { for i in 0..<im.w {
        let s = (j * im.w + i) * 4, d = ((j + band) * im.w + i) * 4
        var a = 1.0
        if j < rampTop { a = Double(j) / Double(rampTop) }
        for k in 0..<3 { let base = Double(out.px[d + k]) // band colour only on the first rows
            out.px[d + k] = j < rampTop ? UInt8(Double(blur[i].0 * (k == 0 ? 1 : 0) + blur[i].1 * (k == 1 ? 1 : 0) + blur[i].2 * (k == 2 ? 1 : 0)) * (1 - a) + Double(im.px[s + k]) * a) : im.px[s + k]
            _ = base }
        var alpha = 255.0
        let fromBottom = im.h - 1 - j
        if fromBottom < fadeBottom { alpha = 255.0 * Double(fromBottom) / Double(fadeBottom) }
        out.px[d + 3] = UInt8(alpha)
    } }
    return out
}

let args = CommandLine.arguments
func usage() -> Never {
    print("""
    crop SRC X Y W H OUT [SCALE]
    sample SRC X Y RADIUS
    header SRC X Y W H OUT BAND RAMP FADE [SCALE]
    cutout SRC X Y W H OUT TOL SCALE MINRATIO KEEPSAT ERODE [HEX TOL2 ...]
    ghostcut SRC X Y W H OUT MINLUM CLOSE GROW FEATHER [SCALE]
    mask SRC X Y W H OUT dark|light R G B [SCALE]
    sheet SRC OUT R G B file1 file2 ...   (contact sheet on a flat colour)
    """); exit(1)
}
guard args.count >= 3 else { usage() }
func I(_ k: Int) -> Int { Int(args[k])! }
func D(_ k: Int) -> Double { Double(args[k])! }
let cmd = args[1]
let src = load(args[2])
switch cmd {
case "crop": save(scale(crop(src, I(3), I(4), I(5), I(6)), args.count > 8 ? D(8) : 1), args[7])
case "sample": let a = avg(src, I(3), I(4), I(5)); print(hex(a.0, a.1, a.2))
case "header": save(scale(header(crop(src, I(3), I(4), I(5), I(6)), band: I(8), rampTop: I(9), fadeBottom: I(10)), args.count > 11 ? D(11) : 1), args[7])
case "cutout": // cutout SRC X Y W H OUT TOL SCALE MINRATIO KEEPSAT ERODE [HEX TOL2 ...]
    var extra: [((Int, Int, Int), Double)] = []
    var k = 13
    while k + 1 < args.count { let v = Int(args[k].dropFirst(), radix: 16)!; extra.append((((v >> 16) & 255, (v >> 8) & 255, v & 255), D(k + 1))); k += 2 }
    save(scale(cutout(crop(src, I(3), I(4), I(5), I(6)), tol: D(8), extra: extra, erode: I(12), minRatio: D(10), keepSaturated: args[11] == "1"), D(9)), args[7])
case "ghostcut": save(scale(ghostCut(crop(src, I(3), I(4), I(5), I(6)), minLum: D(8), close: I(9), grow: I(10), feather: I(11)), args.count > 12 ? D(12) : 1), args[7])
case "mask": save(scale(lineMask(crop(src, I(3), I(4), I(5), I(6)), dark: args[8] == "dark", color: (UInt8(I(9)), UInt8(I(10)), UInt8(I(11)))), args.count > 12 ? D(12) : 1), args[7])
case "sheet": // sheet SRC OUT R G B files...
    let files = Array(args[7...]).map { load($0) }
    let pad = 12
    let totalW = files.reduce(pad) { $0 + $1.w + pad }, maxH = (files.map { $0.h }.max() ?? 0) + 2 * pad
    var out = Img(w: totalW, h: maxH, px: [UInt8](repeating: 255, count: totalW * maxH * 4))
    for k in 0..<(totalW * maxH) { out.px[k * 4] = UInt8(I(4)); out.px[k * 4 + 1] = UInt8(I(5)); out.px[k * 4 + 2] = UInt8(I(6)) }
    var x0 = pad
    for im in files {
        for j in 0..<im.h { for i in 0..<im.w {
            let sIdx = (j * im.w + i) * 4, d = ((j + pad) * totalW + x0 + i) * 4
            let a = Double(im.px[sIdx + 3]) / 255
            for c in 0..<3 { out.px[d + c] = UInt8(Double(im.px[sIdx + c]) * a + Double(out.px[d + c]) * (1 - a)) }
        } }
        x0 += im.w + pad
    }
    save(out, args[3])
default: usage()
}
