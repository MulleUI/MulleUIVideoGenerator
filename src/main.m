//
//  main.m
//  MulleUIVideoGenerator
//
//  Copyright (c) 2026 Nat! - Mulle kybernetiK.
//  All rights reserved.
//
//
//  Redistribution and use in source and binary forms, with or without
//  modification, are permitted provided that the following conditions are met:
//
//  Redistributions of source code must retain the above copyright notice, this
//  list of conditions and the following disclaimer.
//
//  Redistributions in binary form must reproduce the above copyright notice,
//  this list of conditions and the following disclaimer in the documentation
//  and/or other materials provided with the distribution.
//
//  Neither the name of Mulle kybernetiK nor the names of its contributors
//  may be used to endorse or promote products derived from this software
//  without specific prior written permission.
//
//  THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
//  AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
//  IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
//  ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
//  LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
//  CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
//  SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
//  INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
//  CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
//  ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
//  POSSIBILITY OF SUCH DAMAGE.
//
#import "import.h"

#import "UIVideoGeneratorControl.h"
#import "UIVideoGeneratorLayer.h"

#include <assert.h>
#include <errno.h>
#include <math.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>


//
// The Cairo build and the aex-gl build share everything below the context
// creation. aex-gl is a software GLES2 implementation, so its header is the
// only extra thing this file needs; when it is not a dependency, the Cairo
// bitmap context is used instead.
//
#if __has_include( <mulle-aex-gl/gl_es2_impl.h>)
# include <mulle-aex-gl/gl_es2_impl.h>
# import <MulleCGNanovg/CGContext+nanovg.h>

//
// nanovg.h defines NVGcolor, which MulleCG's CGColor.h already defines as
// the compatible struct, so only the frame calls this file needs are
// declared here.
//
extern void   nvgBeginFrame( struct NVGcontext *vg, float width, float height, float pixelRatio);
extern void   nvgEndFrame( struct NVGcontext *vg);
# define MULLE_UIVIDEO_GENERATOR_HAVE_AEX_GL  1
#endif


//
// An executable has no umbrella header that could carry a version and
// CMakeLists.txt is generated, so this is the one place it lives. Keep it in
// step with `project( MulleUIVideoGenerator VERSION ...)`.
//
#ifndef MULLE_UIVIDEO_GENERATOR_VERSION
# define MULLE_UIVIDEO_GENERATOR_VERSION  "0.0.1"
#endif


//
// A run is usually driven by another script, which can act on these instead of
// parsing stderr. Usage errors are the caller's mistake, IO the machine's, and
// a script error is the script's.
//
enum
{
   MulleUIVideoGeneratorExitOK     = 0,
   MulleUIVideoGeneratorExitUsage  = 1,
   MulleUIVideoGeneratorExitScript = 2,
   MulleUIVideoGeneratorExitIO     = 3
};


//
// Ctrl-C and `kill` stop a run the way `[app quit]` does: the loop ends,
// the movie is finalized and the summary is printed. A handler may only set a
// flag, so this is all it does; the rest happens in the loop.
//
static volatile sig_atomic_t   stopSignal;


#if defined( MULLE_UIVIDEO_GENERATOR_HAVE_AEX_GL)

//
// aex-gl has no window and no OS surface. It owns one process wide software
// GLES2 framebuffer, initialized with the canvas size. A CGContext only wants
// the backend from its "OS context", so this shim starts that framebuffer and
// then answers as the surface NanoVG's GLES2 backend attaches to. It is the
// same job AexOSWindow does in MulleUIOS, without the window.
//
@interface UIVideoGeneratorAexSurface : NSObject <UIOSGraphicsContext>
{
   CGPixelSize   _pixelSize;
}

- (instancetype) initWithPixelSize:(CGPixelSize) pixelSize;
- (BOOL) activate;

@end


@implementation UIVideoGeneratorAexSurface

- (instancetype) initWithPixelSize:(CGPixelSize) pixelSize
{
   _pixelSize = pixelSize;
   return( self);
}


- (UIGraphicsBackend) backend
{
   return( UIGraphicsBackendGLES2);
}


//
// The CGContext asks its OS context which thread owns the backend. There is
// no window here, and the render loop is single threaded, so it is always
// the current thread.
//
- (NSThread *) activeThread
{
   return( [NSThread currentThread]);
}


- (BOOL) activate
{
   return( aex_gl_es2_context_init( 32, 16, 32,
                                   (int) _pixelSize.width,
                                   (int) _pixelSize.height) == 0);
}

@end

#endif


static void   rememberStopSignal( int signal)
{
   stopSignal = (sig_atomic_t) signal;
}


//
// No SA_RESTART, so a pending sleep returns instead of being resumed and the
// loop can react at once rather than after the current frame interval.
//
static void   installStopSignalHandlers( void)
{
   struct sigaction   action;

   memset( &action, 0, sizeof( action));
   action.sa_handler = rememberStopSignal;
   sigemptyset( &action.sa_mask);
   action.sa_flags = 0;

   sigaction( SIGINT, &action, NULL);
   sigaction( SIGTERM, &action, NULL);
}


static double   monotonicSeconds( void)
{
   struct timespec   ts;

   clock_gettime( CLOCK_MONOTONIC, &ts);
   return( (double) ts.tv_sec + (double) ts.tv_nsec * 0.000000001);
}


//
// Sleep until a point on the monotonic clock, not for a duration: the frame
// interval is always measured from the start of the run, so an occasional
// slow frame does not accumulate into a drift. A deadline in the past is not
// slept at all, which is how a frame that took too long catches up.
//
static void   sleepUntilWallClockTime( double deadline)
{
   double            delay;
   struct timespec   ts;

   delay = deadline - monotonicSeconds();
   if( delay <= 0.0)
      return;

   ts.tv_sec  = (time_t) delay;
   ts.tv_nsec = (long) ((delay - (double) ts.tv_sec) * 1000000000.0);

   //
   // a signal ends the wait instead of being slept through, so the loop sees
   // it immediately. Returning early does not shift the pacing, because the
   // deadline is recomputed from the start time on the next frame.
   //
   nanosleep( &ts, NULL);
}


//
// Size of a file the run wrote, for the summary line. A file that is not there
// is 0 bytes and not an error: nothing was written.
//
static unsigned long long   fileSizeUTF8String( char *s)
{
   struct stat   info;

   if( ! s || stat( s, &info) != 0)
      return( 0);
   return( (unsigned long long) info.st_size);
}


static void   usage( char *argv0)
{
   fprintf( stderr,
      "usage: %s [options] <frame-script.js>\n"
      "\n"
      "Draws a MulleJS script onto a bitmap canvas, one script run per frame.\n"
      "It renders on the CPU, without a window. A run writes an AVI movie or\n"
      "animated GIF (--output), one PNG (--snapshot) or an MJPEG stream\n"
      "(--serve) and displays nothing.\n"
      "\n"
      "options:\n"
      "   --frame <file>    frame script (same as the positional argument)\n"
      "   --setup <file>    script run once before the first frame and\n"
      "                     re-run whenever the file changes\n"
      "   --width <px>      canvas width in whole pixels (default 800)\n"
      "   --height <px>     canvas height in whole pixels (default 600)\n"
      "   --fps <hz>        frame rate, and the rate at which frames are\n"
      "                     actually drawn (default 30)\n"
      "   --output-fps <hz> write only hz frames per second to --output;\n"
      "                     lower than --fps samples the drawn frames\n"
      "                     (default: the --fps rate)\n"
      "   --unpaced         draw as fast as the machine allows instead of in\n"
      "                     real time, the output keeps its own rate\n"
      "   --no-clear        keep the previous frame and draw over it, for\n"
      "                     screensaver style trails\n"
      "   --frames <n>      stop after n emitted frames (0 = no limit)\n"
      "   --render-frames <n>\n"
      "                     stop after n drawn frames, even when the script\n"
      "                     holds them all (0 = no limit)\n"
      "   --start-frame <n> start at frame n, so frame and time begin there\n"
      "                     and earlier frames are neither drawn nor written\n"
      "   --seed <n>        seed Math.random, so a run that uses it can be\n"
      "                     repeated exactly\n"
      "   --strict          stop with a non-zero exit on the first script\n"
      "                     error\n"
      "   --no-sandbox      turn off the default restricted API; allow\n"
      "                     class sends, objc_* and loadImage/loadFont\n"
      "                     paths outside the working directory\n"
      "   --output <file>   write the emitted frames to an AVI movie (MJPEG),\n"
      "                     or to an animated GIF when <file> ends in .gif\n"
      "   --snapshot <file> write the last drawn frame to a PNG instead of a\n"
      "                     movie, and draw one frame (--frames n draws n)\n"
      "   --serve           serve the emitted frames as an MJPEG stream on\n"
      "                     http://127.0.0.1:8088/ for a browser to watch\n"
      "   --serve-port <n>  the port --serve listens on (default 8088)\n"
      "   --headless        accepted and ignored, the generator always renders\n"
      "                     on the CPU\n"
      "   --version         print the version and exit\n"
      "   --help            this text\n"
      "\n"
      "Frames are drawn in real time: a run of n frames takes about n/fps\n"
      "seconds, so the scripts can be edited while the run is going. Use\n"
      "--unpaced for a batch run, where nothing is watching.\n"
      "\n"
      "--fps is both the drawing rate and the default output rate.\n"
      "--output-fps samples fewer frames for the file: --fps 30 with\n"
      "--output-fps 2 draws every frame at 30 Hz but writes one frame every\n"
      "half second, and the file plays at 2 fps. It can not be higher than\n"
      "--fps and needs --output.\n"
      "\n"
      "--frames counts the frames in the output file. With --snapshot it counts the\n"
      "frames that are drawn instead, because the image is whatever the canvas\n"
      "holds when the loop stops.\n"
      "\n"
      "A frame script fetches the app, the drawing context and its canvas:\n"
      "   var app = $('app');\n"
      "   var ctx = $('ctx');\n"
      "   var canvas = ctx.canvas;\n"
      "[app frame], [app time] and [app fps] carry the run counters.\n"
      "\n"
      "A run ends with one line on stderr, written to be grepped:\n"
      "\n"
      "   frames=300 emitted=300 errors=0 bytes=36864000\n"
      "\n"
      "That is frames drawn, frames in the file, script errors and the size\n"
      "of the written file (0 when nothing was written).\n"
      "\n"
      "An option that takes a value accepts \"--width 800\" and \"--width=800\".\n"
      "\n"
      "Ctrl-C and SIGTERM stop a run like [app quit]: the output is\n"
      "finalized and the summary is written.\n"
      "\n"
      "exit codes:\n"
      "   0  the run did what was asked\n"
      "   1  a usage error, nothing was rendered\n"
      "   2  a script error stopped the run (--strict)\n"
      "   3  the movie, GIF, image or stream could not be opened,\n"
      "      written or finalized, or --output produced no frame at all\n"
      "\n"
      "An IO failure exits 3 even when --strict also tripped: the file is the\n"
      "failure a caller can act on.\n",
      argv0);
}


static BOOL   parseDouble( char *s, double *value)
{
   char     *end;
   double   d;

   d = strtod( s, &end);
   if( end == s || *end != 0)
      return( NO);

   *value = d;
   return( YES);
}


static BOOL   parseUnsignedLong( char *s, unsigned long *value)
{
   char           *end;
   unsigned long   ul;

   ul = strtoul( s, &end, 10);
   if( end == s || *end != 0)
      return( NO);

   *value = ul;
   return( YES);
}


//
// A canvas is described in points, but it is rendered into a pixel buffer and
// a buffer only holds whole pixels. Rounding here, once, keeps the `width` the
// script sees, the context size and the movie size the same number; without it
// "--width 800.5" produced an 800 pixel movie and an 800.5 point canvas, with
// the right edge clipped.
//
static BOOL   parseDimension( char *s, double *value)
{
   double   d;

   if( ! parseDouble( s, &d))
      return( NO);

   d = round( d);
   if( d < 1.0)
      return( NO);

   *value = d;
   return( YES);
}


static BOOL   parseFrameRate( char *s, double *value)
{
   double   d;

   if( ! parseDouble( s, &d) || d <= 0.0)
      return( NO);

   *value = d;
   return( YES);
}


//
// A flag takes no value, so "--unpaced=yes" is a mistake and not a no-op.
// Checked in one place, so every flag behaves the same way.
//
static BOOL   flagGivenArgument( char *option, char *argument)
{
   if( ! argument)
      return( NO);

   fprintf( stderr,
            "MulleUIVideoGenerator: \"%s\" does not take an argument\n",
            option);
   return( YES);
}


//
// Everything the command line can set. The handlers below write into it, so
// that an option is described once, in optionTable, and nowhere else.
//
struct arguments
{
   char           *frameScript;
   char           *setupScript;
   char           *outputFile;
   char           *snapshotFile;
   double         frameRateHz;
   double         outputFrameRateHz;
   double         height;
   double         width;
   unsigned long  frameLimit;
   unsigned long  renderLimit;
   unsigned long  startFrame;
   unsigned long  randomSeed;
   unsigned long  servePort;
   BOOL           randomSeedGiven;
   BOOL           paced;
   BOOL           strict;
   BOOL           clearsFramebuffer;
   BOOL           serve;
   BOOL           sandbox;
};


typedef BOOL   optionHandler_t( struct arguments *arguments,
                                char *argument);


struct option
{
   char              *name;
   BOOL              takesArgument;
   optionHandler_t   *handler;   // NULL accepts the option and does nothing
};


static BOOL   handleFrameScript( struct arguments *arguments, char *argument)
{
   arguments->frameScript = argument;
   return( YES);
}


static BOOL   handleSetupScript( struct arguments *arguments, char *argument)
{
   arguments->setupScript = argument;
   return( YES);
}


static BOOL   handleOutputFile( struct arguments *arguments, char *argument)
{
   arguments->outputFile = argument;
   return( YES);
}


static BOOL   handleSnapshotFile( struct arguments *arguments, char *argument)
{
   arguments->snapshotFile = argument;
   return( YES);
}


static BOOL   handleWidth( struct arguments *arguments, char *argument)
{
   if( ! parseDimension( argument, &arguments->width))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid width \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleHeight( struct arguments *arguments, char *argument)
{
   if( ! parseDimension( argument, &arguments->height))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid height \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleFrameRate( struct arguments *arguments, char *argument)
{
   if( ! parseFrameRate( argument, &arguments->frameRateHz))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid fps \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleOutputFrameRate( struct arguments *arguments, char *argument)
{
   if( ! parseFrameRate( argument, &arguments->outputFrameRateHz))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid output fps \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleFrameLimit( struct arguments *arguments, char *argument)
{
   if( ! parseUnsignedLong( argument, &arguments->frameLimit))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid frame count \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleRenderLimit( struct arguments *arguments, char *argument)
{
   if( ! parseUnsignedLong( argument, &arguments->renderLimit))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid frame count \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleStartFrame( struct arguments *arguments, char *argument)
{
   if( ! parseUnsignedLong( argument, &arguments->startFrame))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid start frame \"%s\"\n", argument);
      return( NO);
   }
   return( YES);
}


static BOOL   handleSeed( struct arguments *arguments, char *argument)
{
   if( ! parseUnsignedLong( argument, &arguments->randomSeed))
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid seed \"%s\"\n", argument);
      return( NO);
   }
   arguments->randomSeedGiven = YES;
   return( YES);
}


static BOOL   handleUnpaced( struct arguments *arguments, char *argument)
{
   arguments->paced = NO;
   return( YES);
}


static BOOL   handleNoClear( struct arguments *arguments, char *argument)
{
   arguments->clearsFramebuffer = NO;
   return( YES);
}


static BOOL   handleStrict( struct arguments *arguments, char *argument)
{
   arguments->strict = YES;
   return( YES);
}


static BOOL   handleNoSandbox( struct arguments *arguments, char *argument)
{
   arguments->sandbox = NO;
   return( YES);
}


static BOOL   handleServe( struct arguments *arguments, char *argument)
{
   arguments->serve = YES;
   return( YES);
}


//
// Port 0 would let the kernel pick one, but then the URL printed at the start
// of the run would be a lie, so only the usable range is accepted.
//
static BOOL   handleServePort( struct arguments *arguments, char *argument)
{
   unsigned long   port;

   if( ! parseUnsignedLong( argument, &port) || port < 1 || port > 65535)
   {
      fprintf( stderr, "MulleUIVideoGenerator: invalid port \"%s\"\n", argument);
      return( NO);
   }
   arguments->serve     = YES;
   arguments->servePort = port;
   return( YES);
}


//
// One list, so that "takes an argument" and the handler can not get out of
// step: forgetting an option in a second list used to turn "--option value"
// into a positional frame script.
//
static struct option   optionTable[] =
{
   { "--frame",         YES, handleFrameScript },
   { "--setup",         YES, handleSetupScript },
   { "--width",         YES, handleWidth },
   { "--height",        YES, handleHeight },
   { "--fps",           YES, handleFrameRate },
   { "--output-fps",    YES, handleOutputFrameRate },
   { "--unpaced",       NO,  handleUnpaced },
   { "--no-clear",      NO,  handleNoClear },
   { "--frames",        YES, handleFrameLimit },
   { "--render-frames", YES, handleRenderLimit },
   { "--start-frame",   YES, handleStartFrame },
   { "--seed",          YES, handleSeed },
   { "--strict",        NO,  handleStrict },
   { "--no-sandbox",    NO,  handleNoSandbox },
   { "--output",        YES, handleOutputFile },
   { "--snapshot",      YES, handleSnapshotFile },
   { "--serve",         NO,  handleServe },
   { "--serve-port",    YES, handleServePort },

   //
   // the generator is always headless. The option is kept, so that command
   // lines written for the windowed version still work.
   //
   { "--headless",      NO,  NULL },
};


static struct option   *findOption( char *name)
{
   NSUInteger   i;

   for( i = 0; i < sizeof( optionTable) / sizeof( optionTable[ 0]); i++)
      if( ! strcmp( optionTable[ i].name, name))
         return( &optionTable[ i]);
   return( NULL);
}


int   main( int argc, char *argv[])
{
#if defined( MULLE_UIVIDEO_GENERATOR_HAVE_AEX_GL)
   UIVideoGeneratorAexSurface   *surface;
#else
   CGCairoBitmapContext         *cairoContext;
#endif
   CGContext                    *context;
   char                     *argument;
   char                     *equals;
   char                     *option;
   BOOL                     outputOK;
   BOOL                     snapshotOK;
   BOOL                     strictFailure;
   CGRect                   canvas;
   double                   startTime;
   NSUInteger               i;
   struct arguments         arguments;
   struct option            *info;
   unsigned long            frameCount;
   UIVideoGeneratorLayer    *layer;

   arguments.frameScript       = NULL;
   arguments.setupScript       = NULL;
   arguments.outputFile        = NULL;
   arguments.snapshotFile      = NULL;
   arguments.frameRateHz       = 30.0;
   arguments.outputFrameRateHz = 0.0;
   arguments.height            = 600.0;
   arguments.width             = 800.0;
   arguments.frameLimit        = 0;
   arguments.renderLimit       = 0;
   arguments.startFrame        = 0;
   arguments.randomSeed        = 0;
   arguments.randomSeedGiven   = NO;
   arguments.servePort         = 8088;
   arguments.paced             = YES;
   arguments.strict            = NO;
   arguments.clearsFramebuffer = YES;
   arguments.serve             = NO;
   arguments.sandbox           = YES;
   strictFailure               = NO;

   for( i = 1; i < argc; i++)
   {
      option = argv[ i];

      //
      // "--width 800" and "--width=800" mean the same thing: the name is
      // terminated in place and the rest of the argument is the value, so a
      // command line can be built by concatenation without a special case for
      // the last argument.
      //
      argument = NULL;
      if( option[ 0] == '-')
      {
         equals = strchr( option, '=');
         if( equals)
         {
            *equals  = 0;
            argument = equals + 1;
         }
      }

      //
      // these two answer immediately instead of filling in a value, so they
      // are the only options outside the table
      //
      if( ! strcmp( option, "--help"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         usage( argv[ 0]);
         return( MulleUIVideoGeneratorExitOK);
      }

      if( ! strcmp( option, "--version"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         printf( "%s %s\n",
                 "MulleUIVideoGenerator",
                 MULLE_UIVIDEO_GENERATOR_VERSION);
         return( MulleUIVideoGeneratorExitOK);
      }

      info = findOption( option);
      if( ! info)
      {
         if( option[ 0] == '-')
         {
            fprintf( stderr, "MulleUIVideoGenerator: unknown option \"%s\"\n", option);
            usage( argv[ 0]);
            return( MulleUIVideoGeneratorExitUsage);
         }

         arguments.frameScript = option;
         continue;
      }

      //
      // an option that takes a value: either the "=" spelling above or the
      // next argv, which is why the index advances here and only here.
      //
      if( info->takesArgument)
      {
         if( ! argument)
         {
            if( ++i >= argc)
            {
               fprintf( stderr, "MulleUIVideoGenerator: %s needs an argument\n", option);
               return( MulleUIVideoGeneratorExitUsage);
            }
            argument = argv[ i];
         }
      }
      else
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
      }

      if( info->handler && ! info->handler( &arguments, argument))
         return( MulleUIVideoGeneratorExitUsage);
   }

   if( ! arguments.frameScript)
   {
      usage( argv[ 0]);
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // one destination, so that it is never ambiguous which one a run wrote
   //
   if( arguments.snapshotFile && arguments.outputFile)
   {
      fprintf( stderr, "MulleUIVideoGenerator: --snapshot and --output can not be combined\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // the stream is a destination too, so a run writes a movie, an image or a
   // live view and never two of them
   //
   if( arguments.serve && (arguments.snapshotFile || arguments.outputFile))
   {
      fprintf( stderr, "MulleUIVideoGenerator: --serve can not be combined with --output or --snapshot\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // a snapshot is a still image, so one frame is enough. A script that needs
   // a few frames to build up state (a trail, for example) passes --frames n
   // and the PNG holds the frame that was drawn last.
   //
   if( arguments.snapshotFile && ! arguments.frameLimit)
      arguments.frameLimit = 1;

   //
   // Sampling only selects frames that are already being drawn, so a rate
   // above --fps would ask for frames that do not exist. It also only makes
   // sense for a file destination.
   //
   if( arguments.outputFrameRateHz && ! arguments.outputFile)
   {
      fprintf( stderr, "MulleUIVideoGenerator: --output-fps needs --output\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   if( arguments.outputFrameRateHz > arguments.frameRateHz)
   {
      fprintf( stderr, "MulleUIVideoGenerator: --output-fps can not exceed --fps\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // Seeded before the first script runs, so that a demo that draws with
   // Math.random renders the same movie twice. Without --seed the first
   // Math.random call seeds itself from the clock, which is the old behaviour
   // for a demo that wants variety.
   //
   if( arguments.randomSeedGiven)
      [MulleJS setRandomSeed:(unsigned long long) arguments.randomSeed];

#if defined( MULLE_UIVIDEO_GENERATOR_HAVE_AEX_GL)
   //
   // aex-gl is software GLES2, so there is still no window and no display:
   // the surface starts the one framebuffer and NanoVG draws into it. A frame
   // needs far less than its slice of a second, so the pacing below mostly
   // sleeps.
   //
   surface = [[UIVideoGeneratorAexSurface alloc] initWithPixelSize:CGPixelSizeMake( arguments.width,
                                                                                  arguments.height)];
   if( ![surface activate])
   {
      fprintf( stderr, "MulleUIVideoGenerator: could not create a GLES2 surface\n");
      return( MulleUIVideoGeneratorExitIO);
   }

   context = [[CGContext alloc] initWithOSGraphicsContext:surface
                                           nameUTF8String:"MulleUIVideoGenerator"
                                                  shareID:1
                                                  options:UIGraphicsEdgeAntiAliasing |
                                                          UIGraphicsUseStencilStrokes];
   //
   // The context borrows the OS context unretained (CGContextBase stores
   // _OSWindow without retaining it), so the surface has to outlive it.
   //
#else
   //
   // No window, no UIApplication, no GL: the Cairo context rasterizes on the
   // CPU. A frame needs far less than its slice of a second, so the pacing
   // below mostly sleeps.
   //
   cairoContext = [CGCairoBitmapContext contextWithPixelSize:CGPixelSizeMake( arguments.width,
                                                                          arguments.height)
                                              nameUTF8String:"MulleUIVideoGenerator"];
   context      = cairoContext;
#endif

   if( ! context)
   {
      fprintf( stderr, "MulleUIVideoGenerator: could not create a render context\n");
      return( MulleUIVideoGeneratorExitIO);
   }

   //
   // The backend is named once, where the context is created. Everything from
   // here on talks to the generic CGContext API - clearing, screenshots and
   // the movie writer included - so the render loop does not know which one
   // it got.
   //

   canvas = CGRectMake( 0.0, 0.0, arguments.width, arguments.height);
   layer  = [UIVideoGeneratorLayer layerWithFrame:canvas];
   [layer setFrameScriptUTF8String:arguments.frameScript];
   [layer setSetupScriptUTF8String:arguments.setupScript];
   [layer setOutputFileUTF8String:arguments.outputFile];
   [layer setSnapshotFileUTF8String:arguments.snapshotFile];
   [layer setFrameRateHz:arguments.frameRateHz];
   [layer setOutputFrameRateHz:arguments.outputFrameRateHz];
   [layer setStartFrame:(NSUInteger) arguments.startFrame];
   [layer setSandbox:arguments.sandbox];

   if( [layer sandboxFailed])
   {
      fprintf( stderr, "MulleUIVideoGenerator: could not enable sandbox\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   if( arguments.serve && ! [layer startStreamOnPort:arguments.servePort])
      return( MulleUIVideoGeneratorExitIO);

   //
   // before the first frame, so the URL is there in time for a viewer that
   // starts at the same moment as the run
   //
   if( arguments.serve)
      fprintf( stderr,
               "MulleUIVideoGenerator: serving on http://127.0.0.1:%lu/\n",
               arguments.servePort);

   [[layer control] setClearsFramebuffer:arguments.clearsFramebuffer];

   //      // the frame budget is a script concern too: an animation of known length
      // reads it from $('app') instead of repeating --frames in the source
   //
   [[layer control] setFrameLimit:arguments.frameLimit];

   //
   // installed before the first frame, so a run that is interrupted during a
   // long first render still ends through the normal path
   //
   installStopSignalHandlers();

   //
   // Frame n is due at start + n / fps, measured on the monotonic clock and
   // not counted with a sleep per frame. This makes a run take the time the
   // movie claims it does, and makes `time` (frame / fps, which the scripts
   // see) the wall clock time of the run: a script edited during a run is
   // picked up at the frame that matches the edit.
   //
   // A batch run does not need that and is not slowed down by it, --unpaced
   // turns the pacing off.
   //
   startTime = monotonicSeconds();
   for( frameCount = arguments.startFrame; ; ++frameCount)
   {
      if( [[layer control] quitRequested] || [layer outputError] || stopSignal)
         break;

      //
      // --frames limits whatever ends up in the destination: drawn frames for
      // a snapshot, emitted frames for a movie. --render-frames always limits
      // drawn frames, which is the only limit a script that holds everything
      // can ever reach.
      //
      if( arguments.frameLimit &&
          ( arguments.snapshotFile
            ? [layer drawnFrames] >= (NSUInteger) arguments.frameLimit
            : [layer emittedFrames] >= (NSUInteger) arguments.frameLimit))
         break;

      if( arguments.renderLimit &&
          [layer drawnFrames] >= (NSUInteger) arguments.renderLimit)
         break;

      //
      // pacing is relative to the first drawn frame, so --start-frame does not
      // turn into a wait for all the frames before it
      //
      if( arguments.paced)
         sleepUntilWallClockTime( startTime +
                                  (double) (frameCount - arguments.startFrame) /
                                  arguments.frameRateHz);

      @autoreleasepool
      {
#if defined( MULLE_UIVIDEO_GENERATOR_HAVE_AEX_GL)
         {
            struct NVGcontext   *vg;

            //
            // NanoVG records between a frame begin and end. The Cairo backend
            // rasterizes immediately, but GLES2 drops every draw without
            // this, which leaves the framebuffer black.
            //
            vg = CGContextGetNVGContext( (CGContextRef) context);
            nvgBeginFrame( vg, arguments.width, arguments.height, 1.0);
            [layer renderFrameInContext:context];
            nvgEndFrame( vg);
         }
#else
         [layer renderFrameInContext:context];
#endif
      }

      if( arguments.strict && [layer scriptErrors])
      {
         fprintf( stderr, "MulleUIVideoGenerator: script error, stopping\n");
         strictFailure = YES;
         break;
      }
   }

   //
   // An interrupted run says so, because the summary line alone does not tell
   // a stopped movie from one that reached its --frames. It is not an error:
   // the destination is finalized below like on any other stop.
   //
   if( stopSignal)
      fprintf( stderr,
               "MulleUIVideoGenerator: signal %d, stopping\n",
               (int) stopSignal);

   //
   // the snapshot is written here and not per frame, so that `--frames n`
   // costs n renders and one image, and the image is the frame the loop
   // stopped on
   //
   snapshotOK = [layer writeSnapshotInContext:(CGContext *) context];

   //
   // The movie must be finalized, so that the AVI index is written. A movie
   // that could not be opened, written or finalized is a failed run: exiting
   // zero would let a scripted render mistake a truncated or missing file for
   // success.
   //
   // The frame counter is not the emitted counter: a script that holds every
   // frame reaches a snapshot limit but never an emitted one. That is why
   // --frames also counts drawn frames for a snapshot, and why a run where
   // nothing was emitted has nothing to write.
   //
   outputOK = [layer closeOutput] && ! [layer outputError];

   //
   // --output asks for a movie, and a run that emitted nothing has not written
   // one. A script that holds every frame reaches --render-frames, not
   // --frames, so this is the only place the mistake is visible: reporting
   // success would let a batch render accept a file that is not there.
   //
   if( arguments.outputFile && ! [layer emittedFrames])
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: no emitted frame, no output written to \"%s\"\n",
               arguments.outputFile);
      outputOK = NO;
   }

   //
   // One line, after the file is final, so that its size is the size of the
   // finished file. stderr, because stdout belongs to the script's print, and
   // after every run that reached the loop, so a failed run is readable too.
   //
   fprintf( stderr,
            "frames=%lu emitted=%lu errors=%lu bytes=%llu\n",
            (unsigned long) [layer drawnFrames],
            (unsigned long) [layer emittedFrames],
            (unsigned long) [layer scriptErrors],
            fileSizeUTF8String( arguments.snapshotFile
                                ? arguments.snapshotFile
                                : arguments.outputFile));

   //
   // The failure a caller can act on comes first: a file that is not there or
   // not complete beats a script error, which the summary line already counts.
   //
   if( ! snapshotOK || ! outputOK)
      return( MulleUIVideoGeneratorExitIO);

   if( strictFailure)
      return( MulleUIVideoGeneratorExitScript);

   return( MulleUIVideoGeneratorExitOK);
}
