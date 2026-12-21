# Bauble Christmas card builder

Turn a photo into glass baubles hanging on a wooden tree outline, on a background taken from the photo's colours, then download the card as a PNG for email.

**Live:** https://hendrikodito.github.io/christmas-card-builder/

No build step, no dependencies: it is one `index.html` plus two images in `assets/`.

## How to make a card

### 1. Open the page
The editor is on the right, the card preview on the left. The card starts with the default campus photo already cut into baubles.

![Overview](docs/01-overview.jpg)

### 2. Choose your photo (optional)
- Click **Upload your Christmas day**, or drag a photo anywhere onto the page.
- No photo handy? **Use demo landscape** loads a generated scene.

The photo appears under **2 · Fill the tree**. The card background colour is picked from it automatically.

### 3. Snip your own baubles (optional)
Click and drag on the photo to draw a circle; release and that circle hangs on the tree as a bauble. Drag baubles on the card to move them; click one and press **Delete selected** to remove it.

If nothing appears, the tree is full: press **Clear** (or delete a few baubles) first.

![Snipping baubles](docs/02-snip.jpg)

### 4. Generate
**Generate** fills the tree with random snips from your photo, with random sizes and positions. Press it again for a different tree.

![Generated tree](docs/03-generate.jpg)

### 5. Colour and text
- **Background colour**: click the colour bar to override the automatic colour.
- **Text**: the greeting line and the sign-off (the green dot is always added).

### 6. Download
At the bottom of the editor:
- **Download PNG** saves `christmas-card.png` (1200 × 1600 px).
- **Preview GIF** builds the animation and plays it in a pop-up (with its file size) so you can check it before saving. Close with the button, Esc, or by clicking outside.
- **Download animated GIF** saves `christmas-card.gif` (480 × 640 px, 2.4 s loop, about 1.3 MB): the baubles sway like pendulums and the star twinkles. The first frame is the finished static card, so email clients that show only the first frame (e.g. Outlook desktop) still look right.

![Colour, text and export](docs/04-colour-text-export.jpg)

## Using the card in an email
Email clients need images at a public `https://` address (or attached inline). A ready-made template is in [`email/christmas-email.html`](email/christmas-email.html): put your PNG at `email/christmas-card.png`, then point the `<img src>` at where it is hosted.

## Assets

| File | Used for |
| --- | --- |
| `assets/default-landscape.jpg` | Default photo (falls back to a generated landscape if missing) |
| `gif-encoder.js` | Built-in GIF encoder used by the GIF download (no external libraries) |
| `assets/enzyme-logo-transparent.png` | "powered by" logo, bottom right of the card |

## Run locally

```bash
python3 -m http.server 8000
```
Then open http://localhost:8000. (Opening `index.html` directly also works, but some browsers block the default photo from `file://`.)

## Deploy to GitHub Pages
Settings → Pages → **Deploy from a branch** → `main` / `/ (root)`. Needs admin rights on the repo.
