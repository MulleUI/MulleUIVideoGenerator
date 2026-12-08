//
// Path2D must not clobber the current default path, hit testing must invert
// the CTM, nonzero is honoured, and evenodd is rejected instead of being
// silently treated as nonzero.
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

   var p = new Path2D();
   p.rect( 4, 4, 20, 20);
   ctx.fillStyle = "#ff0000";
   ctx.fill( p, "nonzero");

   ctx.beginPath();
   ctx.rect( 40, 4, 20, 20);
   ctx.fillStyle = "#00ff00";
   ctx.fill();
   print( "fill path " + rgba( 10, 10) + " current " + rgba( 50, 10));

   var s = new Path2D();
   s.rect( 4, 30, 20, 20);
   ctx.strokeStyle = "#ffff00";
   ctx.lineWidth   = 2;
   ctx.stroke( s);

   ctx.beginPath();
   ctx.rect( 40, 30, 20, 20);
   ctx.fillStyle = "#0000ff";
   ctx.fill();
   print( "stroke path current " + rgba( 50, 40));

   ctx.beginPath();
   ctx.rect( 10, 60, 20, 20);
   print( "current hit " +
          (ctx.isPointInPath( 20, 70) ? "in" : "out") + " " +
          (ctx.isPointInPath( 35, 70) ? "in" : "out"));

   ctx.save();
   ctx.scale( 2, 2);
   ctx.beginPath();
   ctx.rect( 5, 5, 10, 10);
   print( "ctm hit " +
          (ctx.isPointInPath( 25, 25) ? "in" : "out") + " " +
          (ctx.isPointInPath( 35, 35) ? "in" : "out"));
   ctx.restore();

   ctx.save();
   ctx.scale( 2, 2);
   ctx.lineWidth = 4;
   ctx.beginPath();
   ctx.moveTo( 20, 20);
   ctx.lineTo( 40, 20);
   print( "ctm stroke " +
          (ctx.isPointInStroke( 50, 41) ? "in" : "out") + " " +
          (ctx.isPointInStroke( 50, 50) ? "in" : "out"));
   ctx.restore();

   var donut = new Path2D();
   donut.rect( 4, 4, 24, 24);
   donut.rect( 10, 10, 12, 12);
   ctx.fillStyle = "#0000ff";
   ctx.fill( donut, "nonzero");
   print( "nonzero center " + rgba( 16, 16) + " " +
          (ctx.isPointInPath( donut, 16, 16, "nonzero") ? "in" : "out"));

   var reject = new Path2D();
   reject.rect( 60, 60, 20, 20);
   try
   {
      ctx.fill( reject, "evenodd");
      print( "evenodd no throw");
   }
   catch( e)
   {
      print( "evenodd rejected");
   }
   print( "evenodd pixel " + rgba( 70, 70));

   ctx.beginPath();
   ctx.rect( 100, 60, 20, 20);
   ctx.fillStyle = "#ffff00";
   ctx.fill( "nonzero");
   print( "nonzero current " + rgba( 110, 70));

   try
   {
      ctx.isPointInPath( donut, 16, 16, "evenodd");
      print( "evenodd hit no throw");
   }
   catch( e)
   {
      print( "evenodd hit rejected");
   }
}
else
   print( "frame " + frame);
