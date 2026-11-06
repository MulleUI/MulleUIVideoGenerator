//
// Font demo: draws with a font loaded from a file, instead of the built-in
// "sans" the generator registers for free.
//
// loadFont( path, name) loads a font file and registers it under `name`. That
// name is what `ctx.font = "48px <name>"` selects afterwards, and it is what
// loadFont returns. A file that can not be read returns undefined, with one
// line on stderr, so the demo can try a few places and say so when none of them
// has a font.
//
// demo/fonts/font.ttf is tried first, so dropping your own font there is enough
// to change what the demo looks like.
//
// Run it with:
//
//    mulle-sde run -- --no-sandbox --frames 120 --output font.avi demo/font.js
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

var candidates = [
   "demo/fonts/font.ttf",
   "/usr/share/fonts/truetype/lato/Lato-Medium.ttf",
   "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
   "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
   "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
];

// takes the first file that loads, so the font is a real file either way
var face = null;

for( var i = 0; i < candidates.length && ! face; i++)
   face = loadFont( candidates[i], "demo");

ctx.fillStyle = "#0b0d12";
ctx.fillRect( 0, 0, width, height);

if( ! face)
{
   ctx.fillStyle = "#e63946";
   ctx.font = "16px sans";
   ctx.fillText( "no font file: put one in demo/fonts/font.ttf", 16, height / 2);
}
else
{
   var line  = "the quick brown fox jumps over the lazy dog";
   var sizes = [ 12, 18, 26, 38, 54];

   // ctx.font sets size and face in one go, so the loaded file can be asked
   // for any size without loading it again
   ctx.fillStyle = "#e6b400";
   for( var i = 0; i < sizes.length; i++)
   {
      ctx.font = sizes[i] + "px " + face;
      ctx.fillText( line, 24, 60 + i * 54);
   }

   // measureText uses the face ctx.font set last, so the box hugs the text
   // rather than a guessed width
   ctx.font  = "32px " + face;
   var text  = "loaded from a file: " + face;
   var m     = ctx.measureText( text);
   var x     = 24 + Math.sin( time) * 16;
   var y     = height - 56;

   ctx.fillStyle = "#4cc9f0";
   ctx.fillRect( x - 8, y - 32, m.width + 16, 44);

   ctx.fillStyle = "#0b0d12";
   ctx.fillText( text, x, y);

   // once, so a 120 frame run prints one line and not 120
   if( frame === 0)
      print( "font " + face + " width " + Math.round( m.width));
}
