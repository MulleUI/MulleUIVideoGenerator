# bench

`stream-fps.py` measures the `--serve` pipeline. The table and the per-frame
costs in the "Live streaming" section of the top-level `README.md` come out of
it. It does not trust the generator's counters for the rate: it attaches one
MJPEG viewer, reads the `Content-Length` framed JPEG parts itself and stamps
each one when its last byte arrived, so the number is what a viewer saw.

## Running it

``` sh
mulle-sde craft --build-style Release
bench/stream-fps.py
```

Ten seconds per row and six rows, so a full table takes about a minute. It
needs Python 3 and nothing else. The script is not part of the build and no
generated file depends on it.

The measured build must be the Release one: a Debug build is slow enough that
the encode stage stops keeping up and the numbers describe nothing.

The script does not go through mulle-sde. It takes the generator from
`--binary`, then `$MULLE_UIVIDEOGENERATOR`, then `MulleUIVideoGenerator` on the
`PATH`, then the newest product under
`~/.mulle/var/cache/sde/MulleUIVideoGenerator-*/kitchen/`, which is where
`mulle-sde craft` puts it. That keeps mulle-sde's own start-up out of the
measurement and avoids the ten second timeout of `mulle-sde run`, which a
preview outlives. Name the binary when more than one build is cached:

``` sh
MULLE_UIVIDEOGENERATOR=~/.mulle/var/cache/sde/MulleUIVideoGenerator-12345678/kitchen/MulleUIVideoGenerator \
   bench/stream-fps.py
```

## Modes

| Mode       | What it measures                                                   |
|------------|--------------------------------------------------------------------|
| `stream`   | the README table: render loop and viewer rate per canvas and rate  |
| `unpaced`  | how many frames per second the encoder and caster can sustain      |
| `render`   | render cost per canvas size, with no destination and no readback   |
| `stall`    | what a viewer gets when it stops reading for a few seconds         |

`stream` is the default. `--seconds n` shortens a row (the frame count follows
from the rate), `--frames n` sets the limit for `unpaced` and `stall`, `--port`
the first port used, and `--json file` writes the rows for a later comparison.

## Reading a row

```
canvas    rate  render  viewer  delivered   first   worst
800x600     60    59.8    60.0    596/600  0.111s  33.2ms
```

- `render` is drawn frames over the wall time of the whole process, so it
  includes the third of a second it takes to build the context and parse the
  script. It is the `--fps` pacing plus the framebuffer readback.
- `viewer` is computed between the first and the last frame that arrived, so it
  is the sustained rate and not one diluted by start-up.
- `delivered` is what arrived against what the run reported as `emitted`.
- `first` is the time from process start to the first frame at the viewer.
- `worst` is the longest gap between two arriving frames.

## Known frame drops

There are three causes, and they are worth telling apart before changing
anything. Two are by design; the third was a defect and is fixed.

**A late viewer misses the frames before it was attached.** `-sendBitmap:` drops
the bitmap without encoding it while no viewer is registered, and registration
takes as long as a connect, a request and a caster poll. On this machine the
first frame arrives 0.11 s after process start, which is six frames at 60 fps;
the per second counts are then 54, 60, 60, 60. A viewer that attaches two
seconds into a run gets 57 frames in that first partial second and exactly 60 in
every second after it. That is the whole reason a ten second row shows 596 of
600 and not 600: the run is fine, the viewer was late.

**A full pipeline drops the newest frame.** When the encoder or the caster queue
already holds `UIVideoGeneratorStreamPipelineDepth` frames, the frame is
skipped, and a viewer that has not finished its previous frame is skipped too.
That is by design and it is what an unpaced run shows: 1200 frames drawn in
1.16 s, 202 delivered, 998 dropped. In a paced run with headroom (an 800x600
JPEG takes about 5 ms of an 8 ms slice at 120 fps) it does not happen.

**A viewer that stops reading pauses and then resumes.** A viewer read for
1.5 s, then left the socket alone for three seconds, then read again: 90 frames
before the pause, 268 waiting in the kernel buffers, and 120 more after it read
again, while the run emitted all 900 frames and exited 0. The frame that was in
flight when the socket filled up stays `pending`, and `-retryViewers` finishes
it with every following frame, so a viewer that is behind is skipped — it loses
frames, never its connection. Measured on 2026-11-03 with `--mode stall`.

Before that retry existed the same run froze: 90 frames, then nothing for the
remaining ten seconds. A stalled viewer is not a slow encoder, so do not read
this as "the queue depth is too small": a deeper queue only delays the freeze,
what keeps the connection alive is finishing the pending bytes.
