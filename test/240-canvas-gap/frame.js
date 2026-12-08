//
// Canvas 2D gap coverage. This is a normal frame script, so it runs through
// the same MulleGraphicsCanvasJS bridge as a real generator script.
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

function matrix( t)
{
   return( t.a.toFixed( 2) + "," + t.b.toFixed( 2) + "," +
           t.c.toFixed( 2) + "," + t.d.toFixed( 2) + "," +
           t.e.toFixed( 2) + "," + t.f.toFixed( 2));
}

if( frame != 0)
{
   print( "frame " + frame);
}
else
{
   ctx.fillStyle = "#204060";
   ctx.fillRect( 0, 0, width, height);

   var patternImage = loadImage( "pattern.png");
   var pattern      = ctx.createPattern( patternImage, "repeat");
   ctx.fillStyle = pattern;
   ctx.fillRect( 0, 24, 16, 8);
   print( "pattern " + rgba( 2, 26) + " " + rgba( 6, 26) + " " +
          rgba( 10, 26) + " " + rgba( 14, 26));

   ctx.fillStyle = "#e0b000";
   ctx.beginPath();
   ctx.roundRect( 4, 4, 24, 16, 4);
   ctx.fill();
   print( "roundRect in " + rgba( 16, 12) + " corner " + rgba( 4, 4));

   ctx.beginPath();
   ctx.roundRect( 70, 4, 20, 12, [ 0, 8, 0, 0]);
   ctx.fill();
   print( "roundRect array in " + rgba( 80, 10) + " tl " + rgba( 70, 4) +
          " tr " + rgba( 89, 4));

   ctx.beginPath();
   ctx.ellipse( 64, 32, 20, 8, 0, 0, Math.PI * 2, false);
   ctx.fill();
   print( "ellipse in " + rgba( 64, 32) + " out " + rgba( 64, 44));

   ctx.save();
   ctx.setTransform( 1, 0, 0, 1, 0, 0);
   ctx.translate( 10, 20);
   ctx.scale( 2, 3);
   print( "transform " + matrix( ctx.getTransform()));
   ctx.setTransform( { a: 2, b: 0, c: 0, d: 3, e: 4, f: 5 });
   print( "matrixTransform " + matrix( ctx.getTransform()));
   ctx.resetTransform();
   print( "resetTransform " + matrix( ctx.getTransform()));
   ctx.restore();

   ctx.globalAlpha = 2.0;
   ctx.fillStyle = "#00ff00";
   ctx.fillRect( 0, 0, 8, 8);
   ctx.globalAlpha = -1.0;
   ctx.fillStyle = "#ff0000";
   ctx.fillRect( 8, 0, 8, 8);
   ctx.globalAlpha = 1.0;
   print( "alpha high " + rgba( 4, 2) + " low " + rgba( 12, 2));

   var image = ctx.createImageData( 2, 2);
   image.data[ 0] = 255;
   image.data[ 1] = 0;
   image.data[ 2] = 0;
   image.data[ 3] = 255;
   print( "imageData " + image.width + "x" + image.height + " " +
          image.data.length + " " +
          image.data[ 0] + "," + image.data[ 1] + "," +
          image.data[ 2] + "," + image.data[ 3]);
   ctx.putImageData( image, 4, 48);
   print( "putImageData " + rgba( 4, 48));

   var edge = ctx.getImageData( -2, 20, 4, 4);
   print( "edge " + edge.width + "x" + edge.height +
          " out " + edge.data[ 0] + "," + edge.data[ 1] + "," +
          edge.data[ 2] + "," + edge.data[ 3] +
          " in " + edge.data[ 40] + "," + edge.data[ 41] + "," +
          edge.data[ 42] + "," + edge.data[ 43]);

   var attrs = ctx.getContextAttributes();
   print( "attrs " + (attrs.alpha ? "alpha" : "opaque") + " " +
          (attrs.desynchronized ? "desync" : "sync") + " " + attrs.colorSpace);
   print( "lost " + (ctx.isContextLost() ? "yes" : "no"));

   ctx.reset();
   print( "reset " + matrix( ctx.getTransform()) + " pixel " + rgba( 64, 32));
}
