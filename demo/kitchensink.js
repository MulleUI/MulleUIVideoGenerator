//
// The NanoVG "kitchensink" demo, as a frame script.
//
// This is mulle-nanovg/demo/src/demo.c translated to the canvas API: the same
// 1000x600 stage, the same coordinates, the same widgets. The stage is scaled
// to whatever --width/--height ask for, so the layout is the original one and
// the demo reads like the C file.
//
// Run it with:
//
//    mulle-sde run -- --frames 120 --output kitchensink.avi demo/kitchensink.js
//
// The icons are the real entypo glyphs, which the library carries as the
// "icons" face (Entypo by Daniel Bruce, CC BY-SA 4.0, the same file
// mulle-nanovg embeds).
//
// What the C demo has and this file does not: a bold face (everything is
// "sans"), font blur (a second, offset draw stands in for it), and the six
// sample markers of the graph. The thumbnails all show demo/texture.png,
// where the C demo loads twelve jpegs.
//
// The C demo takes the mouse position from the window. There is no window, so
// mx/my walk a slow lissajous across the stage: the eyes follow, the paragraph
// highlights the row under the pointer and the tooltip fades in and out, all
// of which the C demo only does while the mouse moves.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var time   = [app time];
var width  = canvas.width;
var height = canvas.height;

var stageW = 1000;
var stageH = 600;
var scale  = Math.min( width / stageW, height / stageH);

// everything below is in stage coordinates
ctx.setTransform( scale, 0, 0, scale,
                  (width - stageW * scale) / 2,
                  (height - stageH * scale) / 2);


// --- colours --------------------------------------------------------------

// nvgRGBA takes 0..255, so does this
function rgba( r, g, b, a)
{
   return( "rgba(" + Math.round( r) + "," + Math.round( g) + "," +
                   Math.round( b) + "," + ( a / 255).toFixed( 3) + ")");
}

// nvgHSLA: hue 0..1, saturation and lightness 0..1, alpha 0..255
function hsla( h, s, l, a)
{
   var m2 = l <= 0.5 ? l * (s + 1) : l + s - l * s;
   var m1 = l * 2 - m2;

   function hue( h)
   {
      h = h < 0 ? h + 1 : ( h > 1 ? h - 1 : h);
      if( h * 6 < 1) return( m1 + (m2 - m1) * h * 6);
      if( h * 2 < 1) return( m2);
      if( h * 3 < 2) return( m1 + (m2 - m1) * (2 / 3 - h) * 6);
      return( m1);
   }

   return( rgba( hue( h + 1 / 3) * 255,
                 hue( h) * 255,
                 hue( h - 1 / 3) * 255,
                 a));
}

function clamp( v, lo, hi)
{
   return( v < lo ? lo : ( v > hi ? hi : v));
}

// the cg* gradient calls take colour objects, not strings, so the string
// forms above are converted here and nowhere else
function linearGradient( x0, y0, x1, y1, c0, c1)
{
   var g = ctx.createLinearGradient( x0, y0, x1, y1);
   g.addColorStop( 0, c0);
   g.addColorStop( 1, c1);
   return( g);
}

function radialGradient( cx, cy, r0, r1, c0, c1)
{
   var g = ctx.createRadialGradient( cx, cy, r0, cx, cy, r1);
   g.addColorStop( 0, c0);
   g.addColorStop( 1, c1);
   return( g);
}

// a box gradient has no canvas twin, it is a paint from the cg* side
function boxGradient( x, y, w, h, r, f, c0, c1)
{
   return( cgBoxGradient( ctx, x, y, w, h, r, f,
                          CGColorMakeWithUTF8String( c0),
                          CGColorMakeWithUTF8String( c1)));
}

function textWidth( s)
{
   var m = ctx.measureText( s);
   return( m ? m.width : 0.0);
}


// --- small parts ----------------------------------------------------------

function roundedRect( x, y, w, h, r)
{
   cgRoundedRect( ctx, x, y, w, h, r);
}

function rect( x, y, w, h)
{
   ctx.rect( x, y, w, h);
}

function fillColor( c)
{
   ctx.fillStyle = c;
}

function strokeColor( c)
{
   ctx.strokeStyle = c;
}

// a text baseline in the middle, like NVG_ALIGN_LEFT|NVG_ALIGN_MIDDLE
function text( x, y, s)
{
   ctx.fillText( s, x, y);
}

function textCentered( x, y, s)
{
   ctx.textAlign = "center";
   ctx.fillText( s, x, y);
   ctx.textAlign = "left";
}

function textRight( x, y, s)
{
   ctx.textAlign = "right";
   ctx.fillText( s, x, y);
   ctx.textAlign = "left";
}

// --- icons ----------------------------------------------------------------

//
// The C demo draws its icons from entypo.ttf. The library carries the same
// file as the "icons" face (Entypo by Daniel Bruce, CC BY-SA 4.0), so the
// glyphs are there under that name and no font file has to sit next to this
// script.
//
var iconFace = "icons";

// the code points the C demo uses, under the same names
var ICON_SEARCH  = "\ud83d\udd0d";   // U+1F50D
var ICON_CROSS   = "\u2716";
var ICON_CHEVRON = "\ue75e";
var ICON_CHECK   = "\u2713";
var ICON_LOGIN   = "\ue740";
var ICON_TRASH   = "\ue729";

// a glyph centred on cx/cy, `size` is the em size, like nvgFontSize
function icon( chr, cx, cy, size)
{
   ctx.font      = Math.round( size) + "px " + iconFace;
   ctx.textAlign = "center";  // center|middle, so cy is the middle
   ctx.fillText( chr, cx, cy);
   ctx.textAlign = "left";
}

function iconSearch( cx, cy, size)
{
   icon( ICON_SEARCH, cx, cy, size);
}

function iconCross( cx, cy, size)
{
   icon( ICON_CROSS, cx, cy, size);
}

function iconChevron( cx, cy, size)
{
   icon( ICON_CHEVRON, cx, cy, size);
}

function iconCheck( cx, cy, size)
{
   icon( ICON_CHECK, cx, cy, size);
}

function iconTrash( cx, cy, size)
{
   icon( ICON_TRASH, cx, cy, size);
}

function iconLogin( cx, cy, size)
{
   icon( ICON_LOGIN, cx, cy, size);
}


// --- window ---------------------------------------------------------------

function drawWindow( title, x, y, w, h)
{
   var cornerRadius = 3.0;

   ctx.save();

   cgSave( ctx);

   // Window
   ctx.beginPath();
   roundedRect( x, y, w, h, cornerRadius);
   fillColor( rgba( 28, 30, 34, 192));
   ctx.fill();

   // Drop shadow
   ctx.beginPath();
   rect( x - 10, y - 10, w + 20, h + 30);
   roundedRect( x, y, w, h, cornerRadius);
   cgPathWinding( ctx, CGPathFillStyleHole);
   ctx.fillStyle = boxGradient( x, y + 2, w, h, cornerRadius * 2,
                                  10, rgba( 0, 0, 0, 128), rgba( 0, 0, 0, 0));
   ctx.fill();

   // Header
   ctx.beginPath();
   roundedRect( x + 1, y + 1, w - 2, 30, cornerRadius - 1);
   var header = ctx.createLinearGradient( x, y, x, y + 15);
   header.addColorStop( 0, rgba( 255, 255, 255, 8));
   header.addColorStop( 1, rgba( 0, 0, 0, 16));
   ctx.fillStyle = header;
   ctx.fill();

   ctx.beginPath();
   ctx.moveTo( x + 0.5, y + 30.5);
   ctx.lineTo( x + 0.5 + w - 1, y + 30.5);
   strokeColor( rgba( 0, 0, 0, 32));
   ctx.stroke();

   ctx.font = "15px sans";
   fillColor( rgba( 0, 0, 0, 128));
   textCentered( x + w / 2, y + 16 + 1, title);
   fillColor( rgba( 220, 220, 220, 160));
   textCentered( x + w / 2, y + 16, title);

   cgRestore( ctx);
   ctx.restore();
}


// --- widgets --------------------------------------------------------------

function drawSearchBox( label, x, y, w, h)
{
   var cornerRadius = h / 2 - 1;

   cgSave( ctx);

   ctx.beginPath();
   roundedRect( x, y, w, h, cornerRadius);
   ctx.fillStyle = boxGradient( x, y + 1.5, w, h, h / 2, 5,
                                  rgba( 0, 0, 0, 16), rgba( 0, 0, 0, 92));
   ctx.fill();

   // both set, so the glyph and the fallback stroke come out the same colour
   strokeColor( rgba( 255, 255, 255, 64));
   fillColor( rgba( 255, 255, 255, 64));
   ctx.lineWidth = h * 0.06;
   iconSearch( x + h * 0.55, y + h * 0.5, h * 1.3);

   ctx.font = "17px sans";
   fillColor( rgba( 255, 255, 255, 32));
   text( x + h * 1.05, y + h * 0.5, label);

   strokeColor( rgba( 255, 255, 255, 32));
   fillColor( rgba( 255, 255, 255, 32));
   iconCross( x + w - h * 0.55, y + h * 0.5, h * 1.3);

   cgRestore( ctx);
}

function drawDropDown( label, x, y, w, h)
{
   var cornerRadius = 4.0;

   cgSave( ctx);

   ctx.beginPath();
   roundedRect( x + 1, y + 1, w - 2, h - 2, cornerRadius - 1);
   var bg = ctx.createLinearGradient( x, y, x, y + h);
   bg.addColorStop( 0, rgba( 255, 255, 255, 16));
   bg.addColorStop( 1, rgba( 0, 0, 0, 16));
   ctx.fillStyle = bg;
   ctx.fill();

   ctx.beginPath();
   roundedRect( x + 0.5, y + 0.5, w - 1, h - 1, cornerRadius - 0.5);
   strokeColor( rgba( 0, 0, 0, 48));
   ctx.lineWidth = 1;
   ctx.stroke();

   ctx.font = "17px sans";
   fillColor( rgba( 255, 255, 255, 160));
   text( x + h * 0.3, y + h * 0.5, label);

   strokeColor( rgba( 255, 255, 255, 64));
   fillColor( rgba( 255, 255, 255, 64));
   ctx.lineWidth = 1.5;
   iconChevron( x + w - h * 0.5, y + h * 0.5, h * 1.3);

   cgRestore( ctx);
}

function drawLabel( label, x, y, w, h)
{
   ctx.font = "15px sans";
   fillColor( rgba( 255, 255, 255, 128));
   text( x, y + h * 0.5, label);
}

function drawEditBoxBase( x, y, w, h)
{
   ctx.beginPath();
   roundedRect( x + 1, y + 1, w - 2, h - 2, 3);
   ctx.fillStyle = boxGradient( x + 1, y + 2.5, w - 2, h - 2, 3, 4,
                                  rgba( 255, 255, 255, 32), rgba( 32, 32, 32, 32));
   ctx.fill();

   ctx.beginPath();
   roundedRect( x + 0.5, y + 0.5, w - 1, h - 1, 3.5);
   strokeColor( rgba( 0, 0, 0, 48));
   ctx.lineWidth = 1;
   ctx.stroke();
}

function drawEditBox( label, x, y, w, h)
{
   drawEditBoxBase( x, y, w, h);

   ctx.font = "17px sans";
   fillColor( rgba( 255, 255, 255, 64));
   text( x + h * 0.3, y + h * 0.5, label);
}

function drawEditBoxNum( label, units, x, y, w, h)
{
   var uw;

   drawEditBoxBase( x, y, w, h);

   ctx.font = "15px sans";
   uw = textWidth( units);

   fillColor( rgba( 255, 255, 255, 64));
   textRight( x + w - h * 0.3, y + h * 0.5, units);

   ctx.font = "17px sans";
   fillColor( rgba( 255, 255, 255, 128));
   textRight( x + w - uw - h * 0.5, y + h * 0.5, label);
}

function drawCheckBox( label, x, y, h)
{
   ctx.font = "15px sans";
   fillColor( rgba( 255, 255, 255, 160));
   text( x + 28, y + h * 0.5, label);

   ctx.beginPath();
   roundedRect( x + 1, y + h * 0.5 - 9, 18, 18, 3);
   ctx.fillStyle = boxGradient( x + 1, y + h * 0.5 - 8, 18, 18, 3, 3,
                                  rgba( 0, 0, 0, 32), rgba( 0, 0, 0, 92));
   ctx.fill();

   strokeColor( rgba( 255, 255, 255, 128));
   fillColor( rgba( 255, 255, 255, 128));
   ctx.lineWidth = 2;
   iconCheck( x + 10, y + h * 0.5, 15 * 1.3);
}

function drawButton( preicon, label, x, y, w, h, col)
{
   var cornerRadius = 4.0;
   var tw, iw = 0;

   ctx.save();

   ctx.beginPath();
   roundedRect( x + 1, y + 1, w - 2, h - 2, cornerRadius - 1);
   if( col)
   {
      fillColor( col);
      ctx.fill();
   }
   var bg = ctx.createLinearGradient( x, y, x, y + h);
   bg.addColorStop( 0, rgba( 255, 255, 255, col ? 32 : 16));
   bg.addColorStop( 1, rgba( 0, 0, 0, col ? 32 : 16));
   ctx.fillStyle = bg;
   ctx.fill();

   ctx.beginPath();
   roundedRect( x + 0.5, y + 0.5, w - 1, h - 1, cornerRadius - 0.5);
   strokeColor( rgba( 0, 0, 0, 48));
   ctx.lineWidth = 1;
   ctx.stroke();

   ctx.font = "17px sans";
   tw = textWidth( label);
   if( preicon)
      iw = h * 0.9;

   strokeColor( rgba( 255, 255, 255, 96));
   fillColor( rgba( 255, 255, 255, 96));
   ctx.lineWidth = 2;
   if( preicon == "login")
      iconLogin( x + w * 0.5 - tw * 0.5 - iw * 0.75, y + h * 0.5, h * 1.3);
   else
      if( preicon == "trash")
         iconTrash( x + w * 0.5 - tw * 0.5 - iw * 0.75, y + h * 0.5, h * 1.3);

   // the icon draw left the icon face behind, the label is back on sans
   ctx.font = "17px sans";

   fillColor( rgba( 0, 0, 0, 160));
   text( x + w * 0.5 - tw * 0.5 + iw * 0.25, y + h * 0.5 - 1, label);
   fillColor( rgba( 255, 255, 255, 160));
   text( x + w * 0.5 - tw * 0.5 + iw * 0.25, y + h * 0.5, label);

   ctx.restore();
}

function drawSlider( pos, x, y, w, h)
{
   var cy = y + Math.floor( h * 0.5);
   var kr = Math.floor( h * 0.25);
   var knob = Math.round( pos * w);

   ctx.save();

   // Slot
   ctx.beginPath();
   roundedRect( x, cy - 2, w, 4, 2);
   ctx.fillStyle = boxGradient( x, cy - 1, w, 4, 2, 2,
                                  rgba( 0, 0, 0, 32), rgba( 0, 0, 0, 128));
   ctx.fill();

   // Knob shadow, a ring so the shadow does not cover the knob
   ctx.beginPath();
   rect( x + knob - kr - 5, cy - kr - 5, kr * 2 + 10, kr * 2 + 13);
   cgCircle( ctx, x + knob, cy, kr);
   cgPathWinding( ctx, CGPathFillStyleHole);
   ctx.fillStyle = radialGradient( x + knob, cy + 1, kr - 3, kr + 3,
                                     rgba( 0, 0, 0, 64), rgba( 0, 0, 0, 0));
   ctx.fill();

   // Knob
   ctx.beginPath();
   cgCircle( ctx, x + knob, cy, kr - 1);
   fillColor( rgba( 40, 43, 48, 255));
   ctx.fill();
   var knobPaint = ctx.createLinearGradient( x, cy - kr, x, cy + kr);
   knobPaint.addColorStop( 0, rgba( 255, 255, 255, 16));
   knobPaint.addColorStop( 1, rgba( 0, 0, 0, 16));
   ctx.fillStyle = knobPaint;
   ctx.fill();

   ctx.beginPath();
   cgCircle( ctx, x + knob, cy, kr - 0.5);
   strokeColor( rgba( 0, 0, 0, 92));
   ctx.lineWidth = 1;
   ctx.stroke();

   ctx.restore();
}


// --- eyes -----------------------------------------------------------------

function drawEyes( x, y, w, h, mx, my, t)
{
   var ex = w * 0.23;
   var ey = h * 0.5;
   var lx = x + ex;
   var ly = y + ey;
   var rx = x + w - ex;
   var ry = y + ey;
   var br = ( ex < ey ? ex : ey) * 0.5;
   var blink = 1 - Math.pow( Math.sin( t * 0.5), 200) * 0.8;
   var dx, dy, d;

   ctx.save();

   // Sockets
   ctx.beginPath();
   cgEllipse( ctx, lx + 3, ly + 16, ex, ey);
   cgEllipse( ctx, rx + 3, ry + 16, ex, ey);
   ctx.fillStyle = linearGradient( x, y + h * 0.5, x + w * 0.1, y + h,
                                     rgba( 0, 0, 0, 32), rgba( 0, 0, 0, 16));
   ctx.fill();

   // Balls
   ctx.beginPath();
   cgEllipse( ctx, lx, ly, ex, ey);
   cgEllipse( ctx, rx, ry, ex, ey);
   ctx.fillStyle = linearGradient( x, y + h * 0.25, x + w * 0.1, y + h,
                                     rgba( 220, 220, 220, 255), rgba( 128, 128, 128, 255));
   ctx.fill();

   // Pupils
   dx = ( mx - rx) / ( ex * 10);
   dy = ( my - ry) / ( ey * 10);
   d  = Math.sqrt( dx * dx + dy * dy);
   if( d > 1.0)
   {
      dx /= d;
      dy /= d;
   }
   dx *= ex * 0.4;
   dy *= ey * 0.5;
   ctx.beginPath();
   cgEllipse( ctx, lx + dx, ly + dy + ey * 0.25 * (1 - blink), br, br * blink);
   fillColor( rgba( 32, 32, 32, 255));
   ctx.fill();

   dx = ( mx - rx) / ( ex * 10);
   dy = ( my - ry) / ( ey * 10);
   d  = Math.sqrt( dx * dx + dy * dy);
   if( d > 1.0)
   {
      dx /= d;
      dy /= d;
   }
   dx *= ex * 0.4;
   dy *= ey * 0.5;
   ctx.beginPath();
   cgEllipse( ctx, rx + dx, ry + dy + ey * 0.25 * (1 - blink), br, br * blink);
   fillColor( rgba( 32, 32, 32, 255));
   ctx.fill();

   // Gloss
   ctx.beginPath();
   cgEllipse( ctx, lx, ly, ex, ey);
   ctx.fillStyle = radialGradient( lx - ex * 0.25, ly - ey * 0.5,
                                     ex * 0.1, ex * 0.75,
                                     rgba( 255, 255, 255, 128), rgba( 255, 255, 255, 0));
   ctx.fill();

   ctx.beginPath();
   cgEllipse( ctx, rx, ry, ex, ey);
   ctx.fillStyle = radialGradient( rx - ex * 0.25, ry - ey * 0.5,
                                     ex * 0.1, ex * 0.75,
                                     rgba( 255, 255, 255, 128), rgba( 255, 255, 255, 0));
   ctx.fill();

   ctx.restore();
}


// --- graph ----------------------------------------------------------------

function drawGraph( x, y, w, h, t)
{
   var samples = [];
   var sx = [];
   var sy = [];
   var dx = w / 5.0;
   var i;

   samples[ 0] = (1 + Math.sin( t * 1.2345 + Math.cos( t * 0.33457) * 0.44)) * 0.5;
   samples[ 1] = (1 + Math.sin( t * 0.68363 + Math.cos( t * 1.3) * 1.55)) * 0.5;
   samples[ 2] = (1 + Math.sin( t * 1.1642 + Math.cos( t * 0.33457) * 1.24)) * 0.5;
   samples[ 3] = (1 + Math.sin( t * 0.56345 + Math.cos( t * 1.63) * 0.14)) * 0.5;
   samples[ 4] = (1 + Math.sin( t * 1.6245 + Math.cos( t * 0.254) * 0.3)) * 0.5;
   samples[ 5] = (1 + Math.sin( t * 0.345 + Math.cos( t * 0.03) * 0.6)) * 0.5;

   for( i = 0; i < 6; i++)
   {
      sx[ i] = x + i * dx;
      sy[ i] = y + h * samples[ i] * 0.8;
   }

   function curve( offset)
   {
      ctx.beginPath();
      ctx.moveTo( sx[ 0], sy[ 0] + offset);
      for( var i = 1; i < 6; i++)
         ctx.bezierCurveTo( sx[ i - 1] + dx * 0.5, sy[ i - 1] + offset,
                            sx[ i] - dx * 0.5, sy[ i] + offset,
                            sx[ i], sy[ i] + offset);
   }

   // Graph background
   curve( 0);
   ctx.lineTo( x + w, y + h);
   ctx.lineTo( x, y + h);
   ctx.fillStyle = linearGradient( x, y, x, y + h,
                                     rgba( 0, 160, 192, 0), rgba( 0, 160, 192, 64));
   ctx.fill();

   // Graph line, shadow then colour
   curve( 2);
   strokeColor( rgba( 0, 0, 0, 32));
   ctx.lineWidth = 3;
   ctx.stroke();

   curve( 0);
   strokeColor( rgba( 0, 160, 192, 255));
   ctx.lineWidth = 3;
   ctx.stroke();

   // The sample glow and the six dots of the C demo are left out for now: the
   // Cairo backend swallows the fill that follows a gradient fill, so they
   // would draw nothing. That is a MulleCGCairo fill bug and not a canvas
   // rule, so restore them once that path is fixed.

   ctx.lineWidth = 1;
}


// --- spinner, thumbnails --------------------------------------------------

function drawSpinner( cx, cy, r, t)
{
   var a0 = 0.0 + t * 6;
   var a1 = Math.PI + t * 6;
   var r0 = r;
   var r1 = r * 0.75;
   var ax, ay, bx, by;

   ctx.save();

   ctx.beginPath();
   ctx.arc( cx, cy, r0, a0, a1, true);
   ctx.arc( cx, cy, r1, a1, a0, false);
   ctx.closePath();

   ax = cx + Math.cos( a0) * (r0 + r1) * 0.5;
   ay = cy + Math.sin( a0) * (r0 + r1) * 0.5;
   bx = cx + Math.cos( a1) * (r0 + r1) * 0.5;
   by = cy + Math.sin( a1) * (r0 + r1) * 0.5;

   ctx.fillStyle = linearGradient( ax, ay, bx, by,
                                     rgba( 0, 0, 0, 0), rgba( 0, 0, 0, 128));
   ctx.fill();

   ctx.restore();
}

var seal = loadImage( "demo/texture.png");

function drawThumbnails( x, y, w, h, t)
{
   var cornerRadius = 3.0;
   var thumb = 60.0;
   var arry = 30.5;
   var nimages = 12;
   var stackh = ( nimages / 2) * (thumb + 10) + 10;
   var u  = (1 + Math.cos( t * 0.5)) * 0.5;
   var u2 = (1 - Math.cos( t * 0.2)) * 0.5;
   var dv = 1.0 / ( nimages - 1);
   var scrollh;
   var i, tx, ty, iw, ih, ix, iy, v, a;

   ctx.save();

   // Drop shadow
   ctx.beginPath();
   rect( x - 10, y - 10, w + 20, h + 30);
   roundedRect( x, y, w, h, cornerRadius);
   cgPathWinding( ctx, CGPathFillStyleHole);
   ctx.fillStyle = boxGradient( x, y + 4, w, h, cornerRadius * 2, 20,
                                  rgba( 0, 0, 0, 128), rgba( 0, 0, 0, 0));
   ctx.fill();

   // Window
   ctx.beginPath();
   roundedRect( x, y, w, h, cornerRadius);
   ctx.moveTo( x - 10, y + arry);
   ctx.lineTo( x + 1, y + arry - 11);
   ctx.lineTo( x + 1, y + arry + 11);
   fillColor( rgba( 200, 200, 200, 255));
   ctx.fill();

   ctx.save();
   cgScissor( ctx, x, y, w, h);
   cgTranslate( ctx, 0, -( stackh - h) * u);

   for( i = 0; i < nimages; i++)
   {
      tx = x + 10;
      ty = y + 10;
      tx += ( i % 2) * ( thumb + 10);
      ty += Math.floor( i / 2) * ( thumb + 10);

      // the twelve jpegs of the C demo are all the same seal here
      if( seal.width < seal.height)
      {
         iw = thumb;
         ih = iw * seal.height / seal.width;
         ix = 0;
         iy = -( ih - thumb) * 0.5;
      }
      else
      {
         ih = thumb;
         iw = ih * seal.width / seal.height;
         ix = -( iw - thumb) * 0.5;
         iy = 0;
      }

      v = i * dv;
      a = clamp( ( u2 - v) / dv, 0, 1);

      if( a < 1.0)
         drawSpinner( tx + thumb / 2, ty + thumb / 2, thumb * 0.25, t);

      ctx.beginPath();
      roundedRect( tx, ty, thumb, thumb, 5);
      ctx.fillStyle = cgImagePattern( ctx, tx + ix, ty + iy, iw, ih, 0, seal, a);
      ctx.fill();

      // Tile shadow
      ctx.beginPath();
      rect( tx - 5, ty - 5, thumb + 10, thumb + 10);
      roundedRect( tx, ty, thumb, thumb, 6);
      cgPathWinding( ctx, CGPathFillStyleHole);
      ctx.fillStyle = boxGradient( tx - 1, ty, thumb + 2, thumb + 2, 5, 3,
                                     rgba( 0, 0, 0, 128), rgba( 0, 0, 0, 0));
      ctx.fill();

      ctx.beginPath();
      roundedRect( tx + 0.5, ty + 0.5, thumb - 1, thumb - 1, 3.5);
      strokeColor( rgba( 255, 255, 255, 192));
      ctx.lineWidth = 1;
      ctx.stroke();
   }
   cgRestore( ctx);

   // Hide fades
   ctx.beginPath();
   rect( x + 4, y, w - 8, 6);
   ctx.fillStyle = linearGradient( x, y, x, y + 6,
                                     rgba( 200, 200, 200, 255), rgba( 200, 200, 200, 0));
   ctx.fill();

   ctx.beginPath();
   rect( x + 4, y + h - 6, w - 8, 6);
   ctx.fillStyle = linearGradient( x, y + h, x, y + h - 6,
                                     rgba( 200, 200, 200, 255), rgba( 200, 200, 200, 0));
   ctx.fill();

   // Scroll bar
   ctx.beginPath();
   roundedRect( x + w - 12, y + 4, 8, h - 8, 3);
   ctx.fillStyle = boxGradient( x + w - 11, y + 5, 8, h - 8, 3, 4,
                                  rgba( 0, 0, 0, 32), rgba( 0, 0, 0, 92));
   ctx.fill();

   scrollh = ( h / stackh) * ( h - 8);
   ctx.beginPath();
   roundedRect( x + w - 11, y + 5 + ( h - 8 - scrollh) * u, 6, scrollh - 2, 2);
   ctx.fillStyle = boxGradient( x + w - 13, y + 3 + ( h - 8 - scrollh) * u,
                                  8, scrollh, 3, 4,
                                  rgba( 220, 220, 220, 255), rgba( 128, 128, 128, 255));
   ctx.fill();

   ctx.restore();
}


// --- colour wheel ---------------------------------------------------------

function drawColorwheel( x, y, w, h, t)
{
   var hue = Math.sin( t * 0.12);
   var cx = x + w * 0.5;
   var cy = y + h * 0.5;
   var r1 = ( w < h ? w : h) * 0.5 - 5.0;
   var r0 = r1 - 20.0;
   var aeps = 0.5 / r1;
   var i, a0, a1, ax, ay, bx, by, r;

   ctx.save();

   for( i = 0; i < 6; i++)
   {
      a0 = i / 6.0 * Math.PI * 2.0 - aeps;
      a1 = (i + 1.0) / 6.0 * Math.PI * 2.0 + aeps;

      ctx.beginPath();
      // the direction flag is the other way round in this binding: `true`
      // sweeps forward from a0 to a1
      ctx.arc( cx, cy, r0, a0, a1, true);
      ctx.arc( cx, cy, r1, a1, a0, false);
      ctx.closePath();

      ax = cx + Math.cos( a0) * (r0 + r1) * 0.5;
      ay = cy + Math.sin( a0) * (r0 + r1) * 0.5;
      bx = cx + Math.cos( a1) * (r0 + r1) * 0.5;
      by = cy + Math.sin( a1) * (r0 + r1) * 0.5;

      ctx.fillStyle = linearGradient( ax, ay, bx, by,
                                        hsla( a0 / (Math.PI * 2), 1.0, 0.55, 255),
                                        hsla( a1 / (Math.PI * 2), 1.0, 0.55, 255));
      ctx.fill();
   }

   ctx.beginPath();
   cgCircle( ctx, cx, cy, r0 - 0.5);
   cgCircle( ctx, cx, cy, r1 + 0.5);
   strokeColor( rgba( 0, 0, 0, 64));
   ctx.lineWidth = 1;
   ctx.stroke();

   // Selector
   ctx.save();
   cgTranslate( ctx, cx, cy);
   ctx.rotate( hue * Math.PI * 2);

   ctx.lineWidth = 2;
   ctx.beginPath();
   rect( r0 - 1, -3, r1 - r0 + 2, 6);
   strokeColor( rgba( 255, 255, 255, 192));
   ctx.stroke();

   ctx.beginPath();
   rect( r0 - 12, -14, r1 - r0 + 24, 28);
   rect( r0 - 2, -4, r1 - r0 + 4, 8);
   cgPathWinding( ctx, CGPathFillStyleHole);
   ctx.fillStyle = boxGradient( r0 - 3, -5, r1 - r0 + 6, 10, 2, 4,
                                  rgba( 0, 0, 0, 128), rgba( 0, 0, 0, 0));
   ctx.fill();

   // Center triangle
   r  = r0 - 6;
   ax = Math.cos( 120.0 / 180.0 * Math.PI) * r;
   ay = Math.sin( 120.0 / 180.0 * Math.PI) * r;
   bx = Math.cos( -120.0 / 180.0 * Math.PI) * r;
   by = Math.sin( -120.0 / 180.0 * Math.PI) * r;

   ctx.beginPath();
   ctx.moveTo( r, 0);
   ctx.lineTo( ax, ay);
   ctx.lineTo( bx, by);
   ctx.closePath();
   ctx.fillStyle = linearGradient( r, 0, ax, ay,
                                     hsla( hue, 1.0, 0.5, 255), rgba( 255, 255, 255, 255));
   ctx.fill();
   ctx.fillStyle = linearGradient( (r + ax) * 0.5, ay * 0.5, bx, by,
                                     rgba( 0, 0, 0, 0), rgba( 0, 0, 0, 255));
   ctx.fill();
   strokeColor( rgba( 0, 0, 0, 64));
   ctx.lineWidth = 1;
   ctx.stroke();

   // Select circle on triangle
   ax = Math.cos( 120.0 / 180.0 * Math.PI) * r * 0.3;
   ay = Math.sin( 120.0 / 180.0 * Math.PI) * r * 0.4;
   ctx.lineWidth = 2;
   ctx.beginPath();
   cgCircle( ctx, ax, ay, 5);
   strokeColor( rgba( 255, 255, 255, 192));
   ctx.stroke();

   ctx.beginPath();
   rect( ax - 20, ay - 20, 40, 40);
   cgCircle( ctx, ax, ay, 7);
   cgPathWinding( ctx, CGPathFillStyleHole);
   ctx.fillStyle = radialGradient( ax, ay, 7, 9,
                                     rgba( 0, 0, 0, 64), rgba( 0, 0, 0, 0));
   ctx.fill();

   ctx.restore();
   ctx.restore();
}


// --- line joins, caps, widths, scissor ------------------------------------

function drawLines( x, y, w, t)
{
   var pad = 5.0;
   var s = w / 9.0 - pad * 2;
   var pts = [];
   var joins = [ "miter", "round", "bevel"];
   var caps  = [ "butt", "round", "square"];
   var i, j, fx, fy;

   ctx.save();

   pts[ 0] = -s * 0.25 + Math.cos( t * 0.3) * s * 0.5;
   pts[ 1] = Math.sin( t * 0.3) * s * 0.5;
   pts[ 2] = -s * 0.25;
   pts[ 3] = 0;
   pts[ 4] = s * 0.25;
   pts[ 5] = 0;
   pts[ 6] = s * 0.25 + Math.cos( -t * 0.3) * s * 0.5;
   pts[ 7] = Math.sin( -t * 0.3) * s * 0.5;

   for( i = 0; i < 3; i++)
      for( j = 0; j < 3; j++)
      {
         fx = x + s * 0.5 + (i * 3 + j) / 9.0 * w + pad;
         fy = y - s * 0.5 + pad;

         ctx.lineCap  = caps[ i];
         ctx.lineJoin = joins[ j];

         ctx.lineWidth = s * 0.3;
         strokeColor( rgba( 0, 0, 0, 160));
         ctx.beginPath();
         ctx.moveTo( fx + pts[0], fy + pts[1]);
         ctx.lineTo( fx + pts[2], fy + pts[3]);
         ctx.lineTo( fx + pts[4], fy + pts[5]);
         ctx.lineTo( fx + pts[6], fy + pts[7]);
         ctx.stroke();

         ctx.lineCap  = "butt";
         ctx.lineJoin = "bevel";

         ctx.lineWidth = 1;
         strokeColor( rgba( 0, 192, 255, 255));
         ctx.beginPath();
         ctx.moveTo( fx + pts[0], fy + pts[1]);
         ctx.lineTo( fx + pts[2], fy + pts[3]);
         ctx.lineTo( fx + pts[4], fy + pts[5]);
         ctx.lineTo( fx + pts[6], fy + pts[7]);
         ctx.stroke();
      }

   ctx.restore();
}

function drawWidths( x, y, w)
{
   var i, width;

   ctx.save();

   strokeColor( rgba( 0, 0, 0, 255));

   for( i = 0; i < 20; i++)
   {
      width = (i + 0.5) * 0.1;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo( x, y);
      ctx.lineTo( x + w, y + w * 0.3);
      ctx.stroke();
      y += 10;
   }

   ctx.restore();
}

function drawCaps( x, y, w)
{
   var i;
   var caps = [ "butt", "round", "square"];
   var lineWidth = 8.0;

   ctx.save();

   ctx.beginPath();
   rect( x - lineWidth / 2, y, w + lineWidth, 40);
   fillColor( rgba( 255, 255, 255, 32));
   ctx.fill();

   ctx.beginPath();
   rect( x, y, w, 40);
   fillColor( rgba( 255, 255, 255, 32));
   ctx.fill();

   ctx.lineWidth = lineWidth;
   for( i = 0; i < 3; i++)
   {
      ctx.lineCap = caps[ i];
      strokeColor( rgba( 0, 0, 0, 255));
      ctx.beginPath();
      ctx.moveTo( x, y + i * 10 + 5);
      ctx.lineTo( x + w, y + i * 10 + 5);
      ctx.stroke();
   }

   ctx.restore();
}

function drawScissor( x, y, t)
{
   ctx.save();

   // First rect, and the scissor is set to its area
   cgTranslate( ctx, x, y);
   ctx.rotate( cgDegToRad( 5));
   ctx.beginPath();
   rect( -20, -20, 60, 40);
   fillColor( rgba( 255, 0, 0, 255));
   ctx.fill();
   cgScissor( ctx, -20, -20, 60, 40);

   // Second rect, offset and turning
   cgTranslate( ctx, 40, 0);
   ctx.rotate( t);

   // As intended, without any scissoring
   cgSave( ctx);
   cgResetScissor( ctx);
   ctx.beginPath();
   rect( -20, -10, 60, 30);
   fillColor( rgba( 255, 128, 0, 64));
   ctx.fill();
   cgRestore( ctx);

   // And with the combined scissor
   cgIntersectScissor( ctx, -20, -10, 60, 30);
   ctx.beginPath();
   rect( -20, -10, 60, 30);
   fillColor( rgba( 255, 128, 0, 255));
   ctx.fill();

   ctx.restore();
}


// --- paragraph ------------------------------------------------------------

var paragraphText = "This is longer chunk of text.   Would have used lorem ipsum " +
                    "but she was busy jumping over the lazy dog with the fox and " +
                    "all the men who came to the aid of the party.";
var tooltipText   = "Hover your mouse over the text to see calculated caret position.";

// the C demo asks the layout engine for rows, a canvas has no such call, so
// words are packed here with measureText, which is the same information
function breakRows( s, width)
{
   var words = s.split( " ");
   var rows  = [];
   var row   = "";

   for( var i = 0; i < words.length; i++)
   {
      var next = row.length ? row + " " + words[ i] : words[ i];
      if( row.length && textWidth( next) > width)
      {
         rows[ rows.length] = row;
         row = words[ i];
      }
      else
         row = next;
   }
   if( row.length)
      rows[ rows.length] = row;
   return( rows);
}

function drawParagraph( x, y, width, height, mx, my)
{
   var rows = breakRows( paragraphText, width);
   var lineh = 18.0;      // 15px * 1.2, the C demo asks for the metrics
   var i, j, row, rw, hit, caret, prefix, gutter = 0, gx = 0, gy = 0;
   var boundsW = 150, boundsH;

   ctx.save();

   ctx.font = "15px sans";
   ctx.textAlign = "left";

   for( i = 0; i < rows.length; i++)
   {
      row = rows[ i];
      rw  = textWidth( row);
      hit = mx > x && mx < x + width && my >= y && my < y + lineh;

      ctx.beginPath();
      rect( x, y, rw, lineh);
      fillColor( rgba( 255, 255, 255, hit ? 48 : 16));
      ctx.fill();

      fillColor( rgba( 255, 255, 255, 255));
      text( x, y + lineh * 0.5, row);

      if( hit)
      {
         // the caret snaps to the word half the pointer is over
         caret  = x;
         j      = 0;
         prefix = "";
         while( j < row.length && row.charAt( j) == " ")
            ++j;
         while( j <= row.length)
         {
            prefix = row.substring( 0, j);
            if( x + textWidth( prefix) > mx)
               break;
            caret = x + textWidth( prefix);
            ++j;
            while( j < row.length && row.charAt( j) != " ")
               ++j;
            while( j < row.length && row.charAt( j) == " ")
               ++j;
         }

         ctx.beginPath();
         rect( caret, y, 1, lineh);
         fillColor( rgba( 255, 192, 0, 255));
         ctx.fill();

         gutter = i + 1;
         gx = x - 10;
         gy = y + lineh / 2;
      }
      y += lineh;
   }

   if( gutter)
   {
      var txt = "" + gutter;
      var tw  = textWidth( txt);

      ctx.font = "12px sans";
      ctx.beginPath();
      roundedRect( gx - tw - 4, gy - 9, tw + 8, 18, 8);
      fillColor( rgba( 255, 192, 0, 255));
      ctx.fill();

      fillColor( rgba( 32, 32, 32, 255));
      textRight( gx, gy, txt);
      ctx.font = "15px sans";
   }

   y += 20;

   // Tooltip, built from cgTextBox with the line height the C demo sets
   ctx.font = "11px sans";
   cgTextLineHeight( ctx, 1.2);
   boundsW = 150;
   boundsH = 4 * 11 * 1.2 + 6;

   var dist = Math.abs( my - y);
   var alpha = clamp( dist / 30.0, 0, 1);

   if( alpha > 0.01)
   {
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      roundedRect( x - 2, y - 2, boundsW + 4, boundsH + 4, 3);
      var px = x + boundsW / 2;
      ctx.moveTo( px, y - 10);
      ctx.lineTo( px + 7, y + 1);
      ctx.lineTo( px - 7, y + 1);
      fillColor( rgba( 220, 220, 220, 255));
      ctx.fill();

      fillColor( rgba( 0, 0, 0, 220));
      cgTextBox( ctx, x, y + 2, boundsW, tooltipText);

      ctx.globalAlpha = 1.0;
   }

   ctx.restore();
}


// --- the demo -------------------------------------------------------------

function renderDemo( mx, my, t)
{
   var x, y, popy;

   ctx.fillStyle = "#1b1d21";
   ctx.fillRect( 0, 0, stageW, stageH);

   drawEyes( stageW - 250, 50, 150, 100, mx, my, t);
   drawParagraph( stageW - 450, 50, 150, 100, mx, my);
   drawGraph( 0, stageH / 2, stageW, stageH / 2, t);
   drawColorwheel( stageW - 300, stageH - 300, 250.0, 250.0, t);

   // Line joints
   drawLines( 120, stageH - 50, 600, t);

   // Line widths
   drawWidths( 10, 50, 30);

   // Line caps
   drawCaps( 10, 300, 30);

   drawScissor( 50, stageH - 80, t);

   // Widgets
   drawWindow( "Widgets `n Stuff", 50, 50, 300, 400);
   x = 60;
   y = 95;
   drawSearchBox( "Search", x, y, 280, 25);
   y += 40;
   drawDropDown( "Effects", x, y, 280, 28);
   popy = y + 14;
   y += 45;

   // Form
   drawLabel( "Login", x, y, 280, 20);
   y += 25;
   drawEditBox( "Email", x, y, 280, 28);
   y += 35;
   drawEditBox( "Password", x, y, 280, 28);
   y += 38;
   drawCheckBox( "Remember me", x, y, 28);
   drawButton( "login", "Sign in", x + 138, y, 140, 28, rgba( 0, 96, 128, 255));
   y += 45;

   // Slider
   drawLabel( "Diameter", x, y, 280, 20);
   y += 25;
   drawEditBoxNum( "123.00", "px", x + 180, y, 100, 28);
   drawSlider( 0.4, x, y, 170, 28);
   y += 55;

   drawButton( "trash", "Delete", x, y, 160, 28, rgba( 128, 16, 8, 255));
   drawButton( null, "Cancel", x + 170, y, 110, 28, null);

   // Thumbnails box
   drawThumbnails( 365, popy - 30, 160, 300, time);
}

// a pointer that wanders, standing in for the mouse the C demo reads
var mx = 720 + Math.sin( time * 0.55) * 190;
var my = 120 + Math.cos( time * 0.83) * 70;

renderDemo( mx, my, time);

if( frame === 0)
   print( "kitchensink " + width + "x" + height + " stage " + stageW + "x" + stageH +
          " scale " + scale.toFixed( 3));
