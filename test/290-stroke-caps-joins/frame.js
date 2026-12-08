//
// isPointInStroke must honour lineCap and lineJoin, including miter limits.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;
var frame  = [app frame];

function hit( path, x, y)
{
   return( ctx.isPointInStroke( path, x, y) ? "in" : "out");
}

if( frame == 0)
{
   ctx.lineWidth = 10;

   var line = new Path2D();
   line.moveTo( 30, 30);
   line.lineTo( 30, 70);

   ctx.lineCap = "butt";
   print( "butt " + hit( line, 30, 26) + " " + hit( line, 30, 74));

   ctx.lineCap = "square";
   print( "square " + hit( line, 30, 26) + " " + hit( line, 34, 26) + " " + hit( line, 30, 74));

   ctx.lineCap = "round";
   print( "round " + hit( line, 30, 26) + " " + hit( line, 34, 26) + " " + hit( line, 30, 74));

   ctx.lineCap = "butt";

   var join = new Path2D();
   join.moveTo( 60, 40);
   join.lineTo( 100, 40);
   join.lineTo( 100, 80);

   ctx.lineJoin = "bevel";
   print( "bevel " + hit( join, 104, 36) + " " + hit( join, 103, 37) + " " + hit( join, 102, 39));

   ctx.lineJoin = "round";
   print( "round join " + hit( join, 104, 36) + " " + hit( join, 103, 37) + " " + hit( join, 102, 39));

   ctx.lineJoin = "miter";
   ctx.miterLimit = 1;
   print( "miter 1 " + hit( join, 104, 36) + " " + hit( join, 103, 37) + " " + hit( join, 102, 39));

   ctx.miterLimit = 2;
   print( "miter 2 " + hit( join, 104, 36) + " " + hit( join, 103, 37) + " " + hit( join, 102, 39));

   var closed = new Path2D();
   closed.rect( 130, 30, 30, 30);

   ctx.lineJoin = "bevel";
   print( "closed bevel " + hit( closed, 126, 27) + " " + hit( closed, 127, 27));

   ctx.lineJoin = "miter";
   ctx.miterLimit = 10;
   print( "closed miter " + hit( closed, 126, 27) + " " + hit( closed, 127, 27));
}
else
   print( "frame " + frame);
