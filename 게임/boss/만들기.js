// 보스 그림 굽기: src/*.js 를 계산해 boss/<키>.png 와 boss-list.js(화면 크기) 를 만듦. 실행: node 게임/boss/만들기.js
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm");
const src = path.join(__dirname, "src"), ctx = { module: undefined }; vm.createContext(ctx);
vm.runInContext(["boss-art.js", "boss-kings.js", "boss-beasts.js", "boss-lords.js"].map(f => fs.readFileSync(path.join(src, f), "utf8")).join("\n") + ";this.A=BossArt;this.D=BOSS_ART", ctx);
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const sizes = {};
for (const key of Object.keys(ctx.D)) {
  const n = sizes[key] = ctx.A.sizeOf(key), N = n * 2, px = ctx.A.pixels(key), raw = Buffer.alloc(N * (N * 4 + 1));
  px.forEach((p, i) => p && raw.set([...p, 255], Math.floor(i / N) * (N * 4 + 1) + 1 + (i % N) * 4));
  const hd = Buffer.alloc(13); hd.writeUInt32BE(N, 0); hd.writeUInt32BE(N, 4); hd.set([8, 6, 0, 0, 0], 8);
  fs.writeFileSync(path.join(__dirname, key + ".png"), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", hd), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
}
fs.writeFileSync(path.join(__dirname, "..", "boss-list.js"), "// 게임/boss/만들기.js 가 만든 파일: 보스 그림이 있는 키와 화면 크기(그림은 2배 칸)\nconst BOSS_SIZE = " + JSON.stringify(sizes) + ";\n");
console.log(Object.keys(sizes).length);
