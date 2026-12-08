# MulleUIVideoGenerator

Part of [MulleUI](https://github.com/MulleUI) — UIKit-shaped modular GUI libraries for mulle-objc.

#### 🎬 Draws a MulleJS canvas script into an AVI movie or animated GIF, one script run per frame

MulleUIVideoGenerator is the executable an agent starts to steer MulleUI
graphics with nothing but a JavaScript file. It creates a NanoVG context on
aex-gl's software GLES2 backend, hands the context to MulleJS as an
HTML5-canvas-style `ctx`, and runs the frame script again on every frame.
Editing the script changes the running render, there is no compile step.

There is no window and no UIApplication: aex-gl rasterizes in software and
NanoVG draws into its framebuffer, so a run needs no display, no GPU and no
window server. Every emitted frame goes into an AVI movie (MJPEG), or an
animated GIF when the `--output` name ends in `.gif`, so a run produces a file
without anything ever being displayed.

![Six panels of demo/canvas2d-showcase.js animating: a tiled pattern scrolling, rounded rectangles whose radii pulse, Path2D shapes turning, a matrix transform rotating, a hit-test probe crossing the shape, and letter spacing that widens and tightens](images/canvas2d-showcase.gif)

## Notes

- The context is the whole canvas: no title bar, no resize, so `width` and
  `height` stay what `--width` and `--height` said. Both are rounded to whole
  pixels, because a pixel buffer cannot hold a fraction of one.
- The renderer is headless by construction: there is no window backend to
  switch to, so `--headless` is only kept for command-line compatibility.

## Build

This is a [mulle-sde](//github.com/mulle-sde) project:

``` sh
mulle-sde craft --debug
mulle-sde run -- --help
```

## Usage

``` sh
MulleUIVideoGenerator [options] <frame-script.js>

   --frame <file>    frame script (same as the positional argument)
   --setup <file>    script run once before the first frame and
                     re-run whenever the file changes
   --width <px>      canvas width in whole pixels (default 800)
   --height <px>     canvas height in whole pixels (default 600)
   --fps <hz>        frame rate, and the rate frames are drawn at (default 30)
   --output-fps <hz> write only hz frames per second to --output; lower than
                     --fps samples the drawn frames (default: the --fps rate)
   --unpaced         draw as fast as the machine allows, the output keeps its
                     own rate
   --no-clear        keep the previous frame and draw over it, for
                     screensaver style trails
   --frames <n>      stop after n emitted frames (0 = no limit)
   --render-frames <n>
                     stop after n drawn frames, even when the script holds
                     them all (0 = no limit)
   --start-frame <n> start at frame n, so frame and time begin there and
                     earlier frames are neither drawn nor written
   --seed <n>        seed Math.random, so a run that uses it can be repeated
                     exactly
   --strict          stop with a non-zero exit on the first script error
   --no-sandbox      disable the default restricted API; allow class sends,
                     the objc_* helpers, and loadImage/loadFont paths
                     outside the working directory
   --output <file>   write the emitted frames to an AVI movie (MJPEG), or
                     to an animated GIF when <file> ends in .gif
   --snapshot <file> write the last drawn frame to a PNG instead of a
                     movie, and draw one frame (--frames n draws n)
   --serve           serve the emitted frames as an MJPEG stream on
                     http://127.0.0.1:8088/ for a browser to watch
   --serve-port <n>  the port --serve listens on (default 8088)
   --headless        accepted and ignored, the generator always renders in
                     software
   --version         print the version and exit
   --help            this text
```

`--headless` is only kept so that command lines written for the windowed
version still work. There is no windowed build to switch to.

An option that takes a value accepts both spellings, `--width 800` and
`--width=800`. A flag given an argument, `--unpaced=yes`, is a usage error
and not a silent no-op.

`Ctrl-C` and `SIGTERM` stop a run the way `[app quit]` does: the loop ends,
the output is finalized and the summary is written.

A run of the bundled demo:

``` sh
mulle-sde run -- --setup demo/setup.js --frames 90 demo/frame.js
```

A five frame animation that exercises gradients, transforms, paths, stroke and
fill, alpha, text and `measureText` (`ffprobe anim5.avi` should report five
frames):

``` sh
mulle-sde run -- --setup demo/setup.js --unpaced --frames 5 --fps 10 \
                 --width 480 --height 360 --output anim5.avi demo/anim5.js
```

## Demo gallery

The files under `images/` are checked-in previews written by the generator, so
the demos can be watched without building or running anything. The commands
that produced them are in [HOWTO-JAVASCRIPT.md](HOWTO-JAVASCRIPT.md).

| | | |
| --- | --- | --- |
| <img src="images/frame.gif" width="240" alt="demo/frame.js"> | <img src="images/anim5.gif" width="240" alt="demo/anim5.js"> | <img src="images/plasma.gif" width="240" alt="demo/plasma.js"> |
| `demo/frame.js` | `demo/anim5.js` | `demo/plasma.js` |
| <img src="images/texture.gif" width="240" alt="demo/texture.js"> | <img src="images/font.gif" width="240" alt="demo/font.js"> | <img src="images/layout.gif" width="240" alt="demo/layout.js"> |
| `demo/texture.js` | `demo/font.js` | `demo/layout.js` |
| <img src="images/kitchensink.gif" width="240" alt="demo/kitchensink.js"> | <img src="images/screensaver.gif" width="240" alt="demo/screensaver.js"> | <img src="images/layer.gif" width="240" alt="demo/layer.js"> |
| `demo/kitchensink.js` | `demo/screensaver.js` | `demo/layer.js` |
| <img src="images/pixi-filters.gif" width="240" alt="demo/pixi-filters.js"> | | |
| `demo/pixi-filters.js` | | |

## Live streaming

`--serve` turns the generator into an MJPEG server instead of a file writer:

``` sh
mulle-sde run -t 0 -- --serve --setup demo/setup.js demo/frame.js
# then open http://127.0.0.1:8088/
```

Both flags in that command line matter. `-t 0` disables the ten second timeout
`mulle-sde run` puts on a product, which is shorter than a preview. `--setup`
is only needed for a script whose setup defines variables: `demo/frame.js` gets `palette`
and `radius` from `demo/setup.js` and throws on every frame without it, which
serves a stream of pictures of an empty canvas and a `ReferenceError` on
stdout.

The response is a `multipart/x-mixed-replace` stream of one JPEG per emitted
frame, which a browser displays as a live image, and which VLC, `ffplay` and
`ffmpeg -i http://127.0.0.1:8088/` accept as a video source. The JPEG comes
from the same encoder as a movie frame, so the live picture and an `--output`
recording of the same script agree pixel for pixel.

The stream carries no timestamps, because multipart MJPEG has no place to put
them, so `ffprobe` guesses: it reports `r_frame_rate=25/1` and
`avg_frame_rate=0/0` for a stream that is really running at `--fps`. Passing
the known rate as a hint is what makes the number mean something:

``` sh
ffprobe -f mjpeg -framerate 30 -show_entries stream=avg_frame_rate \
        -of default=noprint_wrappers=1 http://127.0.0.1:8088/
# avg_frame_rate=30/1
```

That is a claim and not a measurement — the stream cannot prove its rate — but
it is what a player needs, and it is the same hint `ffmpeg -framerate 30 -i
http://127.0.0.1:8088/ out.mkv` takes. A recording made with `--output` needs
no hint: the AVI keeps the real rate.

`--serve-port <n>` picks the port. The listener is loopback only and has no
authentication, because a generator is a developer tool and not a service. The
stream is a destination like `--output` and `--snapshot`, so those three cannot
be combined, and a served run writes no file: the summary line reports
`bytes=0`.

The stream is a three stage pipeline. The render loop takes the screenshot and
hands it to an encoder `MulleInvocationQueue`, which turns it into one JPEG and
hands that to a caster queue that owns the sockets. The hand-offs carry
objects, not payloads: the screenshot becomes a `UIBitmapImage`, which takes
ownership of the bitmap, and the encoder passes the JPEG bytes on as an
`NSData`. The stream itself is `<MulleObjCThreadSafe>`, so the render loop and
both queues can message it.

The render loop never waits for either stage: `sendBitmap:` enqueues and
returns. Each queue takes up to `UIVideoGeneratorStreamPipelineDepth` (three)
waiting frames plus the one it runs, so a short hiccup in the encoder or the
caster costs nothing, and a long one costs frames instead of latency: when a
queue is full the frame is dropped, and a viewer that has not finished the
previous frame is skipped, so a viewer gets the newest picture and not a
backlog.

That depth is what a 60 Hz 800x600 stream needed: with a single frame in
flight, readback and encode cost enough that every second picture was lost.

Measured on a Release build of `demo/frame.js` with one viewer attached, over a
ten second run:

| canvas  | rate    | render loop | viewer  |
|---------|---------|-------------|---------|
| 320x240 | 60 fps  | 59 fps      | 60 fps  |
| 480x360 | 60 fps  | 59 fps      | 60 fps  |
| 640x480 | 60 fps  | 59 fps      | 60 fps  |
| 800x600 | 60 fps  | 59 fps      | 60 fps  |
| 800x600 | 30 fps  | 30 fps      | 30 fps  |
| 800x600 | 120 fps | 119 fps     | 120 fps |

The loop numbers are the `--fps` pacing plus the framebuffer readback, counted
over the whole run and so including about a third of a second of setup. At
800x600 an unpaced run renders and reads back in 0.99 ms per frame through
`CGBitmapGetRGBABytes`, which shuffles native ARGB32 into straight RGBA without
a float round trip; the encode takes about 7 ms per JPEG on the encoder thread,
which is why 120 fps holds. The movie and snapshot destinations still encode on
the render thread.

The table is from `mulle-sde craft --build-style Release` on 2026-11-03, one
MJPEG viewer attached, timing the arrival of each complete JPEG part instead of
trusting the generator's own counters.

Frames are not queued for a slow viewer either: the part of a frame that is
still going out is retried with each following frame, so a viewer that stops
reading loses frames but resumes when it reads again — before that retry a
stalled viewer froze for good. A viewer that closes its connection is not an
error, and more than eight simultaneous viewers are not accepted.

A served run has no file to finalize, so it ends on `--frames`, on
`[app quit]`, or on Ctrl-C: SIGINT and SIGTERM are turned into an ordinary
stop, as they are for a recording. A viewer that is still taking a frame gets
up to half a second to finish it before the sockets close, so the last picture
is not cut off in the middle of a JPEG when a run ends while a viewer is a
little behind.

## Known frame drops

A late viewer misses the frames drawn before it was attached: the bitmap is
dropped unencoded while no viewer is registered, and registration takes as long
as a connect and a request, so the first frame arrives about 0.11 s into the
run. A ten second run at 60 fps therefore delivers 596 of 600 frames while the
run itself is fine. A full pipeline drops the newest frame instead of queueing
it: an unpaced run draws 1200 frames in 1.16 s and delivers 202. Both are by
design.

A viewer that stops reading is the case that was a defect. One that read for
1.5 s, left the socket alone for three seconds and then read again saw 90
frames, 268 buffered and 120 more, while the run emitted all 900 and exited 0.
The part in flight when the socket filled up stays `pending` and `-retryViewers`
finishes it with the next frame, so a viewer that is behind loses frames, never
its connection. A deeper queue would only delay the freeze; what keeps the
connection alive is finishing the pending bytes.

## Video output

Without `--output-fps`, the movie gets exactly the frames the app object
emitted, at the `--fps` rate, so `--frames n` produces a file of `n` frames:

``` sh
mulle-sde run -- --setup demo/setup.js --frames 90 --output demo.avi demo/frame.js
ffprobe demo.avi
```

`--output-fps` writes fewer frames than are drawn, at its own rate. With
`--fps 30 --output-fps 2`, the script still runs 30 times per second, but only
frames 0, 15, 30, ... reach the file, which plays at 2 fps and takes the same
wall-clock time as the run. `--frames` still counts the frames in the file, so
`--frames 10` with that pair draws 150 frames and writes 10. The output rate
cannot be higher than `--fps`, and it needs `--output`.

Without `--output` nothing is written and the run only renders, which is
useful to check that a script runs without leaving files behind.

The writer is opened with the size of the first emitted frame, and the frame is
taken with `-[CGContext framebufferBitmap]`, the same screenshot call a window
backend answers: the context is read back whole, with no window framebuffer, no
`glReadPixels` and no cropping. The backend is named once, where the context is
created, and nowhere else. Frames of a different size are scaled to the output.

The file is finalized when the application stops — `--frames`, `[app
quit]`, Ctrl-C or `SIGTERM` — and that is when the AVI index or the GIF
trailer is written; an interrupted run prints
`MulleUIVideoGenerator: signal N, stopping` before the summary. Only a process
killed without a chance to react, `SIGKILL`, leaves a file unfinalized. If the
output cannot be opened, written or finalized, the run stops at that frame and
exits non-zero, so a batch render cannot mistake a missing or truncated file
for success.

The same holds for a run that emits nothing at all: `--output` names an output
file, and a script that holds every frame writes no file, so such a run exits
`3` instead of leaving the caller with an exit code and no file. The summary
line shows it as `emitted=0 bytes=0` either way.

The layer's `-setOutputFileUTF8String:` finalizes the previous output first, so
a run that switches files yields one finalized file per name.

## Animated GIF output

An `--output` name ending in `.gif` selects the animated GIF writer instead of
the AVI writer. The same `--frames` limit applies, and `--output-fps` sets the
delay between GIF frames:

``` sh
mulle-sde run -- --setup demo/setup.js --frames 10 --fps 30 \
                 --output-fps 2 --output anim.gif demo/frame.js
identify anim.gif
```

That run draws 150 frames and writes a 10 frame GIF, each held for half a
second. `identify` reports `10 frames` and `50 ticks` per frame, which is
`1 / 2` seconds. A GIF written without `--output-fps` uses the `--fps` rate.

The writer is the existing `UIAnimatedGIF` from MulleImage. It loops forever,
scales frames of a different size to the first frame's size, and is finalized
when the run stops. The run summary counts GIF frames in `emitted`, so it is
still a one-line assertion for a scripted render.

## A PNG sequence as a GIF

A script can play a folder of stills instead of drawing. `loadImage` decodes a
path once and keeps it, so numbering the images by frame costs one decode per
image and not one per frame — a long run pays for eight decodes, not for eight
thousand.

`demo/png-sequence.js` takes `sequencePattern` and `sequenceCount` from
`demo/png-sequence.setup.js`, draws `pngs/png-0.png` ... `pngs/png-7.png` and
wraps at the count, so the sequence repeats. The stills can come from anywhere;
this makes them with the generator itself, so the recipe needs nothing else:

``` sh
mkdir -p pngs
for i in 0 1 2 3 4 5 6 7; do
   mulle-sde run -- --frames 1 --start-frame $((i * 20)) \
                    --width 240 --height 180 \
                    --snapshot pngs/png-$i.png demo/plasma.js
done
mulle-sde run -- --frames 8 --fps 8 --width 240 --height 180 \
                 --setup demo/png-sequence.setup.js \
                 --output png-sequence.gif demo/png-sequence.js
```

`ffprobe` reports `width=240 height=180 nb_read_frames=8`, and `--fps 8` holds
each image for an eighth of a second. The summary line counts them:
`frames=8 emitted=8 errors=0`.

Three things a sequence depends on:

- The canvas is the size of the output. A movie or GIF is opened with the size
  of the first frame it gets, so `--width` and `--height` should match the
  images; a still of another size is scaled to that first frame.
- `loadImage` reads below the working directory in the default sandbox. A
  sequence kept elsewhere needs `--no-sandbox`, or the run draws the missing
  image placeholder and says why on stderr.
- A file that is replaced during the run is not re-read: the decode is cached
  per path for the lifetime of the process. A sequence still being written
  needs a new run.

`--start-frame` is what makes the recipe above produce different pictures from
one script: `demo/plasma.js` types at a fixed rate, so a later start frame is a
later moment of the animation.

## Single frame snapshots

A whole movie is a clumsy way to find out what a frame looks like. `--snapshot`
writes a PNG instead of an AVI, and draws a single frame:

``` sh
mulle-sde run -- --snapshot frame.png demo/frame.js
ffplay frame.png
```

The file holds the frame that was drawn last, so `--frames n` renders a
buildup first and the PNG shows where it ended. Combined with `--no-clear`
that is the screensaver trail after ten seconds:

``` sh
mulle-sde run -- --no-clear --frames 300 --snapshot trail.png demo/screensaver.js
```

`--snapshot` and `--output` describe different destinations and cannot be
combined; the run refuses rather than guessing.

For a snapshot, `--frames` counts *drawn* frames and not emitted ones, because
the image is whatever the canvas holds when the loop stops. A script that
holds its frames therefore still terminates, and a run whose last frame was
held exits non-zero with `no emitted frame to write` instead of writing an
image of a frame it did not want kept.

## Frame pacing

One frame every `1 / fps` seconds, so `time` is the wall clock time of the run
and an edit lands in the frame that matches the moment it was saved: `--fps 5`
gives two seconds of screen time per second of editing. The deadline is
absolute (`start + frame / fps`), so a slow frame does not push the run behind.
A batch run, where no one watches, passes `--unpaced`; the output keeps the
`--fps` rate either way, unless `--output-fps` asks for a lower one.

## Run summary

Every run prints one line on stderr when the loop is done:

``` sh
frames=300 emitted=300 errors=0 bytes=36864000
```

| Field     | Meaning                                                       |
|-----------|---------------------------------------------------------------|
| `frames`  | frames drawn, so `--frames 0` + `[app quit]` is visible         |
| `emitted` | frames written to the output, after any `--output-fps` sampling |
| `errors`  | script runs that returned an error, setup and frame together   |
| `bytes`   | size of the written file, `0` when nothing was written         |

It goes to stderr because stdout belongs to the script's `print`, and it is
printed after the file is finalized, so `bytes` is the size of the finished
file and `frames=… emitted=… errors=…` a one-line assertion for a scripted
render.

A snapshot run names the image and its pixel size before the summary, so the
dimensions are visible without opening the file:

``` sh
MulleUIVideoGenerator: wrote "frame.png" 64x48
frames=1 emitted=1 errors=0 bytes=155
```

## Exit codes

| Code | Meaning                                                           |
|------|-------------------------------------------------------------------|
| `0`  | the run did what was asked                                        |
| `1`  | usage error, nothing was rendered                                 |
| `2`  | a script error stopped the run (`--strict`)                       |
| `3`  | the movie, GIF, image or stream could not be opened, written or finalized, or `--output` produced no frame |

An IO failure exits `3` even when `--strict` tripped as well, because a missing
or truncated file is the failure a caller has to act on. Script errors without
`--strict` do not change the exit code, they are counted in the summary line.

An interrupted run is not a failure: once its destination is finalized it exits
`0`.

## Setup script and hot reload

The setup script (`--setup`) shares the interpreter with the frame script, so
variables, images and fonts prepared there survive into every frame. It is
watched by modification time and size and re-run when the file changes.

The frame script is read from disk on every frame. Saving an edited frame
script is therefore all it takes to steer a running generator.

## The frame script

The generator hands the script three handles: the app, the drawing context and
its canvas. `$()` looks a host object up by name.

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

`frame` is the render frame, 0 unless `--start-frame`, advanced on every draw;
`time` is `frame / fps` in seconds, so a run is reproducible; `fps` is `--fps`;
`width` and `height` are the canvas size in points. The counters are messages on
`app`, the size is on `canvas`.

Every snippet below starts with that block unless it says otherwise.

### Layers and fragment shaders

`ctx.createLayer( w, h)` returns an offscreen image. Draw into it with
`ctx.setTarget( layer)`, restore the main canvas with `ctx.setTarget( null)`,
then run a fragment shader over the baked layer with
`ctx.applyShader( layer, source, uniforms)`. Composite the result with
`ctx.composite( image, x, y, w, h)`. Layers are meant to be created once in the
setup script and reused.

The shader adapter accepts the PixiJS filter ABI: the fragment source declares
`varying vec2 vTextureCoord` and `uniform sampler2D uTexture`, and the bridge
supplies `uInputSize`, `uInputClamp` and `uDimensions` from the layer size.
Image values in the uniform object bind as samplers on texture units after the
source. A descriptor can override filtering and wrapping:

``` js
ctx.applyShader( layer, source, {
   uDisplacementMap: { image: map, filter: "nearest", wrap: "clamp" },
   uOffset: 100
});
```

Pass a layer as the optional fourth argument to reuse it as the output target
instead of allocating a new image. `demo/pixi-filters.js` runs the CRT, zoom
blur, God Ray, tilt shift, shockwave, glitch, colour matrix, convolution and
ASCII filters:

``` sh
mulle-sde run -- --setup demo/pixi-filters.setup.js \
                 --frames 240 --output pixi-filters.avi demo/pixi-filters.js
```

Padding and drop shadow use an explicit oversized layer and composite back at
a negative offset; see `demo/drop-shadow.js`.

`test/155-layer`, `test/160-shader-layer`, `test/180-shader-pixi`,
`test/190-shader-glitch`, `test/200-shader-godray`, `test/210-shader-tiltshift`,
`test/220-shader-colormatrix` and `test/230-shader-convolution` pin the target
switch, the shader adapter, real Pixi filters and a second-sampler glitch pass.
The full reference is in `HOWTO-JAVASCRIPT.md`.

### Sandbox mode

Sandboxing is on by default. It keeps the app and canvas API, but the
interpreter does not expose the rest of Objective-C: `app` answers only the
documented selectors (`frame`, `time`, `fps`, `frameLimit`, `setFrameLimit:`,
`automaticEmission`, `setAutomaticEmission:`, `emit`, `hold`, `clear`,
`clearsFramebuffer`, `setClearsFramebuffer:`, `quit` and `quitRequested`),
bracket class sends are refused, and the `objc`, `objc_call`, `objc_get_class`,
`objc_register_selector` and `objc_add_method` helpers are removed. `loadImage`
and `loadFont` may only read paths that resolve below the working directory,
including through symlinks.

The mode is deliberately small and not an OS sandbox: it does not limit CPU,
memory or output size, and it is not a substitute for running an untrusted
render in a separate process or container. Pass `--no-sandbox` when a script
needs a selector outside the list, a class send, or a file outside the working
directory.

`--start-frame n` starts the run at frame `n`: `frame` and `time` begin there
and the frames before it are neither drawn nor written. A long animation can
be looked at the interesting moment instead of being rendered from zero
(`time` is still `frame / fps`, so a run of `n` frames takes `n / fps` seconds
and not `(start + n) / fps`).

### A script has no end

A frame script is a frame callback and not a program. It is read from disk and
run from top to bottom once per frame as a fresh run of the file, and it never
"finishes": there is no duration, no last frame and no end of an animation
that the generator knows about. The next frame simply follows, and the script
runs again.

A run is therefore endless unless something stops it, and there are only four
things that do:

| Stops the run              | Where                                       |
|----------------------------|---------------------------------------------|
| `--frames` / `--render-frames` | the command line, `0` means no limit    |
| `[app quit]`               | the script                                  |
| a write failure            | `--output` or `--serve`                     |
| a script error             | only with `--strict`                        |

`--frames 0` is the default, so a run outlives the animation. `--frames` and
`--start-frame` do not rewind anything either: `frame` and `time` count up for
as long as the process lives, so frame 500 is frame 500 whether a bounded run
or an endless one drew it.

That is what `--serve` relies on: a preview runs until the viewer or the
generator is closed. A recording cannot rely on it, because the AVI index is
written when the loop ends (see [Video output](#video-output)), so give a movie
a `--frames` limit instead of closing the process.

Since the counters only grow, "looping" is not something the generator does:
it will happily draw frame 100000, it just will not draw frame 0 again. A
script that wants the same pictures to recur has to say so itself.

### Periodic motion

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
ctx.fillText( "phase " + phase.toFixed( 2), 24, height - 24);
```

`frame % period` yields `period` distinct frames: `period - 1` is the last one
and `period` draws the same picture as `0`. So a movie that should loop
seamlessly is recorded with `--frames period`, and its last frame is the one
before the repeat, which is what a looping player needs.

`time` works too — `Math.sin( time * 2)` is a continuous wave — but its period
is in seconds and only lines up with frames when `fps * seconds` is a whole
number. Modulo on `frame` is exact by construction. Mixing the two is the
useful part: `phase` for whatever has to repeat, `time` for something that
drifts across cycles, as `demo/screensaver.js` does with its veil colour.

One caveat about limits: `--frames` counts *emitted* frames and
`--render-frames` counts drawn ones, so a script that holds some frames needs
`--render-frames period` to end on a cycle boundary.

The canvas is fetched by name, like in the other MulleGraphicsJS demos:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "white";
ctx.fillRect( 0, 0, width, height);

ctx.fillStyle = "red";
ctx.beginPath();
ctx.arc( width / 2 + Math.sin( time) * 100, height / 2, 40, 0, Math.PI * 2, true);
ctx.fill();
```

Everything MulleGraphicsJS exposes is available: the canvas methods
(`fillRect`, `arc`, `bezierCurveTo`, `fillText`, gradients, patterns,
`drawImage`, ...), the `cg*` global drawing functions, and the Objective-C
bridge. The generator itself is `$('app')`; the `sans` font is resolved through
the context before the script runs.

## Frame emission

Every rendered frame counts as an output frame by default. A script that wants
to decide for itself sends messages to the app object:

``` js
var app = $('app');

[app setAutomaticEmission: false];   // only frames with [app emit] count

if( ready)
   [app emit];                      // keep this one
else
   [app hold];                      // never keep this one

[app quit];                         // stop the application
```

`--frames n` stops the application after `n` emitted frames, which is also how
a scripted run is ended deterministically. `hold` wins over `emit` for the
current frame, and `--frames 0` means no limit.

The same budget is readable from the script: `var budget = [app frameLimit];`
is what `--frames` was given, `0` when there is no limit, so an animation of
known length can scale itself to the run instead of repeating the number in the
source. `--snapshot` reports `1`, because that run draws a single frame.

`--render-frames n` limits the frames that are *drawn*, whether or not the
script emitted them. A script that holds every frame never reaches an emitted
limit, so `--frames` alone would loop forever; `--render-frames` ends it, and
the file gets the frames that were actually emitted.

## Clearing and overdraw

The canvas is cleared to black before every frame with the generic framebuffer
clear, the same call a window backend answers, so each frame starts empty and a
script only has to draw what is new in it. A scissor the previous frame left
behind does not shrink the wipe.

`--no-clear` keeps the previous frame instead. A script that does not repaint
the whole background then accumulates drawing, which is the screensaver mode:
draw a moving shape and veil the canvas with a translucent fill each frame.

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "black";
ctx.globalAlpha = 0.05;      // the trail fades out instead of vanishing
ctx.fillRect( 0, 0, width, height);
ctx.globalAlpha = 1.0;

ctx.fillStyle = "#a8dadc";
ctx.beginPath();
ctx.arc( width / 2 + Math.sin( time) * width / 3, height / 2, 12, 0, Math.PI * 2, true);
ctx.fill();
```

A script can steer the same thing at runtime:

``` js
var app = $('app');

[app setClearsFramebuffer: NO];    // keep what the last frame drew
[app clear];                       // wipe once, before the next frame
```

`[app clear]` is how a trail that has filled the canvas starts over, for
example `if( frame % 300 == 0) [app clear];`. Clearing happens before the setup
script runs, so a setup script that draws is not erased by it.

The bundled `demo/screensaver.js` is that effect and is meant to be run with
the flag:

``` sh
mulle-sde run -- --no-clear --frames 300 --output screensaver.avi \
                 demo/screensaver.js
```

## Textures

`loadImage()` takes a path, relative to the working directory, as well as a
name the host registered. MulleGraphicsJS reads the file through `CGImage` and
keeps the image under that path, so a frame script that calls it on every frame
pays for a lookup and not for a decode:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;
var image = loadImage( "demo/texture.png");

ctx.drawImage( image, 0, 0);                        // 1:1 at the origin
ctx.drawImage( image, 100, 40, 200, 200);           // scaled into a rect
```

`image.width`, `image.height` and `image.flags` describe what was loaded, and a
second argument sets the repetition (`"repeat"`, `"repeat-x"`, ...). It returns
`undefined` when the file can not be read, with one line on stderr, so a script
can say so instead of silently drawing nothing:

``` js
if( ! image)
   ctx.fillText( "no texture", 16, 16);
```

The file is read on the first call and not per frame, so a file replaced during
a run does not change the frames halfway. `demo/texture.js` draws one with
`drawImage`, both 1:1 and scaled:

``` sh
mulle-sde run -- --frames 120 --output texture.avi demo/texture.js
```

`demo/texture.png` is a 128x127 PNG of the Mulle seal, taken from
`MulleUIWindow/mulle-tiny-logo-255x256.png`: fine lines and lettering, so a
frame the demo produced shows whether the file itself arrived intact, and
visible aliasing, so scaling and turning are easy to see. `demo/texture.js`
draws it once, scaled to fit the page with its aspect ratio kept, and then five
times more as small turning copies — one decode, six draws.

`test/60-texture` keeps its own 32x32 quadrant PNG next to the script, because
four flat colours make it plain which part of the image lands where. It probes
those pixels with `getImageData`, unscaled and scaled, and pins them.

`putImageData( img, dx, dy)` is the inverse: it takes the same
`{ width, height, data }` block and replaces those canvas pixels. The transform,
`globalAlpha` and `globalCompositeOperation` are ignored, so a script writes
exactly the bytes it computed, alpha included. `test/70-put-image-data` writes
a block, reads every pixel back and pins the result, a half-transparent pixel
and a `getImageData` round trip among them.

`globalAlpha` does not reach `drawImage` in the current MulleGraphicsJS bridge:
it builds the fill pattern with a fixed alpha, so a dimmed image is a low-alpha
`fillRect` over it, not a `globalAlpha` set before the draw. That is a bridge
limitation and not a canvas rule.

## Fonts

Eight faces are compiled into the backend and need no file on disk: `sans`,
`sans-bold`, `sans-italic`, `mono`, `symbols`, `symbols2`, `icons` (entypo) and
`emoji` (Noto Emoji, monochrome). They are the same faces the NanoVG backend
carries, so a script naming them renders without a font file. A name outside
that list is looked up in the system fonts, and `loadFont` is for everything
else.

`loadFont( path, name)` loads a font file — through FreeType in the NanoVG
backend — and registers it under `name`. That name is what `ctx.font` selects
afterwards, and it is what `loadFont` returns. A file that can not be read
returns `undefined`, with one line on stderr:

``` js
var face = loadFont( "demo/fonts/font.ttf", "demo");

ctx.font = "48px " + face;
ctx.fillText( "loaded from a file", 24, 80);
```

The file is read on the first call and stays in the context's font map, so a
frame script that loads on every frame does not read it again. `demo/font.js`
tries `demo/fonts/font.ttf` first and then a few common system locations. The
system candidates are outside the working directory, so the command passes
`--no-sandbox`; a font in `demo/fonts/font.ttf` also runs in the default mode:

``` sh
mulle-sde run -- --no-sandbox --frames 120 --output font.avi demo/font.js
```

The demo draws the same line at five sizes and uses `measureText` to fit a box
around a moving label. It prints the face it settled on once, on the first
frame.

## Text layout

`cgTextBox( context, x, y, breakRowWidth, text)` draws a paragraph: it breaks
the text at word boundaries so that no row is wider than `breakRowWidth`, and
steps down by the font size times the line height. The face is the one the last
`ctx.font` selected, so a font loaded by `loadFont` is all it takes. The line
height is a multiplier, set with `cgTextLineHeight( context, 1.45)`. Like every
`cg*` global, both take the context from `$('ctx')` as their first
argument — `$('CGContext')` is the bare Objective-C object and is not accepted,
the call then quietly does nothing:

``` js
var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

var face = loadFont( "demo/fonts/font.ttf", "demo");

ctx.font = "17px " + face;
cgTextLineHeight( ctx, 1.45);
cgTextBox( ctx, 48, 120, 420, paragraph);
```

`ctx.fillStyle` sets the text colour as well as the fill colour, so set it
after painting the background and the paragraph comes out in it.

`demo/layout.js` wraps the same text into a wide and a narrow column, so the
break width is the only thing that differs between them, and draws a guide at
each break width so the wrapping is visible. It uses the same system-font
fallback, so it also needs `--no-sandbox`:

``` sh
mulle-sde run -- --no-sandbox --frames 60 --output layout.avi demo/layout.js
```

## Random numbers

`Math.random` is seeded once per process. Without `--seed` the first call
seeds itself from the clock, so two runs of a demo that draws randomly differ,
which is what a screensaver wants. With `--seed` the sequence is pinned and a
run can be repeated:

``` sh
mulle-sde run -- --unpaced --frames 5 --seed 42 --output a.avi demo/anim5.js
mulle-sde run -- --unpaced --frames 5 --seed 42 --output b.avi demo/anim5.js
```

Both movies are the same. The numbers come from a small PRNG in
MulleGraphicsJS and not from `rand()`, so a seed produces the same sequence on
every platform and not only on the machine it was recorded on. `0` is a seed
like any other.

The sequence belongs to the process, not to a frame: it continues across
frames, so frame 10 does not restart it. `--start-frame` does not rewind it
either, since the frames before the start are not drawn.

## Script errors

If a script throws, MulleJS prints the error and its position and the run keeps
going, so an edit can fix it without restarting. An interactive run wants that;
a batch run would silently record hundreds of empty frames and exit 0.

`--strict` stops at the first script error and exits non-zero. The frame that
was being drawn is still kept — it is already on the canvas — so the snapshot
shows how far the script got before it failed.

## Reference

`HOWTO-JAVASCRIPT.md` is the reference for writing one: a tutorial that builds a
first frame step by step, then the calls grouped by drawing, text, images and
pixels, with the drawing space, the `cg*` globals and the app object.

## Author

[Nat!](https://mulle-kybernetik.com/weblog) for Mulle kybernetiK
