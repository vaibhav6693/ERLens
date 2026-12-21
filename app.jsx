import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import "./style.css";
createRoot(document.getElementById("root")).render(<App />);
import {
  ScanLine,
  Upload,
  Download,
  Copy,
  Scan,
  FileJson,
  Check,
} from "lucide-react";
const kinds = {
  entity: "#245bca",
  attribute: "#098675",
  relationship: "#d66c14",
};
function App() {
  const [file, setFile] = useState(null),
    [url, setUrl] = useState("/sample.png"),
    [graph, setGraph] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [tab, setTab] = useState("Review"),
    [focus, setFocus] = useState(""),
    [copied, setCopied] = useState(false);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(url);
    },
    [url],
  );
  function choose(f) {
    if (busy) return;
    setError("");
    setGraph(null);
    setTab("Review");
    setFile(f);
    setUrl(f ? URL.createObjectURL(f) : "/sample.png");
  }
  async function convert() {
    setBusy(true);
    setError("");
    setGraph(null);
    setTab("Review");
    try {
      const body = new FormData();
      body.append(
        "image",
        file || (await (await fetch("/sample.png")).blob()),
        "diagram",
      );
      const res = await fetch("/api/convert", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (!data.nodes.length)
        throw Error(
          "No symbols detected. Use a higher-resolution Chen diagram.",
        );
      setGraph(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const json = JSON.stringify(graph, null, 2);
  return (
    <main>
      <header>
        <div className="logo">
          <ScanLine />
          ERLens
        </div>
        <small>Diagram tools &nbsp; / &nbsp; Chen notation</small>
      </header>
      <div className="row">
        <div>
          <h1>ER diagram to JSON</h1>
          <p>Extract symbols and connections, then review the labels.</p>
        </div>
        <button className="primary" disabled={busy} onClick={convert}>
          <Scan />
          {busy ? "Reading diagram…" : "Convert diagram"}
        </button>
      </div>
      <div className="workspace">
        <section>
          <div className="row">
            <b>{file?.name || "University · sample.png"}</b>
            <div className="group">
              {file && (
                <button disabled={busy} onClick={() => choose(null)}>
                  Sample
                </button>
              )}
              <label className="btn group">
                <Upload size={17} />
                Upload
                <input
                  hidden
                  disabled={busy}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    if (e.target.files[0]) choose(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
          <div
            className="board"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0]);
            }}
          >
            <div className="paper">
              <img src={url} alt="Input diagram" />
              {graph?.nodes.map(({ id, kind, box: [x, y, w, h] }) => (
                <span
                  key={id}
                  style={{
                    left: (x / graph.width) * 100 + "%",
                    top: (y / graph.height) * 100 + "%",
                    width: (w / graph.width) * 100 + "%",
                    height: (h / graph.height) * 100 + "%",
                    borderColor: kinds[kind],
                    background: kinds[kind] + (focus === id ? "44" : "10"),
                  }}
                >
                  <i style={{ background: kinds[kind] }}>{id}</i>
                </span>
              ))}
            </div>
          </div>
          <div className="row">
            {Object.keys(kinds).map((k) => (
              <b key={k} style={{ color: kinds[k] }}>
                {k} {graph?.nodes.filter((n) => n.kind === k).length}
              </b>
            ))}
          </div>
        </section>
        <section>
          <div className="row">
            <div className="group">
              {["Review", "JSON"].map((t) => (
                <button
                  className={tab === t ? "active" : ""}
                  key={t}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {graph && (
              <div className="group">
                <button
                  aria-label="Copy JSON"
                  onClick={async () => {
                    await navigator.clipboard.writeText(json);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1400);
                  }}
                >
                  {copied ? <Check /> : <Copy />}
                </button>
                <a
                  aria-label="Download JSON"
                  download="schema.json"
                  href={
                    "data:application/json;charset=utf-8," +
                    encodeURIComponent(json)
                  }
                >
                  <Download />
                </a>
              </div>
            )}
          </div>
          {!graph ? (
            <center>
              <FileJson size={44} />
              <h2>
                {busy ? "Detecting shapes and text…" : "Ready to convert"}
              </h2>
              <p className={error ? "error" : ""}>
                {error ||
                  "Try the sample or drop a PNG or JPEG onto the canvas."}
              </p>
            </center>
          ) : tab === "JSON" ? (
            <pre>{json}</pre>
          ) : (
            <div className="list">
              {graph.nodes.map((n) => (
                <div
                  key={n.id}
                  className="row"
                  onMouseEnter={() => setFocus(n.id)}
                  onMouseLeave={() => setFocus("")}
                >
                  <b style={{ color: kinds[n.kind] }}>
                    {n.id} · {n.kind}
                  </b>
                  <input
                    aria-label={n.id}
                    value={n.label}
                    placeholder="Enter label"
                    onChange={(e) =>
                      setGraph({
                        ...graph,
                        nodes: graph.nodes.map((a) =>
                          a === n ? { ...n, label: e.target.value } : a,
                        ),
                      })
                    }
                  />
                </div>
              ))}
              <h2>Connections · {graph.edges.length}</h2>
              {graph.edges.map((pair) => (
                <p key={pair.join()}>
                  {pair
                    .map(
                      (id) => graph.nodes.find((n) => n.id === id).label || id,
                    )
                    .join(" ↔ ")}
                </p>
              ))}
            </div>
          )}
        </section>
      </div>
      <small>
        Best results with dark outlines, white backgrounds and straight
        connectors. Up to 5 MB and 12 megapixels. Images are processed in
        memory.
      </small>
    </main>
  );
}
