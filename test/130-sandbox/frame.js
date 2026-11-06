//
// Runs once in the default sandbox. Everything printed here is compared against
// frame.stdout, so the test pins both the allowed app selectors and the
// refusals that keep the rest of Objective-C out of the script.
//

var app    = $('app');
var ctx    = $('ctx');
var canvas = ctx.canvas;

var allowed = 0;

try
{
   print( "frame " + [app frame]);
   allowed++;
}
catch( e)
{
   print( "frame denied");
}

try
{
   [app emit];
   allowed++;
}
catch( e)
{
   print( "emit denied");
}

try
{
   [app valueForKey: "frame"];
   print( "valueForKey allowed");
}
catch( e)
{
   print( "valueForKey denied");
}

try
{
   [NSObject new];
   print( "class allowed");
}
catch( e)
{
   print( "class denied");
}

try
{
   objc( "NSObject", "new");
   print( "objc allowed");
}
catch( e)
{
   print( "objc denied");
}

var outside = loadImage( "../10-first/frame.js");
print( "outside " + (outside === undefined));

ctx.fillStyle = "#102030";
ctx.fillRect( 0, 0, canvas.width, canvas.height);

print( "allowed " + allowed);
