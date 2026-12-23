# Orbital Data Center

An interactive, client-side 3D digital twin and mission-operations prototype for a low-Earth-orbit (LEO) satellite data center constellation. Built with React, TypeScript, Three.js (`@react-three/fiber`), Tailwind CSS, Zustand, Recharts, and `@react-pdf/renderer`.

> **Note:** Runs 100% standalone in the browser with zero backend, zero API keys, and zero external data services. All orbital tracks, thermal/power balances, and telemetry streams are deterministic synthetic simulations based on standard first-order physics.

---

## Visual Walkthrough

### 1. Constellation Overview (`/fleet`)
Global 3D LEO constellation of **50 satellites across 5 orbital planes** (550 km shell, 53° inclination) and **25 ground stations**, with live inter-satellite links (ISL), geometric line-of-sight downlinks, workload queues, and rolling fleet telemetry.

![Constellation Overview](docs/screenshots/01-fleet-constellation.png)

### 2. Satellite Exterior & Surface Thermal Map (`/sat/23`)
Close-up 3D spacecraft model with sun-tracking solar wings, radiator panels (supporting both bus-mounted and yoke-shadowed radiator geometries), interactive orbit-phase scrubbing across daylit/umbra windows, and a real-time GLSL thermal / solar-flux shader.

![Satellite Exterior Thermal View](docs/screenshots/02-satellite-exterior.png)

### 3. Exploded Pressurized Module Interior (`/sat/23/interior`)
Exploded 3D interior showing **12 liquid-cooled server racks** (96 compute nodes), dual supply/return cooling manifolds with animated coolant pulses, power distribution unit (PDU), battery bank, and hover-sampled rack/server thermal telemetry.

![Exploded Satellite Interior](docs/screenshots/03-satellite-interior.png)

### 4. Ground Station Sky View (`/ground/NYC`)
Wide-FOV (140°) topocentric sky view looking radially outward from any of the 25 ground stations, tracking passing satellites in real time alongside active downlink beams, pass schedules, edge buffers, and backhaul metrics.

![Ground Station Topocentric Sky View](docs/screenshots/04-ground-station.png)

### 5. Thermal Prediction Cockpit (`/sat/23/predict`)
Four-panel monitoring layout combining a toggleable 3D interior/exterior thermal model, a 2D per-rack thermal elevation grid, a zoomable 1D power-and-thermal nodal topology diagram, and a 5-minute least-squares outlet temperature & compute-derating forecast.

![Thermal Prediction Cockpit](docs/screenshots/05-thermal-prediction.png)

### 6. Parametric Thermal & Orbital Simulator (`/sat/23/simulate`)
Interactive engineering sandbox for tuning radiator fin geometry, extrusion profiles (`flat`, `half_cyl`, `trapezoidal`, `honeycomb`), internal coolant channels, IT rack load, pump/chiller capacity, and battery sizing — with live 3D shader coupling, full-orbit temperature/SoC sweep charts, and client-side PDF report export.

![Parametric Thermal Simulator](docs/screenshots/06-parametric-simulator.png)

### 7. Autonomous Operations Workflow (`/sat/23/automaintenance`)
Multi-agent incident-response playback illustrating how 12 onboard and ground-linked agents across 5 layers (Control, Perception, Cognition, Actuation, Record) detect, diagnose, contain, verify, and archive an on-orbit thermal anomaly. Click any agent or edge to inspect structured payloads and subsystem previews.

![Autonomous Operations Workflow](docs/screenshots/07-autonomous-ops.png)

---

## Features & Architecture

- **100% Client-Side Simulation Engine (`src/sim/`, `src/store/`)**
  - Deterministic seeded Ornstein–Uhlenbeck telemetry generator (`ou.ts`, `rng.ts`, `seed.ts`)
  - Analytical circular LEO propagation, geometric line-of-sight horizon (`acos(R/r)`), topocentric ENU projection, and Earth umbra cylinder checks (`orbits.ts`, `topocentric.ts`, `umbra.ts`)
  - Rolling 600-sample per-rack thermal history with OLS linear forecast and compute throttle curve (`predict.ts`)
  - First-order steady-state pump / chiller / radiator bottleneck model with full-orbit phase sweep (`state/simParams.ts`)
- **Procedural 3D WebGL Scenes (`src/scenes/`)**
  - Custom GLSL thermal & solar-flux shaders with floating-origin rendering and logarithmic depth buffering for true Earth-to-spacecraft scale
  - Offline world coastline geometry bundled via `world-atlas` + `topojson-client`
- **Keyboard Shortcuts**
  - `[` / `]` — Toggle left / right HUD columns
  - `H` — Toggle thermal heatmap overlay (Satellite & Interior views)
  - `E` — Toggle exploded hull view (Interior view)
  - `R` — Reset 3D camera framing
  - `Space` — Pause / resume simulation clock
  - `?` — Open shortcut legend

---

## Quick Start

Requires **Node.js 20+** and **npm**.

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in any WebGL-capable browser.

### Production Build & Preview

```bash
npm run build
npm run preview
```

---

## Tech Stack

| Layer | Libraries |
| --- | --- |
| UI & Routing | React 19, TypeScript, React Router v7, Tailwind CSS |
| 3D & Shaders | Three.js, `@react-three/fiber`, `@react-three/drei`, custom GLSL |
| State & Charts | Zustand, Recharts, custom Canvas sparklines |
| Geospatial & Export | `world-atlas`, `topojson-client`, `@react-pdf/renderer` |
| Build Tooling | Vite 8, ESLint |
