//
// ImageData.data must be a Uint8ClampedArray, not a plain Array. Clamping,
// set(), subarray(), copy construction and putImageData all go through the
// typed array.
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

   var image = ctx.createImageData( 2, 2);
   print( "create typed " + (image.data instanceof Uint8ClampedArray) +
          " " + image.width + "x" + image.height + " " + image.data.length);

   image.data[ 0] = 300;
   image.data[ 1] = -5;
   image.data[ 2] = 128;
   image.data[ 3] = 255;
   print( "clamp " + image.data[ 0] + "," + image.data[ 1] + "," +
          image.data[ 2] + "," + image.data[ 3]);

   image.data.set( [ 255, 0, 0, 255,   0, 255, 0, 255,
                     0, 0, 255, 255,   255, 255, 255, 128]);
   ctx.putImageData( image, 10, 20);
   print( "put typed " + rgba( 10, 20) + " " + rgba( 11, 20) + " " +
          rgba( 10, 21) + " " + rgba( 11, 21));

   var read = ctx.getImageData( 10, 20, 2, 2);
   print( "read typed " + (read.data instanceof Uint8ClampedArray) +
          " " + read.data.length + " " + read.data[ 0] + "," +
          read.data[ 1] + "," + read.data[ 2] + "," + read.data[ 3]);

   var sub = read.data.subarray( 0, 4);
   print( "subarray " + (sub instanceof Uint8ClampedArray) + " " +
          sub.length + " " + sub[ 0] + "," + sub[ 1] + "," +
          sub[ 2] + "," + sub[ 3]);

   var copy = ctx.createImageData( read);
   print( "copy typed " + (copy.data instanceof Uint8ClampedArray) +
          " " + copy.data.length + " " + copy.data[ 15]);
}
else
   print( "frame " + frame);
