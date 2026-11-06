//
// Plasma background, with a message that types itself on top.
//
// The plasma is a coarse grid of filled cells: four sine waves summed per cell
// and quantised into a palette that is rebuilt on every frame, so the hue
// drifts. A cell grid and not putImageData: a per-pixel loop in the script
// costs more than the cells and would eat the frame time the text needs.
//
// The text is typed out char by char at a fixed rate. Every line is drawn on
// its own, which is what lets the caret sit exactly where the next character
// goes. When the message is complete it holds, blanks for a moment and starts
// over, so a long run loops.
//
// Run it with:
//
//    mulle-sde run -- --frames 300 --output plasma.avi demo/plasma.js
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

var cell  = 40;        // plasma resolution
var steps = 64;        // palette entries

var lines = [
   "> a plasma background, and text",
   "  that arrives one character at",
   "  a time",
   "",
   "  four sine waves are summed in",
   "  every cell, quantised into a",
   "  palette that drifts in hue"
];

var speed = 26;        // characters per second
var hold  = 2.4;       // seconds the finished message stays
var pause = 0.7;       // blank moment before it starts again

var total = 0;
for( var i = 0; i < lines.length; i++)
   total += lines[i].length;

var typeTime = total / speed;
var cycle    = typeTime + hold + pause;
var t        = time % cycle;

var typed = Math.floor( t * speed);
if( typed > total)
   typed = total;

// the message is wiped for a moment after the hold, so the restart is visible
if( t > typeTime + hold)
   typed = 0;


//
// plasma: sum of sines, quantised
//
var palette = [];
for( var i = 0; i < steps; i++)
{
   var hue   = (0.55 + 0.85 * i / steps) % 1;     // fraction of a turn
   var light = 0.06 + 0.30 * (i / (steps - 1));
   palette[ i] = cgHSL( hue, 0.85, light);
}

var cx = width / 2;
var cy = height / 2;

for( var y = 0; y < height; y += cell)
{
   for( var x = 0; x < width; x += cell)
   {
      var dx = x + cell / 2 - cx;
      var dy = y + cell / 2 - cy;

      var v = Math.sin( x * 0.021 + t * 1.3) +
              Math.sin( y * 0.029 - t * 1.1) +
              Math.sin( (x + y) * 0.016 + t * 0.8) +
              Math.sin( Math.sqrt( dx * dx + dy * dy) * 0.026 - t * 1.6);

      var k = Math.floor( (v + 4) / 8 * (steps - 1));

      cgFillColor( ctx, palette[ k]);
      ctx.fillRect( x, y, cell, cell);
   }
}


//
// a dark panel, so the text stays readable over a bright plasma
//
var fontSize   = 20;
var lineHeight = 30;
var left       = width * 0.14;
var top        = height * 0.30;
var textWidth  = 0;

ctx.font = fontSize + "px sans";

for( var i = 0; i < lines.length; i++)
{
   var w = ctx.measureText( lines[i]).width;
   if( w > textWidth)
      textWidth = w;
}

ctx.fillStyle  = "#07080b";
ctx.globalAlpha = 0.62;
ctx.fillRect( left - 26, top - 42,
              textWidth + 52, lines.length * lineHeight + 46);
ctx.globalAlpha = 1.0;


//
// the typed message
//
var shown  = 0;
var placed = false;
var caretX = left;
var caretY = top;

ctx.fillStyle = "#e8e4d8";

for( var i = 0; i < lines.length; i++)
{
   var line = lines[ i];
   var n    = Math.min( Math.max( typed - shown, 0), line.length);

   if( n > 0)
      ctx.fillText( line.substring( 0, n), left, top + i * lineHeight);

   // the caret goes after the last typed character, so this is the line the
   // next character will land on
   if( ! placed && typed <= shown + line.length)
   {
      caretX = left + ctx.measureText( line.substring( 0, n)).width;
      caretY = top + i * lineHeight;
      placed = true;
   }

   shown += line.length;
}

// a block caret that blinks, so a pause in the typing reads as a pause
if( typed > 0 && Math.floor( t * 2.4) % 2 == 0)
   ctx.fillRect( caretX + 2, caretY - fontSize * 0.78,
                 fontSize * 0.52, fontSize);
