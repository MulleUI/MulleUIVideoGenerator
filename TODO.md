# TODO

Improvements an agent (or a script) driving the generator wants. Ordered by how
much friction each one causes in practice, not by how hard it is.

## 1. Write a frame as an image

Done: `--snapshot <file>` writes the last drawn frame as a PNG, one image per
run. Checking a frame no longer means rendering a movie and extracting frames
with `ffmpeg`, nor sampling pixels by hand.

## 2. Let script errors fail the run

Done: `--strict` stops at the first script error and exits non-zero, and the
count is part of the run summary (#3).

## 3. Machine readable run summary

Done: every run that reaches the loop ends with one line on stderr:

```
frames=300 emitted=300 errors=0 bytes=36864000
```

## 4. `--start-frame <n>`

Done: starts with `frame` and therefore `time` at `n`, so a long animation can
be inspected at the interesting moment instead of re-rendering from zero.
Frames before `n` are not drawn and not written. Covered by
`test/20-start-frame`.

## 5. Hang guard

Done: `--render-frames <n>` limits *drawn* frames, so a script that sets
`[control setAutomaticEmission: NO]` and never emits, or holds forever, still
ends. A wall clock `--timeout` was not added: it can not interrupt a script
that hangs inside one frame anyway, and the drawn frame limit covers the loop.

## 6. `--frames 0` means unlimited

Done: documented as `(0 = no limit)` in `--help` and the README, for
`--render-frames` too.

## 7. Pixel readback for scripts

Done: `ctx.getImageData( x, y, w, h)` returns `{ width, height, data }` with
straight RGBA bytes, so a script can assert on its own output:

```js
print( ctx.getImageData( 10, 20, 1, 1).data);
```

`test/10-first` now checks the background and the circle centre, so the
golden covers rendering and not only `measureText`. The implementation lives
in `MulleGraphicsJS` (bridge) and `MulleCGCairo` (framebuffer readback for the
Cairo context this generator uses).

`putImageData` completes the pair: it takes the same block back and writes it
with copy semantics, ignoring the transform, `globalAlpha` and the composite
operation. It is built from generic calls only (an image, a pattern, a
`fillRect` with `"copy"`), so the generator drives MulleGraphics and not the
Cairo framebuffer. `test/70-put-image-data` pins both directions, including a
half-transparent pixel and the `fillStyle` that has to survive the call.

## 8. Output hygiene

Done for the repository: `*.avi` is in `.gitignore`, so a rendered movie no
longer shows up as an untracked 36 MB file. The second half of the original
item ("default outputs under `.mulle/var/`") is moot — a run writes only the
path that `--output` or `--snapshot` names, there is no implicit default.

## 9. `--seed` for reproducible demos

Done: `--seed <n>` seeds `Math.random`, so a demo that draws with random
numbers renders the same frames twice. Covered by `test/30-seed`, whose golden
holds the numbers one seed produces, and by a pixel it drew with a random
coordinate.

`Math.random` no longer uses `rand()`: it runs a small xorshift64* PRNG in
`MulleGraphicsJS`, so the sequence is the same on every platform and does not
depend on the C library. A run without `--seed` seeds itself from the clock,
so a demo that wants variety still gets it. One seed applies to the process,
not to one interpreter.

## 10. `--version` and `--width=800` spellings

Done: `--version` prints `MulleUIVideoGenerator 0.0.1` on stdout and exits 0,
so a driver can tell which build it is talking to without rendering a frame.

Every option that takes a value also accepts the `--width=800` spelling, which
is what a command line built by concatenation produces. A flag given a value
(`--unpaced=yes`) is a usage error and not a silent no-op. Covered by
`test/50-inline-value`, which is `test/10-first` written with `=` and shares
its golden.

## 11. Distinct exit codes

Done: 0 success, 1 usage, 2 script error under `--strict`, 3 IO failure (the
movie could not be opened, written or finalized, or the image could not be
written). IO wins over a script error, because the file is the failure a
caller can act on. Documented in `--help` and in the README.

## Not planned

Golden image comparison tests. They are brittle against the Cairo version and
font rendering, and #1 plus #7 give the same confidence much more cheaply.
