//
// putImageData writes raw RGBA back into the canvas, so the whole path is
// checked from the script side: write a block, then read the pixels back with
// getImageData and compare.
//
// The block has a translucent pixel on purpose. `copy` semantics mean the
// written pixel replaces the destination including its alpha, so the half
// transparent white must come back as 255,255,255,128 and not be blended with
// the background.
//
// The rest pins what putImageData must ignore: the current transform,
// globalAlpha and the composite operation. The last two checks are about what
// it must not break: the script's fillStyle has to survive the call, and a
// getImageData block has to survive a round trip unchanged.
//
// Everything printed here is compared against frame.stdout.
//

var ctx    = $('ctx');
var canvas = ctx.canvas;
var width  = canvas.width;
var height = canvas.height;

ctx.fillStyle = "#101014";
ctx.fillRect( 0, 0, width, height);

var fails = 0;

function eq( name, x, y, expected)
{
   var d   = ctx.getImageData( x, y, 1, 1).data;
   var got = d[0] + "," + d[1] + "," + d[2] + "," + d[3];

   if( got === expected)
      print( "ok " + name + " " + got);
   else
   {
      fails++;
      print( "FAIL " + name + " got " + got + " want " + expected);
   }
}

// 2x2: red, green / blue, half transparent white
var img = { width: 2, height: 2, data: [
   255, 0, 0, 255,   0, 255, 0, 255,
   0, 0, 255, 255,   255, 255, 255, 128
]};

ctx.fillStyle = "#00ff00";

// the block lands pixel exact, the translucent one included
ctx.putImageData( img, 10, 20);
eq( "red",        10, 20, "255,0,0,255");
eq( "green",      11, 20, "0,255,0,255");
eq( "blue",       10, 21, "0,0,255,255");
eq( "half-white", 11, 21, "255,255,255,128");
eq( "outside",    12, 20, "16,16,20,255");

// the transform is ignored
ctx.save();
ctx.translate( 7, 3);
ctx.putImageData( img, 40, 50);
ctx.restore();
eq( "no-transform", 40, 50, "255,0,0,255");

// globalAlpha is ignored
ctx.globalAlpha = 0.2;
ctx.putImageData( img, 50, 50);
ctx.globalAlpha = 1;
eq( "no-alpha", 50, 50, "255,0,0,255");

// the composite operation is ignored
ctx.globalCompositeOperation = "destination-out";
ctx.putImageData( img, 60, 50);
ctx.globalCompositeOperation = "source-over";
eq( "no-composite", 60, 50, "255,0,0,255");

// the dirty rect writes only its own part of the block
ctx.putImageData( img, 70, 50, 1, 1, 1, 1);
eq( "dirty-origin", 70, 50, "16,16,20,255");
eq( "dirty-pixel",  71, 51, "255,255,255,128");

// the fillStyle of the script survives the call
ctx.fillRect( 0, 40, 4, 4);
eq( "fillStyle", 0, 40, "0,255,0,255");

// round trip: read a block back and write it somewhere else unchanged
var copy = ctx.getImageData( 10, 20, 2, 2);
ctx.putImageData( copy, 90, 90);
eq( "roundtrip-red",   90, 90, "255,0,0,255");
eq( "roundtrip-white", 91, 91, "255,255,255,128");

print( "failures " + fails);
