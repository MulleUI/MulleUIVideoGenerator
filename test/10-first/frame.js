//
// Runs once per frame from the generator's render loop.
//
// Everything printed here is compared against frame.stdout, so nothing may
// depend on the wall clock: `time` is frame / fps, which the generator
// computes from the frame number and not from a timer.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#102030";
ctx.fillRect( 0, 0, width, height);

ctx.beginPath();
ctx.arc( width / 2, height / 2, 8, 0, Math.PI * 2, true);
ctx.fillStyle = "#e6b400";
ctx.fill();

ctx.fillStyle = "white";
ctx.font = "12px sans";
ctx.fillText( "frame " + frame, 4, 14);

print( "frame " + frame +
       " " + width + "x" + height +
       " t " + time.toFixed( 2));
print( "measureText " + ctx.measureText( "Hello").width.toFixed( 2));

//
// getImageData reads the framebuffer back, so these numbers are the pixels
// that were actually drawn and not just what the script meant to draw: the
// background rectangle and the centre of the yellow circle.
//
var bg = ctx.getImageData( 1, 1, 1, 1);
var fg = ctx.getImageData( width / 2, height / 2, 1, 1);

print( "getImageData bg " + bg.width + "x" + bg.height +
       " " + bg.data[0] + "," + bg.data[1] + "," + bg.data[2] + "," + bg.data[3]);
print( "getImageData fg " + fg.width + "x" + fg.height +
       " " + fg.data[0] + "," + fg.data[1] + "," + fg.data[2] + "," + fg.data[3]);
