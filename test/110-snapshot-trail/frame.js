//
// Runs once per frame from the generator's render loop, with --no-clear so the
// frames accumulate on the canvas. Each frame paints a 6x6 square ten pixels to
// the right of the previous one; after three frames all three have to be there.
//
// The background is painted on frame 0 only: a per-frame fillRect would wipe
// the trail this test is about.
//
// Every printed pixel comes from getImageData, so it is the canvas that was
// actually drawn, not what the script meant to draw.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

var size = 6;
var y    = 20;
var x    = 4 + frame * 10;

if( frame === 0)
{
   ctx.fillStyle = "#000000";
   ctx.fillRect( 0, 0, width, height);
}

ctx.fillStyle = "#ff0000";
ctx.fillRect( x, y, size, size);

print( "frame " + frame + " rect " + x + "," + y);

// the square this frame drew
var current = ctx.getImageData( x + 3, y + 3, 1, 1);
print( "pixel " + (x + 3) + "," + (y + 3) + " " + current.data[0] + "," +
                       current.data[1] + "," + current.data[2] + "," +
                       current.data[3]);

// the first square has to survive the later frames
var first = ctx.getImageData( 7, 23, 1, 1);
print( "pixel 7,23 " + first.data[0] + "," + first.data[1] + "," +
                     first.data[2] + "," + first.data[3]);

// and the gap between the squares stays background, the trail does not smear
var gap = ctx.getImageData( 11, 23, 1, 1);
print( "pixel 11,23 " + gap.data[0] + "," + gap.data[1] + "," +
                      gap.data[2] + "," + gap.data[3]);
