// Only for local Playwright tests. Always run without a cloud provider key.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const file = await readFile(new URL("../.worker/index.js", import.meta.url));
const { default: worker } = await import(
  "data:text/javascript;base64," + file.toString("base64")
);
const address = "http://127.0.0.1:3210";
const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const request = new Request(new URL(incoming.url, address), {
      method,
      headers: incoming.headers,
      ...(["GET", "HEAD"].includes(method)
        ? {}
        : { body: incoming, duplex: "half" }),
    });
    const response = await worker.fetch(request, {});
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(500);
    outgoing.end("Local Worker test failed");
  }
});
server.listen(3210, "127.0.0.1");
