//
// Runs once per frame from the generator's render loop. The run is one frame
// with --snapshot, so the canvas this draws is exactly what lands in the PNG.
//
// Nothing here depends on the wall clock: the colours are fixed and
// getImageData reads back the pixels that were drawn.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);

// a 3x3 block at (2,2), so (3,3) is its middle and (0,0) stays background
ctx.fillStyle = "#ff0000";
ctx.fillRect( 2, 2, 3, 3);

print( "frame " + frame + " " + width + "x" + height);

var block = ctx.getImageData( 3, 3, 1, 1);
var bg    = ctx.getImageData( 0, 0, 1, 1);

print( "pixel 3,3 " + block.data[0] + "," + block.data[1] + "," +
                        block.data[2] + "," + block.data[3]);
print( "pixel 0,0 " + bg.data[0] + "," + bg.data[1] + "," +
                     bg.data[2] + "," + bg.data[3]);
