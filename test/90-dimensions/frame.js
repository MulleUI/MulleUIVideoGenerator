//
// --width and --height are rounded to whole pixels before the context is made:
// a pixel buffer cannot hold 64.6 pixels, and the script must see the size the
// movie actually has. Before the rounding, 64.6 produced a 64 pixel bitmap and
// a 64.6 point canvas.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;
var img = ctx.getImageData( 0, 0, width, height);

print( "frame " + frame + " " + width + "x" + height);
print( "bitmap " + img.width + "x" + img.height);
