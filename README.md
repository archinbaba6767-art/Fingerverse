# FINGERVERSE

**An interactive, browser-based AR hand-tracking canvas powered by MediaPipe and the Web Audio API.**

Turn your webcam into a touchless playground for **art, music, shapes, and—soon—chess, games, and more**. Zero build steps. Zero external npm dependencies. Video stays on your device.

![Node >= 18](https://img.shields.io/badge/Node-%3E%3D18-339933?logo=node.js&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-a855f7)
![MediaPipe Hand Tracking](https://img.shields.io/badge/Tracking-MediaPipe-22d3ee)
![Web Audio API](https://img.shields.io/badge/Audio-Web%20Audio%20API-7c3aed)

---

## ✨ Current Features

### Four Interactive Modes
| Mode | What You Can Do |
| :--- | :--- |
| **Shapes** | Pinch empty space to spawn & drag-resize 12 2D shapes and 4 rotating 3D wireframes (`Cube`, `Sphere`, `Pyramid`, `Torus`). Customize colour, opacity, size, and texture (`solid`, `stripes`, `grid`). |
| **Strings** | Pinch with both hands simultaneously to stretch glowing virtual strings across the screen. Move your fingertips across them to pluck notes pitched inversely to string length, with vibration physics, ripples, and haptics. |
| **Draw** | Pinch to paint glowing freehand strokes directly in the air with your chosen colour. |
| **Piano** | Play an 8-key C-major keyboard along the bottom of the screen. Each finger triggers a different synth waveform (`sawtooth`, `triangle`, `sine`, `square`). |

### Gesture Controls
| Gesture | Action |
| :--- | :--- |
| **Pinch** (thumb + index) | Create shapes, grab & move, draw strokes, or place strings (both hands) |
| **Fist** | Grab and move an existing shape |
| **Open palm** | Release a held shape |
| **Both hands holding** | Resize and rotate the selected shape |
| **Peace sign** | Cycle to the next mode |
| **Three fingers** | Delete the selected shape |

### Built-In Tools
- **Live Camera & Tracking Panel**: Flip camera, mirror toggle, smoothing slider, pinch sensitivity slider, skeleton/joint/coordinate/particle toggles.
- **Web Audio Synth**: Dual-oscillator synth with lowpass filter envelope, master dynamics compressor, volume, duration, and pitch controls.
- **Scene Management**: Undo/Redo (up to 60 snapshots), Reset, **Save/Load** (syncs to backend with automatic `localStorage` fallback), and **Save PNG** export.

---

## 🚀 Quick Start

### Requirements
- **Node.js ≥ 18**
- A webcam and a modern browser (Chrome, Edge, Safari, or Firefox)
- Internet connection on first load (MediaPipe hand-tracking assets load from a CDN)

### Run Locally
```bash
npm start
# or
node server.js
```

Open **`http://localhost:3000`** in your browser, click **Start camera**, and allow camera access.

### Configuration
Customize the server binding with environment variables:

```bash
PORT=8080 HOST=127.0.0.1 npm start
```

> **Note:** Browsers require `http://localhost` or **HTTPS** for `getUserMedia` camera access. Plain `http://<LAN-IP>:<port>` works for viewing, but camera capture requires HTTPS.

---

## 🗂️ Project Structure

```text
Fingerverse/
├── fingerverse.html   # Single-file frontend (UI, MediaPipe tracking, Canvas renderer, Web Audio synth)
├── server.js          # Zero-dependency Node.js HTTP server & scene persistence API
├── package.json       # Scripts & Node engine requirement (no runtime dependencies)
└── data/scenes/       # Auto-created JSON storage for saved scenes
```

### Backend API
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Health check returning server status and timestamp |
| `/api/scenes` | `GET` | List saved scenes |
| `/api/scenes` | `POST` | Save a scene JSON payload (up to 5 MB) |
| `/api/scenes/:id` | `GET` | Load a saved scene by ID |
| `/api/scenes/:id` | `DELETE` | Delete a saved scene by ID |

---

## 🔭 Vision & Future Goals

The long-term goal of **Fingerverse** is to evolve from an AR hand-tracking sandbox into a **general-purpose touchless interaction platform** for everyday play, creativity, and learning—using only a standard webcam.

### Planned Experiences
- ♟️ **Chess** — Play touchless AR chess in the air with pinch-to-pick/place pieces, legal-move highlighting, capture animations, and optional bot/multiplayer play.
- 🎵 **Music** — Expand beyond C-major into minor, pentatonic, and chromatic scales, octave switching, note labels, multi-instrument racks, loop recording, and MIDI export.
- 🎮 **Games** — Build hand-tracked arcade and party games (air hockey, fruit slicing, target shooters, rhythm games, and tabletop board games).
- 🎨 **Drawing & 3D Art** — Add brush width, eraser, layers, stroke simplification, 3D X-axis tilt rotation, and richer shading/textures.

### Platform Roadmap
- **Mouse & Touch Fallback**: Use every mode seamlessly even without a camera.
- **Keyboard Shortcuts**: `Ctrl+Z` / `Ctrl+Y`, `Delete`, `Esc`, and `1`–`4` mode switching.
- **Double-Pinch Actions**: Wire the already-detected double-pinch gesture to quick actions (e.g., duplicate shape).
- **Performance Mode**: Adaptive `shadowBlur`/FX quality toggle for smooth mobile FPS.
- **Modular Architecture**: Split `fingerverse.html` into maintainable ES modules (`tracking`, `audio`, `renderer`, `modes`, `app`).
- **Offline Support**: Self-hostable MediaPipe assets and SRI integrity hashes.
- **Scene Slots & JSON Import/Export**: Named save slots and shareable `.json` scene files.

---

## 🔒 Privacy & Security

- **Local Video Only**: Your webcam feed is processed entirely in the browser and is never uploaded or recorded by the server.
- **Hardened Local Server**: `server.js` enforces path-traversal protection, case-insensitive blocking of server internals (`/server.js`, `/package.json`, `/data`, dotfiles), null-byte rejection, payload size caps, and `Permissions-Policy: camera=(self)`.
