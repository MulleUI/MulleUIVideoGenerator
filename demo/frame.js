//
// Runs on every rendered frame. The run counters come from the app object and
// the page size from the canvas, both fetched before the script starts.
//
// This script is read from disk on every frame, so editing it changes the
// running window without a restart.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "white";
ctx.fillRect( 0, 0, width, height);

// a slow sweep, so a still image still shows that time advances
var x = width / 2 + Math.sin( time * 1.5) * width / 4;
var y = height / 2 + Math.cos( time * 2.0) * height / 4;

for( var i = 0; i < 5; i++)
{
   ctx.save();
      ctx.translate( x, y);
      ctx.rotate( time * (0.4 + i * 0.1) + i);
      ctx.fillStyle = palette[ i];
      ctx.beginPath();
      ctx.arc( 0, 0, radius - i * 9, 0, Math.PI * 2, true);
      ctx.fill();
   ctx.restore();
}

ctx.fillStyle = "black";
ctx.font = "20px sans";
ctx.fillText( "frame " + frame + "  t " + time.toFixed( 2) + "s", 20, height - 20);
