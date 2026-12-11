# War-3D-simulation-game

Turn-based strategy for 2 to 4 players on one phone: connect dots to claim land, pick a capital, then fight on land, sea, underwater and in the air.

Files

File
What it does
index.html
Page shell, loads Three.js from a CDN and the two scripts
css/style.css
Layout, colours, light/dark theme, buttons
js/game.js
All rules: line drawing, capitals, economy, buildings, tanks, ships, subs, planes, computer opponents, plus the 2D board and control panels
js/view3d.js
The 3D cube (Three.js): draws the game state, camera, layer toggles, tap picking
README.md
This file

How the two scripts talk

game.js owns the game state (G) and exposes it as window.SQ. After every redraw it calls window.onSquaresRender(). view3d.js rebuilds the 3D scene from SQ.G and sends taps back through SQ.boxClick / airClick / navClick / waterClick. The 3D view never changes rules.

Run it

• Locally: python3 -m http.server in this folder, then open http://localhost:8000
• GitHub Pages: repo Settings > Pages > Deploy from branch main, folder / (root). Open the link it shows.

Controls

• Dots and capital phases use the flat 2D board. The 3D cube appears when the war starts. The top-right button switches 2D/3D.
• Drag to rotate, pinch to zoom, two fingers to pan. Tap a unit or highlighted square to act, same as the 2D panels.
• Air / Surface / Depth buttons hide a layer. White squares show where the selected unit can go, red where it can attack, yellow marks the selected unit.

Modes

Friend (same phone), vs Computer (Easy), vs Claude (Hard). Claude mode only works inside claude.ai; on GitHub it falls back to the Easy computer.

Reporting bugs

Send a screenshot or short video plus: which mode, which tab (Troops/Tanks/Navy/Air), what you tapped, what you expected.

Tuning numbers

Costs and stats live near the top of the unit code in js/game.js: COST, TK, UT (ships and subs), AT (planes).
