// deflate for EPUB files, done by fflate-free fallback: stored blocks are valid deflate, so this is always readable
function deflateRawSync(buf) {
  const out = [];
  const max = 65535;
  if (buf.length === 0) return Buffer.from([1, 0, 0, 255, 255]);
  for (let i = 0; i < buf.length; i += max) {
    const chunk = buf.subarray(i, Math.min(buf.length, i + max));
    const last = i + max >= buf.length ? 1 : 0;
    const h = Buffer.alloc(5);
    h[0] = last; h.writeUInt16LE(chunk.length, 1); h.writeUInt16LE(~chunk.length & 0xffff, 3);
    out.push(h, chunk);
  }
  return Buffer.concat(out);
}
module.exports = { deflateRawSync };
