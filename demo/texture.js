//
// Texture demo: loads a PNG file with loadImage() and draws it with
// ctx.drawImage().
//
// loadImage() takes a path. MulleGraphicsJS reads the file through CGImage and
// keeps the image under that path, so the call at the top of this script costs
// a lookup on every frame after the first, not a decode. The path is relative
// to the working directory, which is the project root under mulle-sde.
//
// Run it with:
//
//    mulle-sde run -- --frames 120 --output texture.avi demo/texture.js
//
// loadImage returns undefined when the file can not be read, and the demo says
// so on the canvas instead of drawing nothing.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

var image = loadImage( "demo/texture.png");

ctx.fillStyle = "#0b0d12";
ctx.fillRect( 0, 0, width, height);

if( ! image)
{
   ctx.fillStyle = "#e63946";
   ctx.font = "16px sans";
   ctx.fillText( "no texture: demo/texture.png not readable", 16, height / 2);
}
else
{
   var margin = 24;

   // the picture gets the upper part of the page, the small copies a strip
   // along the bottom
   var strip  = Math.round( height * 0.26);
   var boxW   = width - 2 * margin;
   var boxH   = height - strip - 2 * margin;

   // scaled to fit while keeping the aspect ratio of the file, so the whole
   // image is on screen and nothing is squashed
   var scale = Math.min( boxW / image.width, boxH / image.height);
   var w     = Math.round( image.width * scale);
   var h     = Math.round( image.height * scale);
   var x     = Math.round( (width - w) / 2);
   var y     = Math.round( margin + (boxH - h) / 2);

   // a hairline frame, so the edge of the picture shows against the dark page
   ctx.fillStyle = "#2b3242";
   ctx.fillRect( x - 2, y - 2, w + 4, h + 4);
   ctx.drawImage( image, x, y, w, h);

   //
   // The same decoded image, drawn again: each copy is scaled to its own size
   // and turns around its own centre, so the frames are not 120 copies of one
   // still. Rotating happens through the transform, drawImage only knows about
   // the rect it fills.
   //
   var tiles = 5;
   var size  = Math.min( (boxW - 60) / (tiles + 1), strip - 20);
   var baseY = height - strip / 2;

   for( var i = 0; i < tiles; i++)
   {
      var f  = i / (tiles - 1);
      var cx = margin + size / 2 + (width - 2 * margin - size) * f;
      var cy = baseY + Math.sin( time * 1.6 + i * 0.9) * Math.min( 6, strip / 4);
      var s  = size * (0.65 + 0.35 * Math.sin( time * 2.2 + i));

      ctx.save();
         ctx.translate( cx, cy);
         ctx.rotate( time * (0.7 + i * 0.12));
         // drawn around the translated origin, so it spins in place
         ctx.drawImage( image, -s / 2, -s / 2, s, s);
      ctx.restore();
   }

   ctx.fillStyle = "#e6b400";
   ctx.font = "14px sans";
   ctx.fillText( "texture " + image.width + "x" + image.height +
                 "  drawn at " + w + "x" + h +
                 "  t " + time.toFixed( 2),
                 margin, height - 8);

   // once, so a 120 frame run prints one line and not 120
   if( frame === 0)
      print( "texture " + image.width + "x" + image.height +
             " drawn at " + w + "x" + h);
}
