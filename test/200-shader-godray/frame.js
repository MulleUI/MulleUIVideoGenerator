var ctx    = $('ctx');
var width  = 32;
var height = 24;

var layer = ctx.createLayer( width, height);

ctx.setTarget( layer);
   ctx.fillStyle = "#202020";
   ctx.fillRect( 0, 0, width, height);
ctx.setTarget( null);

var filtered = ctx.applyShader( layer, godraySource, godrayUniforms( width, height, 5.0));

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);
ctx.composite( filtered, 0, 0, width, height);

var top    = ctx.getImageData( 16, 2, 1, 1).data;
var bottom = ctx.getImageData( 16, 21, 1, 1).data;

print( "top " + top[0] + "," + top[1] + "," + top[2] + "," + top[3]);
print( "bottom " + bottom[0] + "," + bottom[1] + "," + bottom[2] + "," + bottom[3]);
