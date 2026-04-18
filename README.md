# Snack Dash

Snack Dash is a simple browser arcade game built as a vibe coding project with plain HTML, CSS, and JavaScript.

## Live demo

Play here: [https://snack-game-one.vercel.app](https://snack-game-one.vercel.app)

Repository: [https://github.com/adityakukade32/vibe-coding-project-one](https://github.com/adityakukade32/vibe-coding-project-one)

## Overview

Move the tray, catch falling snacks, build your combo, and avoid spicy chili hazards. The game is lightweight, fast to open, and runs fully in the browser with no build step required.

The goal is to keep the project easy to understand for anyone who wants to clone it, run it locally, change the gameplay, and push their own version.

## Features

- Falling snack catcher gameplay
- Score, combo, lives, and best score tracking
- Best score saved in `localStorage`
- Keyboard, touch, and on-screen button controls
- Pause and resume support
- Optional sound toggle
- Responsive layout for desktop and mobile

## Tech stack

- HTML5
- CSS3
- Vanilla JavaScript
- Canvas API
- Vercel for hosting

## Project structure

```text
.
|-- index.html
|-- styles.css
|-- script.js
|-- README.md
`-- .gitignore
```

## Run locally

Clone the repository:

```sh
git clone https://github.com/adityakukade32/vibe-coding-project-one.git
cd vibe-coding-project-one
```

Open `index.html` directly in a browser, or run a static server:

```sh
python3 -m http.server 8010
```

Then visit `http://localhost:8010`.

## Controls

- Move: arrow keys, `A` / `D`, touch drag, or the on-screen buttons
- Pause: spacebar or the Pause button
- Sound: music-note button

## Deployment

The project is deployed on Vercel:

[https://snack-game-one.vercel.app](https://snack-game-one.vercel.app)

To deploy your own version:

```sh
npx vercel@latest deploy --prod
```

## Future ideas

- Add difficulty levels
- Add more snack types and effects
- Add a start menu with theme choices
- Add a leaderboard
- Add GitHub Pages as a secondary hosting option
