# MATCHPLAN - Script-controlled shader layers

Status: draft, 2026-11-06

Scope: `MulleUIVideoGenerator`, `MulleGraphicsJS`, and (optionally)
`MulleCGNanovgGL`.

The target is a frame script that can render NanoVG into explicit
`CGFramebuffer` layers, run a custom fragment shader over a layer, and composite
the result into the final frame. The existing AVI, GIF, MJPEG stream, and PNG
snapshot writers stay unchanged.

## 1. Goal

Give a video frame script direct control over render targets:

- create arbitrary-size offscreen layers (a `CGFramebuffer`, which is also a
  `CGImage`)
- draw the normal canvas API into a layer
- apply a shader to a layer, producing a new image
- composite one or more filtered images into the result
- keep the final result in the main framebuffer, so the existing writer path
  continues to work

This is the same model the MulleCG demos use
(`MulleCG/demo/src/main-cglayer.m`,
`MulleCG/demo/src/main-framebuffer-simple.m`), exposed to JavaScript.

## 2. Non-goals

- Cairo support. The migration removes Cairo from the generator's supported
  configurations.
- A new shader loader. `CGContext` already registers and compiles shaders.
- A general 3D engine or scene graph.
- Multi-threaded GPU submission. The render loop stays single-threaded.
- Changing the movie/GIF/stream/snapshot formats.

## 3. Current state

The relevant pieces already exist:

- `CGFramebuffer` is a `CGImage` and a render target
  (`MulleCG/CGFramebuffer.h:38`).
- `CGContext` can bind a framebuffer and change render dimensions:
  `bindFramebuffer:`, `currentFramebuffer`, `changeRender:`, `flushRender`
  (`MulleCG/CGContext+CGFramebuffer.h:45`,
  `MulleCG/CGContext+Render.h:84`).
- `CGFrameInfoFBMake` lives in `<mulle-frame/CGFrame.h>` and is used by the
  demos to build the frame info for an offscreen target.
- `CGContext` registers and compiles shaders:
  `+registerShaderSources:forNameUTF8String:`,
  `compileShaderWithShaderSources:`, `shaderWithNameUTF8String:`,
  `useShaderWithNameUTF8String:` (`MulleCG/CGContext+Shader.h`).
- `CGContext` runs an image through a shader:
  `imageByRenderingImage:withShader:uniforms:count:` and the setup-callback
  variant (`MulleCG/CGContext+ImageEffect.h`).
- `MulleCGNanovgGL` implements both. The current `aex-gl` build links them.
- `CGFramebuffer`/`CGImage` can be drawn back with
  `drawRect:options:context:` or a fill image pattern
  (`MulleCG/src/CGImagePaint+CGPaintable.m:136`).

What does not exist:

- A JavaScript-facing layer/target API.
- JavaScript-to-`struct CGUniform` marshalling.
- A Pixi-to-MulleCG shader adapter.
- A render loop that uses the supported `beginRender:`/`endRender` lifecycle.

## 4. Why the render loop must change

`src/main.m:987-1000` drives NanoVG with the raw C calls
`nvgBeginFrame` / `nvgEndFrame`. That starts and ends NanoVG's command list, but
it does not set `CGContext::_isRendering`.

`imageByRenderingImage:` calls `[self suspendRender]` and then
`[self resumeRender]`. `resumeRender` asserts `_isRendering`
(`MulleCGNanovg/src/CGContext+nanovg.m:134`). Calling the shader path from the
current loop would abort.

Use the supported lifecycle instead:

```objc
struct CGFrameInfo frameInfo;

frameInfo = CGFrameInfoFBMake( CGPixelSizeMake( width, height), 1.0, 1.0);
[context beginRender:&frameInfo];
[layer renderFrameInContext:context];
[context endRender];
```

This is a call-site change, not a rewrite. It also makes the offscreen
framebuffer available through the normal context machinery.

## 5. Design

### 5.1 Render targets

A layer is a `CGFramebuffer` created with:

```objc
CGFramebuffer *layer;

layer = [context framebufferWithSize:size
                        textureFlags:0
                      nameUTF8String:"layer"];
```

Switching to a layer follows the demo pattern:

```objc
struct CGContextFramebuffer previousFramebuffer;
struct CGFrameInfo          previousFrameInfo;
struct CGFrameInfo          layerFrameInfo;

[context getCurrentFrameInfo:&previousFrameInfo];
[context flushRender];
previousFramebuffer =
   [context bindFramebuffer:CGContextFramebufferMakeWithFramebuffer( layer)];
layerFrameInfo = CGFrameInfoFBMake( size, 1.0, 1.0);
[context changeRender:&layerFrameInfo];
```

Switching back:

```objc
[context flushRender];
[context bindFramebuffer:previousFramebuffer];
[context changeRender:&previousFrameInfo];
```

The flush before and after the switch is required. NanoVG batches commands, and
without the flush a pending batch could land in the wrong framebuffer.

### 5.2 Applying a shader

`imageByRenderingImage:` takes a `CGImage *`, so a layer is already the right
input type:

```objc
CGImage *filtered;

filtered = [context imageByRenderingImage:layer
                               withShader:shader
                                 uniforms:uniforms
                                    count:count];
```

The result is a new `CGFramebuffer` cast to `CGImage`, backed by a texture that
belongs to the context.

### 5.3 Compositing

Composite the filtered image into the current target:

```objc
[filtered drawRect:destinationRect options:NULL context:context];
```

or, with explicit copy semantics:

```objc
CGContextSetFillImagePattern( context, [filtered textureID],
                              destinationRect, 0, 1.0);
CGContextSetCompositeOperation( context, CGCompositeOperationCopy);
CGContextBeginPath( context);
CGContextRect( context, destinationRect);
CGContextFill( context);
```

The copy path avoids blending the filtered image over the original. Use it for
whole-frame post-processing. Source and destination are different textures, so
there is no feedback loop.

### 5.4 Shader ABI adapter

MulleCG expects this vertex convention:

```glsl
attribute vec3 vert;
varying vec2 fragTexCoord;

void main()
{
   fragTexCoord = vec2( (vert.x * 0.5) + 0.5, 0.5 - (vert.y * 0.5));
   gl_Position  = vec4( vert, 1.0);
}
```

The V flip matches the existing `CGImagePaint` shader
(`MulleCG/src/CGImagePaint+CGPaintable.m:37`) because `nvgluCreateFramebuffer`
forces `NVG_IMAGE_FLIPY` on the output texture.

Pixi filters use:

```glsl
attribute vec2 a_position;
attribute vec2 a_texcoord;
uniform sampler2D uTexture;
varying vec2 vTextureCoord;
```

The adapter:

- ignores the Pixi vertex shader and uses the fixed one above, but declares the
  varying as `vTextureCoord`
- aliases `uTexture` to `u_tex0`, which `imageByRenderingImage:` binds to
  texture unit 0
- keeps `gl_FragColor`
- leaves the fragment source's `#version` absent, so MulleCG prepends
  `#version 100`
- auto fills `uInputSize`, `uDimensions`, `uTime`, `uSeed`, and `uFrame`
- passes user filter parameters as named uniforms

A simple adapter can be a small JS helper that prepends the vertex shader and
rewrites the fragment source with `#define uTexture u_tex0` and
`#define vTextureCoord fragTexCoord`, or it can emit a generated
`struct CGShaderUTF8Sources`.

### 5.5 Uniforms

`struct CGUniform` supports float, vec2, vec4, and int
(`MulleCG/CGContext+ImageEffect.h:46`). The JS bridge maps:

- JS number -> `CGUniformTypeFloat`
- JS `[x, y]` -> `CGUniformTypeVec2`
- JS `[x, y, z, w]` -> `CGUniformTypeVec4`
- explicit integer objects, if needed -> `CGUniformTypeInt`

Automatic values:

- `u_tex0` is bound by MulleCG, not passed as a `CGUniform`
- `uInputSize` is `[width, height, 1 / width, 1 / height]`
- `uDimensions` is `[width, height]`
- `uTime` is the script's `time`
- `uSeed` is the `--seed` value
- `uFrame` is the script's `frame`

Pixi filters that expect a second sampler (`uDisplacementMap` in glitch) need
the setup-callback variant:

```objc
- (CGImage *) imageByRenderingImage:(CGImage *) image
                         withShader:(CGShaderID) shader
                      setupCallback:(CGShaderSetupCallback *) setup
                           userInfo:(void *) info;
```

The callback binds the extra image to its texture unit. No new MulleCG API is
required.

### 5.6 Arbitrary layer sizes

`setTarget:` changes the NanoVG frame size through `changeRender:`. The script
must see the matching dimensions.

The current `ctx.canvas.width` / `ctx.canvas.height` are static values set when
the context object is created
(`MulleGraphicsJS/src/mulle-js-cgcontext.m:2490`). For arbitrary layer sizes:

- expose `width` and `height` on the layer object
- update `ctx.width`, `ctx.height`, `ctx.canvas.width`, and
  `ctx.canvas.height` when the target changes
- update them back when the target is restored

The target stack entry should remember the previous size. The generator still
passes the main canvas size to `$('width')` / `$('height')` for the frame
script; those stay the main canvas and are not rewritten by a layer.

If updating the canvas object proves fragile, the fallback is to require
`layer.width` / `layer.height` for layer drawing and leave
`ctx.canvas.width` as the main canvas. This is less friendly but still
functional.

### 5.7 Filter state caveat

`imageByRenderingImage:` currently uses `suspendRender` / `resumeRender`.
`resumeRender` calls `nvgBeginFrame`, which does:

```c
ctx->nstates = 0;
nvgSave(ctx);
nvgReset(ctx);
```

(`nanovg.c:375-377`)

So every shader application is a canvas state boundary: transform,
`fillStyle`, `lineWidth`, and the rest are reset. Layer switching itself does
not reset state because it uses `flushRender` + `bindFramebuffer:changeRender:`.

Phase 1 accepts the reset and designs around it:

- use `applyShader` between layers, not in the middle of a path
- after `applyShader`, re-establish any style or transform the next drawing
  pass needs
- `composite` sets its own image pattern and copy operation, so it does not
  depend on the script's previous state

Phase 4 (optional) investigates replacing `suspendRender` / `resumeRender` in
`CGContext+ImageEffect.m` with `flushRender` plus explicit GL state
save/restore. `flushRender` calls `nvgFlushFrame`, which flushes without ending
the NanoVG frame. If that works, filters can run mid-frame without resetting
script state. This is a MulleCG change, so it is deliberately separated from
the first implementation.

### 5.8 Lifetime and performance

- Layers created in `setup.js` and reused every frame are the intended pattern.
  `framebufferWithSize:` reuses a scratch framebuffer only when nobody retains
  it; a JS-held layer stays allocated.
- A filtered image returned by `imageByRenderingImage:` is transient. Composite
  it and drop the reference. If it is kept in JS, it becomes a per-frame
  allocation.
- Each shader application is one full-screen textured pass plus an FBO switch.
  The `aex-gl` pixi demo runs five filters at 800x600, so the first single-pass
  filters are expected to be viable, but measure the actual video loop.
- `CGFramebuffer` is thread-unsafe and context-bound. Keep layer objects on the
  render thread.

## 6. JavaScript API

Proposed surface:

```js
// setup script: create reusable layers once
var scene = ctx.createLayer( width, height);
var bloom = ctx.createLayer( width / 2, height / 2);
```

```js
// frame script
ctx.setTarget( scene);
   ctx.fillStyle = "white";
   ctx.fillRect( 0, 0, scene.width, scene.height);
   // normal canvas drawing
ctx.setTarget( null);                     // back to the main framebuffer

var filtered = ctx.applyShader( scene, fragmentSource, {
   uTime: time,
   uSeed: 1,
   uStrength: 0.75
});

ctx.composite( filtered, 0, 0, width, height);
```

Methods:

| Method | Purpose |
|---|---|
| `ctx.createLayer(w, h)` | create a `CGFramebuffer`, return a layer object |
| `ctx.setTarget(layer)` | switch drawing to a layer; `null` restores the main target |
| `ctx.applyShader(imageOrLayer, source, uniforms)` | compile/run a shader; returns a new image handle |
| `ctx.composite(image, x, y, w, h)` | draw a filtered image into the current target |
| `ctx.filterFrame(source, uniforms)` | optional convenience: filter the current main frame |

Layer object properties:

| Property | Meaning |
|---|---|
| `width`, `height` | pixel dimensions of the layer |
| `textureID` | read-only, for debugging |

`setTarget` is a stack internally. Nested targets are allowed, but the first
implementation may restrict nesting to one level if that is simpler to verify.

The `createLayer` result should be a tagged JS object, not a raw number, so that
the C side can retain the `CGFramebuffer` and release it at the right time.

## 7. Implementation phases

### Phase 0 - Frame lifecycle

- Replace the raw `nvgBeginFrame` / `nvgEndFrame` in `src/main.m` with
  `CGFrameInfoFBMake` + `beginRender:` / `endRender`.
- No new JS API yet.
- Run the existing test suite. Rendering and output must be byte-for-byte
  unchanged.
- Remove the Cairo `#else` branch only after the `aex-gl` path is verified.

### Phase 1 - Shader adapter and implicit post-pass

- Add the fixed vertex shader and Pixi fragment adapter.
- Add JS-to-`CGUniform` marshalling.
- Add `ctx.filterFrame(source, uniforms)`:
  - read the current main framebuffer into a `CGImage`
  - apply the shader
  - composite the result back with copy semantics
- Add one deterministic test shader (invert or desaturate) and a golden pixel
  assertion.
- This proves the shader path without the layer API.

### Phase 2 - Script-controlled layers

- Add `ctx.createLayer`, `ctx.setTarget`, `ctx.applyShader`, and
  `ctx.composite`.
- Implement the target stack, flush/bind/change/restore sequence, and arbitrary
  sizes.
- Update `ctx.canvas.width` / `height` on target changes, or expose the layer
  dimensions and document the restriction.
- Add a test that draws into a layer, filters it, composites it, and asserts the
  output pixels.

### Phase 3 - Pixi filters

- Port the single-texture filters from
  `mulle-aex-gl/demo/src/main-pixi-filters.c`: CRT, zoom blur, shockwave, ASCII.
- Add a test for at least one real Pixi filter with deterministic time.
- Defer glitch until the setup-callback extra sampler is implemented.
- Add the glitch displacement-map binding through the setup callback.

### Phase 4 - Optional state preservation

- Evaluate replacing `suspendRender` / `resumeRender` in
  `CGContext+ImageEffect.m` with `flushRender` plus explicit GL state
  save/restore.
- Only do this if mid-frame filters without a state reset are needed. It is a
  MulleCG dependency change and must be verified against `CGImagePaint`.
- If applied, remove the state-boundary caveat from the documentation.

### Phase 5 - Documentation and config cleanup

- Update `README.md` and `HOWTO-JAVASCRIPT.md` with the layer and shader API.
- Remove the Cairo dependency/config through `mulle-sde` commands, not by
  editing CMake files by hand.
- Remove the `#if __has_include( <mulle-aex-gl/gl_es2_impl.h>)` dual-path code
  from `src/main.m` once `aex-gl` is the only supported backend.
- Add the new tests to the test project's list if necessary.

## 8. File inventory

Expected edits:

| File | Change |
|---|---|
| `src/main.m` | `beginRender:` / `endRender:` lifecycle; remove Cairo branch |
| `src/UIVideoGeneratorLayer.m` | expose render frame and post-pass hook; no writer changes expected |
| `src/UIVideoGeneratorLayer.h` | shader/layer state declarations |
| `MulleGraphicsJS/src/mulle-js-cgcontext.m` | `createLayer`, `setTarget`, `applyShader`, `composite`, `filterFrame` |
| `MulleGraphicsJS/src/mulle-js-cgcontext-private.h` | layer/image handle declarations |
| `MulleGraphicsJS/src/MulleJS+MulleUI.m` | sandbox selectors if any app-object methods are used |
| `MulleCGNanovgGL/src/CGContext+ImageEffect.m` | optional Phase 4 state-preserving change |
| `test/160-shader/` | transform/snapshot test for the basic shader path |
| `test/170-shader-layer/` | layer + filter + composite test |
| `test/180-shader-pixi/` | one Pixi filter test |
| `README.md` | layer/shader usage |
| `HOWTO-JAVASCRIPT.md` | API reference and state caveat |

No changes to the AVI/GIF/stream writers are required if the script composites
into the main framebuffer before `endRender`.

## 9. Testing

Use the managed test workflow only:

```sh
mulle-sde test craft
mulle-sde test run
```

Do not run `mulle-test` or the test executable directly.

Test cases:

1. `test/160-shader` - invert or desaturate a known block, read back with
   `getImageData`, print deterministic RGBA values, compare against `.stdout`.
2. `test/170-shader-layer` - draw a pattern into a layer, filter it, composite
   it into the main frame, snapshot or read back the result.
3. `test/180-shader-pixi` - run one real Pixi filter with a fixed `time` and
   seed; assert stable pixels or a snapshot.
4. Regression: the existing tests must still pass after the `beginRender:` /
   `endRender:` migration, before any shader API is used.

Determinism rules:

- no pointer addresses, timestamps, or unordered output
- fixed `--seed` and fixed `--fps`/`time` values
- compare a small set of pixels, not a whole image, unless a golden PNG is used

## 10. Risks

| Risk | Mitigation |
|---|---|
| `beginRender:` / `endRender:` changes frame output subtly | Phase 0 runs the existing suite before adding shaders |
| Shader application resets NanoVG state | design around filter boundaries in Phase 1/2; optional Phase 4 fix |
| Pixi shader uses `discard` / `return` incorrectly on aex-gl | reuse the `keep` workaround documented in `mulle-aex-gl/demo/README.md` |
| Extra sampler unsupported by `CGUniform` | use the existing setup callback and bind the texture unit there |
| Layer lifetime / per-frame FBO allocation | create layers in setup, release transient filtered images after composite |
| Arbitrary sizes break `ctx.canvas` dimensions | dynamic canvas size updates, or require `layer.width` / `layer.height` |
| Software GLES2 performance | measure one pass first; optimize or reduce canvas size before adding more passes |
| `CGFramebuffer` state after MSAA resolve | the generator uses a non-MSAA surface today; if MSAA is enabled, use `resolvedImage` and verify |

## 11. Open questions

1. Should `applyShader` reset canvas state (simpler, current behavior), or should
   MulleCG be changed to use `flushRender` and preserve state? Default: accept
   the reset for Phase 1 and 2, revisit in Phase 4.
2. Should layer nesting be a full stack or one active layer at a time? Default:
   full stack in the C target list, but test only one level initially.
3. Should `ctx.filterFrame` read the main framebuffer, or should the generator
   always render the scene into an implicit layer? Default: read the main
   framebuffer for the convenience API; the layer API is the preferred path.
4. Should shader sources be registered globally by name and reused across
   frames, or compiled per script invocation? Default: compile on first use and
   keep the `CGShaderID` in a per-context map, matching
   `shaderWithNameUTF8String:` in `CGContext+Shader.m`.

## 12. Acceptance criteria

- `mulle-sde check` passes after the frame-lifecycle change.
- `mulle-sde test run` passes the existing suite before shader work starts.
- A frame script can create an offscreen layer, draw into it, apply a shader,
  and composite the result into the final frame.
- The output AVI/GIF/PNG/stream path is unchanged and works with the composited
  result.
- A deterministic test proves the shader output, not only that it compiles.
- Pixi CRT, zoom blur, shockwave, and ASCII work through the adapter; glitch
  works once the extra sampler is wired through the setup callback.
- The Cairo branch is removed through standard `mulle-sde` dependency and
  configuration commands, with no hand-edited generated CMake files.
