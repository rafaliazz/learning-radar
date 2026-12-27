# Learning Radar

What I'm learning, in the style of the [Thoughtworks Technology Radar](https://www.thoughtworks.com/radar).

**Live: [rafaliazz.github.io/learning-radar](https://rafaliazz.github.io/learning-radar/)**

[![My learning radar](docs/img/screenshot.png)](https://rafaliazz.github.io/learning-radar/)

Each blip is a tool, technique, platform or language, placed by how much I rely on it:

- **Adopt:** I use it confidently; it's my default.
- **Trial:** using it in real projects and building experience.
- **Assess:** exploring it: reading, tutorials, small experiments.
- **Hold:** deliberately paused, or not worth my time right now.

Click a blip for my notes on it.

## How it works

No frameworks, no build step, no dependencies: plain HTML, CSS and JavaScript drawing an SVG.

- `docs/radar.csv` holds the data, in the [Build Your Own Radar](https://github.com/thoughtworks/build-your-own-radar) CSV format (`name,ring,quadrant,isNew,status,description`), so it can also be loaded into Thoughtworks' own tool.
- `docs/` is the read-only viewer published on GitHub Pages.
- `editor.html` and `server.mjs` are the local editor. They stay out of the published site.

## Editing

Needs Node.js 20.11 or newer.

```sh
node server.mjs        # editor at http://localhost:4321, public view at /view
node server.mjs test   # CSV round-trip self-check
```

Saving in the editor writes `docs/radar.csv`. Commit and push it to update the live radar.
