//
// Runs once per drawn frame. --fps is 30 and --output-fps is 2, so only frame
// 0, 15 and 30 may reach the GIF. Printing every drawn frame proves that the
// other 28 frames were still rendered but not written.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#123456";
ctx.fillRect( 0, 0, width, height);

ctx.fillStyle = (frame === 0 ? "#e6b400" : "#a8dadc");
ctx.fillRect( 4 + (frame % 24), 4, 8, 8);

print( "frame " + frame);
