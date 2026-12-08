//
// Runs once. The layer API is the target here: draw into an offscreen
// CGFramebuffer, restore the main canvas, run a fragment shader over the
// layer, and composite the filtered result back.
//
// The shader uses the Pixi filter ABI on purpose (uTexture, vTextureCoord),
// so this also pins the compatibility adapter. The colours are exact,
// opaque and deterministic, so the printed pixel is the whole assertion.
//

var ctx = $('ctx');

var fragmentSource =
   "precision mediump float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "void main()\n" +
   "{\n" +
   "   vec4 color = texture2D( uTexture, vTextureCoord);\n" +
   "   gl_FragColor = vec4( 1.0 - color.rgb, color.a);\n" +
   "}\n";

var layer = ctx.createLayer( 16, 12);

ctx.setTarget( layer);
   ctx.fillStyle = "#ff0000";
   ctx.fillRect( 0, 0, layer.width, layer.height);
ctx.setTarget( null);

var filtered = ctx.applyShader( layer, fragmentSource, {});
ctx.composite( filtered, 0, 0, ctx.canvas.width, ctx.canvas.height);

var p = ctx.getImageData( 8, 8, 1, 1).data;

print( "layer " + layer.width + "x" + layer.height);
print( "filtered " + p[0] + "," + p[1] + "," + p[2] + "," + p[3]);
