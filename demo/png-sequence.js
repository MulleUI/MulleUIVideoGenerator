//
// Plays a numbered PNG sequence, one image per frame, so a run turns a folder
// of stills into a movie or an animated GIF.
//
// The frame number picks the image. `loadImage` decodes a path once and keeps
// it, so a looping sequence costs one decode per image and not one per frame.
//
// The canvas should be the size of the images, because a movie or GIF is
// opened with the size of the first frame it is given. Images of a different
// size are scaled to it.
//
// Run it with:
//
//    mkdir -p pngs
//    for i in 0 1 2 3 4 5 6 7; do
//       mulle-sde run -- --frames 1 --start-frame $((i * 20)) \
//                        --width 240 --height 180 \
//                        --snapshot pngs/png-$i.png demo/plasma.js
//    done
//    mulle-sde run -- --frames 8 --fps 8 --width 240 --height 180 \
//                     --setup demo/png-sequence.setup.js \
//                     --output png-sequence.gif demo/png-sequence.js
//
// The loop needs the images to be readable below the working directory, which
// is what the sandbox allows. --no-sandbox is only needed for a sequence that
// lives outside the checkout.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var frame  = [app frame];
var width  = canvas.width;
var height = canvas.height;

var index = frame % sequenceCount;
var path  = sequencePattern.replace( "%d", index);
var image = loadImage( path);

if( ! image)
{
   // loadImage already printed why, this makes the frame visibly wrong
   ctx.fillStyle = "#402020";
   ctx.fillRect( 0, 0, width, height);
   ctx.fillStyle = "white";
   ctx.font = "12px sans";
   ctx.fillText( "missing " + path, 8, height / 2);
}
else
   ctx.drawImage( image, 0, 0);

print( "frame " + frame + ": " + path);
