//
// Runs once per frame from the generator's render loop.
//
// The printed numbers only depend on frame and fps, never on the wall clock,
// so a run with --start-frame has a deterministic golden output.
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

print( "frame " + frame +
       " t " + time.toFixed( 2));
