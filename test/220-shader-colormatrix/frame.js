var ctx    = $('ctx');
var width  = 32;
var height = 24;

var layer = ctx.createLayer( width, height);

ctx.setTarget( layer);
   ctx.fillStyle = "#808080";
   ctx.fillRect( 0, 0, width, height);
ctx.setTarget( null);

var filtered = ctx.applyShader( layer, colorMatrixSource, {
   uRow0:  [ 0.393, 0.769, 0.189, 0.0 ],
   uRow1:  [ 0.349, 0.686, 0.168, 0.0 ],
   uRow2:  [ 0.272, 0.534, 0.131, 0.0 ],
   uRow3:  [ 0.0, 0.0, 0.0, 1.0 ],
   uOffset: [ 0.0, 0.0, 0.0, 0.0 ],
   uAlpha: 1.0
});

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);
ctx.composite( filtered, 0, 0, width, height);

var pixel = ctx.getImageData( 16, 12, 1, 1).data;

print( "sepia " + pixel[0] + "," + pixel[1] + "," + pixel[2] + "," + pixel[3]);
