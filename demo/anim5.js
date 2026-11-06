//
// A five frame animation, meant as a smoke test for the canvas side of the
// generator. It uses the parts an agent is likely to reach for: a linear
// gradient, save/restore around a transform, bezier and arc paths, stroke
// and fill, globalAlpha, text and measureText.
//
// Run it with:
//
//    mulle-sde run -- --setup demo/setup.js --frames 5 \
//                     --width 480 --height 360 --fps 10 \
//                     --output anim5.avi demo/anim5.js
//
// Then check the result with: ffprobe anim5.avi
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

// --frames drives the animation, so the number is not repeated here. A run
// without a limit (0) or a one frame snapshot (1) keeps the five frame default.
var n       = [app frameLimit];
if( n < 2)
   n = 5;

var t       = frame / (n - 1);   // 0.0 on the first frame, 1.0 on the last
var turned  = t * Math.PI / 2;   // a quarter turn over the whole run

// background: a vertical gradient, so a flat fill can not hide the fact that
// a frame was drawn at all
var sky = ctx.createLinearGradient( 0, 0, 0, height);
sky.addColorStop( 0, "#0b1d33");
sky.addColorStop( 1, "#2e5f78");
ctx.fillStyle = sky;
ctx.fillRect( 0, 0, width, height);

// a rotating, shrinking square, drifting to the right
ctx.save();
   ctx.translate( width * (0.25 + 0.5 * t), height * 0.35);
   ctx.rotate( turned);
   ctx.scale( 1 - 0.4 * t, 1 - 0.4 * t);
   ctx.fillStyle = "#e6b400";
   ctx.globalAlpha = 0.85;
   ctx.fillRect( -40, -40, 80, 80);
   ctx.globalAlpha = 1.0;
ctx.restore();

// a ball on an arc path, plus a bezier tail that grows with t
var cx = width / 2;
var cy = height * 0.35;
var angle = -Math.PI / 2 + t * Math.PI * 2;

ctx.beginPath();
ctx.arc( cx, cy, 90, 0, Math.PI * 2, true);
ctx.lineWidth = 2;
ctx.strokeStyle = "#6fa8c0";
ctx.stroke();

ctx.beginPath();
ctx.moveTo( cx, cy);
ctx.bezierCurveTo( cx + 40, cy - 60 * t,
                   cx + 90, cy + 60 * t,
                   cx + 130 * t, cy);
ctx.lineWidth = 4;
ctx.strokeStyle = "#a8dadc";
ctx.stroke();

ctx.save();
   ctx.translate( cx + Math.cos( angle) * 90, cy + Math.sin( angle) * 90);
   ctx.fillStyle = palette[ (frame % 5)];
   ctx.beginPath();
   ctx.arc( 0, 0, 16, 0, Math.PI * 2, true);
   ctx.fill();
ctx.restore();

// a progress bar, so the five frames can be told apart at a glance
ctx.fillStyle = "#12313f";
ctx.fillRect( 40, height - 70, width - 80, 12);
ctx.fillStyle = "#e63946";
ctx.fillRect( 40, height - 70, (width - 80) * (frame + 1) / n, 12);

// text, both drawn and measured
ctx.font = "18px sans";
ctx.fillStyle = "white";
ctx.fillText( "frame " + frame + "/" + n + "  t " + t.toFixed( 2), 40, height - 30);

var label = "quarter turn";
var bounds = ctx.measureText( label);
if( bounds)
   ctx.fillText( label, width - 40 - bounds.width, height - 30);
