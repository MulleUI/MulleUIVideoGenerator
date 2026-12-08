//
// Runs once. This is a real PixiJS filter, not a hand-written test shader:
// the fragment source is the ASCII filter from the PixiJS filters collection,
// with the same uniforms the C demo sets.
//
// A flat white layer makes the result independent of the source image and of
// the screen orientation: every 8x8 character cell has the same glyph, so the
// number of lit pixels is stable. uColor is a vec3 on purpose, which pins the
// vec3 uniform path in addition to the filter ABI.
//

var ctx    = $('ctx');
var canvas = ctx.canvas;
var width  = canvas.width;
var height = canvas.height;

var asciiSource =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform float uSize;\n" +
   "uniform vec3 uColor;\n" +
   "uniform float uReplaceColor;\n" +
   "uniform vec4 uInputSize;\n" +
   "vec2 mapCoord(vec2 coord)\n" +
   "{\n" +
   "   coord *= uInputSize.xy;\n" +
   "   coord += uInputSize.zw;\n" +
   "   return coord;\n" +
   "}\n" +
   "vec2 unmapCoord(vec2 coord)\n" +
   "{\n" +
   "   coord -= uInputSize.zw;\n" +
   "   coord /= uInputSize.xy;\n" +
   "   return coord;\n" +
   "}\n" +
   "vec2 pixelate(vec2 coord, vec2 size)\n" +
   "{\n" +
   "   return floor(coord / size) * size;\n" +
   "}\n" +
   "vec2 getMod(vec2 coord, vec2 size)\n" +
   "{\n" +
   "   return mod(coord, size) / size;\n" +
   "}\n" +
   "float character(float n, vec2 p)\n" +
   "{\n" +
   "   p = floor(p * vec2(4.0, 4.0) + 2.5);\n" +
   "   if (clamp(p.x, 0.0, 4.0) == p.x)\n" +
   "   {\n" +
   "      if (clamp(p.y, 0.0, 4.0) == p.y)\n" +
   "      {\n" +
   "         if (int(mod(n / exp2(p.x + 5.0 * p.y), 2.0)) == 1) return 1.0;\n" +
   "      }\n" +
   "   }\n" +
   "   return 0.0;\n" +
   "}\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec2 coord = mapCoord(vTextureCoord);\n" +
   "   vec2 pixCoord = pixelate(coord, vec2(uSize));\n" +
   "   pixCoord = unmapCoord(pixCoord);\n" +
   "   vec4 color = texture2D(uTexture, pixCoord);\n" +
   "   float gray = 0.3 * color.r + 0.59 * color.g + 0.11 * color.b;\n" +
   "   float n = 65536.0;\n" +
   "   if (gray > 0.2) n = 65600.0;\n" +
   "   if (gray > 0.3) n = 332772.0;\n" +
   "   if (gray > 0.4) n = 15255086.0;\n" +
   "   if (gray > 0.5) n = 23385164.0;\n" +
   "   if (gray > 0.6) n = 15252014.0;\n" +
   "   if (gray > 0.7) n = 13199452.0;\n" +
   "   if (gray > 0.8) n = 11512810.0;\n" +
   "   vec2 modd = getMod(coord, vec2(uSize));\n" +
   "   vec4 finalColor = (uReplaceColor > 0.5 ? vec4(uColor, 1.0) : color) * character(n, vec2(-1.0) + modd * 2.0);\n" +
   "   gl_FragColor = finalColor;\n" +
   "}\n";

var layer = ctx.createLayer( width, height);

ctx.setTarget( layer);
   ctx.fillStyle = "#ffffff";
   ctx.fillRect( 0, 0, width, height);
ctx.setTarget( null);

var filtered = ctx.applyShader( layer, asciiSource, {
   uSize: 8,
   uColor: [ 1, 0, 0 ],
   uReplaceColor: 1
});

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);
ctx.composite( filtered, 0, 0, width, height);

var pixels = ctx.getImageData( 0, 0, width, height).data;
var lit    = 0;
var i;

for( i = 0; i < pixels.length; i += 4)
{
   if( pixels[ i] > 128 && pixels[ i + 1] < 64 && pixels[ i + 2] < 64)
      lit++;
}

print( "ascii lit " + lit);
