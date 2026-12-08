// Thumbnail Arrows — quick, editable arrows for thumbnails.
// File > Scripts > Thumbnail Arrows (after install), or File > Scripts > Browse...
//
// - No path: the arrow is placed at the canvas centre (or the centre of the
//   marquee selection) using Angle / Length.
// - Draw a Work Path with the Pen tool (Path mode) first and the arrow follows
//   it, pointing toward the last point you drew. Two clicks = straight line,
//   which Bend can then curve.
// Output is a vector shape layer with layer styles, so it stays editable.

#target photoshop

var TA = $.global.TA = {};
TA.VERSION = "1.1";
TA.ISSUES_URL = "https://github.com/martin8041/ps-thumbnail-arrows/issues/new";

// Opens a pre-filled GitHub bug report in the default browser.
TA.reportProblem = function () {
    var q = [["template", "bug_report.yml"], ["photoshop", app.version], ["os", $.os],
             ["extra", "Thumbnail Arrows " + TA.VERSION]];
    var parts = [];
    for (var i = 0; i < q.length; i++) parts.push(q[i][0] + "=" + encodeURIComponent(q[i][1]));
    var url = TA.ISSUES_URL + "?" + parts.join("&");
    try {
        var win = $.os.indexOf("Windows") === 0;
        var f = new File(Folder.temp + (win ? "/ThumbnailArrows-report.url" : "/ThumbnailArrows-report.webloc"));
        f.encoding = "UTF-8";
        f.open("w");
        if (win) f.write("[InternetShortcut]\r\nURL=" + url + "\r\n");
        else f.write('<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>URL</key><string>' +
                     url.replace(/&/g, "&amp;") + "</string></dict></plist>");
        f.close();
        if (!f.execute()) throw new Error("could not open the browser");
    } catch (e) {
        prompt("Open this link in your browser to report a problem:", url);
    }
};

function cID(s) { return charIDToTypeID(s); }
function sID(s) { return stringIDToTypeID(s); }

// ---------------------------------------------------------------- settings

TA.STYLE_KEYS = ["head", "tail", "dbl", "thick", "headSize", "headWidth", "taper", "bend",
    "wobble", "fill", "outline", "outlineColor", "outlineSize", "shadow", "glow", "glowColor"];

TA.DEFAULTS = {
    preset: "Classic", head: "Triangle", tail: "Flat", dbl: false,
    thick: 5, headSize: 2.6, headWidth: 1.15, taper: 0, bend: 0, wobble: 0, seed: 12345,
    fill: [235, 32, 38], outline: true, outlineColor: [255, 255, 255], outlineSize: 22,
    shadow: true, glow: false, glowColor: [0, 200, 255],
    angle: 30, length: 50, flip: false, preview: true, delPath: true,
    userPresets: []
};

TA.BUILTIN = [
    { name: "Classic", head: "Triangle", tail: "Flat", thick: 5, headSize: 2.6, headWidth: 1.15,
      fill: [235, 32, 38], outline: true, outlineColor: [255, 255, 255], outlineSize: 22, shadow: true },
    { name: "Swoosh", head: "Swept", tail: "Round", thick: 6.5, headSize: 2.3, headWidth: 1.3, taper: 0.85, bend: 0.45,
      fill: [255, 214, 0], outline: true, outlineColor: [0, 0, 0], outlineSize: 14, shadow: true },
    { name: "Hand-drawn", head: "Open", tail: "Round", thick: 2.8, headSize: 4.2, headWidth: 1.3, bend: 0.15, wobble: 0.45,
      fill: [235, 32, 38], outline: false, shadow: true },
    { name: "Block", head: "Triangle", tail: "Flat", thick: 10, headSize: 1.7, headWidth: 1.4,
      fill: [255, 255, 255], outline: true, outlineColor: [0, 0, 0], outlineSize: 12, shadow: true },
    { name: "Curved Pointer", head: "Swept", tail: "Round", thick: 4, headSize: 3, headWidth: 1.2, taper: 0.35, bend: 0.6,
      fill: [0, 225, 90], outline: true, outlineColor: [255, 255, 255], outlineSize: 22, shadow: true },
    { name: "Double", head: "Triangle", tail: "Flat", dbl: true, thick: 4.5, headSize: 2.6, headWidth: 1.15,
      fill: [235, 32, 38], outline: true, outlineColor: [255, 255, 255], outlineSize: 22, shadow: true },
    { name: "Neon", head: "Open", tail: "Round", thick: 2.4, headSize: 4.5, headWidth: 1.2, bend: 0.3,
      fill: [255, 255, 255], outline: false, shadow: false, glow: true, glowColor: [0, 200, 255] }
];

TA.settingsFile = function () {
    var f = new Folder(Folder.userData + "/ThumbnailArrows");
    if (!f.exists) f.create();
    return new File(f.fsName + "/settings.txt");
};

TA.clone = function (o) { return eval(o.toSource()); };

TA.loadSettings = function () {
    var S = TA.clone(TA.DEFAULTS);
    var f = TA.settingsFile();
    if (f.exists) {
        try {
            f.open("r"); var saved = eval(f.read()); f.close();
            for (var k in saved) if (S.hasOwnProperty(k)) S[k] = saved[k];
        } catch (e) { try { f.close(); } catch (e2) {} }
    }
    return S;
};

TA.saveSettings = function (S) {
    try { var f = TA.settingsFile(); f.open("w"); f.write(S.toSource()); f.close(); } catch (e) {}
};

TA.findPreset = function (S, name) {
    var i;
    for (i = 0; i < S.userPresets.length; i++) if (S.userPresets[i].name == name) return S.userPresets[i];
    for (i = 0; i < TA.BUILTIN.length; i++) if (TA.BUILTIN[i].name == name) return TA.BUILTIN[i];
    return null;
};

// Builtins only list what differs from the defaults.
TA.applyPreset = function (S, p) {
    for (var i = 0; i < TA.STYLE_KEYS.length; i++) {
        var k = TA.STYLE_KEYS[i];
        var v = p.hasOwnProperty(k) ? p[k] : TA.DEFAULTS[k];
        S[k] = (v instanceof Array) ? v.slice(0) : v;
    }
    S.preset = p.name;
};

// ---------------------------------------------------------------- geometry

TA.rng = function (seed) {
    var s = Math.abs(seed | 0) % 2147483646 + 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
};

TA.geo = {
    dist: function (a, b) { var dx = b[0] - a[0], dy = b[1] - a[1]; return Math.sqrt(dx * dx + dy * dy); },
    norm: function (v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1]) || 1; return [v[0] / l, v[1] / l]; },
    // polyline with cumulative arc length
    line: function (pts) {
        var p = [pts[0]], c = [0];
        for (var i = 1; i < pts.length; i++) {
            var d = TA.geo.dist(p[p.length - 1], pts[i]);
            if (d < 0.01) continue;
            p.push(pts[i]); c.push(c[c.length - 1] + d);
        }
        return { p: p, c: c, L: c[c.length - 1] };
    },
    at: function (ln, s) {
        var p = ln.p, c = ln.c, n = p.length;
        if (s <= 0) return [p[0][0], p[0][1]];
        if (s >= ln.L) return [p[n - 1][0], p[n - 1][1]];
        var lo = 0, hi = n - 1;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
        var t = (s - c[lo]) / (c[hi] - c[lo]);
        return [p[lo][0] + (p[hi][0] - p[lo][0]) * t, p[lo][1] + (p[hi][1] - p[lo][1]) * t];
    },
    tangent: function (ln, s) {
        var e = Math.max(ln.L * 0.004, 0.5);
        var a = TA.geo.at(ln, Math.max(0, s - e)), b = TA.geo.at(ln, Math.min(ln.L, s + e));
        return TA.geo.norm([b[0] - a[0], b[1] - a[1]]);
    },
    resample: function (ln, n) {
        var out = [];
        for (var i = 0; i <= n; i++) out.push(TA.geo.at(ln, ln.L * i / n));
        return TA.geo.line(out);
    },
    reverse: function (ln) { return TA.geo.line(ln.p.slice(0).reverse()); }
};

// Outline of a variable-width stroke along ln between arc lengths s0..s1.
TA.stroke = function (ln, s0, s1, wfn, cap0, cap1) {
    var G = TA.geo, span = s1 - s0;
    if (span <= 0.5) return null;
    var n = Math.max(6, Math.min(160, Math.round(span / ln.L * 120)));
    var left = [], right = [], first, last;
    for (var i = 0; i <= n; i++) {
        var s = s0 + span * i / n, p = G.at(ln, s), t = G.tangent(ln, s), w = wfn(s) / 2;
        var nx = -t[1], ny = t[0];
        left.push([p[0] + nx * w, p[1] + ny * w]);
        right.push([p[0] - nx * w, p[1] - ny * w]);
        var rec = { p: p, w: w, a: Math.atan2(ny, nx) };
        if (i == 0) first = rec;
        if (i == n) last = rec;
    }
    function arc(poly, r, a0) {
        var k = Math.min(24, Math.max(6, Math.round(r.w / 2)));
        for (var j = 1; j < k; j++) {
            var a = a0 - Math.PI * j / k;
            poly.push([r.p[0] + Math.cos(a) * r.w, r.p[1] + Math.sin(a) * r.w]);
        }
    }
    var poly = left.slice(0);
    if (cap1 && last.w > 0.5) arc(poly, last, last.a);
    for (i = n; i >= 0; i--) poly.push(right[i]);
    if (cap0 && first.w > 0.5) arc(poly, first, first.a + Math.PI);
    return poly;
};

// Centre line of the arrow, tail -> tip, as a uniformly sampled polyline.
TA.centerline = function (ctx, S) {
    var G = TA.geo, pts, i, guide = ctx.guide;
    if (guide && !guide.straight) {
        pts = guide.pts.slice(0);
    } else {
        var A, B;
        if (guide) {
            A = guide.pts[0]; B = guide.pts[guide.pts.length - 1];
        } else {
            var len = ctx.minS * S.length / 100, a = S.angle * Math.PI / 180;
            var dx = Math.cos(a), dy = -Math.sin(a);
            A = [ctx.cx - dx * len / 2, ctx.cy - dy * len / 2];
            B = [ctx.cx + dx * len / 2, ctx.cy + dy * len / 2];
        }
        // quadratic bend; positive bows "up" for a left-to-right arrow
        var D = G.dist(A, B), u = G.norm([B[0] - A[0], B[1] - A[1]]);
        var off = S.bend * D * 0.8;
        var C = [(A[0] + B[0]) / 2 + u[1] * off, (A[1] + B[1]) / 2 - u[0] * off];
        pts = [];
        for (i = 0; i <= 64; i++) {
            var t = i / 64, mt = 1 - t;
            pts.push([mt * mt * A[0] + 2 * mt * t * C[0] + t * t * B[0],
                      mt * mt * A[1] + 2 * mt * t * C[1] + t * t * B[1]]);
        }
    }
    if (S.flip) pts.reverse();
    var ln = G.resample(G.line(pts), 200);

    if (S.wobble > 0) {
        var r = TA.rng(S.seed), T = ctx.minS * S.thick / 100, amp = S.wobble * T * 1.3;
        var f1 = 0.55 + r() * 0.5, f2 = 1.4 + r() * 0.9, p1 = r() * 6.283, p2 = r() * 6.283, out = [];
        for (i = 0; i < ln.p.length; i++) {
            var uu = i / (ln.p.length - 1), tg = G.tangent(ln, ln.c[i]);
            var o = amp * Math.sin(Math.PI * uu) *
                (0.65 * Math.sin(6.283 * f1 * uu + p1) + 0.35 * Math.sin(6.283 * f2 * uu + p2));
            out.push([ln.p[i][0] - tg[1] * o, ln.p[i][1] + tg[0] * o]);
        }
        ln = G.resample(G.line(out), 200);
    }
    return ln;
};

// Returns a list of closed polygons whose union is the arrow.
TA.build = function (ln, o, T) {
    var G = TA.geo, L = ln.L, polys = [];
    var H = o.headSize * T, maxH = L * (o.dbl ? 0.42 : 0.65);
    if (H > maxH) H = maxH;
    var HW = H * o.headWidth;
    if (o.head != "Open" && HW < T * 1.15) HW = T * 1.15;
    var rnd = TA.rng(o.seed + 7);

    // adds the head at the end of lnX, returns how far the shaft should stop short of the tip
    function head(lnX) {
        var tip = G.at(lnX, lnX.L), base = G.at(lnX, lnX.L - H);
        var d = G.norm([tip[0] - base[0], tip[1] - base[1]]), nx = -d[1], ny = d[0];
        var bx = tip[0] - d[0] * H, by = tip[1] - d[1] * H, hw = HW / 2;
        var bl = [bx + nx * hw, by + ny * hw], br = [bx - nx * hw, by - ny * hw];
        if (o.head == "Triangle") { polys.push([tip, bl, br]); return H * 0.85; }
        if (o.head == "Swept") {
            polys.push([tip, bl, [tip[0] - d[0] * H * 0.62, tip[1] - d[1] * H * 0.62], br]);
            return H * 0.55;
        }
        // Open "V" head drawn as two round-capped strokes
        var j = o.wobble * T * 0.6;
        function jit(p) { return [p[0] + (rnd() - 0.5) * 2 * j, p[1] + (rnd() - 0.5) * 2 * j]; }
        function bw() { return T; }
        var b1 = G.line([jit(bl), tip]), b2 = G.line([jit(br), tip]);
        polys.push(TA.stroke(b1, 0, b1.L, bw, true, true));
        polys.push(TA.stroke(b2, 0, b2.L, bw, true, true));
        return 0;
    }

    var cutEnd = head(ln), cutStart = o.dbl ? head(G.reverse(ln)) : 0;
    var s0 = cutStart, s1 = L - cutEnd, taper = o.dbl ? 0 : o.taper;
    function wfn(s) {
        var u = (s - s0) / Math.max(1, s1 - s0);
        return Math.max(0.6, T * (1 - taper * Math.pow(1 - u, 1.3)));
    }
    var capStart = o.dbl ? (o.head == "Open") : (o.tail == "Round");
    var shaft = TA.stroke(ln, s0, s1, wfn, capStart, o.head == "Open");
    if (shaft) polys.unshift(shaft);
    return polys;
};

// ---------------------------------------------------------------- photoshop

TA.findWorkPath = function (doc) {
    for (var i = 0; i < doc.pathItems.length; i++)
        if (doc.pathItems[i].kind == PathKind.WORKPATH) return doc.pathItems[i];
    return null;
};

// The path selected in the Paths panel, if it's a normal or work path; else the Work Path.
TA.findGuidePath = function (doc) {
    try {
        var r = new ActionReference();
        r.putProperty(sID("property"), sID("targetPathIndex"));
        r.putEnumerated(cID("Dcmn"), cID("Ordn"), cID("Trgt"));
        var idx = executeActionGet(r).getInteger(sID("targetPathIndex"));
        if (idx >= 0 && idx < doc.pathItems.length) {
            var p = doc.pathItems[idx];
            if (p.kind == PathKind.NORMALPATH || p.kind == PathKind.WORKPATH) return p;
        }
    } catch (e) {}
    return TA.findWorkPath(doc);
};

// Reads the first subpath of the guide path as a sampled polyline.
TA.readGuide = function (doc) {
    var wp = TA.findGuidePath(doc);
    if (!wp || wp.subPathItems.length == 0) return null;
    var pp = wp.subPathItems[0].pathPoints, n = pp.length;
    if (n < 2) return null;
    var A = [], P = [], Q = [], i, curved = false, leftOut = 0, rightOut = 0, G = TA.geo;
    for (i = 0; i < n; i++) {
        A.push(pp[i].anchor); P.push(pp[i].leftDirection); Q.push(pp[i].rightDirection);
        if (G.dist(A[i], P[i]) > 0.5 || G.dist(A[i], Q[i]) > 0.5) curved = true;
    }
    // Which handle is outgoing? Decide by which one sits nearer the next anchor.
    for (i = 0; i < n - 1; i++) {
        var dl = G.dist(P[i], A[i + 1]), dr = G.dist(Q[i], A[i + 1]);
        if (dl < dr - 0.5) leftOut++; else if (dr < dl - 0.5) rightOut++;
    }
    var OUT = leftOut > rightOut ? P : Q, IN = leftOut > rightOut ? Q : P, pts = [A[0]];
    for (i = 0; i < n - 1; i++) {
        var a = A[i], b = OUT[i], c = IN[i + 1], d = A[i + 1];
        for (var k = 1; k <= 24; k++) {
            var t = k / 24, mt = 1 - t, w0 = mt * mt * mt, w1 = 3 * mt * mt * t, w2 = 3 * mt * t * t, w3 = t * t * t;
            pts.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1]]);
        }
    }
    if (G.line(pts).L < 4) return null;
    return { pts: pts, straight: (n == 2 && !curved), name: wp.name, isWork: wp.kind == PathKind.WORKPATH };
};

TA.rgbDesc = function (c) {
    var d = new ActionDescriptor();
    d.putDouble(cID("Rd  "), c[0]); d.putDouble(cID("Grn "), c[1]); d.putDouble(cID("Bl  "), c[2]);
    return d;
};

TA.makeShape = function (doc, polys, color) {
    var spis = [];
    for (var i = 0; i < polys.length; i++) {
        var poly = polys[i];
        if (!poly || poly.length < 3) continue;
        var pts = [];
        for (var j = 0; j < poly.length; j++) {
            var pp = new PathPointInfo();
            pp.kind = PointKind.CORNERPOINT;
            pp.anchor = poly[j]; pp.leftDirection = poly[j]; pp.rightDirection = poly[j];
            pts.push(pp);
        }
        var sp = new SubPathInfo();
        sp.closed = true; sp.operation = ShapeOperation.SHAPEADD; sp.entireSubPath = pts;
        spis.push(sp);
    }
    var path = doc.pathItems.add("Arrow (temp)", spis);
    path.select();
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putClass(sID("contentLayer"));
    d.putReference(cID("null"), r);
    var u = new ActionDescriptor(), t = new ActionDescriptor();
    t.putObject(cID("Clr "), cID("RGBC"), TA.rgbDesc(color));
    u.putObject(cID("Type"), sID("solidColorLayer"), t);
    d.putObject(cID("Usng"), sID("contentLayer"), u);
    executeAction(cID("Mk  "), d, DialogModes.NO);
    try { path.remove(); } catch (e) {}
};

TA.effects = function (S, T) {
    if (!S.outline && !S.shadow && !S.glow) return;
    function px(v, max) { return Math.max(1, Math.min(max, Math.round(v))); }
    var fx = new ActionDescriptor();
    fx.putUnitDouble(cID("Scl "), cID("#Prc"), 100);
    if (S.outline) {
        var s = new ActionDescriptor();
        s.putBoolean(cID("enab"), true);
        s.putEnumerated(cID("Styl"), cID("FStl"), cID("OutF"));
        s.putEnumerated(cID("PntT"), cID("FrFl"), cID("SClr"));
        s.putEnumerated(cID("Md  "), cID("BlnM"), cID("Nrml"));
        s.putUnitDouble(cID("Opct"), cID("#Prc"), 100);
        s.putUnitDouble(cID("Sz  "), cID("#Pxl"), px(T * S.outlineSize / 100, 250));
        s.putObject(cID("Clr "), cID("RGBC"), TA.rgbDesc(S.outlineColor));
        fx.putObject(cID("FrFX"), cID("FrFX"), s);
    }
    var ring = S.outline ? T * S.outlineSize / 100 : 0;
    if (S.shadow) {
        var sh = new ActionDescriptor();
        sh.putBoolean(cID("enab"), true);
        sh.putEnumerated(cID("Md  "), cID("BlnM"), cID("Mltp"));
        sh.putObject(cID("Clr "), cID("RGBC"), TA.rgbDesc([0, 0, 0]));
        sh.putUnitDouble(cID("Opct"), cID("#Prc"), 70);
        sh.putBoolean(cID("uglg"), false);
        sh.putUnitDouble(cID("lagl"), cID("#Ang"), 120);
        sh.putUnitDouble(cID("Dstn"), cID("#Pxl"), px(T * 0.3 + ring * 0.3, 30000));
        sh.putUnitDouble(cID("Ckmt"), cID("#Prc"), 10);
        sh.putUnitDouble(cID("blur"), cID("#Pxl"), px(T * 0.5 + ring * 0.5, 250));
        fx.putObject(cID("DrSh"), cID("DrSh"), sh);
    }
    if (S.glow) {
        var g = new ActionDescriptor();
        g.putBoolean(cID("enab"), true);
        g.putEnumerated(cID("Md  "), cID("BlnM"), cID("Scrn"));
        g.putObject(cID("Clr "), cID("RGBC"), TA.rgbDesc(S.glowColor));
        g.putUnitDouble(cID("Opct"), cID("#Prc"), 90);
        g.putEnumerated(cID("GlwT"), cID("BETE"), cID("SfBL"));
        g.putUnitDouble(cID("Ckmt"), cID("#Prc"), 15);
        g.putUnitDouble(cID("blur"), cID("#Pxl"), px(T * 1.2 + ring, 250));
        g.putUnitDouble(cID("Nose"), cID("#Prc"), 0);
        g.putUnitDouble(cID("Inpr"), cID("#Prc"), 50);
        fx.putObject(cID("OrGl"), cID("OrGl"), g);
    }
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putProperty(cID("Prpr"), cID("Lefx"));
    r.putEnumerated(cID("Lyr "), cID("Ordn"), cID("Trgt"));
    d.putReference(cID("null"), r);
    d.putObject(cID("T   "), cID("Lefx"), fx);
    executeAction(cID("setd"), d, DialogModes.NO);
};

TA.deselectPaths = function () {
    try {
        var d = new ActionDescriptor(), r = new ActionReference();
        r.putClass(cID("Path"));
        d.putReference(cID("null"), r);
        executeAction(cID("Dslc"), d, DialogModes.NO);
    } catch (e) {}
};

// Path coordinates in the DOM are in points (1/72"), so geometry is done in a
// temporary 72 ppi copy of the canvas size; pixel dimensions never change.
TA.at72 = function (doc, fn) {
    var res = doc.resolution, fix = Math.abs(res - 72) > 0.001;
    if (fix) doc.resizeImage(undefined, undefined, 72, ResampleMethod.NONE);
    try { return fn(); }
    finally { if (fix) doc.resizeImage(undefined, undefined, res, ResampleMethod.NONE); }
};

// Called through suspendHistory so each run is a single history step.
TA.run = function (isFinal) {
    TA.lastError = null;
    var ctx = TA.ctx, doc = ctx.doc, S = ctx.S;
    try {
        if (ctx.hasSel) doc.selection.deselect(); // a live selection would add a layer mask
        TA.at72(doc, function () {
            var T = ctx.minS * S.thick / 100;
            TA.makeShape(doc, TA.build(TA.centerline(ctx, S), S, T), S.fill);
            doc.activeLayer.name = "Arrow";
            TA.effects(S, T);
        });
        if (isFinal && S.delPath && ctx.guide && ctx.guide.isWork) { var wp = TA.findWorkPath(doc); if (wp) wp.remove(); }
        TA.deselectPaths();
    } catch (e) { TA.lastError = e; }
};

TA.readGuideStep = function () {
    var doc = TA.ctx.doc;
    TA.ctx.guide = TA.at72(doc, function () { return TA.readGuide(doc); });
};

// ---------------------------------------------------------------- dialog

TA.pickColor = function (rgb) {
    var old = app.foregroundColor, c = new SolidColor(), out = null;
    c.rgb.red = rgb[0]; c.rgb.green = rgb[1]; c.rgb.blue = rgb[2];
    app.foregroundColor = c;
    if (app.showColorPicker()) {
        var n = app.foregroundColor.rgb;
        out = [Math.round(n.red), Math.round(n.green), Math.round(n.blue)];
    }
    app.foregroundColor = old;
    return out;
};

TA.dialog = function (ctx, S) {
    var doc = ctx.doc, sync = [], lock = false;
    var w = new Window("dialog", "Thumbnail Arrows");
    w.orientation = "column"; w.alignChildren = "fill"; w.spacing = 8;

    function revert() { try { doc.activeHistoryState = ctx.start; } catch (e) {} }
    function preview() {
        if (lock) return;
        revert();
        if (S.preview) {
            doc.suspendHistory("Arrow Preview", "TA.run(false)");
            status.text = TA.lastError ? ("Error: " + TA.lastError) : status.base;
        }
        app.refresh();
    }
    function refreshAll() { lock = true; for (var i = 0; i < sync.length; i++) sync[i](); lock = false; }

    function slider(parent, label, key, min, max, dec) {
        var g = parent.add("group");
        g.add("statictext", undefined, label).preferredSize = [78, -1];
        var sl = g.add("slider", undefined, S[key], min, max); sl.preferredSize = [190, -1];
        var et = g.add("edittext", undefined, ""); et.characters = 5;
        function fmt(v) { return dec ? v.toFixed(dec) : String(Math.round(v)); }
        sync.push(function () { sl.value = S[key]; et.text = fmt(S[key]); });
        sl.onChanging = function () { et.text = fmt(sl.value); };
        sl.onChange = function () { S[key] = Number(fmt(sl.value)); preview(); };
        et.onChange = function () {
            var v = parseFloat(et.text);
            if (isNaN(v)) v = S[key];
            S[key] = Math.max(min, Math.min(max, v));
            sl.value = S[key]; et.text = fmt(S[key]); preview();
        };
        return g;
    }
    function check(parent, label, key) {
        var cb = parent.add("checkbox", undefined, label);
        sync.push(function () { cb.value = S[key]; });
        cb.onClick = function () { S[key] = cb.value; preview(); };
        return cb;
    }
    function drop(parent, label, key, items) {
        var g = parent.add("group");
        g.add("statictext", undefined, label);
        var dd = g.add("dropdownlist", undefined, items);
        sync.push(function () { for (var i = 0; i < items.length; i++) if (items[i] == S[key]) dd.selection = i; });
        dd.onChange = function () { if (lock || !dd.selection) return; S[key] = dd.selection.text; preview(); };
        return g;
    }
    function swatch(parent, key, size) {
        var b = parent.add("button", undefined, ""); b.preferredSize = size || [36, 22];
        b.onDraw = function () {
            var g = this.graphics, c = (typeof key == "string") ? S[key] : key;
            g.rectPath(0, 0, this.size[0], this.size[1]);
            g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, [c[0] / 255, c[1] / 255, c[2] / 255, 1]));
            g.strokePath(g.newPen(g.PenType.SOLID_COLOR, [0.45, 0.45, 0.45, 1], 1));
        };
        if (typeof key == "string") {
            sync.push(function () { b.hide(); b.show(); });
            b.onClick = function () { var c = TA.pickColor(S[key]); if (c) { S[key] = c; b.hide(); b.show(); preview(); } };
        }
        return b;
    }

    // presets
    var pg = w.add("panel", undefined, "Style"); pg.orientation = "row"; pg.alignChildren = "center";
    var presetDD = pg.add("dropdownlist"); presetDD.preferredSize = [170, -1];
    var saveBtn = pg.add("button", undefined, "Save..."), delBtn = pg.add("button", undefined, "Delete");
    function fillPresets() {
        presetDD.removeAll();
        var i, sel = 0;
        for (i = 0; i < TA.BUILTIN.length; i++) { presetDD.add("item", TA.BUILTIN[i].name); if (TA.BUILTIN[i].name == S.preset) sel = i; }
        if (S.userPresets.length) presetDD.add("separator");
        for (i = 0; i < S.userPresets.length; i++) {
            var it = presetDD.add("item", S.userPresets[i].name);
            if (S.userPresets[i].name == S.preset) sel = it.index;
        }
        lock = true; presetDD.selection = sel; lock = false;
        delBtn.enabled = TA.findPreset({ userPresets: S.userPresets }, S.preset) != null && !TA.isBuiltin(S.preset);
    }
    presetDD.onChange = function () {
        if (lock || !presetDD.selection) return;
        var p = TA.findPreset(S, presetDD.selection.text);
        if (!p) return;
        TA.applyPreset(S, p);
        delBtn.enabled = !TA.isBuiltin(p.name);
        refreshAll(); preview();
    };
    saveBtn.onClick = function () {
        var name = prompt("Name for this style:", TA.isBuiltin(S.preset) ? "My arrow" : S.preset);
        if (!name) return;
        if (TA.isBuiltin(name)) { alert("That name is used by a built-in style."); return; }
        var p = { name: name };
        for (var i = 0; i < TA.STYLE_KEYS.length; i++) { var k = TA.STYLE_KEYS[i]; p[k] = (S[k] instanceof Array) ? S[k].slice(0) : S[k]; }
        for (i = 0; i < S.userPresets.length; i++) if (S.userPresets[i].name == name) { S.userPresets.splice(i, 1); break; }
        S.userPresets.push(p); S.preset = name;
        TA.saveSettings(S); fillPresets();
    };
    delBtn.onClick = function () {
        for (var i = 0; i < S.userPresets.length; i++) if (S.userPresets[i].name == S.preset) { S.userPresets.splice(i, 1); break; }
        S.preset = TA.BUILTIN[0].name; TA.saveSettings(S); fillPresets();
    };

    // shape
    var sp = w.add("panel", undefined, "Shape"); sp.alignChildren = "left";
    var row = sp.add("group");
    drop(row, "Head", "head", ["Triangle", "Swept", "Open"]);
    drop(row, "Tail", "tail", ["Flat", "Round"]);
    check(row, "Double-headed", "dbl");
    slider(sp, "Thickness", "thick", 0.5, 15, 1);
    slider(sp, "Head size", "headSize", 1, 6, 1);
    slider(sp, "Head width", "headWidth", 0.6, 2.5, 2);
    slider(sp, "Taper", "taper", 0, 1, 2);
    slider(sp, "Bend", "bend", -1, 1, 2);
    var wg = slider(sp, "Wobble", "wobble", 0, 1.5, 2);
    var reroll = wg.add("button", undefined, "Reroll"); reroll.preferredSize = [60, -1];
    reroll.onClick = function () { S.seed = Math.floor(Math.random() * 1e9); preview(); };

    // placement
    var pl = w.add("panel", undefined, "Placement"); pl.alignChildren = "left";
    var info = pl.add("statictext", undefined, "", { multiline: true }); info.preferredSize = [360, 30];
    var angG = slider(pl, "Angle", "angle", -180, 180, 0);
    var lenG = slider(pl, "Length", "length", 10, 150, 0);
    var prow = pl.add("group");
    check(prow, "Flip direction", "flip");
    var delCb = check(prow, "Delete the Work Path afterwards", "delPath");
    if (ctx.guide) {
        info.text = "Following path \"" + ctx.guide.name + "\"." +
            (ctx.guide.straight ? " It's a straight line, so Bend curves it." : "");
        angG.enabled = lenG.enabled = false;
        delCb.enabled = ctx.guide.isWork;
    } else {
        info.text = (ctx.hasSel ? "Centred on your selection." : "Centred on the canvas.") +
            " Tip: draw a Work Path with the Pen tool first and the arrow follows it.";
        delCb.enabled = false;
    }

    // look
    var lk = w.add("panel", undefined, "Look"); lk.alignChildren = "left";
    var fr = lk.add("group");
    fr.add("statictext", undefined, "Fill").preferredSize = [78, -1];
    swatch(fr, "fill", [48, 22]);
    fr.add("statictext", undefined, "  Quick:");
    var quick = [[235, 32, 38], [255, 214, 0], [255, 255, 255], [0, 225, 90], [0, 170, 255], [255, 120, 0], [20, 20, 20]];
    for (var q = 0; q < quick.length; q++) (function (c) {
        var b = swatch(fr, c, [18, 18]);
        b.onClick = function () { S.fill = c.slice(0); refreshAll(); preview(); };
    })(quick[q]);
    var orow = lk.add("group");
    var ocb = check(orow, "Outline", "outline"); ocb.preferredSize = [78, -1];
    swatch(orow, "outlineColor");
    slider(lk, "Outline size", "outlineSize", 2, 60, 0);
    var erow = lk.add("group");
    check(erow, "Drop shadow", "shadow");
    check(erow, "Glow", "glow");
    swatch(erow, "glowColor");

    // footer
    var ft = w.add("group"); ft.alignment = "fill";
    check(ft, "Preview", "preview");
    var status = ft.add("statictext", undefined, "", { truncate: "end" }); status.alignment = ["fill", "center"];
    status.base = "";
    var rp = ft.add("button", undefined, "Report a problem...");
    rp.helpTip = "Opens a bug report on GitHub with your Photoshop version already filled in.";
    rp.onClick = function () { TA.reportProblem(); };
    var ok = ft.add("button", undefined, "Add Arrow", { name: "ok" });
    ft.add("button", undefined, "Cancel", { name: "cancel" });

    fillPresets(); refreshAll();
    w.onShow = function () { preview(); };
    var result = w.show();
    revert();
    if (result == 1) {
        doc.suspendHistory("Add Arrow", "TA.run(true)");
        if (TA.lastError) alert("Couldn't make the arrow:\n" + TA.lastError);
    }
    TA.saveSettings(S);
};

TA.isBuiltin = function (name) {
    for (var i = 0; i < TA.BUILTIN.length; i++) if (TA.BUILTIN[i].name == name) return true;
    return false;
};

// ---------------------------------------------------------------- main

TA.main = function () {
    if (!app.documents.length) { alert("Open a document first."); return; }
    var doc = app.activeDocument, oldUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;
    try {
        var ctx = { doc: doc };
        ctx.W = Number(doc.width); ctx.H = Number(doc.height);
        ctx.minS = Math.min(ctx.W, ctx.H); ctx.cx = ctx.W / 2; ctx.cy = ctx.H / 2;
        try {
            var b = doc.selection.bounds;
            ctx.cx = (Number(b[0]) + Number(b[2])) / 2; ctx.cy = (Number(b[1]) + Number(b[3])) / 2;
            ctx.hasSel = true;
        } catch (e) { ctx.hasSel = false; }
        ctx.start = doc.activeHistoryState;
        TA.ctx = ctx;
        ctx.S = TA.loadSettings();

        if (Math.abs(doc.resolution - 72) > 0.001) {
            doc.suspendHistory("Read path", "TA.readGuideStep()");
            doc.activeHistoryState = ctx.start;
        } else {
            ctx.guide = TA.readGuide(doc);
        }

        if ($.global.TA_TEST) { // non-interactive hook for testing: TA_TEST = {preset:..., overrides}
            var t = $.global.TA_TEST, p = TA.findPreset(ctx.S, t.preset || "Classic");
            if (p) TA.applyPreset(ctx.S, p);
            for (var k in t) if (k != "preset") ctx.S[k] = t[k];
            doc.suspendHistory("Add Arrow", "TA.run(true)");
            return TA.lastError ? String(TA.lastError) : "ok";
        }
        TA.dialog(ctx, ctx.S);
    } finally {
        app.preferences.rulerUnits = oldUnits;
    }
};

TA.main();
