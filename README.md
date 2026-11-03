# MulleUIVideoGenerator

#### 🎬 Draws a MulleJS canvas script into an AVI movie, one script run per frame

MulleUIVideoGenerator is the executable an agent starts to steer MulleUI
graphics with nothing but a JavaScript file. It creates a bitmap context,
hands the context to MulleJS as an HTML5-canvas-style `cgContext`, and runs
the frame script again on every frame. Editing the script changes the
running render, there is no compile step.

There is no window and no UIApplication: the context rasterizes on the CPU,
so a run needs no display, no GPU and no window server. Every emitted
frame goes into an AVI movie (MJPEG) when `--output` names a file, so a run
produces a movie without anything ever being displayed.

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
   --unpaced         draw as fast as the machine allows, the movie keeps the
                     --fps rate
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
   --output <file>   write the emitted frames to an AVI movie (MJPEG)
   --snapshot <file> write the last drawn frame to a PNG instead of a
                     movie, and draw one frame (--frames n draws n)
   --serve           serve the emitted frames as an MJPEG stream on
                     http://127.0.0.1:8088/ for a browser to watch
   --serve-port <n>  the port --serve listens on (default 8088)
   --headless        accepted and ignored, the generator always renders on
                     the CPU
   --version         print the version and exit
   --help            this text
```

`--headless` is only kept so that command lines written for the windowed
version still work. There is no windowed build to switch to.

An option that takes a value accepts both spellings, `--width 800` and
`--width=800`. A flag given an argument, `--unpaced=yes`, is a usage error
and not a silent no-op.

`Ctrl-C` and `SIGTERM` stop a run the way `[control quit]` does: the loop ends,
the movie is finalized and the summary is written.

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

## Live streaming

`--serve` turns the generator into an MJPEG server instead of a file writer:

``` sh
mulle-sde run -t 0 -- --serve --setup demo/setup.js demo/frame.js
# then open http://127.0.0.1:8088/
```

Both flags in that command line matter. `-t 0` disables the ten second timeout
`mulle-sde run` puts on a product, which is shorter than a preview. `--setup`
is only needed for a script with setup globals: `demo/frame.js` gets `palette`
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

`--serve-port <n>` picks the port, `--serve` defaults to 8088. The listener is
loopback only and has no authentication, because a generator is a developer
tool and not a service. The stream is a destination like `--output` and
`--snapshot`, so those three cannot be combined, and a served run writes no
file: the summary line reports `bytes=0`.

The stream is a three stage pipeline. The render loop takes the screenshot and
hands it to an encoder `MulleInvocationQueue`, which turns it into one JPEG and
hands that to a caster queue that owns the sockets. The hand-offs carry
objects, not payloads: the screenshot becomes a `UIBitmapImage`, which takes
ownership of the bitmap, and the encoder passes the JPEG bytes on as an
`NSData`. The sender relinquishes access with `MulleObjCTAOKnownThreadSafe`
and the receiving thread gains it again, which is the no-op pair a thread safe
object documents. The stream itself is `<MulleObjCThreadSafe>`, so the render
loop and both queues can message it.

The render loop never waits for either stage: `sendBitmap:` enqueues and
returns. Each queue takes up to `UIVideoGeneratorStreamPipelineDepth` (three)
waiting frames plus the one it runs, so a short hiccup in the encoder or the
caster costs nothing, and a long one costs frames instead of latency: when a
queue is full the frame is dropped, and a viewer that has not finished the
previous frame is skipped, so a viewer gets the newest picture and not a
backlog.

That depth is what a 60 Hz 800x600 stream needed. Reading the framebuffer back
and encoding a frame both cost real time, so with a single frame in flight
every second picture was lost.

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

The loop numbers are the `--fps` pacing plus the framebuffer readback, not the
pipeline, and they divide the frames by the wall time of the run, which includes
about a third of a second of setup. At 800x600 an unpaced run renders and reads
the framebuffer back in 0.99 ms per frame: the readback goes through
`CGBitmapGetRGBABytes`, which shuffles the native ARGB32 bytes into straight
RGBA without the float round trip the per-pixel API would take. What is left is
the encode, about 7 ms per 800x600 JPEG on the encoder thread, so the stream
holds 120 fps and the queue depth absorbs hiccups instead of covering a
chronically slow stage. The movie and snapshot destinations are unchanged and
still encode on the render thread.

Build the measured configuration with
`mulle-sde craft --build-style Release`.

The numbers above were measured on 2026-11-03 from a Release build with one
MJPEG viewer attached, timing the arrival of each complete JPEG part instead of
trusting the generator's own counters.

Frames are not queued for a slow viewer either. Every viewer has one frame in
flight; a viewer that has not finished it is skipped until it has, so a viewer
sees the newest frame instead of a backlog. The part of a frame that is still
going out is retried with each following frame, so a viewer that stops reading
loses frames but resumes when it reads again. A viewer that closes its
connection is not an error, and more than eight simultaneous viewers are simply
not accepted.

A served run has no file to finalize, so it ends on `--frames`, on
`[control quit]`, or on Ctrl-C: SIGINT and SIGTERM are turned into an ordinary
stop, as they are for a recording. A viewer that is still taking a frame gets
up to half a second to finish it before the sockets close, so the last picture
is not cut off in the middle of a JPEG when a run ends while a viewer is a
little behind.

## Known frame drops

Three things can make a viewer see fewer frames than a run emitted. Two are by
design; the third was a defect and is fixed.

**A late viewer misses the frames drawn before it was attached.** The bitmap is
dropped without encoding while no viewer is registered, and registration takes
as long as a connect, a request and a caster poll. On this machine the first
frame reaches a viewer 0.11 s after process start, six frames at 60 fps, so a
viewer that attaches two seconds into a run gets 57 frames in that first
partial second and exactly 60 in every second after it. That is why a ten
second run can deliver 596 of 600 frames while the run itself is fine.

**A full pipeline drops the newest frame.** When the encoder or the caster
queue already holds `UIVideoGeneratorStreamPipelineDepth` frames, the frame is
skipped, and a viewer that has not finished its previous frame is skipped too.
That is by design: an unpaced run draws 1200 frames in 1.16 s, delivers 202 and
drops 998. In a paced run with headroom, an 800x600 JPEG takes about 5 ms of an
8 ms slice at 120 fps, so it does not happen.

**A viewer that stops reading pauses and then resumes.** A viewer read for
1.5 s, then left the socket alone for three seconds, then read again: 90 frames
before the pause, 268 waiting in the kernel buffers, and 120 more after it read
again, while the run emitted all 900 frames and exited 0. The part that was in
flight when the socket filled up stays `pending`, and `-retryViewers` finishes
it with every following frame, so a viewer that is behind is skipped — it loses
frames, never its connection. Before that retry existed the same run froze: 90
frames, then nothing for the remaining ten seconds. A stalled viewer is not a
slow encoder, so a deeper queue only delays the freeze; what keeps the
connection alive is finishing the pending bytes.

## The frame script

The generator sets these globals before every run:

| Global          | Meaning                                                    |
|-----------------|------------------------------------------------------------|
| `frame`         | render frame, 0 unless `--start-frame`, advanced on every draw |
| `time`          | `frame / fps` in seconds, so a run is reproducible          |
| `fps`           | the frame rate passed to `--fps`                            |
| `width`         | canvas width in points                                      |
| `height`        | canvas height in points                                     |

`--start-frame n` starts the run at frame `n`: `frame` and `time` begin there
and the frames before it are neither drawn nor written. A long animation can
be looked at the interesting moment instead of being rendered from zero
(`time` is still `frame / fps`, so a run of `n` frames takes `n / fps` seconds
and not `(start + n) / fps`).

### A script has no end

A frame script is a frame callback and not a program. It is read from disk and
run from top to bottom once per frame with fresh globals, and it never
"finishes": there is no duration, no last frame and no end of an animation
that the generator knows about. The next frame simply follows, and the script
runs again.

A run is therefore endless unless something stops it, and there are only four
things that do:

| Stops the run              | Where                                       |
|----------------------------|---------------------------------------------|
| `--frames` / `--render-frames` | the command line, `0` means no limit    |
| `[control quit]`           | the script                                  |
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
var ctx = $('cgContext');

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
var ctx = $('cgContext');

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
bridge. The generator is reachable as `CALayer` and, as a convenience, the
`sans` font is resolved through the context before the script runs.

`HOWTO-JAVASCRIPT.md` is the reference for writing one: an HTML5 canvas to
MulleGraphics conversion table, the geometry conventions behind `CGRect`, the
`cg*` globals and the control object.

## Frame emission

Every rendered frame counts as an output frame by default. A script that wants
to decide for itself sends messages to the control object:

``` js
var control = $('control');

[control setAutomaticEmission: false];   // only frames with [control emit] count

if( ready)
   [control emit];                      // keep this one
else
   [control hold];                      // never keep this one

[control quit];                         // stop the application
```

`--frames n` stops the application after `n` emitted frames, which is also how
a scripted run is ended deterministically. A person watching can press Ctrl-C
instead: SIGINT and SIGTERM end the loop the same way `[control quit]` does, so
the movie is finalized and the summary printed. `hold` wins over `emit` for the
current frame. `--frames 0` means no limit.

`--render-frames n` limits the frames that are *drawn*, whether or not the
script emitted them. A script that switches automatic emission off and holds
every frame never reaches an emitted limit, so `--frames` alone would loop
forever; `--render-frames` ends such a run, and the movie gets the frames that
were actually emitted.

## Clearing and overdraw

The canvas is cleared to black before every frame with the generic framebuffer
clear, the same call a window backend answers, so each frame starts empty and a
script only has to draw what is new in it. A scissor the previous frame left
behind does not shrink the wipe.

`--no-clear` keeps the previous frame instead. A script that does not repaint
the whole background then accumulates drawing, which is the screensaver mode:
draw a moving shape and veil the canvas with a translucent fill each frame.

``` js
var ctx = $('cgContext');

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
var control = $('control');

[control setClearsFramebuffer: NO];    // keep what the last frame drew
[control clear];                       // wipe once, before the next frame
```

`[control clear]` is how a trail that has filled the canvas starts over, for
example `if( frame % 300 == 0) [control clear];`. Clearing happens before the
setup script runs, so a setup script that draws is not erased by it.

The bundled `demo/screensaver.js` is that effect and is meant to be run with
the flag:

``` sh
mulle-sde run -- --no-clear --frames 300 --output screensaver.avi \
                 demo/screensaver.js
```

## Video output

The movie gets exactly the frames the control object emitted, at the `--fps`
rate, so `--frames n` produces a file of `n` frames:

``` sh
mulle-sde run -- --setup demo/setup.js --frames 90 --output demo.avi demo/frame.js
ffprobe demo.avi
```

Without `--output` nothing is written and the run only renders, which is
useful to check that a script runs without leaving files behind.

The writer is opened with the size of the first emitted frame, and the frame is
taken with `-[CGContext framebufferBitmap]`, the same screenshot call a window
backend answers: the context is read back whole, with no window framebuffer, no
`glReadPixels` and no cropping. The backend is named once, where the context is
created, and nowhere else. Frames of a different size are scaled to the movie.

The file is finalized when the application stops, whether that is `--frames`,
`[control quit]`, Ctrl-C or `SIGTERM`, and that is when the AVI index is
written. The last two count as the application stopping, so the index is
written and the summary printed, with a `MulleUIVideoGenerator: signal N,
stopping` line before it. Only a process that is killed without a chance to
react, `SIGKILL`, leaves a movie unfinalized. If the movie cannot be opened,
written or finalized, the run stops at that frame and exits non-zero, so a
batch render cannot mistake a missing or truncated file for success.

The same holds for a run that emits nothing at all: `--output` names a movie,
and a script that holds every frame writes no movie, so such a run exits `3`
instead of leaving the caller with an exit code and no file. The summary line
shows it as `emitted=0 bytes=0` either way.

The layer's `-setOutputFileUTF8String:` finalizes the previous movie first, so
a run that switches files yields one finalized movie per file.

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

## Textures

`loadImage()` takes a path, relative to the working directory, as well as a
name the host registered. MulleGraphicsJS reads the file through `CGImage` and
keeps the image under that path, so a frame script that calls it on every frame
pays for a lookup and not for a decode:

``` js
var ctx   = $('cgContext');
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
limitation and not a canvas rule; the Cairo backend is not involved.

## Fonts

Eight faces are compiled into the backend and need no file on disk: `sans`,
`sans-bold`, `sans-italic`, `mono`, `symbols`, `symbols2`, `icons` (entypo) and
`emoji` (Noto Emoji, monochrome). They are the same faces the NanoVG backend
carries, so a script naming them renders the same way on both. A name outside
that list is looked up in the system fonts, and `loadFont` is for everything
else.

`loadFont( path, name)` loads a font file — through FreeType in the Cairo
backend — and registers it under `name`. That name is what `ctx.font` selects
afterwards, and it is what `loadFont` returns. A file that can not be read
returns `undefined`, with one line on stderr:

``` js
var face = loadFont( "/usr/share/fonts/truetype/lato/Lato-Medium.ttf", "demo");

ctx.font = "48px " + face;
ctx.fillText( "loaded from a file", 24, 80);
```

The file is read on the first call and stays in the context's font map, so a
frame script that loads on every frame does not read it again. `demo/font.js`
tries `demo/fonts/font.ttf` first and then a few common system locations, so it
runs out of the box and picks up your own font when you drop one in:

``` sh
mulle-sde run -- --frames 120 --output font.avi demo/font.js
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
`cg*` global, both take the canvas object from `$('cgContext')` as their first
argument — `$('CGContext')` is the bare Objective-C object and is not accepted,
the call then quietly does nothing:

``` js
var ctx = $('cgContext');

var face = loadFont( "/usr/share/fonts/truetype/lato/Lato-Medium.ttf", "demo");

ctx.font = "17px " + face;
cgTextLineHeight( ctx, 1.45);
cgTextBox( ctx, 48, 120, 420, paragraph);
```

`ctx.fillStyle` sets the text colour as well as the fill colour, so set it
after painting the background and the paragraph comes out in it.

`demo/layout.js` wraps the same text into a wide and a narrow column, so the
break width is the only thing that differs between them, and draws a guide at
each break width so the wrapping is visible:

``` sh
mulle-sde run -- --frames 60 --output layout.avi demo/layout.js
```

## Frame pacing

Frames are drawn in real time, one every `1 / fps` seconds, so `time` is the
wall clock time of the run and an edit lands in the frame that matches the
moment it was saved: `--fps 5` gives two seconds of screen time per second of
editing. Pacing uses an absolute deadline per frame (`start + frame / fps`), so
a frame that takes longer than its slice does not push the run behind.

A batch run, where no one watches, should pass `--unpaced` to draw as fast as
the CPU allows. The movie keeps the `--fps` rate either way.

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
going, so an edit can fix it without restarting. That is what an interactive
run wants, and exactly what a batch run can not use: it would produce hundreds
of empty frames and exit 0.

`--strict` stops at the first script error and exits non-zero. The frame that
was being drawn is still kept — it is already on the canvas — so the snapshot
shows how far the script got before it failed.

## Run summary

Every run prints one line on stderr when the loop is done:

``` sh
frames=300 emitted=300 errors=0 bytes=36864000
```

| Field     | Meaning                                                       |
|-----------|---------------------------------------------------------------|
| `frames`  | frames drawn, so `--frames 0` + `[control quit]` is visible     |
| `emitted` | frames the control object kept, which is what the movie has    |
| `errors`  | script runs that returned an error, setup and frame together   |
| `bytes`   | size of the written file, `0` when nothing was written         |

It goes to stderr because stdout belongs to the script's `print`, and it is
printed after the file is finalized, so `bytes` is the size of the finished
file. That makes `frames=… emitted=… errors=…` a one-line assertion for a
scripted render, without probing the movie.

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
| `3`  | the movie, image or stream could not be opened, written or finalized, or `--output` produced no frame |

An IO failure exits `3` even when `--strict` tripped as well, because a missing
or truncated file is the failure a caller has to act on. Script errors without
`--strict` do not change the exit code, they are counted in the summary line.

An interrupted run is not a failure: once its destination is finalized it exits
`0`, and the summary is preceded by `MulleUIVideoGenerator: signal N, stopping`
so a caller can tell it from a run that reached `--frames`.

## Setup script and hot reload

The setup script (`--setup`) shares the interpreter with the frame script, so
globals, images and fonts prepared there survive into every frame. It is
watched by modification time and size and re-run when the file changes.

The frame script is read from disk on every frame. Saving an edited frame
script is therefore all it takes to steer a running generator.

## Notes

- The context is the whole canvas: there is no window decoration, no title bar
  and no resize, so `width` and `height` stay what `--width` and `--height` said
  for the whole run. Both are rounded to whole pixels before the context is
  made, because a pixel buffer cannot hold a fraction of one.
- If a script throws, the error and its position are printed by MulleJS and
  the generator keeps running, so the file can be fixed and the next frame
  picks it up. `--strict` turns the first error into a non-zero exit.
- This build links Cairo only, which is why it has no window backend. That is
  a backend bug, not a property of the generator: Cairo and NanoVG currently
  cannot share a binary because both override `-[CGContext forgetTextureID:]`
  (see `MulleCGCairo/BUGREPORT-cairo-nanovg-coexistence.md`). Once texture
  bookkeeping is dispatched through the backend function table, a windowed
  build becomes possible and `--headless` has a meaning again.

## Author

[Nat!](https://mulle-kybernetik.com/weblog) for Mulle kybernetiK
