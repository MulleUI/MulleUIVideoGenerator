//
// One frame, drawn into a stream that no viewer connects to. The point is the
// listener and the run summary, not the pixels.
//

var ctx = $('cgContext');

ctx.fillStyle = "#123456";
ctx.fillRect( 0, 0, width, height);

print( "frame " + frame + " " + width + "x" + height);
