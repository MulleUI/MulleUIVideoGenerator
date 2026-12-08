# Coding a demo

A frame script is a JavaScript file that the generator runs once per frame. There
is no compile step: the file is read from disk again on every frame, so saving an
edit changes the running render. This is a small tutorial first, then a reference
grouped by what the call does.

The calls below are the whole of what a frame script can reach: the `cg*` globals
and the methods, whether the demos and `test/` happen to use them or not. A table
leads with the `cg*` call, names the method on the context in the column before
HTML5, and marks a spelling that does not exist with `—`. The last column names
the canvas call only where it differs from what you write here; `same` means
identical name and arguments.

## A first frame

Start with three handles. `$()` looks a host object up by name: `app` is the
running generator, `ctx` is the drawing context, and `ctx.canvas` is the surface
it draws into.

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;
```

The run counters are messages on the app and the page size is on the canvas,
read once at the top. Paint the background: colours are objects here, not
strings, and `cgRGBf` takes three components from `0` to `1`. `width` and
`height` never change during a run:

``` js
cgFillColor( ctx, cgRGBf( 0.06, 0.09, 0.13));
cgRect( ctx, 0, 0, width, height);
cgFill( ctx);
```

Draw a shape. A path is built and then filled, and the context is cleared to
black before every run, so a script draws its whole frame from scratch:

``` js
cgFillColor( ctx, cgRGBf( 0.9, 0.71, 0));
cgBeginPath( ctx);
cgArc( ctx, width / 2 + Math.sin( time) * 80, height / 2, 40, 0, Math.PI * 2, true);
cgFill( ctx);
```

Write a line of text. `cgText` takes the text last and its `y` is the baseline.
Text does not use the fill colour: `cgTextColor` sets the glyph colour and the
colour behind the glyphs.

``` js
cgFontSize( ctx, 20);
cgFontFace( ctx, "sans");
cgTextColor( ctx, cgRGBf( 0.95, 0.98, 0.93), cgRGBf( 0.06, 0.09, 0.13));
cgText( ctx, 24, height - 24, "frame " + frame);
```

That is a whole demo. The four pieces together, in `mydemo.js`:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

cgFillColor( ctx, cgRGBf( 0.06, 0.09, 0.13));
cgRect( ctx, 0, 0, width, height);
cgFill( ctx);

cgFillColor( ctx, cgRGBf( 0.9, 0.71, 0));
cgBeginPath( ctx);
cgArc( ctx, width / 2 + Math.sin( time) * 80, height / 2, 40, 0, Math.PI * 2, true);
cgFill( ctx);

cgFontSize( ctx, 20);
cgFontFace( ctx, "sans");
cgTextColor( ctx, cgRGBf( 0.95, 0.98, 0.93), cgRGBf( 0.06, 0.09, 0.13));
cgText( ctx, 24, height - 24, "frame " + frame);
```

Every call in it is a global. The next section spells the same drawing with
methods.

### Running it

``` sh
mulle-sde run -- --frames 120 --output demo.avi mydemo.js
```

`--frames 120` draws 120 frames and writes them to `demo.avi`. Give a recording
a frame limit: the movie index is written when the loop ends, so a run that is
never stopped never produces a playable file.

The same demo as a five second loop:

``` sh
mulle-sde run -- --width 480 --height 360 --frames 60 --fps 30 \
                 --output-fps 12 --output first-frame.gif mydemo.js
```

![the first frame demo looping: a gold circle sweeps across a dark blue page, with the frame counter advancing in the bottom left](images/first-frame.gif)

`--frames 60` at `--output-fps 12` writes sixty GIF frames over five seconds,
while `--fps 30` still draws the circle at thirty frames per second. The caption
counts drawn frames, so it advances between GIF frames. To freeze one moment
instead, `--start-frame 40 --snapshot first-frame.png` writes the frame at
forty.

### The same thing as methods

A drawing call exists a second time as a method on the context: the `cg` prefix
goes, the context argument goes, and a colour changes from an object to a string:

``` js
cgRect( ctx, 10, 10, 50, 50);                // global, context first
ctx.rect( 10, 10, 50, 50);                   // method, on the context

cgFillColor( ctx, cgRGBf( 0.9, 0.71, 0));    // colour object
ctx.fillStyle = "#e6b400";                   // colour string
```

The name is the global's, without `cg`, and the arguments keep their order: `cgBeginPath( ctx)` is `beginPath()`, `cgFill( ctx)` is `fill()`, `cgMoveTo( ctx, x, y)` is `moveTo( x, y)`, `cgTranslate( ctx, x, y)` is `translate( x, y)`, and `cgSave( ctx)` / `cgRestore( ctx)` are `save()` / `restore()`. Both spellings draw the same pixels and mix freely in one script — `demo/kitchensink.js` does. The reference below leads with the global and notes the method where one exists.

The rule has exceptions, so the tables below do not make you derive anything: the
`cg*` call is in the first column, the bare method name in the one before HTML5,
and a `—` says that spelling does not exist. The exceptions are the names that do not
derive — `fillText` becomes `cgText` and takes the text last, the bezier
shortcuts are `cgQuadTo` and `cgBezierTo`, and the gradient constructors also
take the two end colours — and the calls that exist only on one side. Methods
without a global: `clearRect`, `drawImage`, `measureText`, `createPattern`,
`setTransform`. Globals without a method: `cgCircle`, `cgEllipse`, the rounded
rects, `cgScissor`, `cgBoxGradient`, and the setting calls whose property is
spelled differently or not there at all.

## Two demos, line by line

These are in the checkout and they are short enough to read in full. The listings
skip the leading comment block of each file, the code is as it runs.

### `demo/frame.js`

The smallest complete demo: five rings turning at different speeds over a white
page, with a caption that proves the frame counter moves.

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "white";
ctx.fillRect( 0, 0, width, height);

// a slow sweep, so a still image still shows that time advances
var x = width / 2 + Math.sin( time * 1.5) * width / 4;
var y = height / 2 + Math.cos( time * 2.0) * height / 4;

for( var i = 0; i < 5; i++)
{
   ctx.save();
      ctx.translate( x, y);
      ctx.rotate( time * (0.4 + i * 0.1) + i);
      ctx.fillStyle = palette[ i];
      ctx.beginPath();
      ctx.arc( 0, 0, radius - i * 9, 0, Math.PI * 2, true);
      ctx.fill();
   ctx.restore();
}

ctx.fillStyle = "black";
ctx.font = "20px sans";
ctx.fillText( "frame " + frame + "  t " + time.toFixed( 2) + "s", 20, height - 20);
```

``` sh
mulle-sde run -- --setup demo/setup.js --frames 90 demo/frame.js
```

The same demo as a five second loop:

``` sh
mulle-sde run -- --setup demo/setup.js --width 480 --height 360 \
                 --frames 50 --fps 30 --output-fps 10 --output frame.gif demo/frame.js
```

![demo/frame.js looping: five concentric rings in the palette colours sweep around a white page, with a caption counting frames and time](images/frame.gif)

The rings sweep around the page while the caption counts up, because `time` is
`frame / fps`. `--output-fps 10` keeps every third drawn frame, so the loop is
small enough for a page but still moves smoothly. `--start-frame` moves `time`
with `frame`, so a still taken at frame 30 is the frame the movie would have
shown and not a renamed first frame.

What to take from it:

- `save()` and `restore()` wrap each ring. Every ring is drawn at `0, 0` because
  `translate()` moved the origin to the centre of the sweep, and `restore()` puts
  the origin back before the next ring. Without the pair the origins would pile
  up and the rings would march off the page.
- `time` and `frame` are the same counter in different units: `time` is smooth
  in seconds, `frame` is exact. The caption uses both, and `toFixed( 2)` keeps
  it from growing a long tail of digits.
- `palette` and `radius` are not in this file. They come from `demo/setup.js`,
  which `--setup` ran once before the first frame, and without that flag the
  first frame throws a `ReferenceError` and the page stays empty. That is the
  `--setup` case from `### State between frames`.

### `demo/anim5.js`

Five frames on purpose: a smoke test for the canvas side of the generator. It
turns the frame counter into a parameter `t` that runs from 0 on the first frame
to 1 on the last, so the animation has a beginning and an end.

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

// --frames drives the animation, so the number is not repeated here. A run
// without a limit (0) or a one frame snapshot (1) keeps the five frame default.
var n       = [app frameLimit];
if( n < 2)
   n = 5;

var t       = frame / (n - 1);   // 0.0 on the first frame, 1.0 on the last
var turned  = t * Math.PI / 2;   // a quarter turn over the whole run

// background: a vertical gradient, so a flat fill can not hide the fact that
// a frame was drawn at all
var sky = ctx.createLinearGradient( 0, 0, 0, height);
sky.addColorStop( 0, "#0b1d33");
sky.addColorStop( 1, "#2e5f78");
ctx.fillStyle = sky;
ctx.fillRect( 0, 0, width, height);

// a rotating, shrinking square, drifting to the right
ctx.save();
   ctx.translate( width * (0.25 + 0.5 * t), height * 0.35);
   ctx.rotate( turned);
   ctx.scale( 1 - 0.4 * t, 1 - 0.4 * t);
   ctx.fillStyle = "#e6b400";
   ctx.globalAlpha = 0.85;
   ctx.fillRect( -40, -40, 80, 80);
   ctx.globalAlpha = 1.0;
ctx.restore();

// a ball on an arc path, plus a bezier tail that grows with t
var cx = width / 2;
var cy = height * 0.35;
var angle = -Math.PI / 2 + t * Math.PI * 2;

ctx.beginPath();
ctx.arc( cx, cy, 90, 0, Math.PI * 2, true);
ctx.lineWidth = 2;
ctx.strokeStyle = "#6fa8c0";
ctx.stroke();

ctx.beginPath();
ctx.moveTo( cx, cy);
ctx.bezierCurveTo( cx + 40, cy - 60 * t,
                   cx + 90, cy + 60 * t,
                   cx + 130 * t, cy);
ctx.lineWidth = 4;
ctx.strokeStyle = "#a8dadc";
ctx.stroke();

ctx.save();
   ctx.translate( cx + Math.cos( angle) * 90, cy + Math.sin( angle) * 90);
   ctx.fillStyle = palette[ (frame % 5)];
   ctx.beginPath();
   ctx.arc( 0, 0, 16, 0, Math.PI * 2, true);
   ctx.fill();
ctx.restore();

// a progress bar, so the five frames can be told apart at a glance
ctx.fillStyle = "#12313f";
ctx.fillRect( 40, height - 70, width - 80, 12);
ctx.fillStyle = "#e63946";
ctx.fillRect( 40, height - 70, (width - 80) * (frame + 1) / n, 12);

// text, both drawn and measured
ctx.font = "18px sans";
ctx.fillStyle = "white";
ctx.fillText( "frame " + frame + "/" + n + "  t " + t.toFixed( 2), 40, height - 30);

var label = "quarter turn";
var bounds = ctx.measureText( label);
if( bounds)
   ctx.fillText( label, width - 40 - bounds.width, height - 30);

```

``` sh
mulle-sde run -- --setup demo/setup.js --frames 5 --fps 10 \
                 --width 480 --height 360 --output anim5.avi demo/anim5.js
```

The same five frames as a one second loop:

``` sh
mulle-sde run -- --setup demo/setup.js --width 480 --height 360 \
                 --frames 5 --fps 5 --output anim5.gif demo/anim5.js
```

![demo/anim5.js looping: the square turns and shrinks, the ball orbits the ring, and the progress bar fills over five frames](images/anim5.gif)

The caption counts from `frame 0/5` to `frame 4/5`, and the red bar fills one
fifth at a time, because `t` is `frame / (n - 1)` and nothing else: the canvas is
cleared before every frame and the whole picture is drawn again from those
numbers, so nothing carries over from the previous frame. The last frame is the
one with the square turned a quarter and the bar full.

What to take from it:

- `t = frame / (n - 1)` is the whole animation parameter. A script with a known
  length divides the frame counter rather than accumulating state, so frame 0
  draws the start, `n - 1` draws the end, and a re-render looks the same.
- The gradient is an object, not a string: `createLinearGradient`, two
  `addColorStop`, then assign it to `fillStyle`.
- `save()` and `restore()` around `translate`/`rotate`/`scale` keep the square's
  transform away from the ball and the progress bar. A transform is not undone
  by drawing something else.
- Paths are rebuilt per frame: `beginPath`, `arc`, `stroke` for the ring, and a
  second `beginPath`/`moveTo`/`bezierCurveTo`/`stroke` for the tail. The path
  does not remember the previous frame's points.
- `measureText` returns `{ width }`, which is how the right-hand label sits
  against the right margin without a guessed constant.

`n` is not a literal because the run length is readable: `[app frameLimit]`
is what `--frames` was given, so the same script stretches to twenty frames when
the command line asks for twenty. The guard is for the two runs where the number
cannot divide an animation: `0` means no limit, and a snapshot reports `1`
because that run draws a single frame. Both fall back to the five frame default,
and `--frames 5` reproduces the movie the README talks about.

`demo/plasma.js` and `demo/texture.js` are the same shape with more of the page
filled: per-pixel data in the one, `loadImage` and `drawImage` in the other.

## The run

A frame script reads the run through the app and the canvas. The values are
fetched once at the top:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;
```

| value      | where            | meaning |
| ---------- | ---------------- | ------------------------------------------------------------- |
| `frame`    | `[app frame]`    | frames drawn so far, `0` on the first |
| `time`     | `[app time]`     | `frame / fps`, in seconds, so a run is reproducible |
| `fps`      | `[app fps]`      | `--fps` |
| `width`    | `canvas.width`   | canvas width in points (= pixels in the movie) |
| `height`   | `canvas.height`  | canvas height |
| `print()`  | the global       | one line on stdout, good for a number you want to see |

`Math.random` is seeded once per process: random per run, repeatable with
`--seed n`.

### State between frames

The interpreter and its global scope live as long as the run, so a global keeps
its value from one frame to the next. Only a script that assigns a literal again
loses it:

``` js
var x = 0;                 // the literal wins on every run
x = x + 1;
print( "x=" + x);          // 1, 1, 1
```

Take the previous value and update it instead:

``` js
var n = ( typeof n === "undefined" ? 0 : n) + 1;
print( "n=" + n);          // 1, 2, 3
```

`var trail = trail || []` is the same idea for an object, and the usual way to
build up state:

``` js
var trail = trail || [];

trail.push( { x: width / 2 + Math.cos( time) * 120,
              y: height / 2 + Math.sin( time) * 120 });
if( trail.length > 40)
   trail.shift();
```

There is no `this` in a frame script — it is `null` and `this.x` throws — no
`window` and no storage object. Globals are the storage, and a property of one of
them works the same way:

``` js
var state = state || {};

state.hits = ( state.hits || 0) + 1;
```

A `--setup` script is the tidier place for state, and for anything expensive that
should not be rebuilt per frame. It runs once before the first frame and again
only when its file changes, in the same interpreter, so what it defines is there
for every frame:

``` sh
mulle-sde run -- --setup demo/setup.js --frames 90 --output demo.avi demo/frame.js
```

`demo/setup.js` declares the palette and the radius that `demo/frame.js` uses.
State declared there survives the frames, but not an edit of the file: the setup
script is re-run when it changes, and its `var n = 0` starts the count over.

Nothing survives the run itself. A new process starts with an empty global scope
and the app's `frame` starts at `--start-frame`, so the same script with the
same `--seed` renders the same movie twice.

### What stops a run

A script is a frame callback, not a program. It runs from top to bottom once per
frame with a fresh run of the file, and it never "finishes": there is no duration, no last
frame and no end of an animation that the generator knows about. A run is
therefore endless unless something stops it, and there are only four things that
do:

| stops the run                    | where |
| -------------------------------- | ------------------------------------------ |
| `--frames` / `--render-frames`   | the command line, `0` means no limit |
| `[app quit]`                     | the script |
| a write failure                  | `--output` or `--serve` |
| a script error                   | only with `--strict` |

`--frames 0` is the default, so a run outlives the animation. `--frames` and
`--start-frame` do not rewind anything either: `frame` and `time` count up for
as long as the process lives, so frame 500 is frame 500 whether a bounded run or
an endless one drew it.

`--start-frame n` starts the run at frame `n`: `frame` and `time` begin there
and the frames before it are neither drawn nor written. A long animation can be
looked at the interesting moment instead of being rendered from zero (`time` is
still `frame / fps`, so a run of `n` frames takes `n / fps` seconds and not
`(start + n) / fps`).

That is what `--serve` relies on: a preview runs until the viewer or the
generator is closed. A recording cannot rely on it, so give a movie a `--frames`
limit instead of closing the process.

Since the counters only grow, "looping" is not something the generator does: it
will happily draw frame 100000, it just will not draw frame 0 again. A script
that wants the same pictures to recur has to say so itself.

### `$('app')`

Every drawn frame goes into the movie. The app object decides which frames are
kept, stops the run, and carries the counters the script reads:

``` js
var app = $('app');

[app frame];                             // frames drawn so far
[app time];                              // frame / fps, in seconds
[app fps];                               // --fps
[app setAutomaticEmission: false];       // only frames with [app emit] count
[app emit];                              // keep this frame
[app hold];                              // drop it
[app setClearsFramebuffer: NO];          // keep the previous frame, overdraw
[app clear];                             // wipe once, before the next frame
[app quit];                              // end the run, finalize the movie

var budget = [app frameLimit];           // what --frames was given, 0 = none
```

`[obj selector: argument]` is an Objective-C message; host objects come from
`$('name')`. Booleans stay booleans, so `NO` and `YES` are the words to use.

This object is not the context: it takes no drawing calls. `ctx` is the drawing
handle, and `ctx.canvas` is the size it draws into.

`--no-clear` is the same as `setClearsFramebuffer: NO` from the command line, and
`demo/screensaver.js` is the effect it is for: a translucent veil per frame and
everything drawn earlier fading into a trail.

### Sandbox mode

Sandboxing is on by default. It keeps the `app` and `ctx` API, but `app`
answers only the selectors in the table above, class sends such as
`[NSObject new]` are refused, and the `objc_*` helpers are removed. `loadImage`
and `loadFont` may only read files below the working directory. Pass
`--no-sandbox` when a script needs the rest of the bridge or a file outside
that directory.

This is access control for the JavaScript API, not an operating-system
sandbox. It does not cap CPU, memory or output size; run an untrusted render in
a separate process or container when those matter.

### Repeating motion

Take the current frame modulo the length of the cycle in frames, and the
remainder is a phase that runs from 0 to 1 and starts over. That is the whole
trick, and it inherits the exactness of the counter: no drift, no accumulated
rounding, and frame 0 and frame `period` are the same phase.

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

var period = fps * 4;                       // one cycle every four seconds
var phase  = ( frame % period) / period;    // 0.0 .. 1.0, then around again
var angle  = phase * Math.PI * 2;           // one turn per cycle

// a full repaint, because the canvas is cleared before every frame anyway
var sky = ctx.createLinearGradient( 0, 0, 0, height);
sky.addColorStop( 0, "#0b1d33");
sky.addColorStop( 1, "#2e5f78");
ctx.fillStyle = sky;
ctx.fillRect( 0, 0, width, height);

ctx.fillStyle = "#e6b400";
ctx.beginPath();
ctx.arc( width / 2 + Math.cos( angle) * width / 3,
         height / 2 + Math.sin( angle) * height / 3, 18, 0, Math.PI * 2, true);
ctx.fill();

// the phase and not the frame number, so the label repeats with the motion
ctx.fillStyle = "white";
ctx.font = "20px sans";
ctx.fillText( phase.toFixed( 2), 24, 32);
```

## The drawing space

One unit is one pixel of the movie, `width` and `height` from `ctx.canvas` never
change during a run, and a half pixel is a legitimate position. A script never builds a point or
a rectangle: where a C function takes a `CGRect`, the script passes its four
numbers in `x, y, width, height` order, and where it takes a point, two.

``` js
ctx.fillRect( 10, 20, 300, 200);      // x, y, width, height
ctx.drawImage( seal, 0, 0, 64, 64, 300, 200, 128, 127);   // point, size, point, size
```

The origin is the top left corner, x grows to the right and y grows **down**. So
a small y is near the top, and a caption sits 24 pixels above the bottom edge:

``` js
ctx.fillText( "frame " + frame, 24, height - 24);
```

Angles are radians; `Math.PI` is half a turn. Two globals convert, but a quarter
turn is missing from the pair:

| `cg*` call                 | what it returns, measured                    | `ctx` method | HTML5 canvas |
| -------------------------- | -------------------------------------------- | ------------ | -------------- |
| `cgDegToRad( 90)`          | `0`, where `Math.PI / 2` is what you want    | —            | none |
| `cgDegToRad( 180)`         | `1.5708`, where `Math.PI` is what you want   | —            | none |
| `cgRadToDeg( Math.PI)`     | `270`, where `180` is what you want          | —            | none |

`cgDegToRad` maps `d` to `d * Math.PI / 180 - Math.PI / 2` and `cgRadToDeg` undoes
that offset, so the two agree with each other and with nothing else. Multiply by
hand when the angle has to be the angle: `radians = degrees * Math.PI / 180`.

## Colours

Where a property or a method wants a colour, a string works, and the string is
parsed the way a browser parses it:

``` js
"red"                 // name
"#f00"                // 3 digits
"#e6b400"             // 6 digits
"rgb( 0, 0, 255)"
"rgba( 0, 0, 0, 0.5)" // 50% black, composited
```

`fillStyle` is the colour of `fillText`, and text is drawn after the background.
The global `cgText` is not the same: it draws in the text colour, set with
`cgTextColor( ctx, fg, bg)`.

The `cg*` globals take a colour object instead of a string, so they need a
constructor:

``` js
cgRGBf( r, g, b)              // 0.0 … 1.0
cgRGBAf( r, g, b, a)
cgHSL( hue, saturation, lightness)   // hue 0.0 … 1.0
cgLerpRGBA( c0, c1, 0.5)      // halfway between two colours
CGColorMakeWithUTF8String( "steelblue")
```

## Drawing

Everything in this section is called on the context: `ctx.fillRect( 0, 0, w,
h)`, `ctx.fillStyle = c`. Every table here leads with the `cg*` call, context
first, and names the method on the context in the column before HTML5.

### Rectangles, paths and shapes

| `cg*` call                                               | what it does                                                                                                               | `ctx` method                                   | HTML5 canvas |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| `cgRect( ctx, x, y, w, h)` + `cgFill( ctx)`              | fills the rect in `fillStyle`                                                                                              | `fillRect`                                     | same |
| `cgRect( …)` + `cgStroke( ctx)`                          | strokes it in `strokeStyle`                                                                                                | `strokeRect`                                   | same |
| —                                                        | fills the rect with the background, black                                                                                  | `clearRect`                                    | same |
| `cgBeginPath( ctx)`                                      | starts a new path                                                                                                          | `beginPath`                                    | same |
| `cgClosePath( ctx)`                                      | closes it back to its first point                                                                                          | `closePath`                                    | same |
| `cgMoveTo( ctx, x, y)`                                   | a point on the path                                                                                                        | `moveTo`                                       | same |
| `cgLineTo( ctx, x, y)`                                   | a segment to that point                                                                                                    | `lineTo`                                       | same |
| `cgArc( ctx, cx, cy, r, a0, a1, ccw)`                    | an arc on the path                                                                                                         | `arc`                                          | `arc`, with `ccw` reversed |
| `cgArcTo( ctx, x1, y1, x2, y2, r)`                       | a corner round the point `x1, y1`                                                                                          | `arcTo`                                        | same |
| `cgBezierTo( ctx, c1x, c1y, c2x, c2y, x, y)`             | a cubic bezier                                                                                                             | `bezierCurveTo`                                | same |
| `cgQuadTo( ctx, cx, cy, x, y)`                           | a quadratic bezier                                                                                                         | `quadraticCurveTo`                             | same |
| `cgRect( ctx, x, y, w, h)`                               | adds a rect to the path                                                                                                    | `rect`                                         | same |
| `cgFill( ctx)`                                           | fills the path                                                                                                             | `fill`                                         | same |
| `cgStroke( ctx)`                                         | strokes the path                                                                                                           | `stroke`                                       | same |
| `cgEllipse( ctx, cx, cy, rx, ry)`                        | an ellipse on the path                                                                                                     | —                                              | `ellipse`, without rotation or arc angles |
| `cgCircle( ctx, cx, cy, r)`                              | a circle on the path                                                                                                       | —                                              | a full `arc` |
| `cgRoundedRect( ctx, x, y, w, h, r)`                     | a rounded rect on the path                                                                                                 | —                                              | `roundRect` |
| `cgRoundedRectVarying( ctx, x, y, w, h, r1, r2, r3, r4)` | per-corner radii; the NanoVG backend draws each corner separately | —                                              | `roundRect` with an array |
| `cgPathWinding( ctx, CGPathFillStyleHole)`               | even-odd fill rule for the next fill                                                                                       | —                                              | `fill( "evenodd")` |
| `cgScissor( ctx, x, y, w, h)`                            | clips to the rect                                                                                                          | —                                              | `clip()`, but takes the rect |
| `cgIntersectScissor( ctx, x, y, w, h)`                   | narrows the current clip                                                                                                   | —                                              | none |
| `cgResetScissor( ctx)`                                   | clipping off                                                                                                               | —                                              | none |

There is no `ctx.ellipse`, no `ctx.circle` and no `ctx.roundRect`: those shapes
are globals only, which is why their `ctx` column is `—`.

### State and transform

These are set on the context too: `ctx.globalAlpha = 0.5`, `ctx.translate( …)`.
A transformation applies immediately and is rolled back by `restore()`.

| `cg*` call                              | what it does                                      | `ctx` method                          | HTML5 canvas |
| --------------------------------------- | ------------------------------------------------- | ------------------------------------- | ---------------- |
| `cgSave( ctx)` / `cgRestore( ctx)`      | push / pop transform, style, font                 | `save` / `restore`                    | same |
| `cgTranslate( ctx, x, y)`               | moves the origin                                  | `translate`                           | same |
| `cgRotate( ctx, a)`                     | rotates, radians                                  | `rotate`                              | same |
| `cgScale( ctx, sx, sy)`                 | scales, negative flips                            | `scale`                               | same |
| `cgTransform( ctx, a, b, c, d, e, f)`   | multiplies the current transform                  | `transform`                           | same |
| —                                       | resets it first                                   | `setTransform`                        | same |
| `cgResetTransform( ctx)`                | identity                                          | —                                     | `resetTransform` |
| `cgSkewX( ctx, a)` / `cgSkewY( ctx, a)` | shear                                             | —                                     | none |
| `cgShapeAntiAlias( ctx, NO)`            | anti-aliasing of strokes and fills, on by default | —                                     | none |
| `cgBezierTessellation( ctx, 24)`        | how many segments a curve is drawn with           | —                                     | none |

### Properties

Each of these is a setter call; the same value is a property on the `ctx` the
methods are called on:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle   = "#e6b400";
ctx.globalAlpha = 0.5;
```

| `cg*` call                                                             | values                                                                                                                                                         | `ctx` property               | HTML5 canvas |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| `cgFillColor( ctx, c)` / `cgFillPaint( ctx, p)`                        | colour object from `cgRGBf`, `cgRGBAf`, `cgHSL`; gradient, pattern                                                                                              | `fillStyle`                  | same name; the property takes the string `"#e6b400"`, the call takes the object |
| `cgStrokeColor( ctx, c)` / `cgStrokePaint( ctx, p)`                    | colour object from `cgRGBf`, `cgRGBAf`, `cgHSL`; gradient, pattern                                                                                              | `strokeStyle`                  | same name; the property takes the string, the call takes the object |
| `cgGlobalAlpha( ctx, a)`                                               | `0.0` … `1.0`                                                                                                                                                  | `globalAlpha`                | same |
| `cgGlobalCompositeOperation( ctx, op)`                                 | constants `CGCompositeOperation*`: `SourceOver`, `SourceIn`, `SourceOut`, `Atop`, `DestinationOver`, `DestinationIn`, `DestinationOut`, `DestinationAtop`, `Lighter`, `Copy`, `Xor` | `globalCompositeOperation`   | the same names as strings, `"source-over"`, `"lighter"`, … — the property takes the string, this call takes the constant |
| `cgGlobalCompositeBlendFunc( ctx, src, dst)`                           | blend factors instead of a named operation, e.g. `CGBlendFactorSrcAlpha`, `CGBlendFactorOneMinusSrcAlpha`                                                      | —                            | no factor API; the common pairs land on a name: `SrcAlpha` + `OneMinusSrcAlpha` draws like `"source-over"`, `One` + `One` like `"lighter"`, `One` + `Zero` like `"copy"` |
| `cgGlobalCompositeBlendFuncSeparate( ctx, srcRGB, dstRGB, srcA, dstA)` | the same, colour and alpha set apart                                                                                                                           | —                            | none |
| `cgStrokeWidth( ctx, w)`                                               | points                                                                                                                                                         | `lineWidth`                  | same |
| `cgLineCap( ctx, CGLineCapRound)`                                      | `"butt"`, `"round"`, `"square"`                                                                                                                                | `lineCap`                    | same |
| —                                                                      | `"miter"`, `"round"`, `"bevel"`                                                                                                                                | `lineJoin`                   | same |
| `cgMiterLimit( ctx, 10)`                                               | number                                                                                                                                                         | `miterLimit`                 | same |
| `cgFontSize( ctx, 20)` + `cgFontFace( ctx, "sans")`                    | `"<size>px <face>"`, e.g. `"17px sans"`                                                                                                                        | `font`                       | same |
| `setTextAlign( ctx, CGTextAlignLeft)`                                  | `"left"`, `"start"`, `"center"`, `"right"`, `"end"`                                                                                                            | `textAlign`                  | same names, but it also centres the line vertically on `y` |

HTML5 canvas has all ten of those as properties, with the names in the third
column and the same meanings — which is why the last column says `same`. Where
the call takes a constant the property takes the string, and both reach the same
setting: `cgLineCap( ctx, CGLineCapRound)` is `ctx.lineCap = "round"`.

Reading is the one thing that does not carry over: these properties are
write-only, so `ctx.lineJoin` is `undefined` even after you set it to `"bevel"`.
Keep the value in a variable if the script has to look at it again; a browser
reads it back.

The `cg` forms take a colour or paint object where the property takes a string.
`setTextAlign` is the odd one out: no `cg` prefix, same context-first shape.

The constants are globals too: `CGCompositeOperation*`, `CGBlendFactor*`,
`CGLineCap*` (butt, round, square, bevel, miter), `CGTextAlign*` (left, centre,
right, top, middle, bottom, baseline), `CGPathFillStyle*` and
`CARotationDirection*`. `NULL` is `0`, `YES` and `NO` are booleans.

### Gradients and patterns

The two gradient calls exist on both sides, and they differ in where the stops
go: the `cg*` ones take the two end colours in the call, the context's
constructors return an object that the stops go on.

| `cg*` call                                                  | what it does                                                    | `ctx` method                                      | HTML5 canvas |
| ----------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------- | -------------- |
| `cgLinearGradient( ctx, x0, y0, x1, y1, c0, c1)`            | a gradient object; the global sets the stops too                | `createLinearGradient`                            | same |
| `cgRadialGradient( ctx, …, c0, c1)`                         | both centres the same point; the global sets the stops too      | `createRadialGradient`                            | same |
| —                                                           | a pattern from an image                                         | `createPattern`                                   | same |
| —                                                           | `0` and `1`, on a gradient                                      | `addColorStop`                                    | same |
| `cgBoxGradient( ctx, x, y, w, h, r, f, c0, c1)`             | a gradient across a rounded box, `r` corner radius, `f` feather | —                                                 | none |
| `cgImagePattern( ctx, ox, oy, ex, ey, angle, image, alpha)` | a rotated image pattern                                         | —                                                 | none |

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

| `cg*` call                                          | what it does                                              | `ctx` method                      | HTML5 canvas |
| --------------------------------------------------- | --------------------------------------------------------- | --------------------------------- | --------------------------- |
| `cgText( ctx, x, y, text)`                          | draws in the `cgTextColor` colour, `y` is the baseline, text last | `fillText`                 | same name; `fillText` uses `fillStyle` |
| —                                                   | returns `{ width }`                                       | `measureText`                     | same |
| `loadFont( path, name)`                             | loads a face from a file, returns the name to use         | —                                 | `FontFace`, but synchronous |
| `cgFontSize( ctx, 20)` + `cgFontFace( ctx, "sans")` | the `20px` and the face, the two halves of `ctx.font`     | `font`                            | same |
| `cgFontFaceId( ctx, id)`                            | a face by numeric font id, not by name                    | —                                 | none |
| `cgTextLetterSpacing( ctx, 2)`                      | extra space between letters, in points                    | —                                 | `letterSpacing` |
| `cgFontBlur( ctx, 2)`                               | blurs the glyphs, for a shadow or glow                    | —                                 | none |
| `cgTextColor( ctx, fg, bg)`                         | text colour, and the colour behind the glyphs             | —                                 | none |
| `cgTextBox( ctx, x, y, breakRowWidth, text)`        | a wrapped paragraph, see below                            | —                                 | none |
| `cgTextLineHeight( ctx, 1.45)`                      | row step of `cgTextBox`                                   | —                                 | none |

`ctx.textAlign` anchors the horizontal end of a `fillText` run; it also centres
the line vertically on `y` instead of putting the baseline there, so pick one of
the two conventions and stay with it.

See `demo/font.js` for the same line at five sizes and `demo/layout.js` for a box
measured around a moving label. Both demos fall back to system fonts outside
the working directory, so run them with `--no-sandbox` unless you put a font in
`demo/fonts/font.ttf`.

### Text layout

`cgTextBox` breaks a paragraph at word boundaries so that no row is wider than
`breakRowWidth`, and steps down by `fontSize * lineHeight`:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

ctx.font = "17px sans";        // the globals take face and size from here
cgTextLineHeight( ctx, 1.45);  // row step = fontSize * 1.45
cgFillColor( ctx, cgRGBf( 0.11, 0.10, 0.09));
cgTextBox( ctx, 48, 120, 420, paragraph);
```

The face is whatever `ctx.font` selected last, so a `loadFont` face works here.
`demo/layout.js` wraps the same text into a wide and a narrow column and draws a
guide at each break width.

`ctx.font` is one string because the canvas made it one; `cgFontSize` and
`cgFontFace` set the two halves without building it.

## Images

`loadImage( path)` reads the file through `CGImage` once and keeps it, so the
call in a frame script is a lookup:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;
var seal   = loadImage( "demo/texture.png");     // 128x127
var tiles  = loadImage( "demo/texture.png", "repeat");

ctx.drawImage( seal, 24, 24);                    // 1:1
ctx.drawImage( seal, 24, 200, 256, 254);         // scaled, ratio yours
ctx.drawImage( seal, 0, 0, 64, 64,               // source rect ...
                     300, 200, 128, 127);        // ... then destination

ctx.fillStyle = ctx.createPattern( tiles, "repeat");
ctx.fillRect( 0, 0, width, height);
```

| global call                                       | what it does                                                                | `ctx` method                                    | HTML5 canvas |
| ------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------- |
| `loadImage( path)` / `loadImage( path, "repeat")` | decodes a file once and keeps it, `undefined` when the file is not readable | —                                               | none, no `onload` |
| —                                                 | draws at `img.width` x `img.height`, 1:1                                    | `drawImage`                                     | same |
| —                                                 | scaled into the destination rect                                            | `drawImage`                                     | same |
| —                                                 | source rect first, then destination                                         | `drawImage`                                     | same |
| —                                                 | the decode's dimensions and flags                                           | `image.width`, `image.height`, `image.flags`    | `naturalWidth`, `naturalHeight` |

`drawImage` only knows the rect it fills, so a rotated texture is a transform
around it:

``` js
ctx.save();
   ctx.translate( cx, cy);
   ctx.rotate( time);
   ctx.drawImage( seal, -64, -63.5, 128, 127);   // centred on the origin
ctx.restore();
```

`demo/texture.js` is exactly that: one decode, a fitted copy and five turning
copies. For a pattern with an angle of its own, `cgImagePattern` in the gradients
table above.

## Pixels

`cgGetImageData` and `ctx.getImageData` read the canvas back, so a script can
assert on what it drew:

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

`cgPutImageData( ctx, img, dx, dy)` is the other direction: it takes the same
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

| `cg*` call                                          | what it does                                      | `ctx` method                                   | HTML5 canvas |
| --------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------- | -------------- |
| `cgGetImageData( ctx, x, y, w, h)`                  | returns `{ width, height, data }`, straight RGBA  | `getImageData`                                 | same |
| `cgPutImageData( ctx, img, dx, dy)`                 | replaces those pixels, ignoring the context       | `putImageData`                                 | same |
| `cgPutImageData( ctx, img, dx, dy, sx, sy, sw, sh)` | writes only the source rect                       | `putImageData`                                 | same |

## Render targets and layers

`ctx.createLayer( w, h)` creates an offscreen `CGFramebuffer` of any size. It is
also an image, so it can be drawn or composited like one. Layers belong to the
context and are meant to be created once, in the setup script, and reused.

``` js
// setup script
var ctx   = $('ctx');
var scene;

if( ! scene)
   scene = ctx.createLayer( 320, 240);
```

``` js
// frame script
ctx.setTarget( scene);
   ctx.fillStyle = "#101820";
   ctx.fillRect( 0, 0, scene.width, scene.height);
   // draw into the layer
ctx.setTarget( null);

ctx.composite( scene, 100, 80, 320, 240);
```

`ctx.setTarget( layer)` switches drawing to the layer; `ctx.setTarget( null)`
returns to the main canvas. Nested targets are popped one at a time. The canvas
size follows the target: `ctx.canvas.width` and `ctx.canvas.height` are the
layer size while it is active and the main size after the restore.

A target switch flushes the current frame and changes the NanoVG viewport, so
it also resets the drawing state (transform, `fillStyle`, `globalAlpha`, and
the rest). Set what the next block needs after `setTarget`, not before it.

`ctx.composite( image, x, y, w, h)` draws a layer or filtered image into the
current target with copy semantics, so transparent pixels in the image replace
the destination instead of blending with it. The destination rect scales the
image to `w` by `h`.

| method | what it does |
| ------ | ------------ |
| `ctx.createLayer( w, h)` | creates an offscreen layer, returns an image-like object with `width`, `height` |
| `ctx.setTarget( layer)` | draws into the layer; `null` restores the main canvas |
| `ctx.composite( img, x, y, w, h)` | copies an image into the current target |

`test/155-layer` pins the target switch, the canvas size and the composite
result. `demo/layer.js` with `demo/layer.setup.js` draws a turning square into
a layer and composites it:

``` sh
mulle-sde run -- --setup demo/layer.setup.js --frames 90 demo/layer.js
```

![demo/layer.js looping: a red square turning inside a dark offscreen layer, composited into the centre of a light page](images/layer.gif)

The shader method (`ctx.applyShader( img, source, uniforms [, target])`) runs a
fullscreen fragment shader over a baked layer or image and returns an image.
Composite the result into the current target. `test/160-shader-layer` pins a red
layer, an inverting Pixi-style shader and the composited pixel.

The optional fourth argument reuses an existing layer as the output, so a
multi-pass filter does not allocate a new framebuffer every frame. Pass the
layer directly or as `{ target: layer }`:

``` js
ctx.applyShader( scene, blurHorizontal, uniforms, { target: tmp });
ctx.applyShader( tmp,   blurVertical,   uniforms, { target: out });
```

The bridge supplies the Pixi frame uniforms from the source dimensions, so a
Pixi filter source works without extra bookkeeping:

| uniform | value |
| ------- | ----- |
| `uInputSize` | `[ width, height, 0, 0 ]` |
| `uInputClamp` | `[ 0, 0, 1, 1 ]` |
| `uDimensions` | `[ width, height ]` |

A uniform in the script's object wins over the automatic value. Numbers map to
`float`, two-element arrays to `vec2`, three-element arrays to `vec3`, and
four-element arrays to `vec4`. Time-varying values (`uTime`, `uSeed`) are not
invented by the bridge; pass them from the script.

An image-like value is a sampler uniform. The source image stays on texture
unit 0; each additional sampler gets the next unit:

``` js
var filtered = ctx.applyShader( scene, glitchSource, {
   uDisplacementMap: map,
   uSeed: 0.5,
   uOffset: 100
});
```

A sampler descriptor sets filtering and wrapping for that use:

``` js
uDisplacementMap: { image: map, filter: "nearest", wrap: "clamp" }
```

`filter` is `"nearest"` or `"linear"`. `wrap` is `"clamp"`, `"repeat"`,
`"repeat-x"`, `"repeat-y"` or `"no-repeat"`. Without a descriptor, the image's
own flags are used. Loaded images, layers and filtered images all work as
samplers because the image handle is the texture ID.

`demo/pixi-filters.js` ports the PixiJS filters CRT, zoom blur, God Ray, tilt
shift, shockwave, glitch, colour matrix, convolution and ASCII. Its setup file
carries the fragment sources, builds the displacement map and computes their
uniforms:

``` sh
mulle-sde run -- --setup demo/pixi-filters.setup.js \
                 --frames 240 --output pixi-filters.avi demo/pixi-filters.js
```

![demo/pixi-filters.js looping: the CRT and zoom-blur filters over a dark grid with a yellow ring and red dot](images/pixi-filters.gif)

`test/180-shader-pixi` runs the ASCII filter over a white layer and pins the
number of lit character pixels. `test/190-shader-glitch` binds a displacement
map as a second sampler, runs the glitch shader and pins the shifted and
unshifted pixels. `test/200-shader-godray` checks that the God Ray mist fades
towards the top of the frame. `test/210-shader-tiltshift` runs the horizontal
and vertical blur passes and checks the sharp centre and blurred top edge.
`test/220-shader-colormatrix` applies a packed 5x4 colour matrix,
`test/230-shader-convolution` runs a 3x3 edge kernel. The colour matrix and
convolution shaders take packed `vec4` and `vec3` uniforms, so they need no
matrix or array uniform API.

Padding is explicit: draw the source into a layer larger than the source,
filter that layer, then composite the result at the negative padding offset.
`demo/drop-shadow.js` does this. Backdrop blur uses the same idea with an
explicit backdrop layer, so it does not need a main-framebuffer snapshot.

Bake the source first: `ctx.setTarget( null)` flushes the layer before it
unbinds it. If `applyShader` is called while the layer is still the current
target, its NanoVG commands may not have reached the texture yet.

The effect pass is isolated from the script's GL state. Before its fullscreen
draw it establishes:

| state | value |
| ----- | ----- |
| `GL_BLEND` | disabled |
| `GL_CULL_FACE` | disabled |
| `GL_DEPTH_TEST` | disabled |
| `GL_SCISSOR_TEST` | disabled |
| `GL_STENCIL_TEST` | disabled |
| color mask | RGBA enabled |

It does not inherit NanoVG's blend/cull/depth/scissor/stencil state, and it does
not restore the state afterwards. NanoVG re-establishes its own state on the
next flush. The low-level hook is `cgSetupForEffectRender( ctx)`; scripts
normally do not need it, but it is available for custom GL work and tests.


## Recipes

| want                           | write |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| full background                | `ctx.fillStyle = c; ctx.fillRect( 0, 0, width, height);` |
| vertical gradient              | `var g = ctx.createLinearGradient( 0, 0, 0, height); g.addColorStop( 0, a); g.addColorStop( 1, b); ctx.fillStyle = g;` |
| rounded box                    | `cgFillColor( ctx, c); cgRoundedRect( ctx, x, y, w, h, 12); cgFill( ctx);` |
| spinning shape                 | `ctx.save(); ctx.translate( cx, cy); ctx.rotate( time); draw at 0, 0; ctx.restore();` |
| onion skin                     | overdraw: `ctx.globalAlpha = 0.05; ctx.fillRect( 0, 0, width, height); ctx.globalAlpha = 1;` |
| padded effect                  | draw into a larger layer at `filterPadding`, filter that layer, composite at `-filterPadding` |
| backdrop blur                  | draw the backdrop into a layer, filter it, composite it, then draw the foreground |
| text box around a label        | `var m = ctx.measureText( s); ctx.fillRect( x - 8, y - 22, m.width + 16, 30);` |
| cut a hole                     | `cgPathWinding( ctx, CGPathFillStyleHole)` with two `cgRoundedRect` paths, then `cgFill` |
| pixel perfect edges            | `Math.round` the x, y, w, h arguments |
| repeat a sheet across the page | `ctx.fillStyle = ctx.createPattern( loadImage( p, "repeat"), "repeat")` |
| typed out text                 | `s.substring( 0, Math.floor( time * 20))` and draw with `ctx.fillText` |
| deterministic screensaver      | `--seed 42` and `Math.random` |

## The demos in this checkout

| file                  | what it shows |
| --------------------- | -------------------------------------------------------------------------- |
| `demo/frame.js`       | the minimum: background, a turning shape, a caption |
| `demo/anim5.js`       | gradient, transforms, bezier and arc paths, stroke, alpha, `measureText` |
| `demo/plasma.js`      | a per-pixel plasma background with text typed over it |
| `demo/texture.js`     | `loadImage` + `drawImage`, scaled and rotated |
| `demo/kitchensink.js` | the NanoVG kitchensink: graph, colour wheel, eyes, widget panel, paragraph |
| `demo/font.js`        | `loadFont`, five sizes, `measureText` |
| `demo/layout.js`      | `cgTextBox` wrapping into two break widths |
| `demo/screensaver.js` | `--no-clear` overdraw with a drifting veil |
| `demo/layer.js`       | an offscreen layer, a target switch and a composite |
| `demo/png-sequence.js` | plays a numbered PNG sequence, one image per frame |
| `demo/png-sequence.setup.js` | the pattern and count for `demo/png-sequence.js` |
| `demo/layer.setup.js` | creates the reusable layer for `demo/layer.js` |
| `demo/pixi-filters.js` | CRT, zoom blur, God Ray, tilt shift, shockwave, glitch, colour matrix, convolution and ASCII on a reusable layer |
| `demo/pixi-filters.setup.js` | the Pixi filter sources and uniform helper |
| `demo/drop-shadow.js` | padded target, drop shadow and a negative-offset composite |
| `demo/setup.js`       | state and a palette prepared once for the other demos |

### What they look like

Each preview below is a looping GIF written by the generator. `--width` and
`--height` set the page, `--output` names the file, and `--output-fps` samples
the drawn frames so a slow demo does not need a huge file. `--snapshot` still
writes one still frame when that is all you want.

![demo/plasma.js looping: a grid of purple, green and olive cells with a dark panel where the message types itself one character at a time](images/plasma.gif)

`demo/plasma.js` loops through the whole message: characters arrive one at a
time, the caret blinks, the finished message holds for a moment, and then the
text starts over. The background is a grid of filled cells, one `cgFillColor`
and `fillRect` per cell, because a per-pixel loop in the script would cost more
than the cells.

![demo/texture.js looping: the mulle seal fitted large in the upper half, with five smaller turning copies along the bottom and a caption naming the texture and draw sizes](images/texture.gif)

`demo/texture.js`: one `loadImage` of `demo/texture.png`, a fitted copy above
and five copies that turn and breathe along the bottom, each through its own
`save`/`translate`/`rotate`/`restore`. Each copy has its own size and angle,
because both come from `time` plus the copy's index.

![the NanoVG kitchensink looping as drawn by demo/kitchensink.js: the widget panel on the left, texture thumbnails, a paragraph, the eyes, the graph and the colour wheel](images/kitchensink.gif)

`demo/kitchensink.js`: the NanoVG demo's 1000x600 stage scaled into a 640x384
canvas. The pointer walks a slow lissajous, so the eyes follow it, the paragraph
highlights the row under it, and the tooltip fades in and out. Left to right:
the widget panel, the texture thumbnails, a paragraph, the eyes, the graph and
the colour wheel.

![demo/font.js looping: the quick brown fox at five sizes, the largest nearly the full width, and a cyan box around the label "loaded from a file: demo"](images/font.gif)

`demo/font.js`: one `loadFont`, then the same sentence at 12, 18, 26, 38 and 54
points. The box at the bottom is `measureText` around a label that drifts with
`time`; the face name is the one `loadFont` was given, from the first readable
of `demo/fonts/font.ttf` and the system fonts.

![demo/layout.js: "Wrapping paragraphs" over two columns of the same text, break widths 420 and 220](images/layout.gif)

`demo/layout.js`: the same paragraph wrapped at 420 and at 220 points, with a
hairline guide at each break width and a footer that names both widths and the
line height. The heading and guides drift by a few pixels with `time`; the
wrapping itself does not reflow.

![demo/screensaver.js looping: a fan of coloured arms overlaid into a circular smear, with the trail fading through a drifting veil](images/screensaver.gif)

`demo/screensaver.js` uses `--no-clear --start-frame 155 --frames 48`: frames
are drawn over one another with a translucent veil between them, so the loop
shows the trail building up instead of one frame. A single frame of this script
is a handful of straight arms.

## Where the numbers come from

`test/` runs the same scripts with `--snapshot` or `--frames 1` and pins stdout,
so `frame.stdout` files are worked examples of the drawing above — with pixel
values, not intentions.
