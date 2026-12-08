var ctx    = $('ctx');
var width  = 32;
var height = 24;

var layer     = ctx.createLayer( width, height);
var temp      = ctx.createLayer( width, height);
var output    = ctx.createLayer( width, height);
var uniforms  = {};

ctx.setTarget( layer);
   ctx.fillStyle = "#ff0000";
   ctx.fillRect( 0, 0, width / 2, height);
   ctx.fillStyle = "#0000ff";
   ctx.fillRect( width / 2, 0, width / 2, height);
ctx.setTarget( null);

uniforms.blur         = 4.0;
uniforms.gradientBlur = 8.0;
uniforms.start        = [ 0.0, height * 0.5 ];
uniforms.end          = [ width, height * 0.5 ];
uniforms.texSize      = [ width, height ];
uniforms.delta        = [ 1.0, 0.0 ];

var horizontal = ctx.applyShader( layer,
                                  tiltShiftSource,
                                  uniforms,
                                  { target: temp });

uniforms.delta = [ 0.0, 1.0 ];

var filtered = ctx.applyShader( horizontal,
                                tiltShiftSource,
                                uniforms,
                                { target: output });

ctx.fillStyle = "#000000";
ctx.fillRect( 0, 0, width, height);
ctx.composite( filtered, 0, 0, width, height);

var center = ctx.getImageData( 15, 12, 1, 1).data;
var top    = ctx.getImageData( 15, 21, 1, 1).data;

print( "center " + center[0] + "," + center[1] + "," + center[2] + "," + center[3]);
print( "top " + top[0] + "," + top[1] + "," + top[2] + "," + top[3]);
