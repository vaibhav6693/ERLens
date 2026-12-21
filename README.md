# ERLens · ER Diagram to JSON Converter

A local React editor with an Express upload API and Python computer vision worker. Convert printed Chen diagrams into labeled nodes, bounding boxes and undirected edges. Inspect detections over the original image and correct OCR labels before downloading the graph.

**[Live demo ↗](https://erlens-production.up.railway.app)** &nbsp; · &nbsp; [Run locally](#run-locally) &nbsp; · &nbsp; [Test runs](https://github.com/vaibhav6693/ERLens/actions/workflows/test.yml)

Choose **Convert diagram** on the built-in sample. Rename Student to Learner and check the JSON tab. Six edges still point to the same node IDs.

![ERLens sample analysis](preview.jpg)

## From pixels to a graph

```mermaid
flowchart TD
    A["PNG or JPEG"] --> B["Express upload checks"]
    B --> C["OpenCV contours and shape classification"]
    C --> D["Mask borders and read labels with Tesseract"]
    C --> E["Check straight connectors between symbol pairs"]
    D --> F["Nodes and edges"]
    E --> F
    F --> G["Review labels and export JSON"]
```

**Read the code** · [Vision pipeline](diagram.py) · [Upload API](server.js) · [Review editor](app.jsx) · [Integration tests](api.test.js)

## Run locally

Install Node.js 24, Python 3.12 and Tesseract OCR with English language data. Make sure `tesseract --version` works in the same terminal. On Ubuntu use `sudo apt install tesseract-ocr`. On Windows add the Tesseract installation directory to PATH.

1. Create an environment with `python -m venv .venv`. Activate with `.venv\Scripts\Activate.ps1` in Windows PowerShell or `source .venv/bin/activate` on Linux/macOS.
2. Run `python -m pip install -r requirements.txt` and `npm ci`. If necessary set PYTHON in .env to the absolute path of the environment's Python executable.
3. Run `npm start` and visit http://127.0.0.1:4103. Run `npm test` to exercise upload, OCR, graph extraction and invalid input handling.

## Demo and API

Select Convert diagram. The university example contains two entities, four attributes, one relationship and six connections. Hover over a result, rename Student to Learner and inspect the JSON tab. Labels can change without breaking edge references.

```sh
curl http://127.0.0.1:4103/sample.png -o school.png
curl -F "image=@school.png" http://127.0.0.1:4103/api/convert
```

Each node has an id, kind, label and box in [left, top, width, height] pixels. Each edge is a pair of node IDs. A relationship is a diamond node linked to its participating entities.

## Algorithm and limits

OpenCV uses Otsu thresholding and contour hierarchy to find closed interiors. Polygon corners and area relative to the bounding box distinguish rectangles, ellipses and diamonds. An eroded mask excludes the border before Tesseract reads each label. For each compatible pair, the worker computes boundary intersections and checks ink coverage along a straight segment. The pair search scales quadratically with symbol count.

Designed for printed dark outlines on white, horizontal English labels and straight center-aligned connectors. Crossings, elbows, skew, handwriting and crow's-foot tables can produce missing or incorrect detections. No cardinality inference. Check edges manually against the input. The sample is a regression fixture, not an accuracy benchmark. Limits include 5 MB, 12 megapixels, 32 symbols, two concurrent workers and a 30-second worker timeout.

## Hosted demo

The Docker image includes English OCR and the Python worker. Use non-sensitive diagrams. Try the built-in sample first.
