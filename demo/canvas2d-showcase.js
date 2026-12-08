//
// Canvas 2D showcase for the newer compatibility work: pattern repetition,
// roundRect radii, Path2D ownership, addPath and SVG strings, matrix
// setTransform, path hit testing, ImageData and text baseline/letterSpacing.
//
//    mulle-sde run -- --unpaced --frames 1 --width 960 --height 640 \
//                     --snapshot demo/canvas2d-showcase.png \
//                     demo/canvas2d-showcase.js
//
//    mulle-sde run -- --unpaced --fps 12 --frames 48 --width 960 --height 640 \
//                     --output images/canvas2d-showcase.gif \
//                     demo/canvas2d-showcase.js
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;
var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

// a four second loop: every panel moves on a phase that wraps at `period`, so
// the GIF the run writes repeats without a seam. A snapshot is frame 0.
var fps    = [app fps];
var period = 48;

if( fps > 0)
   period = fps * 4;

var phase  = ( frame % period) / period;
var angle  = phase * Math.PI * 2;

var margin = 24;
var gap    = 16;
var cols   = 3;
var rows   = 2;
var pw     = (width - 2 * margin - (cols - 1) * gap) / cols;
var ph     = (height - 2 * margin - (rows - 1) * gap) / rows;

function panel( col, row, title)
{
   var x = margin + col * (pw + gap);
   var y = margin + row * (ph + gap);

   ctx.fillStyle = "#16232e";
   ctx.fillRect( x, y, pw, ph);
   ctx.strokeStyle = "#24384a";
   ctx.lineWidth = 1;
   ctx.strokeRect( x + 0.5, y + 0.5, pw - 1, ph - 1);
   ctx.fillStyle = "#dbe9f4";
   ctx.font = "15px sans-bold";
   ctx.textAlign = "left";
   ctx.textBaseline = "top";
   ctx.letterSpacing = 0;
   ctx.fillText( title, x + 12, y + 10);
   return( { x: x, y: y, w: pw, h: ph });
}

function dot( x, y, radius, color)
{
   ctx.fillStyle = color;
   ctx.beginPath();
   ctx.arc( x, y, radius, 0, Math.PI * 2, false);
   ctx.fill();
}

ctx.fillStyle = "#0d151c";
ctx.fillRect( 0, 0, width, height);
ctx.fillStyle = "#0d151c";
ctx.fillRect( 0, 0, width, height);

var p = panel( 0, 0, "createPattern / repeat");
var image    = loadImage( "demo/canvas2d-pattern.png");
if( ! image)
   image = loadImage( "canvas2d-pattern.png");
if( ! image)
   image = loadImage( "../../demo/canvas2d-pattern.png");
var repeated = ctx.createPattern( image, "repeat");
var once     = ctx.createPattern( image, "no-repeat");
var tile     = image ? image.width : 64;

ctx.save();
   ctx.translate( p.x + 12, p.y + 40);
   ctx.save();
      ctx.translate( -phase * tile, 0);
      ctx.fillStyle = repeated;
      ctx.fillRect( phase * tile, 0, p.w - 24, 98);
   ctx.restore();
   ctx.fillStyle = "#ffffff";
   ctx.font = "12px sans";
   ctx.textBaseline = "top";
   ctx.fillText( "repeat", 6, 6);
   ctx.translate( 0, 110);
   ctx.fillStyle = once;
   ctx.fillRect( 0, 0, 64, 64);
   ctx.fillText( "no-repeat", 72, 6);
ctx.restore();

p = panel( 1, 0, "roundRect radii");
ctx.save();
   ctx.translate( p.x + 14, p.y + 40);
   var pulse = 4 + 16 * ( 0.5 + 0.5 * Math.sin( angle));
   var radii = [ [ pulse], [ 4, pulse], [ 4, pulse, 20], [ 20, 4, 20, pulse]];
   var colors = [ "#e0b000", "#ff6b6b", "#00d1b2", "#8e7dff"];
   for( var i = 0; i < 4; i++)
   {
      var rx = (i & 1) * 118;
      var ry = (i >> 1) * 104;
      ctx.beginPath();
      ctx.roundRect( rx, ry, 104, 88, radii[ i]);
      ctx.fillStyle = colors[ i];
      ctx.fill();
      ctx.strokeStyle = "#0c151d";
      ctx.lineWidth = 2;
      ctx.stroke();
   }
ctx.restore();

p = panel( 2, 0, "Path2D / addPath");
var star = new Path2D();
for( var i = 0; i < 10; i++)
{
   var a = -Math.PI / 2 + i * Math.PI / 5;
   var r = (i & 1) ? 18 : 42;
   if( i == 0)
      star.moveTo( Math.cos( a) * r, Math.sin( a) * r);
   else
      star.lineTo( Math.cos( a) * r, Math.sin( a) * r);
}
star.closePath();

var moved = new Path2D();
moved.addPath( star, { a: 0.55, b: 0, c: 0, d: 0.55, e: 52, f: 64 });

var ring = new Path2D();
ring.ellipse( 0, 0, 62, 62, 0, 0, Math.PI * 2, false);

ctx.save();
   ctx.translate( p.x + p.w / 2, p.y + p.h / 2 + 8);
   ctx.strokeStyle = "#ff6b6b";
   ctx.lineWidth = 2;
   ctx.stroke( ring);

   ctx.save();
      ctx.rotate( angle);
      ctx.fillStyle = "#e0b000";
      ctx.fill( star);
      ctx.strokeStyle = "#fff0a8";
      ctx.lineWidth = 2;
      ctx.stroke( star);
   ctx.restore();

   ctx.save();
      ctx.rotate( -angle);
      ctx.fillStyle = "#00d1b2";
      ctx.fill( moved);
      ctx.strokeStyle = "#7cf5de";
      ctx.stroke( moved);
   ctx.restore();
ctx.restore();

var svgHeart = new Path2D( "M 0 8 C -2 -3, -22 -3, -22 10 " +
                           "C -22 22, 0 32, 0 32 " +
                           "C 0 32, 22 22, 22 10 " +
                           "C 22 -3, 2 -3, 0 8 Z");
var beat = 1 + 0.12 * Math.sin( angle);
ctx.save();
   ctx.translate( p.x + p.w - 48, p.y + p.h - 48);
   ctx.scale( beat, beat);
   ctx.fillStyle = "#ff4d6d";
   ctx.fill( svgHeart);
   ctx.strokeStyle = "#ffd166";
   ctx.lineWidth = 2;
   ctx.stroke( svgHeart);
ctx.restore();

p = panel( 0, 1, "setTransform matrix");
var turn   = 0.5 * Math.sin( angle);
var cosine = Math.cos( turn);
var sine   = Math.sin( turn);
ctx.save();
   ctx.setTransform( { a: 0.85 * cosine, b: 0.85 * sine,
                       c: -0.85 * sine, d: 0.85 * cosine,
                       e: p.x + p.w / 2, f: p.y + p.h / 2 + 8 });
   ctx.fillStyle = "#ff4d6d";
   ctx.fillRect( -78, -38, 156, 76);
   ctx.strokeStyle = "#ffd166";
   ctx.lineWidth = 3;
   ctx.strokeRect( -78, -38, 156, 76);
   ctx.fillStyle = "#101820";
   ctx.font = "18px sans-bold";
   ctx.textAlign = "center";
   ctx.textBaseline = "middle";
   ctx.fillText( "matrix", 0, 0);
ctx.restore();

p = panel( 1, 1, "hit testing");
var ox = p.x + 18;
var oy = p.y + 42;
var hitPath = new Path2D();
hitPath.rect( ox, oy, 200, 132);
ctx.fillStyle = "#2d6a4f";
ctx.fill( hitPath);
ctx.strokeStyle = "#74c69d";
ctx.lineWidth = 2;
ctx.stroke( hitPath);

// isPointInPath takes canvas coordinates and not the path's own, so every
// probe point carries the panel offset.
var points = [ [ ox + 30, oy + 30], [ ox + 160, oy + 100], [ ox + 248, oy + 34]];
for( var i = 0; i < points.length; i++)
{
   var inside = ctx.isPointInPath( hitPath, points[ i][ 0], points[ i][ 1]);
   dot( points[ i][ 0], points[ i][ 1], 6, inside ? "#95d5b2" : "#ff6b6b");
   ctx.fillStyle = "#dbe9f4";
   ctx.font = "12px sans";
   ctx.textBaseline = "bottom";
   ctx.fillText( inside ? "hit" : "miss",
                 points[ i][ 0] + 9, points[ i][ 1] - 6);
}

var probeX = ox + 100 + Math.cos( angle) * 115;
var probeY = oy + 66 + Math.sin( angle) * 85;
var probe  = ctx.isPointInPath( hitPath, probeX, probeY);
dot( probeX, probeY, 6, probe ? "#95d5b2" : "#ff6b6b");
ctx.fillStyle = "#dbe9f4";
ctx.font = "12px sans";
ctx.textBaseline = "bottom";
ctx.fillText( probe ? "hit" : "miss", probeX + 9, probeY - 6);

var line = new Path2D();
line.moveTo( ox, oy + 172);
line.lineTo( ox + 200, oy + 172);
ctx.lineWidth = 6;
ctx.strokeStyle = "#3d5a80";
ctx.stroke( line);
var inStroke = ctx.isPointInStroke( line, ox + 100, oy + 172);
var offStroke = ctx.isPointInStroke( line, ox + 100, oy + 158);
dot( ox + 100, oy + 172, 6, inStroke ? "#95d5b2" : "#ff6b6b");
dot( ox + 100, oy + 158, 6, offStroke ? "#95d5b2" : "#ff6b6b");

p = panel( 2, 1, "ImageData / text");
var size = 32;
var data = ctx.createImageData( size, size);
for( var y = 0; y < size; y++)
{
   for( var x = 0; x < size; x++)
   {
      var n = (y * size + x) * 4;
      data.data[ n + 0] = Math.round( 255 * x / (size - 1));
      data.data[ n + 1] = Math.round( 255 * y / (size - 1));
      data.data[ n + 2] = 128;
      data.data[ n + 3] = 255;
   }
}
ctx.putImageData( data, p.x + 14, p.y + 40);
var check = ctx.getImageData( p.x + 14, p.y + 40, 1, 1).data;
ctx.strokeStyle = check[ 3] == 255 ? "#00d1b2" : "#ff6b6b";
ctx.lineWidth = 2;
ctx.strokeRect( p.x + 13, p.y + 39, size + 2, size + 2);

ctx.save();
   ctx.translate( p.x + 14, p.y + 82);
   ctx.fillStyle = "#dbe9f4";
   ctx.font = "14px sans";
   ctx.textAlign = "left";
   ctx.textBaseline = "top";
   ctx.letterSpacing = 3 + 2 * Math.sin( angle);
   ctx.fillText( "letterSpacing", 0, 0);
   ctx.letterSpacing = 0;
   ctx.fillText( "baseline top", 0, 26);
   ctx.textBaseline = "bottom";
   ctx.fillText( "baseline bottom", 0, 74);
ctx.restore();
