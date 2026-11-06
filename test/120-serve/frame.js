//
// One frame, drawn into a stream that no viewer connects to. The point is the
// listener and the run summary, not the pixels.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#123456";
ctx.fillRect( 0, 0, width, height);

print( "frame " + frame + " " + width + "x" + height);
