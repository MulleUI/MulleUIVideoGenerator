# Coding a demo

#### The HTML5 canvas you already know, mapped onto MulleGraphics

For someone who can write a `canvas` script and wants to write a frame script
without reading C. Every call below was run through the binary and its pixels
read back before it was written down.

## One script, one frame

``` js
var ctx = $('cgContext');

ctx.fillStyle = "#101820";
ctx.fillRect( 0, 0, width, height);

ctx.fillStyle = "#e6b400";
ctx.beginPath();
ctx.arc( width / 2 + Math.sin( time) * 80, height / 2, 40, 0, Math.PI * 2, true);
ctx.fill();
```

``` sh
mulle-sde run -- --frames 120 --output demo.avi mydemo.js
```

The script is read from disk on every frame and the canvas is cleared to black
before each run, so a script draws its whole frame from scratch. `var ctx =
$('cgContext')` is a lookup, keep it at the top.

| global   | value                                                      |
|----------|------------------------------------------------------------|
| `frame`  | frames drawn so far, `0` on the first                      |
| `time`   | `frame / fps`, in seconds, so a run is reproducible        |
| `fps`    | `--fps`                                                     |
| `width`  | canvas width in points (= pixels in the movie)             |
| `height` | canvas height                                               |
| `print()`| one line on stdout, good for a number you want to see       |

`Math.random` is seeded once per process: random per run, repeatable with
`--seed n`.

## Geometry

MulleCG's geometry types are `CGPoint { x, y }`, `CGSize { width, height }` and
`CGRect { origin, size }`. A script never builds them. Where C passes a
`CGRect`, the script passes the four numbers in `CGRectMake` order — the same
four numbers HTML5 takes:

| C                                        | JavaScript                   |
|------------------------------------------|------------------------------|
| `CGRectMake( 10, 20, 300, 200)`          | `10, 20, 300, 200`           |
| `CGRect r; r.origin.x`                   | the 1st argument             |
| `CGRect r; r.origin.y`                   | the 2nd argument             |
| `CGRect r; r.size.width`                 | the 3rd argument             |
| `CGRect r; r.size.height`                | the 4th argument             |
| `CGPointMake( 10, 20)`                   | `10, 20`                     |
| `CGSizeMake( 300, 200)`                  | `300, 200`                   |
| `CGRectMake( 0, 0, w, h)` (whole canvas) | `0, 0, width, height`        |

So a rect is always an argument list of four, a point two, a size two, and a
point comes before its size. Nothing is allocated and nothing is returned.

- The origin is the **top left**, x grows right, y grows **down**, exactly like
  HTML5 and not like CG's bottom-left default. `fillText( t, x, 40)` puts the
  baseline at row 40 of the image.
- One unit is one pixel of the movie. `width` and `height` never change during
  a run.
- Angles are radians (`Math.PI`, `Math.PI / 2`, ...). `cgDegToRad( 45)` if you
  think in degrees.
- Coordinates are floats and stay floats; a half pixel is a legit position.

## Canvas methods, one for one

| HTML5 canvas                          | here                                  | note |
|---------------------------------------|---------------------------------------|------|
| `fillRect( x, y, w, h)`               | same                                  | `fillStyle` |
| `strokeRect( x, y, w, h)`             | same                                  | `strokeStyle`, `lineWidth` |
| `clearRect( x, y, w, h)`              | same                                  | fills the rect with the background, black |
| `beginPath()` / `closePath()`         | same                                  | |
| `moveTo( x, y)` / `lineTo( x, y)`     | same                                  | |
| `arc( cx, cy, r, a0, a1, ccw)`        | same                                  | `ccw` is honoured with the opposite sense, see `demo/kitchensink.js` |
| `arcTo( x1, y1, x2, y2, r)`           | same                                  | |
| `bezierCurveTo( c1x, c1y, c2x, c2y, x, y)` | same                             | |
| `quadraticCurveTo( cx, cy, x, y)`     | same                                  | |
| `rect( x, y, w, h)`                   | same                                  | adds to the path |
| `ellipse( cx, cy, rx, ry, ...)`       | `cgEllipse( ctx, cx, cy, rx, ry)`     | adds to the path |
| `fill()`                              | same                                  | `fillStyle`, even-odd via `cgPathWinding` |
| `stroke()`                            | same                                  | `strokeStyle`, `lineWidth`, `lineCap`, `lineJoin` |
| `clip()`                              | `cgScissor( ctx, x, y, w, h)`         | `cgIntersectScissor`, `cgResetScissor` |
| `save()` / `restore()`                | same                                  | transform, style, font |
| `translate( x, y)` / `rotate( a)` / `scale( sx, sy)` | same                    | radians |
| `transform( a, b, c, d, e, f)`        | same                                  | multiplies |
| `setTransform( a, b, c, d, e, f)`     | same                                  | resets first |
| `createLinearGradient( x0, y0, x1, y1)` | same                                | `addColorStop( 0, c)` and `( 1, c)` |
| `createRadialGradient( cx, cy, r0, cx, cy, r1)` | same                       | both centres the same point |
| `createPattern( image, "repeat")`     | same                                  | image loaded with the same repetition |
| `drawImage( img, dx, dy)`             | same                                  | `img.width`/`.height` used 1:1 |
| `drawImage( img, dx, dy, dw, dh)`     | same                                  | scaled, ratio yours |
| `drawImage( img, sx, sy, sw, sh, dx, dy, dw, dh)` | same                       | source rect first, as in HTML5 |
| `fillText( text, x, y)`               | same                                  | y is the baseline, `fillStyle` is the colour |
| `measureText( text)`                  | same                                  | returns `{ width }` |
| `getImageData( x, y, w, h)`           | same                                  | returns `{ width, height, data }` |
| `putImageData( img, dx, dy)`          | same                                  | writes it back, ignoring transform, alpha and composite |

`ctx.width` and `ctx.height` are on the canvas object as well.

## Canvas properties

Everything is set with `obj.property = value`, applied immediately, and rolled
back by `restore()`.

| property | values |
|-------------------------------|-----------------------------------------------|
| `fillStyle`                   | colour string, gradient, pattern |
| `strokeStyle`                 | colour string, gradient, pattern |
| `globalAlpha`                 | `0.0` … `1.0` |
| `globalCompositeOperation`    | `"source-over"`, `"source-in"`, `"source-out"`, `"source-atop"`, `"destination-in"`, `"destination-out"`, `"destination-atop"`, `"lighter"`, `"copy"`, `"xor"` |
| `lineWidth`                   | points |
| `lineCap`                     | `"butt"`, `"round"`, `"square"` |
| `lineJoin`                    | `"miter"`, `"round"`, `"bevel"` |
| `miterLimit`                  | number |
| `font`                        | `"<size>px <face>"`, e.g. `"17px sans"` |
| `textAlign`                   | `"left"`, `"start"`, `"center"`, `"right"`, `"end"` |

## Colours

Anywhere a colour is wanted, a string works, and the string is parsed the way a
browser parses it:

``` js
"red"                 // name
"#f00"                // 3 digits
"#e6b400"             // 6 digits
"rgb( 0, 0, 255)"
"rgba( 0, 0, 0, 0.5)" // 50% black, composited
```

`fillStyle` is the text colour too — there is one colour for fill and for
text, and `cgText` and `fillText` both draw in it — which is why text is drawn
after the background.

For the `cg*` globals, which take a colour object, the constructors are:

``` js
cgRGBf( r, g, b)              // 0.0 … 1.0
cgRGBAf( r, g, b, a)
cgHSL( hue, saturation, lightness)   // hue 0.0 … 1.0
cgLerpRGBA( c0, c1, 0.5)      // halfway between two colours
CGColorMakeWithUTF8String( "steelblue")
```

## The `cg*` globals

The same drawing, in the shape MulleCG has it: the context is the first
argument, there are no objects and no properties. Useful when a script already
holds the context and does not want to switch styles around.

``` js
var ctx = $('cgContext');

cgFillColor( ctx, cgRGBf( 1, 0, 0));
cgRoundedRect( ctx, 24, 24, 200, 60, 12);
cgFill( ctx);
```

| global | HTML5 canvas equivalent |
|--------------------------------------------|-------------------------------------|
| `cgFillColor( ctx, c)` / `cgStrokeColor( ctx, c)` | `fillStyle` / `strokeStyle` |
| `cgFillPaint( ctx, p)` / `cgStrokePaint( ctx, p)` | gradient or pattern style |
| `cgGlobalAlpha( ctx, a)`                   | `globalAlpha` |
| `cgGlobalCompositeOperation( ctx, op)`     | `globalCompositeOperation` (a `CGCompositeOperation*` constant) |
| `cgStrokeWidth( ctx, w)`                   | `lineWidth` |
| `cgLineCap( ctx, CGLineCapRound)`          | `lineCap` |
| `cgPathWinding( ctx, CGPathFillStyleHole)` | even-odd fill |
| `cgSave( ctx)` / `cgRestore( ctx)`         | `save` / `restore` |
| `cgTranslate( ctx, x, y)` / `cgRotate( ctx, a)` / `cgScale( ctx, sx, sy)` | same |
| `cgTransform( ctx, a, b, c, d, e, f)` / `cgResetTransform( ctx)` | `transform` / identity |
| `cgSkewX( ctx, a)` / `cgSkewY( ctx, a)`    | shear |
| `cgBeginPath( ctx)` / `cgClosePath( ctx)`  | same |
| `cgMoveTo( ctx, x, y)` / `cgLineTo( ctx, x, y)` | same |
| `cgQuadTo( ctx, cx, cy, x, y)` / `cgBezierTo( ctx, c1x, c1y, c2x, c2y, x, y)` | same |
| `cgArc( ctx, cx, cy, r, a0, a1, ccw)` / `cgArcTo( ctx, x1, y1, x2, y2, r)` | same |
| `cgRect( ctx, x, y, w, h)`                 | `rect` |
| `cgRoundedRect( ctx, x, y, w, h, r)`       | `roundRect` |
| `cgRoundedRectVarying( ctx, x, y, w, h, r1, r2, r3, r4)` | per-corner radii; the Cairo backend approximates them with their average, so keep them equal when the picture has to match |
| `cgCircle( ctx, cx, cy, r)` / `cgEllipse( ctx, cx, cy, rx, ry)` | circle, ellipse |
| `cgFill( ctx)` / `cgStroke( ctx)`          | `fill` / `stroke` |
| `cgScissor( ctx, x, y, w, h)` / `cgIntersectScissor( ...)` / `cgResetScissor( ctx)` | `clip()` and clipping off |
| `cgLinearGradient( ctx, x0, y0, x1, y1, c0, c1)` | `createLinearGradient` in one call |
| `cgRadialGradient( ctx, cx, cy, r0, r1, c0, c1)` | `createRadialGradient` in one call |
| `cgImagePattern( ctx, ox, oy, ex, ey, angle, image, alpha)` | rotated image pattern |
| `cgText( ctx, x, y, text)`                 | `fillText` (face and size come from `ctx.font`) |
| `cgTextBox( ctx, x, y, breakRowWidth, text)` | [wrapped paragraph](#text-layout) |
| `cgTextColor( ctx, fg, bg)`                | text colour, and the colour behind the glyphs |
| `cgTextLineHeight( ctx, 1.45)`             | row step of `cgTextBox` |
| `setTextAlign( ctx, CGTextAlignLeft)`      | horizontal anchor, no `cg` prefix |
| `cgGetImageData( ctx, x, y, w, h)`         | `getImageData` |
| `cgPutImageData( ctx, img, dx, dy)`        | `putImageData` |
| `cgDegToRad( deg)`                         | degrees to radians |

The constants are globals too: `CGCompositeOperation*`, `CGLineCap*`,
`CGTextAlign*`, `CGPathFillStyle*`. `NULL` is `0`, `YES` and `NO` are booleans.

## Text

`ctx.font = "<size>px <face>"` selects size and face in one string. Eight faces
are compiled into the library and need no file: `sans`, `sans-bold`,
`sans-italic`, `mono`, `symbols`, `symbols2`, `icons` (entypo) and `emoji`
(Noto Emoji, monochrome). Any other name is looked up in the system fonts.

``` js
ctx.font      = "20px sans";
ctx.fillStyle = "#f1faee";
ctx.fillText( "frame " + frame, 24, height - 24);   // y is the baseline

var m = ctx.measureText( "frame 17");
ctx.fillRect( 24, height - 64, m.width, 2);          // measureText() -> { width }
```

A face from a font file, by `loadFont( path, name)`; the returned name is what
`ctx.font` wants and what you can print:

``` js
var face = loadFont( "demo/fonts/font.ttf", "demo");

ctx.font = "48px " + face;
ctx.fillText( "loaded from a file", 24, 80);
```

See `demo/font.js` for the same line at five sizes and `demo/layout.js` for a
box measured around a moving label.

### Text layout

`cgTextBox` breaks a paragraph at word boundaries so that no row is wider than
`breakRowWidth`, and steps down by `fontSize * lineHeight`:

``` js
var ctx = $('cgContext');

ctx.font = "17px sans";        // the globals take face and size from here
cgTextLineHeight( ctx, 1.45);  // row step = fontSize * 1.45
cgFillColor( ctx, cgRGBf( 0.11, 0.10, 0.09));
cgTextBox( ctx, 48, 120, 420, paragraph);
```

The face is whatever `ctx.font` selected last, so a `loadFont` face works here.
`demo/layout.js` wraps the same text into a wide and a narrow column and draws
a guide at each break width.

`ctx.textAlign` anchors the horizontal end of a `fillText` run; it also centres
the line vertically on `y` instead of putting the baseline there, so pick one
of the two conventions and stay with it.

## Images

`loadImage( path)` reads the file through `CGImage` once and keeps it, so the
call in a frame script is a lookup:

``` js
var ctx    = $('cgContext');
var seal   = loadImage( "demo/texture.png");     // 128x127
var tiles  = loadImage( "demo/texture.png", "repeat");

ctx.drawImage( seal, 24, 24);                    // 1:1
ctx.drawImage( seal, 24, 200, 256, 254);         // scaled, ratio yours
ctx.drawImage( seal, 0, 0, 64, 64,               // source rect ...
                     300, 200, 128, 127);        // ... then destination

ctx.fillStyle = ctx.createPattern( tiles, "repeat");
ctx.fillRect( 0, 0, width, height);
```

`image.width`, `image.height` and `image.flags` describe the decode; `image`
is `undefined` when the file is not readable, so a demo can say so on the
canvas. Rotating a texture is a transform around it, `drawImage` only knows the
rect it fills:

``` js
ctx.save();
   ctx.translate( cx, cy);
   ctx.rotate( time);
   ctx.drawImage( seal, -64, -63.5, 128, 127);   // centred on the origin
ctx.restore();
```

`demo/texture.js` is exactly that: one decode, a fitted copy and five turning
copies.

## Pixels

`getImageData` reads the canvas back, so a script can assert on what it drew:

``` js
var img  = ctx.getImageData( 0, 0, width, height);
var i    = ( y * img.width + x) * 4;
var r    = img.data[ i], g = img.data[ i + 1], b = img.data[ i + 2], a = img.data[ i + 3];
```

`data` is a flat array of straight (unpremultiplied) RGBA bytes, 0…255, first
row first. A 1x1 read is the cheapest assertion:

``` js
var d = ctx.getImageData( 4, 4, 1, 1).data;
print( "tl " + d[0] + "," + d[1] + "," + d[2] + "," + d[3]);
```

`test/60-texture` does this for four quadrants of a 32x32 texture, unscaled and
scaled, and pins the numbers.

`putImageData( img, dx, dy)` is the other direction: it takes the same
`{ width, height, data }` object and replaces those canvas pixels.

``` js
var block = { width: 2, height: 2, data: [ 255,0,0,255,   0,255,0,255,
                                           0,0,255,255,  255,255,255,128 ]};

ctx.putImageData( block, 10, 20);

// only part of it, the way a browser's dirty rect works
ctx.putImageData( block, 40, 20, 1, 1, 1, 1);
```

It writes in device pixels and ignores everything the canvas is set to: the
transform, `globalAlpha` and `globalCompositeOperation` do not apply, and a
pixel with alpha 128 replaces the destination and stays at 128 rather than
blending into it. The style of the script is untouched, so the `fillStyle` from
before the call is still the one the next `fillRect` uses. A block that is
partly outside the canvas is clipped. `test/70-put-image-data` writes a block,
reads every pixel back and asserts on the RGBA values.

## Frame emission and the run

Every drawn frame goes into the movie. `$('control')` lets a script decide:

``` js
var control = $('control');

[control setAutomaticEmission: false];   // only frames with [control emit] count
[control emit];                          // keep this frame
[control hold];                          // drop it
[control setClearsFramebuffer: NO];      // keep the previous frame, overdraw
[control clear];                         // wipe once, before the next frame
[control quit];                          // end the run, finalize the movie
```

`[obj selector: argument]` is an Objective-C message; the object comes from
`$('name')`. Booleans stay booleans, so `NO` and `YES` are the words to use.

`--no-clear` is the same as `setClearsFramebuffer: NO` from the command line,
and `demo/screensaver.js` is the effect it is for: a translucent veil per frame
and everything drawn earlier fading into a trail.

## Recipes

| want | write |
|------|-------|
| full background | `ctx.fillStyle = c; ctx.fillRect( 0, 0, width, height);` |
| vertical gradient | `var g = ctx.createLinearGradient( 0, 0, 0, height); g.addColorStop( 0, a); g.addColorStop( 1, b); ctx.fillStyle = g;` |
| rounded box | `cgFillColor( ctx, c); cgRoundedRect( ctx, x, y, w, h, 12); cgFill( ctx);` |
| spinning shape | `ctx.save(); ctx.translate( cx, cy); ctx.rotate( time); draw at 0, 0; ctx.restore();` |
| onion skin | overdraw: `ctx.globalAlpha = 0.05; ctx.fillRect( 0, 0, width, height); ctx.globalAlpha = 1;` |
| text box around a label | `var m = ctx.measureText( s); ctx.fillRect( x - 8, y - 22, m.width + 16, 30);` |
| cut a hole | `cgPathWinding( ctx, CGPathFillStyleHole)` with two `cgRoundedRect` paths, then `cgFill` |
| pixel perfect edges | `Math.round` the x, y, w, h arguments |
| repeat a sheet across the page | `ctx.fillStyle = ctx.createPattern( loadImage( p, "repeat"), "repeat")` |
| typed out text | `s.substring( 0, Math.floor( time * 20))` and draw with `ctx.fillText` |
| deterministic screensaver | `--seed 42` and `Math.random` |

## The demos in this checkout

| file | what it shows |
|------|----------------|
| `demo/frame.js` | the minimum: background, a turning shape, a caption |
| `demo/anim5.js` | gradient, transforms, bezier and arc paths, stroke, alpha, `measureText` |
| `demo/plasma.js` | a per-pixel plasma background with text typed over it |
| `demo/texture.js` | `loadImage` + `drawImage`, scaled and rotated |
| `demo/kitchensink.js` | the NanoVG kitchensink: graph, colour wheel, eyes, widget panel, paragraph |
| `demo/font.js` | `loadFont`, five sizes, `measureText` |
| `demo/layout.js` | `cgTextBox` wrapping into two break widths |
| `demo/screensaver.js` | `--no-clear` overdraw with a drifting veil |
| `demo/setup.js` | globals and a palette prepared once for the other demos |

## Where the numbers come from

`test/` runs the same scripts with `--snapshot` or `--frames 1` and pins stdout,
so `frame.stdout` files are worked examples of the drawing above — with pixel
values, not intentions.
