//
// PixiJS-style filters on a reusable layer. The setup file creates the layer
// and holds the shader sources; this script draws the scene, applies the
// filter selected by the clock and composites the result.
//
// Run it with:
//
//    mulle-sde run -- --setup demo/pixi-filters.setup.js \
//                     --frames 240 --output pixi-filters.avi \
//                     demo/pixi-filters.js
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var time   = [app time];
var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

var names  = [ "crt", "zoom", "godray", "tiltShift", "shockwave", "glitch", "colorMatrix", "convolution", "ascii" ];
var labels = [ "CRT", "Zoom Blur", "God Ray", "Tilt Shift", "Shockwave", "Glitch", "Color Matrix", "Convolution", "ASCII" ];
var which  = Math.floor( time / 2.0) % names.length;
var name   = names[ which];


//
// scene: fine lines, a moving ring and text, so every filter has something to
// bend, blur or re-draw as characters
//
ctx.setTarget( scene);
   ctx.fillStyle = "#101820";
   ctx.fillRect( 0, 0, scene.width, scene.height);

   ctx.strokeStyle = "#1f3b4d";
   ctx.lineWidth   = 1;
   for( var x = 0; x < scene.width; x += 16)
   {
      ctx.beginPath();
      ctx.moveTo( x, 0);
      ctx.lineTo( x, scene.height);
      ctx.stroke();
   }
   for( var y = 0; y < scene.height; y += 16)
   {
      ctx.beginPath();
      ctx.moveTo( 0, y);
      ctx.lineTo( scene.width, y);
      ctx.stroke();
   }

   var cx = scene.width * ( 0.5 + 0.25 * Math.sin( time * 0.7));
   var cy = scene.height * 0.5;
   var r  = Math.min( scene.width, scene.height) * 0.28;

   ctx.beginPath();
   ctx.arc( cx, cy, r, 0, Math.PI * 2, true);
   ctx.lineWidth   = 6;
   ctx.strokeStyle = "#e6b400";
   ctx.stroke();

   ctx.fillStyle = "#e63946";
   ctx.beginPath();
   ctx.arc( cx + Math.cos( time * 1.3) * r,
            cy + Math.sin( time * 1.3) * r, 18, 0, Math.PI * 2, true);
   ctx.fill();

   ctx.fillStyle = "#f1faee";
   ctx.font      = "34px sans";
   ctx.fillText( "MulleUI filters", 32, 58);
   ctx.font      = "18px sans";
   ctx.fillStyle = "#a8dadc";
   ctx.fillText( "PixiJS filter ABI on a NanoVG layer", 32, 88);
ctx.setTarget( null);


var filtered;

if( name === "tiltShift")
{
   var horizontal = ctx.applyShader( scene,
                                     pixiFilters.tiltShift,
                                     pixiTiltShiftUniforms( scene.width,
                                                            scene.height,
                                                            0),
                                     { target: tempLayer });

   if( horizontal)
      filtered = ctx.applyShader( horizontal,
                                  pixiFilters.tiltShift,
                                  pixiTiltShiftUniforms( scene.width,
                                                         scene.height,
                                                         1),
                                  { target: filteredLayer });
}
else
   filtered = ctx.applyShader( scene,
                               pixiFilters[ name],
                               pixiFilterUniforms( name,
                                                   scene.width,
                                                   scene.height,
                                                   time),
                               { target: filteredLayer });

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);

if( filtered)
   ctx.composite( filtered, 0, 0, width, height);

ctx.fillStyle = "#f1faee";
ctx.font      = "20px sans";
ctx.fillText( labels[ which] + "  frame " + frame, 24, height - 24);
