//
// Text layout demo: wraps paragraphs into boxes with a font loaded from a file.
//
// cgTextBox( context, x, y, breakRowWidth, text) breaks the text at word
// boundaries so that no row is wider than breakRowWidth, and steps down by
// font size * line height for every row. The face is whatever ctx.font selected
// last, which here is the file that loadFont() read.
//
// Run it with:
//
//    mulle-sde run -- --no-sandbox --frames 60 --output layout.avi demo/layout.js
//

// the cg* globals take the context as their first argument; $('ctx') is that
// context and its canvas property carries the page size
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

var face = null;

for( var i = 0; i < candidates.length && ! face; i++)
   face = loadFont( candidates[i], "demo");

// a light page, so the paragraphs are readable whether the backend takes the
// text colour from the canvas fill or from its own text colour
ctx.fillStyle = "#f4f1e8";
ctx.fillRect( 0, 0, width, height);

if( ! face)
{
   ctx.fillStyle = "#c1121f";
   ctx.font = "16px sans";
   ctx.fillText( "no font file: put one in demo/fonts/font.ttf", 16, height / 2);
}
else
{
   var wideBreak  = 420;
   var narrowBreak = 220;
   var margin     = 48;
   var top        = 120;
   var right      = width - margin - narrowBreak;

   // a few pixels of drift, so 60 frames are not 60 identical pictures
   var drift = Math.sin( time * 0.9) * 3;

   ctx.font = "34px " + face;
   ctx.fillStyle = "#1c1a17";
   ctx.fillText( "Wrapping paragraphs", margin, 60 + drift);

   //
   // cgTextBox uses the line height of the context, which is a multiplier of
   // the font size, so the row step follows the size set by ctx.font
   //
   ctx.font = "17px " + face;
   cgTextLineHeight( ctx, 1.45);

   // guides at the two break widths, so the wrapping can be seen and not
   // just believed
   ctx.fillStyle = "#d3ccba";
   ctx.fillRect( margin, top - 30 + drift, wideBreak, 1);
   ctx.fillRect( right, top - 30 + drift, narrowBreak, 1);

   var wide = "A paragraph is broken into rows at word boundaries. Every row " +
              "that fits inside the break width is kept whole, so the text " +
              "never runs past the margin and never splits a word in half. " +
              "When a row would be too wide, the last word that still fits " +
              "stays and the rest moves down. The step between rows is the " +
              "font size times the line height, which is what makes a block " +
              "of text breathe instead of looking like stacked bars.";

   var narrow = "The same text, the same face, the same size. Only the break " +
                "width differs, and the rows change with it: the narrow " +
                "column wraps far more often, which is the whole point of " +
                "laying text out in a box rather than one line at a time.";

   ctx.fillStyle = "#1c1a17";
   cgTextBox( ctx, margin, top + drift, wideBreak, wide);
   cgTextBox( ctx, right, top + drift, narrowBreak, narrow);

   ctx.font = "13px " + face;
   ctx.fillStyle = "#8a8272";
   ctx.fillText( "break widths " + wideBreak + " and " + narrowBreak +
                 "  line height 1.45  face " + face,
                 margin, height - 28);

   // once, so a 60 frame run prints one line and not 60
   if( frame === 0)
      print( "layout " + face);
}
