var ctx    = $('ctx');
var width  = 32;
var height = 24;

var layer = ctx.createLayer( width, height);

ctx.setTarget( layer);
   ctx.fillStyle = "#000000";
   ctx.fillRect( 0, 0, width, height);
   ctx.fillStyle = "#ffffff";
   ctx.fillRect( 8, 8, 16, 8);
ctx.setTarget( null);

var filtered = ctx.applyShader( layer, convolutionSource, {
   texelSize: [ 1.0 / width, 1.0 / height ],
   uKernel0:  [ -1.0, -1.0, -1.0 ],
   uKernel1:  [ -1.0, 8.0, -1.0 ],
   uKernel2:  [ -1.0, -1.0, -1.0 ]
});

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);
ctx.composite( filtered, 0, 0, width, height);

var inside = ctx.getImageData( 16, 12, 1, 1).data;
var edge   = ctx.getImageData( 8, 12, 1, 1).data;

print( "inside " + inside[0] + "," + inside[1] + "," + inside[2] + "," + inside[3]);
print( "edge " + edge[0] + "," + edge[1] + "," + edge[2] + "," + edge[3]);
