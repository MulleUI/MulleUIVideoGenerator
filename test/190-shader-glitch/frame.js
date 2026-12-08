var ctx    = $('ctx');
var canvas = ctx.canvas;
var width  = canvas.width;
var height = canvas.height;

var glitchSource =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform sampler2D uDisplacementMap;\n" +
   "uniform float uSeed;\n" +
   "uniform vec2 uDimensions;\n" +
   "uniform float uAspect;\n" +
   "uniform float uFillMode;\n" +
   "uniform float uOffset;\n" +
   "uniform float uDirection;\n" +
   "uniform vec2 uRed;\n" +
   "uniform vec2 uGreen;\n" +
   "uniform vec2 uBlue;\n" +
   "uniform vec4 uInputSize;\n" +
   "uniform vec4 uInputClamp;\n" +
   "const int TRANSPARENT = 0;\n" +
   "const int ORIGINAL = 1;\n" +
   "const int LOOP = 2;\n" +
   "const int CLAMP = 3;\n" +
   "const int MIRROR = 4;\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 finalColor;\n" +
   "   vec2 coord = (vTextureCoord * uInputSize.xy) / uDimensions;\n" +
   "   float sinDir = sin(uDirection);\n" +
   "   float cosDir = cos(uDirection);\n" +
   "   float cx = coord.x - 0.5;\n" +
   "   float cy = (coord.y - 0.5) * uAspect;\n" +
   "   float ny = (-sinDir * cx + cosDir * cy) / uAspect + 0.5;\n" +
   "   ny = ny > 1.0 ? 2.0 - ny : (ny < 0.0 ? -ny : ny);\n" +
   "   vec4 dc = texture2D(uDisplacementMap, vec2(0.5, ny));\n" +
   "   float displacement = (dc.r - dc.g) * (uOffset / uInputSize.x);\n" +
   "   coord = vTextureCoord + vec2(cosDir * displacement, sinDir * displacement * uAspect);\n" +
   "   int fillMode = int(uFillMode);\n" +
   "   float keep = 1.0;\n" +
   "   if (fillMode == CLAMP)\n" +
   "   {\n" +
   "      coord = clamp(coord, uInputClamp.xy, uInputClamp.zw);\n" +
   "   }\n" +
   "   else\n" +
   "   {\n" +
   "      if (coord.x > uInputClamp.z)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.x -= uInputClamp.z;\n" +
   "         else if (fillMode == MIRROR) coord.x = uInputClamp.z * 2.0 - coord.x;\n" +
   "      }\n" +
   "      else if (coord.x < uInputClamp.x)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.x += uInputClamp.z;\n" +
   "         else if (fillMode == MIRROR) coord.x *= -uInputClamp.z;\n" +
   "      }\n" +
   "      if (coord.y > uInputClamp.w)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.y -= uInputClamp.w;\n" +
   "         else if (fillMode == MIRROR) coord.y = uInputClamp.w * 2.0 - coord.y;\n" +
   "      }\n" +
   "      else if (coord.y < uInputClamp.y)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.y += uInputClamp.w;\n" +
   "         else if (fillMode == MIRROR) coord.y *= -uInputClamp.w;\n" +
   "      }\n" +
   "   }\n" +
   "   finalColor.r = texture2D(uTexture, coord + uRed * (1.0 - uSeed * 0.4) / uInputSize.xy).r;\n" +
   "   finalColor.g = texture2D(uTexture, coord + uGreen * (1.0 - uSeed * 0.3) / uInputSize.xy).g;\n" +
   "   finalColor.b = texture2D(uTexture, coord + uBlue * (1.0 - uSeed * 0.2) / uInputSize.xy).b;\n" +
   "   finalColor.a = texture2D(uTexture, coord).a;\n" +
   "   gl_FragColor = finalColor * keep;\n" +
   "}\n";

var samplerSource =
   "#version 100\n" +
   "precision mediump float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uMap;\n" +
   "void main(void)\n" +
   "{\n" +
   "   gl_FragColor = texture2D(uMap, vTextureCoord);\n" +
   "}\n";

var source = ctx.createLayer( width, height);
var map    = ctx.createLayer( 4, 4);
var output = ctx.createLayer( width, height);
var data   = [];
var i;

for( i = 0; i < 4 * 4; i++)
   data.push( 255, 0, 0, 255);

ctx.setTarget( source);
   ctx.fillStyle = "#ff0000";
   ctx.fillRect( 0, 0, width / 2, height);
   ctx.fillStyle = "#0000ff";
   ctx.fillRect( width / 2, 0, width / 2, height);
ctx.setTarget( null);

ctx.setTarget( map);
   ctx.putImageData( { width: 4, height: 4, data: data }, 0, 0);
ctx.setTarget( null);

var sampler = ctx.applyShader( source, samplerSource, {
   uMap: { image: map, filter: "nearest", wrap: "clamp" }
});

ctx.composite( sampler, 0, 0, width, height);
var q = ctx.getImageData( 0, 0, 1, 1).data;
print( "sampler " + q[0] + "," + q[1] + "," + q[2] + "," + q[3]);

var filtered = ctx.applyShader( source, glitchSource, {
   uDisplacementMap: { image: map, filter: "nearest", wrap: "clamp" },
   uSeed: 0,
   uAspect: height / width,
   uFillMode: 0,
   uOffset: 8,
   uDirection: 0,
   uRed: [ 0, 0 ],
   uGreen: [ 0, 0 ],
   uBlue: [ 0, 0 ]
}, { target: output });

ctx.composite( filtered, 0, 0, width, height);

var a = ctx.getImageData( 4, 12, 1, 1).data;
var b = ctx.getImageData( 12, 12, 1, 1).data;

print( "unshifted " + a[0] + "," + a[1] + "," + a[2] + "," + a[3]);
print( "shifted " + b[0] + "," + b[1] + "," + b[2] + "," + b[3]);
