//
// Runs once. This pins the render-target part of the layer API without a
// shader: create an arbitrary-size framebuffer, draw into it, restore the main
// canvas, and composite it back with copy semantics.
//
// The canvas size must follow the target, so the middle two lines also pin
// that `ctx.canvas.width` and `ctx.canvas.height` are not stuck at the main
// canvas size.
//

var ctx = $('ctx');
var layer = ctx.createLayer( 16, 12);

print( "layer " + layer.width + "x" + layer.height);

ctx.setTarget( layer);
print( "target " + ctx.canvas.width + "x" + ctx.canvas.height);
ctx.fillStyle = "#ff0000";
ctx.fillRect( 0, 0, layer.width, layer.height);
ctx.setTarget( null);
print( "restored " + ctx.canvas.width + "x" + ctx.canvas.height);

ctx.composite( layer, 0, 0, ctx.canvas.width, ctx.canvas.height);

var p = ctx.getImageData( 8, 8, 1, 1).data;
print( "composited " + p[0] + "," + p[1] + "," + p[2] + "," + p[3]);
