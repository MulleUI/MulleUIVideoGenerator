//
// Runs once with --no-sandbox. Everything printed here is compared against
// frame.stdout, so the test pins that the normal Objective-C bridge is
// available again when the default sandbox is explicitly turned off.
//

var app = $('app');

var value = [app valueForKey: "frame"];
print( "valueForKey " + value);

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
   var object = objc( "NSObject", "new");
   print( "objc " + (object !== undefined));
}
catch( e)
{
   print( "objc denied");
}

var ctx = $('ctx');

ctx.fillStyle = "#102030";
ctx.fillRect( 0, 0, ctx.canvas.width, ctx.canvas.height);
