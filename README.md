# Neon Rift

A dependency-free Space Invaders-style browser game with neon pseudo-3D visuals, particles, perspective grid, sound effects, keyboard controls, and touch controls.

## Play locally

Open `index.html` in a browser, or serve the folder with any static file server.

## Run with Docker

```sh
docker build -t neon-rift .
docker run --rm -p 8080:8080 neon-rift
```

Open <http://localhost:8080>.

## Controls

- Move: Left/Right arrows or A/D
- Fire: Space, Up arrow, or W
- Pause: P
- Touch controls appear automatically on touch devices
