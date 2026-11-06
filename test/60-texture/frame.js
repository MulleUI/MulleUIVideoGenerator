//
// Runs once per frame. The image is the 32x32 PNG next to this script, loaded
// by loadImage() by path, which is relative to the working directory the
// generator was started in (the test directory).
//
// getImageData reads the framebuffer back, so every number below is a pixel
// that was actually drawn: which quadrant of the 32x32 texture landed where,
// unscaled and scaled.
//

var ctx    = $('ctx');
var canvas = ctx.canvas;
var width  = canvas.width;
var height = canvas.height;

var image = loadImage( "texture.png");

print( "image " + (image ? (image.width + "x" + image.height +
                            " flags " + image.flags)
                         : "none"));

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);

// unscaled in the top left corner
ctx.drawImage( image, 0, 0);

// and stretched over the full canvas height next to it, which exercises the
// resizing path of drawImage
ctx.drawImage( image, 32, 0, 32, height);

function probe( x, y)
{
   var d = ctx.getImageData( x, y, 1, 1).data;
   return( d[0] + "," + d[1] + "," + d[2] + "," + d[3]);
}

print( "tl " + probe( 4, 4));
print( "tr " + probe( 28, 4));
print( "bl " + probe( 4, 28));
print( "br " + probe( 28, 28));
print( "scaled tl " + probe( 40, 12));
print( "scaled br " + probe( 56, 36));
print( "outside " + probe( 10, 56));
