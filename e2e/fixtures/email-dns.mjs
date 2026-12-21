import { createSocket } from "node:dgram";

// Minimal authoritative fixture for the synthetic email domain only.
const socket = createSocket("udp4");
socket.on("message", (query, remote) => {
  if (query.length < 17) return;
  let offset = 12;
  const labels = [];
  while (offset < query.length && query[offset] !== 0) {
    const size = query[offset++];
    if (size > 63 || offset + size > query.length) return;
    labels.push(query.toString("ascii", offset, offset + size));
    offset += size;
  }
  const end = offset + 5;
  if (end > query.length) return;
  const type = query.readUInt16BE(offset + 1);
  const known = labels.join(".").toLowerCase() === "example.test";
  const mx = known && type === 15;
  const header = Buffer.alloc(12);
  query.copy(header, 0, 0, 2);
  header.writeUInt16BE(known ? 0x8180 : 0x8183, 2);
  header.writeUInt16BE(1, 4);
  header.writeUInt16BE(mx ? 1 : 0, 6);
  const answer = mx
    ? Buffer.from([0xc0, 0x0c, 0, 15, 0, 1, 0, 0, 0, 60, 0, 9, 0, 10, 4, 109, 97, 105, 108, 0xc0, 0x0c])
    : Buffer.alloc(0);
  socket.send(Buffer.concat([header, query.subarray(12, end), answer]), remote.port, remote.address);
});
socket.bind(5353, "127.0.0.1");
