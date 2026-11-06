//
// A screensaver style trail animation. It is meant to be run with overdraw
// enabled: the canvas is kept between frames and veiled with a translucent
// dark rectangle whose hue drifts, so everything drawn earlier stays visible
// as a fading trail and settles into colour instead of grey.
//
// Run it with:
//
//    mulle-sde run -- --no-clear --frames 300 \
//                     --output screensaver.avi demo/screensaver.js
//
// --no-clear is the whole point: without it the canvas is wiped to black
// before every frame and only the current arms are visible, with no trails.
//
// A script can ask for the same mode itself, which is useful when the command
// line can not be changed:
//
//    var app = $('app');
//    [app setClearsFramebuffer: NO];
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var fps    = [app fps];
var width  = canvas.width;
var height = canvas.height;

var palette = [
   "#e63946",
   "#f1faee",
   "#a8dadc",
   "#457b9d",
   "#1d3557",
   "#e6b400"
];

var arms      = palette.length;
var radius    = Math.min( width, height) * 0.42;
var hexDigits = "0123456789abcdef";


// Two hexadecimal digits, clamped. Built by hand, because the veil colour is
// computed and the engine does not have to support number formatting.
function hex2( n)
{
   n = Math.round( n);
   if( n < 0)
      n = 0;
   if( n > 255)
      n = 255;
   return( hexDigits.charAt( ( n >> 4) & 15) + hexDigits.charAt( n & 15));
}


// HSV to "#rrggbb". Saturation and value are fixed here, only the hue moves,
// which is what makes the veil drift through colours instead of staying one
// tint. Value is low, so it stays a veil and not a background.
function tintHex( hue, saturation, value)
{
   var h = ( ( hue % 360) + 360) % 360;
   var c = value * saturation;
   var x = c * ( 1 - Math.abs( ( h / 60) % 2 - 1));
   var m = value - c;
   var r, g, b;

   if( h < 60)       { r = c; g = x; b = 0; }
   else if( h < 120) { r = x; g = c; b = 0; }
   else if( h < 180) { r = 0; g = c; b = x; }
   else if( h < 240) { r = 0; g = x; b = c; }
   else if( h < 300) { r = x; g = 0; b = c; }
   else              { r = c; g = 0; b = x; }

   return( "#" + hex2( ( r + m) * 255) +
                hex2( ( g + m) * 255) +
                hex2( ( b + m) * 255));
}


// Veil instead of clear: the previous frames stay on the canvas and fade out.
// The tint turns with time (a full turn every 30 seconds), so the old arms
// settle into a slowly moving colour rather than one fixed shade. globalAlpha
// is low, so a trail takes a few seconds to disappear.
ctx.fillStyle = tintHex( time * 12, 0.75, 0.20);
ctx.globalAlpha = 0.06;
ctx.fillRect( 0, 0, width, height);
ctx.globalAlpha = 1.0;


// One arm per palette entry, each turning at its own speed, so the drawing
// never repeats within a run.
var cx = width / 2;
var cy = height / 2;

for( var i = 0; i < arms; i++)
{
   var angle = time * (0.6 + i * 0.15) + i * Math.PI * 2 / arms;

   ctx.strokeStyle = palette[ i];
   ctx.lineWidth   = 2;
   ctx.beginPath();
   ctx.moveTo( cx, cy);
   ctx.lineTo( cx + Math.cos( angle) * radius,
               cy + Math.sin( angle) * radius);
   ctx.stroke();
}

// The veil never reaches black, so the canvas slowly saturates. Wiping it once
// every five seconds keeps the effect readable instead of turning into a
// uniform smear. -clear acts before the next frame, so the arms start over on
// an empty canvas.
if( frame > 0 && frame % ( fps * 5) == 0)
   [app clear];
