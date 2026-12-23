// Writes a small original PMX 2.0 model (a figure made of boxes) and a PNG texture, so tests never
// need anyone's character model (AGENTS.md §3).
import { deflateSync } from "node:zlib";

class Writer {
    parts = [];
    #put(size, fn) { const b = Buffer.alloc(size); fn(b); this.parts.push(b); return this; }
    f(...v) { for (const x of v) this.#put(4, b => b.writeFloatLE(x)); return this; }
    i32(v) { return this.#put(4, b => b.writeInt32LE(v)); }
    i16(v) { return this.#put(2, b => b.writeInt16LE(v)); }
    u16(v) { return this.#put(2, b => b.writeUInt16LE(v)); }
    u8(...v) { this.parts.push(Buffer.from(v)); return this; }
    text(s) { const b = Buffer.from(s, "utf16le"); this.i32(b.length); this.parts.push(b); return this; }
    done() { return Buffer.concat(this.parts); }
}

const HUMAN = [
    ["センター", -1, [0, 8, 0]], ["上半身", 0, [0, 11, 0]], ["首", 1, [0, 16, 0]], ["頭", 2, [0, 17, 0]],
    ["左腕", 1, [2, 15, 0]], ["左ひじ", 4, [4, 13, 0]], ["左手首", 5, [6, 11, 0]],
    ["右腕", 1, [-2, 15, 0]], ["右ひじ", 7, [-4, 13, 0]], ["右手首", 8, [-6, 11, 0]],
    ["左足", 0, [1, 8, 0]], ["左ひざ", 10, [1, 4.5, 0]], ["左足首", 11, [1, 1, 0]],
    ["右足", 0, [-1, 8, 0]], ["右ひざ", 13, [-1, 4.5, 0]], ["右足首", 14, [-1, 1, 0]]
];
/** Box: centre, half size, bone. */
const HUMAN_BOXES = [
    [[0, 18.5, 0], [1.4, 1.6, 1.3], 3], [[0, 12.5, 0], [1.7, 3.2, 1], 1],
    [[3.6, 13.2, 0], [2.2, 0.5, 0.5], 4], [[-3.6, 13.2, 0], [2.2, 0.5, 0.5], 7],
    [[1, 4.6, 0], [0.7, 4.6, 0.7], 10], [[-1, 4.6, 0], [0.7, 4.6, 0.7], 13]
];

/** `human: false` makes a prop (one bone, one box), like a weapon file in a download. */
export function makePmx({ name = "Box Figure", textures = ["tex/skin.png"], human = true } = {}) {
    const bones = human ? HUMAN : [["武器", -1, [0, 5, 0]]];
    const boxes = human ? HUMAN_BOXES : [[[0, 6, 0], [0.4, 6, 0.4], 0]];
    const w = new Writer();
    w.parts.push(Buffer.from("PMX "));
    w.f(2).u8(8, 0, 0, 4, 1, 1, 2, 1, 1); // UTF-16, no extra UV, index sizes: vertex 4, texture 1, material 1, bone 2, morph 1, body 1
    w.text(name).text(name).text("Test model").text("Test model");
    const verts = [], idx = [];
    const faces = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]];
    for (const [c, s, bone] of boxes) {
        for (const [n, u] of faces) {
            const r = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
            const at = verts.length;
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                verts.push({ p: c.map((v, k) => v + s[k] * (n[k] + a * r[k] + b * u[k])), n, uv: [(a + 1) / 2, (1 - b) / 2], bone });
            }
            idx.push(at, at + 2, at + 1, at, at + 3, at + 2); // clockwise = outward in MMD; the other way round the outline covers the figure
        }
    }
    w.i32(verts.length);
    for (const v of verts) w.f(...v.p, ...v.n, ...v.uv).u8(0).i16(v.bone).f(1);
    w.i32(idx.length);
    for (const i of idx) w.i32(i);
    w.i32(textures.length);
    for (const t of textures) w.text(t);
    w.i32(1).text("body").text("body").f(1, 1, 1, 1).f(0, 0, 0).f(5).f(0.5, 0.5, 0.5).u8(0x11 | 0x02 | 0x04 | 0x08)
        .f(0, 0, 0, 1).f(1).u8(textures.length ? 0 : 0xff).u8(0xff).u8(0).u8(1, 0).text("").i32(idx.length);
    w.i32(bones.length);
    for (const [bn, parent, p] of bones) w.text(bn).text("").f(...p).i16(parent).i32(0).u16(0x001e).f(0, 1, 0);
    w.i32(0).i32(0).i32(0).i32(0); // morphs, display frames, rigid bodies, joints
    return w.done();
}

/** Plain-colour PNG with a darker stripe. */
export function makePng([r, g, b], size = 32) {
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const x of buf) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]);
        const out = Buffer.alloc(body.length + 8);
        out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
        return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
    const row = y => Buffer.concat([Buffer.from([0]), ...Array.from({ length: size }, () => Buffer.from(y % 8 < 2 ? [r * 0.6, g * 0.6, b * 0.6] : [r, g, b]))]);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
        chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: size }, (_, y) => row(y))))), chunk("IEND", Buffer.alloc(0))]);
}
