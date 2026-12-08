# Thumbnail Arrows for Photoshop

A Photoshop script that adds an editable vector arrow to your thumbnail, with a live-preview dialog. Draw a path and the arrow follows it, or just aim it with Angle and Length.

[![Support on Ko-fi](https://img.shields.io/badge/Support%20on-Ko--fi-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/martin8041)

![The seven built-in styles](docs/styles-preview.png)

## Styles

Classic, Swoosh, Hand-drawn, Block, Curved Pointer, Double and Neon. Change anything you like (fill and outline colour, thickness, head size and width, taper, wobble, drop shadow, glow), then click **Save...** to keep it as your own style.

## Follow a path

![Arrows following hand-drawn Pen paths](docs/path-mode-preview.png)

Before you run the script, draw a path with the Pen tool set to *Path* mode, or select a saved path in the Paths panel. The arrow follows the path and points toward the last point you drew. A two-click straight line can be curved with **Bend**. The Work Path is deleted afterwards (optional); saved paths are never deleted.

With no path, the arrow is centred on the canvas, or on your marquee selection if you have one.

The result is one shape layer with layer styles, made in a single undo step, so you can still Ctrl+T it or change its fill and outline afterwards.

## Install

Download **`ThumbnailArrows-x.y.zip`** from the [latest release](https://github.com/martin8041/ps-thumbnail-arrows/releases/latest) and unzip it.

**Windows:** right-click `install.ps1` > **Run with PowerShell** (it asks for admin to copy into Photoshop's Scripts folder), then restart Photoshop. The tool is under **File > Scripts > Thumbnail Arrows**. For a hotkey: Edit > Keyboard Shortcuts > Application Menus > File > Scripts.

**Without installing (any OS):** File > Scripts > Browse... and pick `Thumbnail Arrows.jsx`.

Settings and your saved styles are kept in `%APPDATA%\ThumbnailArrows\settings.txt`.

## Support the project

If it speeds up your thumbnails, you can [buy me a coffee on Ko-fi](https://ko-fi.com/martin8041).

## Licence

MIT, see [LICENSE](LICENSE).
