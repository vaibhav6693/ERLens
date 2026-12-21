import { app, start } from "./web.js";
import multer from "multer";
import { spawn } from "node:child_process";
const upload = multer({
  limits: { fileSize: 5 * 1024 * 1024, files: 1, parts: 3 },
});
let active = 0;
function run(res, input) {
  if (active >= 2)
    return res
      .status(429)
      .json({ error: "Both workers are busy. Try again shortly." });
  active++;
  const child = spawn(
    process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"),
    ["diagram.py", ...(input ? [] : ["--sample"])],
    { timeout: 30000 },
  );
  const chunks = [];
  child.stdout.on("data", (c) => chunks.push(c));
  child.stderr.on("data", (c) => console.error(c.toString()));
  child.on("error", (e) => console.error(e.message));
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  child.on("close", (code) => {
    active--;
    if (code !== 0)
      return res
        .status(422)
        .json({
          error:
            "Cannot process image. Check dimensions, Python and Tesseract installation.",
        });
    res.type(input ? "json" : "png").send(Buffer.concat(chunks));
  });
}
app.get("/sample.png", (_, res) => run(res));
app.post("/api/convert", upload.single("image"), (req, res) => {
  const b = req.file?.buffer;
  if (
    !b ||
    !(
      b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
      b.subarray(0, 3).toString("hex") === "ffd8ff"
    )
  )
    return res.status(415).json({ error: "Select a PNG or JPEG diagram." });
  run(res, b);
});
app.use((err, req, res, next) =>
  res.status(400).json({ error: "Upload one image up to 5 MB." }),
);
await start("ERLens", 4103);
