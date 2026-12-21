import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
async function launch(t) {
  const proc = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: "0", DB_FILE: ":memory:", MONGO_URI: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => proc.kill());
  return String((await once(proc.stdout, "data"))[0]).trim();
}
test("upload, OCR and graph extraction", { timeout: 40000 }, async (t) => {
  const url = await launch(t);
  const body = new FormData();
  body.append(
    "image",
    await (await fetch(url + "/sample.png")).blob(),
    "school.png",
  );
  const graph = await (
    await fetch(url + "/api/convert", { method: "POST", body })
  ).json();
  assert.equal(graph.nodes.filter((n) => n.kind === "attribute").length, 4);
  assert.equal(
    graph.nodes.find((n) => n.kind === "relationship").label,
    "Takes",
  );
  assert.equal(graph.edges.length, 6);
  body.set("image", new Blob(["not a diagram"]), "spoof.png");
  assert.equal(
    (await fetch(url + "/api/convert", { method: "POST", body })).status,
    415,
  );
});
