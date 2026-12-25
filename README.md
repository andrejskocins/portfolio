# Andrejs Kocins: portfolio

My portfolio as a working Windows 95 desktop. Windows can be dragged, resized and minimised, and most projects open as programs you can try.

**Live site:** https://andrejskocins.github.io/portfolio/

## Programs

| Program | What it is |
|---|---|
| Bioreactor | The real dashboard from a DTU group project, on simulated data |
| Matcher | Simplified consultant matching demo with invented people |
| FSMD Sim | Step through state machines described in XML |
| ESP32 Server | A simulated board controlled from a retro browser |
| Solar buoy | Animated buoy with simulated power and gyroscope readings |
| CS50 Gallery | Screenshots of three Django apps |
| MS-DOS | The portfolio as a command line |
| Ship It, Minesweeper | Games |
| Guestbook | Opens an e-mail until its backend is deployed |

## Run it locally

There is no build step. Serve the folder and open http://localhost:8765:

```
python -m http.server 8765
```

## How it is built

- `index.html`: the desktop, window manager and page content.
- `apps/`: one plain JavaScript file per program. Each registers itself on `window.AK.apps` with an icon, a size and a `mount()` function.
- `guestbook-server/`: optional Cloudflare Worker for public guestbook entries. See its [README](guestbook-server/README.md).
- `support.js`, `vendor/`: the small runtime that renders `index.html` with React.
