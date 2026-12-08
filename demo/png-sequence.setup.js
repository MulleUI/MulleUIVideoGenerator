//
// The sequence that demo/png-sequence.js plays.
//
// %d is replaced by the image number, which is the frame number modulo
// sequenceCount. Wrapping at the count is what makes the sequence repeat, and
// a GIF of it loop.
//
// Paths are relative to the working directory, because the default sandbox
// only lets loadImage read files below it.
//

var sequencePattern = "pngs/png-%d.png";
var sequenceCount   = 8;
