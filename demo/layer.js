//
// Draw into an offscreen layer and composite it into the frame. This is the
// render-target half of the layer API; the shader half is documented in
// HOWTO-JAVASCRIPT.md once the aex-gl shader bug is fixed.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

ctx.setTarget( scene);
   ctx.fillStyle = "#101820";
   ctx.fillRect( 0, 0, scene.width, scene.height);

   ctx.save();
      ctx.translate( scene.width / 2, scene.height / 2);
      ctx.rotate( time);
      ctx.fillStyle = "#e63946";
      ctx.fillRect( -scene.width / 4, -scene.height / 4,
                     scene.width / 2,  scene.height / 2);
   ctx.restore();
ctx.setTarget( null);

ctx.fillStyle = "#f1faee";
ctx.fillRect( 0, 0, width, height);

ctx.composite( scene, width / 4, height / 4, width / 2, height / 2);

ctx.fillStyle = "black";
ctx.font = "20px sans";
ctx.fillText( "layer " + scene.width + "x" + scene.height + "  frame " + frame,
              20, height - 20);
