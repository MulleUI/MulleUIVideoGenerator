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

if( frame != 0)
   print( "frame " + frame);
else
{
   ctx.fillStyle = "#102030";
   ctx.fillRect( 0, 0, width, height);

   var p = new Path2D();
   p.rect( 4, 4, 16, 16);
   ctx.fillStyle = "#e0b000";
   ctx.fill( p);
   print( "path rect in " + rgba( 12, 12) + " out " + rgba( 2, 2));

   var t = new Path2D();
   t.moveTo( 30, 4);
   t.lineTo( 46, 20);
   t.lineTo( 30, 20);
   t.closePath();
   ctx.fillStyle = "#00c000";
   ctx.fill( t);
   print( "path triangle in " + rgba( 32, 16) + " out " + rgba( 44, 6));

   var base = new Path2D();
   base.rect( 50, 4, 8, 8);
   var moved = new Path2D();
   moved.addPath( base, { a: 1, b: 0, c: 0, d: 1, e: 10, f: 10 });
   ctx.fillStyle = "#ff0000";
   ctx.fill( moved);
   print( "path addPath in " + rgba( 64, 18) + " out " + rgba( 52, 6));

   var e = new Path2D();
   e.ellipse( 80, 16, 8, 4, 0, 0, Math.PI * 2, false);
   ctx.fillStyle = "#00ffff";
   ctx.fill( e);
   print( "path ellipse in " + rgba( 80, 16) + " out " + rgba( 80, 25));

   var r = new Path2D();
   r.roundRect( 50, 30, 20, 12, 4);
   ctx.fillStyle = "#ffffff";
   ctx.fill( r);
   print( "path roundRect in " + rgba( 60, 36) + " corner " + rgba( 50, 30));

   ctx.lineWidth = 4;
   ctx.strokeStyle = "#ff8000";
   var s = new Path2D();
   s.moveTo( 10, 50);
   s.lineTo( 30, 50);
   ctx.stroke( s);
   print( "path stroke in " + rgba( 20, 50) + " out " + rgba( 20, 44));

   print( "hit fill " + (ctx.isPointInPath( p, 12, 12) ? "in" : "out") +
          " " + (ctx.isPointInPath( p, 2, 2) ? "in" : "out"));
   print( "hit stroke " + (ctx.isPointInStroke( s, 20, 50) ? "in" : "out") +
          " " + (ctx.isPointInStroke( s, 20, 44) ? "in" : "out"));

   var rr = new Path2D();
   rr.roundRect( 70, 30, 20, 12, [ 0, 8, 0, 0]);
   ctx.fillStyle = "#00ff80";
   ctx.fill( rr);
   print( "path roundRect array in " + rgba( 80, 36) + " tl " +
          rgba( 70, 30) + " tr " + rgba( 89, 30));

   var c = new Path2D( base);
   ctx.fillStyle = "#ff00ff";
   ctx.fill( c);
   print( "path copy " + rgba( 52, 6));

   var svg = new Path2D( "M 4 28 h 12 v 12 h -12 Z");
   ctx.fillStyle = "#8080ff";
   ctx.fill( svg);
   print( "path svg in " + rgba( 8, 32) + " out " + rgba( 2, 32));
   print( "hit svg " + (ctx.isPointInPath( svg, 8, 32) ? "in" : "out") +
          " " + (ctx.isPointInPath( svg, 2, 32) ? "in" : "out"));
}
