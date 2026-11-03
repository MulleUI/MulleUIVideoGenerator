# MulleUIVideoGenerator review

#### Where the code is Cairo rather than MulleUI, and what else is worth fixing

Reviewed 2026-11-03. Sources read: `src/main.m`, `src/UIVideoGeneratorLayer.[hm]`,
`src/UIVideoGeneratorControl.[hm]`, `README.md`, `HOWTO-JAVASCRIPT.md`, `TODO.md`,
`AGENTS.md`, `test/README.md`, all of `demo/` and all of `test/`, cross-checked
against `MulleCG`, `MulleCGCairo`, `MulleGraphicsJS`, `MulleVideo`,
`MulleGraphicsImage` and `MulleUIApplication`.

Nothing was built or run: the repository has no commits and no `kitchen/` build,
so every finding below comes from reading the source.

**Verdict.** The shape of the program is good: clean CLI, deterministic stdout
tests, unusually honest documentation, a JS-visible control object, distinct exit
codes. What went wrong is narrower and repetitive: the gaps in the Cairo backend
were filled **in the application**, and Cairo's shortcomings were then written
into generic documentation and demos as if they were canvas semantics.

## 1. The Cairo-instead-of-MulleUI spots

### 1.1 Clearing the canvas

`src/UIVideoGeneratorLayer.m:346-366` (`-clearCanvasInContext:`) is the only raw
Cairo in the program: `#include <cairo/cairo.h>` at line 43, then
`cairo_save` / `cairo_set_operator( SOURCE)` / `cairo_set_source_rgb` /
`cairo_paint` / `cairo_restore`, reached through a `(CGCairoBitmapContext *)`
cast.

The generic contract exists and does exactly this:

| what | where |
|------|-------|
| `-clearFramebuffer` / `-clearFramebufferWithHexColor:` / `-clearFramebufferWithColor:` | `MulleCG/src/CGContext+CGFramebuffer.h:52-54` |
| `-clearFramebufferBits:color:` (the actual hook) | `MulleCG/src/CGContext+CGFramebuffer.h:117` |
| OpenGL implementation | `CGContext+OpenGL.m` (`glClearColor` / `glClear`) |
| Cairo implementation | **missing** — nothing in `MulleCGCairo/src` answers it |

That missing function is the whole reason the Cairo calls are here. It belongs in
`CGCairoBitmapContext`, which already owns the `SOURCE` + paint idiom, after
which the layer is one line:

```objc
[context clearFramebufferWithColor:CGColorMakeWithHexColor( 0x000000FF)];
```

There is also an in-tree reference for a *backend-neutral* clear: the JS bridge's
own `clearRect` (`MulleGraphicsJS/src/mulle-js-cgcontext.m:1729-1760`) does save,
`beginPath`, `CGCompositeOperationCopy`, fill colour, `rect`, `fill`, restore.
The native layer reimplements that with Cairo calls and, as a side effect, only
restores the *Cairo* state — not the CG transform and alpha a script may have
left behind, which is what a generic clear would restore.

### 1.2 Reading a frame back

`src/UIVideoGeneratorLayer.m:254`:

```objc
bitmap = [(CGCairoBitmapContext *) context bitmap];
```

`-bitmap` is Cairo-only. The generic screenshot call is
`-[CGContext framebufferBitmap]`, declared on `id<UIGraphicsContext>`
(`MulleUIApplication/src/UIWindowTypes.h:732`), implemented by OpenGL, by Metal
(`MulleCGNanovgMTL/src/gpu/CGContext+GPU-metal.m:216`) and stubbed in
`CGNullContext`. It is also what the sibling demo does, on a plain `CGContext *`:

```objc
screenshotBitmap = [context framebufferBitmap];   // MulleVideo/demo/src/main-write-movie2.m:79
```

So this project uses a narrower, private call than the library it writes into.

A latent ownership bug rides along: the generic method is documented as
"screenshot, bitmap is a copy", i.e. the caller owns the memory, but
`src/UIVideoGeneratorLayer.m:269-270` passes `freeWhenDone:NO` and borrows
Cairo's live surface. That is correct only while `-bitmap` remains the source; it
becomes a leak or a double free the day someone adds the generic method.

### 1.3 Writing the snapshot

`src/UIVideoGeneratorLayer.m:173`:

```objc
[(CGCairoBitmapContext *) context writePNGUTF8String:_snapshotFileUTF8String]
```

Generic path: bitmap → `[UIBitmapImage imageWithBitmap:freeWhenDone:YES]` →
`-writeToPNGUTF8String:` (`MulleGraphicsImage/src/CGImage+PNGWriter.h:47`, used in
`MulleCG/demo/src/main-fancy-stepper.m:21-22`). Also gated on
`-framebufferBitmap` existing for Cairo.

### 1.4 Typing the context as the backend

`src/main.m:265` and `:566` declare and create a `CGCairoBitmapContext *`. That
one type is what forces every downstream cast. Typing it `CGContext *` and
confining `CGCairoBitmapContext` to the single factory call would have kept the
render loop, the layer and the movie writer backend-neutral. (MulleCG has no
neutral raster-context factory — `CGNullContext` is a null object, not a target —
so the factory call itself is a fair gap; the *variable type* is not.)

### 1.5 `--headless` is a no-op, and the dependency is unconditional

`src/main.m:308-316` accepts and ignores `--headless`; `README.md:456-465` and the
notes present "Cairo and NanoVG cannot be linked into one binary" as a permanent
constraint; `cmake/reflect/_Dependencies.cmake:252` links `MulleCGCairo` for every
build.

This is the architectural version of the same drift: the binary *is* Cairo, so
there is no generic path to switch to and the flag exists only to accept old
command lines. The underlying cause is real (`MulleCGCairo/BUGREPORT-cairo-nanovg-coexistence.md`):

- `CGContext( cairoTexture)` overrides `-[CGContext forgetTextureID:]` from
  `CGContext( Texture)`, so linking both backends aborts at load.
- `-[CGLayoutContext useFont:]` exists only in the NanoVG category, so a Cairo
  context dispatches into NanoVG's implementation.

But that report also names the fix (dispatch texture bookkeeping through the
backend function table, give `useFont:` a backend-neutral home). Until it lands,
a windowed + `--headless` build is impossible — and the documentation should say
that the *windowed build does not exist*, not that the flag is "accepted and
ignored" as a convenience.

### 1.6 Cairo quirks promoted into generic docs and demos

| where | what | why it is wrong |
|-------|------|-----------------|
| `demo/kitchensink.js:617-621` | graph glow and the six sample dots are left out because "a gradient fill after a gradient fill swallows the next fill in the Cairo backend (**see the note at the top of this file**)" | there is no such note — `Cairo` appears exactly once in all of `demo/`. A dangling comment *and* a flagship port that draws less than the C original because of a backend bug |
| `HOWTO-JAVASCRIPT.md:186` | "`cgRoundedRectVarying` … the Cairo backend rounds with their average" | a Cairo implementation shortcoming presented as API behaviour; a script author concludes per-corner radii are unsupported |
| `README.md` (Textures) | "`globalAlpha` does not reach `drawImage`: the bridge builds the fill pattern with a fixed alpha" | a MulleGraphicsJS bridge limitation documented as canvas semantics, in a generator README |
| `demo/plasma.js:5-7` | "Per-pixel work would need `putImageData`, which this canvas does not have" | stale: `putImageData` shipped (TODO #7, `test/70-put-image-data`); the comment argues against its own feature |

## 2. Other findings

### 2.1 Fractional dimensions silently truncate

`parseDimension` (`src/main.m:213-224`) accepts any positive double.
`CGPixelSizeMake( width, height)` (`src/main.m:566`) lands in
`CGPixelSize { NSInteger width, height; }`
(`presplit/mulle-gfx/mulle-bitmap/src/CGBitmap.h:77-81`), while
`CGRectMake( 0, 0, width, height)` (`src/main.m:577`) keeps the fraction.

`--width 800.5` therefore gives an 800 px bitmap, an 800.5 pt canvas, a `ctx.width`
that disagrees with the movie, and a clipped right edge. Reject non-integral
values or round once and use one integer everywhere.

### 2.2 An empty movie exits 0

The README promises that "a batch render cannot mistake a missing or truncated
file for success". But a run that holds every frame
(`--render-frames 10 --output x.avi`) never opens the writer
(`-writerForBitmapSize:` is only reached from `-writeFrameInContext:` on an
emitted frame), `-closeOutput` returns `!_outputError` → `YES`, the summary says
`bytes=0`, and the exit code is `0` with no file on disk. The summary line
betrays it; the exit code does not. Decide and document whether "no emitted
frames" is failure `3`.

### 2.3 mulle-objc style guide violations

`AGENTS.md` mandates "avoid alloc / init / autorelease, prefer `+instance` and
factory methods".

| where | code | note |
|-------|------|------|
| `Layer.m:74`, `:110` | `[[UIVideoGeneratorControl alloc] init]` | the class has no factory at all; add `+control` or `+instance` |
| `Layer.m:101` | `[[MulleJS alloc] init]` | same |
| `Layer.m:197` | `[[UIAVIMovieWriter alloc] initWithFileUTF8String:…]` | `+movieWithFileUTF8String:bitmapSize:frameRateHz:codec:` exists (`MulleVideo/demo/src/main-write-movie2.m:69`); retain if ownership is needed |
| `Layer.m:520` | `-renderFrameInContext:canvas:` typed `BOOL`, always `return( YES)` | a signature that cannot say no |

### 2.4 The "layer" is not a layer

`UIVideoGeneratorLayer : CGGraphicsLayer` never takes part in the rendering
pipeline: no `-drawInContext:`, no `-renderInContext:`, and the canvas is passed
in from `main.m` instead of being `[self canvas]`. Compare
`MulleGraphicsJS/demo/src/main-demo.m`'s `JSLayer`, which is the same program in
the generic MulleUI form and would work inside a real `UIView`/`UIWindow` for
free.

As it stands the class is an ivar bag with a superclass it does not use. Either
implement `-drawInContext:` (this is the change that would most reduce the "this
is a Cairo program" feeling) or stop inheriting.

### 2.5 Smaller items

- `-setupScriptNeedsRun` (`Layer.m:327-341`) marks the setup as run even when the
  file is missing (`timestamp == -1`), so a `--setup` path that appears later is
  never picked up, while an edited frame script would be.
- Loop limits are re-derived in `main.m:591-600` from three counters the layer
  owns; a `-[layer isDone]` predicate would keep the rule next to the counters,
  instead of forking `--frames` three ways (emitted for movies, drawn for
  snapshots, drawn always for `--render-frames`).
- `main.m` mutates `argv` in place (`*equals = 0`, `:288`). Legal, but it makes the
  arguments unprintable in later diagnostics.
- `README.md` is ~470 lines for two classes, and much of it documents *other*
  libraries (the PRNG, `loadImage` caching, the font faces). Parts have already
  drifted (`plasma.js`, the kitchensink note).
- Tests are deterministic and cheap, but pin only stdout: nothing covers
  `--output` producing a file with the right frame count, exit codes `2`/`3`,
  `--snapshot` writing a PNG, or the `hold` + `--render-frames` termination path.

## 3. What to fix first

1. Implement `-clearFramebufferBits:color:` in `MulleCGCairo`; delete the
   `cairo_*` calls and `#include <cairo/cairo.h>` from the layer.
2. Implement `-framebufferBitmap` for `CGCairoBitmapContext`; replace both casts
   with the generic call, then make the `freeWhenDone:` ownership match a
   returned copy.
3. Type the context `CGContext *` in `main.m`.
4. Fix the kitchensink gradient bug (or restore the omitted drawing) and delete
   the dangling note; correct the Cairo caveats in `HOWTO-JAVASCRIPT.md` and the
   stale comment in `plasma.js`.
5. Integral dimensions, the empty-movie exit code, the `alloc`/`init` style nits,
   and `-drawInContext:`.

Nothing on this list requires deleting work. The documentation, the control
object and the test set are worth keeping as they are.
