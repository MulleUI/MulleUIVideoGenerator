//
// Drop shadow with an explicit padded render target.
//
// Run it with:
//
//    mulle-sde run -- --setup demo/pixi-filters.setup.js \
//                     --frames 1 --width 320 --height 240 \
//                     --snapshot drop-shadow.png demo/drop-shadow.js
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

ctx.setTarget( paddedScene);
   ctx.save();
      ctx.translate( filterPadding, filterPadding);
      ctx.fillStyle = "#e63946";
      ctx.fillRect( 40, 50, 240, 140);

      ctx.fillStyle = "#f1faee";
      ctx.font      = "34px sans";
      ctx.fillText( "Drop Shadow", 64, 120);
   ctx.restore();
ctx.setTarget( null);

var filtered = ctx.applyShader( paddedScene,
                                pixiFilters.dropShadow,
                                pixiFilterUniforms( "dropShadow",
                                                    width,
                                                    height,
                                                    [app time]),
                                { target: shadowLayer });

ctx.fillStyle = "#101820";
ctx.fillRect( 0, 0, width, height);

if( filtered)
   ctx.composite( filtered,
                  -filterPadding,
                  -filterPadding,
                  paddedScene.width,
                  paddedScene.height);

ctx.fillStyle = "#f1faee";
ctx.font      = "20px sans";
ctx.fillText( "Drop Shadow  frame " + frame, 24, height - 24);
