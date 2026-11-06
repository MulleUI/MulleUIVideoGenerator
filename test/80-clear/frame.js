//
// The canvas is cleared before every frame by the generator, and that wipe has
// to cover the whole canvas: a scissor left behind by the previous frame is the
// script's, not the clear's. When the clear honours the scissor, the white
// square of frame 0 is still there in frame 1 and only the area outside it is
// black.
//
// This goes through the generic framebuffer clear, so it is a plain script and
// not a special mode of the generator.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

if( frame == 0)
{
   cgScissor( ctx, 0, 0, 8, 8);         // deliberately never reset
   ctx.fillStyle = "#ffffff";
   ctx.fillRect( 0, 0, width, height);
}

function probe( x, y)
{
   var d = ctx.getImageData( x, y, 1, 1).data;
   return( d[0] + "," + d[1] + "," + d[2] + "," + d[3]);
}

// near is inside the scissor, far is outside it
print( "frame " + frame + " near " + probe( 2, 2) +
       " far " + probe( width - 3, height - 3));
