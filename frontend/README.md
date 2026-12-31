# Sign Subtitles frontend

This is a plain HTML, CSS, and JavaScript app. It has two browser pages:

- `index.html` — live camera preview, ASL subtitle area, and point-only sample recording.
- `train.html` — trains and evaluates the six-label TensorFlow.js model using approved examples.

## Run it

From the repository root, start the API in one terminal:

```powershell
uvicorn backend.app.main:app --port 8000
```

In a second terminal, start the static server:

```powershell
python -m http.server 5500
```

Open these pages in Google Chrome:

- `http://localhost:5500/frontend/index.html`
- `http://localhost:5500/frontend/train.html`

The camera needs browser permission. The camera stream is never saved; recordings contain landmark points only. Until a model is trained and its files are available at `http://localhost:8000/model/`, the app reports “Model not trained yet.”

## Files

- `js/config.js` — API and model constants.
- `js/camera.js` — camera stream, MediaPipe hand and pose tracking, and point drawing.
- `js/features.js` — vision contract normalization into 144 values per frame.
- `js/recorder.js` — three-second countdown, 30-frame capture, and API upload.
- `js/predictor.js` — TensorFlow.js model loading and subtitle acceptance rules.
- `js/main.js` — app page interactions.
- `js/train.js` — model training page and S4 evaluation.
