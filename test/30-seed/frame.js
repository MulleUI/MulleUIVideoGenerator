//
// Math.random is seeded by --seed, and the sequence continues across frames
// because the interpreter is not restarted between them.
//
// The numbers printed here are compared against frame.stdout, so the golden is
// the proof that a seed pins the sequence: change the seed and the file no
// longer matches. Nothing else in this script is random, so a mismatch is
// always about Math.random.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);

print( "frame " + frame + " " +
       Math.random() + " " +
       Math.random() + " " +
       Math.random());

//
// A random number is also usable for drawing, which is what the demos do with
// it. Reading the pixel back shows that the same seed paints the same pixel
// and not just prints the same digits.
//
var x = Math.floor( Math.random() * width);
var y = Math.floor( Math.random() * height);

ctx.fillStyle = "#ffffff";
ctx.fillRect( x, y, 1, 1);

var px = ctx.getImageData( x, y, 1, 1);

print( "paint " + x + "," + y + " " + px.data[0] );
