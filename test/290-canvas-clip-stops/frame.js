//
// clip()/resetClip() and multi stop linear gradients must reach the native
// canvas through the MulleGraphicsCanvasJS bridge. Two color gradients are
// covered elsewhere; here the middle stop has to survive, a clip must apply to
// later draws only, and resetClip must drop it without a restore. The standard
// clip(path) and clip(fillRule) forms have to work as well.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;
var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

function rgba( x, y)
{
   var d = ctx.getImageData( x, y, 1, 1).data;
   return( d[ 0] + "," + d[ 1] + "," + d[ 2] + "," + d[ 3]);
}

if( frame == 0)
{
   ctx.fillStyle = "#101820";
   ctx.fillRect( 0, 0, width, height);

   // three stops over 120 points: red -> green -> blue
   var g = ctx.createLinearGradient( 0, 0, 120, 0);
   g.addColorStop( 0.0, "#ff0000");
   g.addColorStop( 0.5, "#00ff00");
   g.addColorStop( 1.0, "#0000ff");
   ctx.fillStyle = g;
   ctx.fillRect( 0, 0, 120, 16);
   print( "gradient " + rgba( 2, 8) + " | " + rgba( 60, 8) + " | " +
          rgba( 117, 8));

   // clip to a rect, then paint over it
   ctx.save();
   ctx.beginPath();
   ctx.rect( 20, 30, 40, 30);
   ctx.clip();
   ctx.fillStyle = "#ffff00";
   ctx.fillRect( 0, 25, 140, 40);
   ctx.restore();
   print( "clip " + rgba( 30, 40) + " | " + rgba( 10, 40) + " | " +
          rgba( 90, 40));

   // resetClip drops an active clip without a restore
   ctx.beginPath();
   ctx.rect( 80, 70, 20, 20);
   ctx.clip();
   ctx.fillStyle = "#00ffff";
   ctx.fillRect( 70, 70, 40, 20);
   print( "clipped " + rgba( 78, 80) + " | " + rgba( 85, 80));

   ctx.resetClip();
   ctx.fillStyle = "#ff00ff";
   ctx.fillRect( 70, 70, 40, 20);
   print( "reset " + rgba( 78, 80) + " | " + rgba( 85, 80));

   // a gradient through a clip must compose with it
   ctx.save();
   ctx.beginPath();
   ctx.rect( 20, 100, 40, 15);
   ctx.clip();
   ctx.fillStyle = g;
   ctx.fillRect( 0, 100, 120, 15);
   ctx.restore();
   print( "clip gradient " + rgba( 30, 105) + " | " + rgba( 70, 105));

   // clip(path) takes the shape from a Path2D, and the current path has to
   // survive it: the fill afterwards paints the current path, not the Path2D
   var p = new Path2D();
   p.rect( 100, 60, 30, 30);
   ctx.beginPath();
   ctx.rect( 100, 60, 5, 5);
   ctx.clip( p);
   ctx.fillStyle = "#ffffff";
   ctx.fill();
   ctx.fillRect( 90, 50, 50, 50);
   ctx.resetClip();
   print( "clip path " + rgba( 102, 62) + " | " + rgba( 125, 75) + " | " +
          rgba( 95, 55));

   // clip(fillRule) with an explicit nonzero rule
   ctx.beginPath();
   ctx.rect( 120, 20, 20, 10);
   ctx.clip( "nonzero");
   ctx.fillStyle = "#80ff80";
   ctx.fillRect( 115, 15, 30, 20);
   ctx.resetClip();
   print( "nonzero " + rgba( 125, 25) + " | " + rgba( 112, 22));

   // evenodd is rejected like fill rejects it, and does not clip
   var threw = false;
   ctx.save();
   ctx.beginPath();
   ctx.rect( 0, 0, width, height);
   try
   {
      ctx.clip( "evenodd");
   }
   catch( e)
   {
      threw = true;
   }
   ctx.restore();
   print( "evenodd " + threw);
}
else
   print( "frame " + frame);
