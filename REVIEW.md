# REVIEW

Code review of MulleUIVideoGenerator, 2026-11-03. Written as a read-only
review, so the findings about behaviour (counters drifting, an option missing
from the gate list) came from reading the code and not from an observed
failure. The fixes listed under "Status" were applied afterwards and verified
with `mulle-sde craft`, `mulle-sde check` and `mulle-sde test`.

Scope: `src/main.m` (716 lines), `src/UIVideoGeneratorLayer.m` (558),
`src/UIVideoGeneratorControl.m` (150), both headers, `CMakeLists.txt`, the
generated reflect headers, the sourcetree, `demo/` and the test goldens.
Upstream code consulted so duplicated APIs could be spotted: MulleCG,
MulleGraphics, MulleGraphicsJS, MulleVideo, MulleCGCairo, MulleUIOS.
`mulle-sde api list` and `mulle-sde howto show --keyword styleguide
--keyword objc` (PROJECT_DIALECT=objc) were the references for existing API
and for style.

Verdict: the design is sound and does not re-implement the graphics or
movie stack. But the executable carries hand-rolled plumbing that an
existing API (or a table) would cover, and the word "Cairo" has leaked into
the tool's user-facing contract and into comments even though the code is
backend neutral.

Status 2026-11-03: items 1, 2, 3, 5 and 6 are applied. Item 4 was tried and
reverted: the prelude `var width, height` and the `setObject:` pair are not
duplicates. `setObject:` stores an object key that MulleGraphicsJS looks up to
size the canvas, but it does not create a script variable; removing the
prelude pair made every frame script fail with "ReferenceError: variable
'width' is not defined" and 10 of 11 tests fail. The comment above the prelude
now states the two roles instead. The reviewer's claim in section 4 that the
prelude copies "will silently disagree if one is ever changed" holds, but the
fix is to keep both in sync, not to drop one.

Two notes on how item 6 was applied. The writer is now released only in
`-dealloc`, so `-closeOutput` finalizes the file and keeps the object; a
`_writerClosed` flag keeps a frame after finalization from reaching the closed
writer. Because the release is no longer available mid-life,
`-setOutputFileUTF8String:` lost its "a new destination starts a new movie"
behaviour: the destination is chosen before the first frame and the writer
lives as long as the layer. The only caller, `main.m`, already worked that way.

## 1. Existing API

Properly delegated, leave alone: `CGBitmapWriteToPNGFile` for snapshots,
`-[UIAVIMovieWriter addBitmap:freeWhenDone:]` (which already scales a
mismatched frame through `bitmapImageForBitmapInfo:`), `clearFramebuffer`,
`readFramebufferBitmap:...`, `MulleJS` plus the `cgContext`/`CGContext`/
`width`/`height` seeding convention from `MulleJS+MulleUI.m:214`,
`MulleJS setRandomSeed:`, `MulleObjCObjectSetDuplicatedUTF8String`. The
layer is a `CGGraphicsLayer` and the script-per-frame loop is exactly the
MulleVideo "encoding without a window" pattern (clear, draw, read back,
`addBitmap:`), so nothing important is duplicated there.

- `screenshotInContext:` (`src/UIVideoGeneratorLayer.m:281`) is speculative
  generality. About twenty lines of comment plus
  `CGRectApplyAffineTransform` handling of a layer that is not at the
  framebuffer origin, or is rotated or skewed - the comment itself says
  rotation and skew are out of scope. In this executable the layer always
  sits at (0,0) with an identity transform, and the generic
  `-framebufferBitmap` / `readFramebufferBitmap:` call is enough. This is
  the clearest case of doing more than asked.
- `drawInContext:` (`src/UIVideoGeneratorLayer.m:431`) and its header
  paragraph exist only so that "a UIWindow can draw this layer"; `main.m`
  never calls it. Small, but it invents a second entry point for a windowed
  build that cannot exist yet.
- The control's frame counter is dead state. `_emittedFrames`,
  `-emittedFrames` and `-noteEmittedFrame`
  (`src/UIVideoGeneratorControl.m:145`) are written once
  (`src/UIVideoGeneratorLayer.m:544`) and read nowhere: `main.m` reads
  `[layer emittedFrames]`, and the layer keeps its own `_emittedFrames`
  incremented on the next line. Two counters for one number, kept in sync
  by hand.
- The one thing that is re-implemented is the CLI. No option parser exists
  in `mulle-sde api list` and hand-rolled `argv` walking is the house
  convention, so no dependency should be added. But `main.m` lists every
  value-taking option twice: once in the `--frame || --setup || ...` gate
  that consumes the following `argv`, once in the dispatch chain below.
  Adding an option to the second list and not the first silently turns
  `--newopt value` into a positional frame script. That is the one part
  worth restructuring, into a small static name/length/kind/handler table,
  not into a rewrite.

## 2. Cairo

The mechanism is clean and worth keeping: `CGCairoBitmapContext` is named
exactly once (`src/main.m:278` declaration, `src/main.m:580` factory),
everything after that is typed `CGContext` (`src/main.m:594`), and the
layer accepts any context. This is documented and intentional.

The leakage is elsewhere:

- `--help` names the backend. "Draws a MulleJS script into a Cairo bitmap"
  (`src/main.m:129`) and "`--headless` ... renders on the CPU with Cairo"
  (`src/main.m:159`). The contract should say "renders on the CPU; no
  window, no GPU", with the backend named only in the README notes.
  Otherwise every future backend means editing `--help`, and any golden
  test that pins help text.
- The README restates it as contract: `README.md:6`, `:11`, `:116`
  ("resolved through the Cairo context") and `:479`. The `:479` note is the
  honest one, about a backend bug; the earlier ones read as promises.
- Comments explain generic calls through the Cairo implementation:
  `src/UIVideoGeneratorLayer.m:417` ("the Cairo context paints its surface
  unclipped and with the source operator") and `:467` ("The Cairo context
  resolves it through its own font function table"). The generic contract
  is `clearFramebuffer` and "the context's default font"; naming the
  backend inside the layer is exactly the coupling the design avoids.
- `[context fontWithNameUTF8String:@"sans"]`
  (`src/UIVideoGeneratorLayer.m:470`) pre-resolves a font and ignores the
  result. MullleGraphicsJS's debug howto documents a missing preloaded font
  as a known trap, so keep the call, but the comment should say why (text
  measurement before the first `ctx.font`) instead of attributing it to
  Cairo.
- `demo/kitchensink.js:619` hardcodes a workaround for a MulleCGCairo fill
  bug, and `HOWTO-JAVASCRIPT.md:186` documents Cairo's rounded-rect
  averaging. Acceptable for a demo and a howto, but it means the
  "backend-neutral script" story only holds for well-behaved output.

The build also hardcodes the backend: `MulleCGCairo` is a required
dependency in the sourcetree. So "not Cairo specific" is currently a
property of the code only. The README already says this, so it is
consistent rather than misleading.

## 3. Styleguide

Clean against the objc styleguide: three-space indent, Allman braces,
`return( expr)`, `[self property]` (no `self.` anywhere), `+instance` /
factory methods, no blocks, no `@synthesize`, no `@import`, no `@package`,
no class extensions, no generics, `BOOL` rather than `bool`, ivars only in
`@interface`, `char *` ivars named `*UTF8String`, locals declared at the top
of the block with column alignment, `case` labels not indented.

- `[_writer release]` in `-closeOutput` (`src/UIVideoGeneratorLayer.m:247`)
  breaks the project's own AGENTS.md rule "Never call `-release` except in
  `dealloc`". `_writer` is retained and replaced by
  `-setOutputFileUTF8String:`, so use the mulle-objc ownership helper, or
  keep retain and release in `dealloc`, so the rule holds.
- Minor: `screenshotInContext:` and `renderFrameInContext:` initialize
  `canvas` and `frameRateHz` from ivars rather than from arguments, which
  the styleguide's init exception does not cover. Cosmetic.
- The styleguide's single-line-block exception is used correctly
  throughout.

## 4. Bloat

- Comment density: 168 of 716 lines in `src/main.m`, 169 of 558 in
  `src/UIVideoGeneratorLayer.m`, roughly thirty to forty-five percent. Much
  of it is the good kind (why the summary goes to stderr, why
  `_lastFrameEmitted` has to be remembered). The bad kind is the same
  rationale stated two or three times: "the frame counter is not the
  emitted counter, hold wins over emit" appears in `src/main.m` near the
  limit check, again before `closeOutput`, and again in the layer above the
  emit block. Give it one home, the layer, and cross-reference.
- `--headless` is a dead compatibility shim: accepted, ignored, one flag
  branch in `src/main.m`, four paragraphs of `--help` and README, for a
  windowed build that does not exist. If no in-repo caller passes it, it is
  pure surface area.
- `width` and `height` are published to JS twice:
  `[js setObject:... forKey:@"width"]` (`src/UIVideoGeneratorLayer.m:477-480`),
  which is needed because `MulleJS+MulleUI.m:214` reads them out of the
  `cgContext` object for the canvas, and again as
  `var ... width = %g, height = %g` in the prelude snprintf
  (`src/UIVideoGeneratorLayer.m:489-494`). The prelude copies are redundant
  and will silently disagree if one is ever changed.
- Four one-line parse wrappers (`parseDouble`, `parseUnsignedLong`,
  `parseDimension`, `parseFrameRate`) around `strtod` and `strtoul`. Each
  is fine alone, but together with the duplicated option lists they are
  where the parser's bulk sits.
- Documentation exists in three places: `usage()` (about ninety lines),
  the README usage block and `HOWTO-JAVASCRIPT.md`, with `TODO.md`
  restating behaviour again. `--help` and the README already differ in
  wording while claiming the same flag semantics, which makes this the most
  likely place for a wrong doc to survive.
- In the layer, `writeSnapshotInContext:`, `writeFrameInContext:`,
  `writerForBitmapSize:` and `closeOutput` are thin and fine. The bloat
  there is the two speculative items in section 1, plus the thirty-line
  comment above `screenshotInContext:`.

## 5. Suggested order of work

1. Delete the dead frame counter in `UIVideoGeneratorControl` and
   `-noteEmittedFrame`. Pure win, no behaviour change.
2. Restrict `screenshotInContext:` to the case the generator actually has,
   a layer frame without transform, or simply use `-framebufferBitmap`.
3. Collapse the two option lists in `main.m` into one table.
4. Drop the redundant `width` and `height` from the JS prelude and keep
   the `setObject:` pair.
5. Make `--help` and the README backend neutral ("CPU, no window") and
   move Cairo into the notes; fix the two Cairo flavoured comments in the
   layer.
6. Move the `_writer` release out of `-closeOutput`, per the AGENTS.md
   rule.
