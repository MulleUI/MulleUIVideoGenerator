//
// Runs once before the first frame and again when this file changes. The
// layer is reused across frames, which is the intended lifetime: creating it
// per frame would allocate a framebuffer and a texture every time.
//

var ctx    = $('ctx');
var canvas = ctx.canvas;
var scene;

if( ! scene)
   scene = ctx.createLayer( canvas.width / 2, canvas.height / 2);
