//
// Canvas property getters and state stack. Every printed value is either a
// property read back or a hit test that depends on the restored width.
//

var app   = $('app');
var ctx   = $('ctx');
var frame = [app frame];

function style( value)
{
   return( (typeof value === "string") ? value : "paint");
}

if( frame == 0)
{
   print( "defaults " + style( ctx.fillStyle) + "|" + style( ctx.strokeStyle) + "|" +
          ctx.globalAlpha + "|" + ctx.globalCompositeOperation + "|" +
          ctx.lineWidth + "|" + ctx.lineCap + "|" + ctx.lineJoin + "|" +
          ctx.miterLimit + "|" + ctx.font + "|" + ctx.textAlign + "|" +
          ctx.textBaseline + "|" + ctx.letterSpacing);

   ctx.fillStyle                = "#112233";
   ctx.strokeStyle              = "#445566";
   ctx.globalAlpha              = 0.5;
   ctx.globalCompositeOperation = "xor";
   ctx.lineWidth                = 7;
   ctx.lineCap                  = "round";
   ctx.lineJoin                 = "bevel";
   ctx.miterLimit               = 3;
   ctx.font                     = "14px sans";
   ctx.textAlign                = "right";
   ctx.textBaseline             = "top";
   ctx.letterSpacing            = 2;

   print( "set " + style( ctx.fillStyle) + "|" + style( ctx.strokeStyle) + "|" +
          ctx.globalAlpha + "|" + ctx.globalCompositeOperation + "|" +
          ctx.lineWidth + "|" + ctx.lineCap + "|" + ctx.lineJoin + "|" +
          ctx.miterLimit + "|" + ctx.font + "|" + ctx.textAlign + "|" +
          ctx.textBaseline + "|" + ctx.letterSpacing);

   var gradient = ctx.createLinearGradient( 0, 0, 10, 10);
   gradient.addColorStop( 0, "#ffffff");
   gradient.addColorStop( 1, "#000000");
   ctx.fillStyle = gradient;
   print( "paint identity " + (ctx.fillStyle === gradient));

   ctx.save();
   {
      ctx.fillStyle                = "#ff0000";
      ctx.strokeStyle              = "#00ff00";
      ctx.globalAlpha              = 0.25;
      ctx.globalCompositeOperation = "copy";
      ctx.lineWidth                = 19;
      ctx.lineCap                  = "square";
      ctx.lineJoin                 = "round";
      ctx.miterLimit               = 8;
      ctx.font                     = "23px sans";
      ctx.textAlign                = "center";
      ctx.textBaseline             = "middle";
      ctx.letterSpacing            = 5;
   }

   print( "changed " + style( ctx.fillStyle) + "|" + style( ctx.strokeStyle) + "|" +
          ctx.globalAlpha + "|" + ctx.globalCompositeOperation + "|" +
          ctx.lineWidth + "|" + ctx.lineCap + "|" + ctx.lineJoin + "|" +
          ctx.miterLimit + "|" + ctx.font + "|" + ctx.textAlign + "|" +
          ctx.textBaseline + "|" + ctx.letterSpacing);

   ctx.restore();

   print( "restored " + style( ctx.fillStyle) + "|" + style( ctx.strokeStyle) + "|" +
          ctx.globalAlpha + "|" + ctx.globalCompositeOperation + "|" +
          ctx.lineWidth + "|" + ctx.lineCap + "|" + ctx.lineJoin + "|" +
          ctx.miterLimit + "|" + ctx.font + "|" + ctx.textAlign + "|" +
          ctx.textBaseline + "|" + ctx.letterSpacing);
   print( "paint identity restored " + (ctx.fillStyle === gradient));

   ctx.lineWidth = 20;
   ctx.beginPath();
   ctx.moveTo( 20, 20);
   ctx.lineTo( 80, 20);
   ctx.save();
   ctx.lineWidth = 1;
   ctx.restore();

   print( "restore stroke width " + ctx.lineWidth +
          " near " + (ctx.isPointInStroke( 50, 29) ? "in" : "out") +
          " far " + (ctx.isPointInStroke( 50, 35) ? "in" : "out"));

   ctx.lineWidth = 3;
   ctx.save();
   ctx.lineWidth = 9;
   ctx.reset();
   ctx.restore();

   print( "reset defaults " + style( ctx.fillStyle) + "|" + style( ctx.strokeStyle) + "|" +
          ctx.globalAlpha + "|" + ctx.globalCompositeOperation + "|" +
          ctx.lineWidth + "|" + ctx.lineCap + "|" + ctx.lineJoin + "|" +
          ctx.miterLimit + "|" + ctx.font + "|" + ctx.textAlign + "|" +
          ctx.textBaseline + "|" + ctx.letterSpacing);

   ctx.beginPath();
   ctx.moveTo( 20, 20);
   ctx.lineTo( 80, 20);
   print( "reset stroke width " + ctx.lineWidth +
          " near " + (ctx.isPointInStroke( 50, 29) ? "in" : "out") +
          " far " + (ctx.isPointInStroke( 50, 35) ? "in" : "out"));
}
else
   print( "frame " + frame);
