//
// Runs once before the first frame and again whenever this file changes.
//
// The same interpreter is used for the frame script, so everything defined
// here stays available there.
//

var palette = [
   "#e63946",
   "#f1faee",
   "#a8dadc",
   "#457b9d",
   "#1d3557"
];

var radius = 60;

// Uncomment to take over frame emission completely. The frame script then has
// to send [control emit] on every frame it wants to keep.
//
// var control = $('control');
// [control setAutomaticEmission: false];
