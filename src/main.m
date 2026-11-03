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
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>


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

   for(;;)
   {
      delay = deadline - monotonicSeconds();
      if( delay <= 0.0)
         return;

      ts.tv_sec  = (time_t) delay;
      ts.tv_nsec = (long) ((delay - (double) ts.tv_sec) * 1000000000.0);
      if( ! nanosleep( &ts, NULL))
         return;
      if( errno != EINTR)
         return;
   }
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
      "Draws a MulleJS script into a Cairo bitmap, one script run per frame.\n"
      "There is no window: every emitted frame goes into the AVI movie named\n"
      "by --output and nothing is displayed.\n"
      "\n"
      "options:\n"
      "   --frame <file>    frame script (same as the positional argument)\n"
      "   --setup <file>    script run once before the first frame and\n"
      "                     re-run whenever the file changes\n"
      "   --width <px>      canvas width (default 800)\n"
      "   --height <px>     canvas height (default 600)\n"
      "   --fps <hz>        frame rate, and the rate at which frames are\n"
      "                     actually drawn (default 30)\n"
      "   --unpaced         draw as fast as the machine allows instead of in\n"
      "                     real time, the movie keeps the --fps rate\n"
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
      "   --output <file>   write the emitted frames to an AVI movie (MJPEG)\n"
      "   --snapshot <file> write the last drawn frame to a PNG instead of a\n"
      "                     movie, and draw one frame (--frames n draws n)\n"
      "   --headless        accepted and ignored, the generator always renders\n"
      "                     on the CPU with Cairo\n"
      "   --version         print the version and exit\n"
      "   --help            this text\n"
      "\n"
      "Frames are drawn in real time: a run of n frames takes about n/fps\n"
      "seconds, so the scripts can be edited while the run is going. Use\n"
      "--unpaced for a batch run, where nothing is watching.\n"
      "\n"
      "--frames counts the frames in the movie. With --snapshot it counts the\n"
      "frames that are drawn instead, because the image is whatever the canvas\n"
      "holds when the loop stops.\n"
      "\n"
      "The frame script sees the globals frame, time, fps, width and height.\n"
      "var ctx = $('cgContext') gives the canvas, var control = $('control')\n"
      "the object that decides which frames are emitted.\n"
      "\n"
      "A run ends with one line on stderr, written to be grepped:\n"
      "\n"
      "   frames=300 emitted=300 errors=0 bytes=36864000\n"
      "\n"
      "That is frames drawn, frames in the movie, script errors and the size\n"
      "of the written file (0 when nothing was written).\n"
      "\n"
      "An option that takes a value accepts \"--width 800\" and \"--width=800\".\n"
      "\n"
      "exit codes:\n"
      "   0  the run did what was asked\n"
      "   1  a usage error, nothing was rendered\n"
      "   2  a script error stopped the run (--strict)\n"
      "   3  the movie or the image could not be opened, written or finalized\n"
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


static BOOL   parseDimension( char *s, double *value)
{
   double   d;

   if( ! parseDouble( s, &d) || d <= 0.0)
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


int   main( int argc, char *argv[])
{
   CGCairoBitmapContext     *context;
   char                     *argument;
   char                     *equals;
   char                     *frameScript;
   char                     *option;
   char                     *outputFile;
   char                     *setupScript;
   char                     *snapshotFile;
   BOOL                     clearsFramebuffer;
   BOOL                     outputOK;
   BOOL                     paced;
   BOOL                     snapshotOK;
   BOOL                     strict;
   BOOL                     strictFailure;
   CGRect                   canvas;
   double                   frameRateHz;
   double                   height;
   double                   startTime;
   double                   width;
   NSUInteger               i;
   unsigned long            frameCount;
   unsigned long            frameLimit;
   unsigned long            renderLimit;
   unsigned long            startFrame;
   unsigned long            randomSeed;
   BOOL                     randomSeedGiven;
   UIVideoGeneratorLayer    *layer;

   frameScript  = NULL;
   setupScript  = NULL;
   outputFile   = NULL;
   snapshotFile = NULL;
   frameRateHz  = 30.0;
   height       = 600.0;
   width        = 800.0;
   frameLimit        = 0;
   renderLimit       = 0;
   startFrame        = 0;
   randomSeed        = 0;
   randomSeedGiven   = NO;
   paced             = YES;
   strict            = NO;
   strictFailure     = NO;
   clearsFramebuffer = YES;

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

      //
      // the generator is always headless. The option is kept, so that command
      // lines written for the windowed version still work.
      //
      if( ! strcmp( option, "--headless"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         continue;
      }

      //
      // a batch run has nothing watching it, so the real time pacing is pure
      // delay there
      //
      if( ! strcmp( option, "--unpaced"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         paced = NO;
         continue;
      }

      //
      // the canvas is cleared before every frame by default. This keeps the
      // previous frame instead, so drawing accumulates into a trail.
      //
      if( ! strcmp( option, "--no-clear"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         clearsFramebuffer = NO;
         continue;
      }

      //
      // a batch run has nothing watching it that could notice a throwing
      // script, so it turns the first error into a stop
      //
      if( ! strcmp( option, "--strict"))
      {
         if( flagGivenArgument( option, argument))
            return( MulleUIVideoGeneratorExitUsage);
         strict = YES;
         continue;
      }

      //
      // an option that takes a value: either the "=" spelling above or the
      // next argv, which is why the index advances here and only here.
      //
      if( ! strcmp( option, "--frame") ||
          ! strcmp( option, "--setup") ||
          ! strcmp( option, "--width") ||
          ! strcmp( option, "--height") ||
          ! strcmp( option, "--fps") ||
          ! strcmp( option, "--frames") ||
          ! strcmp( option, "--render-frames") ||
          ! strcmp( option, "--start-frame") ||
          ! strcmp( option, "--seed") ||
          ! strcmp( option, "--output") ||
          ! strcmp( option, "--snapshot"))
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

      if( ! strcmp( option, "--frame"))
      {
         frameScript = argument;
         continue;
      }

      if( ! strcmp( option, "--setup"))
      {
         setupScript = argument;
         continue;
      }

      if( ! strcmp( option, "--output"))
      {
         outputFile = argument;
         continue;
      }

      if( ! strcmp( option, "--snapshot"))
      {
         snapshotFile = argument;
         continue;
      }

      if( ! strcmp( option, "--width"))
      {
         if( ! parseDimension( argument, &width))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid width \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--height"))
      {
         if( ! parseDimension( argument, &height))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid height \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--fps"))
      {
         if( ! parseFrameRate( argument, &frameRateHz))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid fps \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--frames"))
      {
         if( ! parseUnsignedLong( argument, &frameLimit))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid frame count \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--render-frames"))
      {
         if( ! parseUnsignedLong( argument, &renderLimit))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid frame count \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--start-frame"))
      {
         if( ! parseUnsignedLong( argument, &startFrame))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid start frame \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         continue;
      }

      if( ! strcmp( option, "--seed"))
      {
         if( ! parseUnsignedLong( argument, &randomSeed))
         {
            fprintf( stderr, "MulleUIVideoGenerator: invalid seed \"%s\"\n", argument);
            return( MulleUIVideoGeneratorExitUsage);
         }
         randomSeedGiven = YES;
         continue;
      }

      if( option[ 0] == '-')
      {
         fprintf( stderr, "MulleUIVideoGenerator: unknown option \"%s\"\n", option);
         usage( argv[ 0]);
         return( MulleUIVideoGeneratorExitUsage);
      }

      frameScript = option;
   }

   if( ! frameScript)
   {
      usage( argv[ 0]);
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // one destination, so that it is never ambiguous which one a run wrote
   //
   if( snapshotFile && outputFile)
   {
      fprintf( stderr, "MulleUIVideoGenerator: --snapshot and --output can not be combined\n");
      return( MulleUIVideoGeneratorExitUsage);
   }

   //
   // a snapshot is a still image, so one frame is enough. A script that needs
   // a few frames to build up state (a trail, for example) passes --frames n
   // and the PNG holds the frame that was drawn last.
   //
   if( snapshotFile && ! frameLimit)
      frameLimit = 1;

   //
   // Seeded before the first script runs, so that a demo that draws with
   // Math.random renders the same movie twice. Without --seed the first
   // Math.random call seeds itself from the clock, which is the old behaviour
   // for a demo that wants variety.
   //
   if( randomSeedGiven)
      [MulleJS setRandomSeed:(unsigned long long) randomSeed];

   //
   // No window, no UIApplication, no GL: the Cairo context rasterizes on the
   // CPU. This is the only render path, which is why this build does not link
   // NanoVG. A frame needs far less than its slice of a second, so the pacing
   // below mostly sleeps.
   //
   context = [CGCairoBitmapContext contextWithPixelSize:CGPixelSizeMake( width, height)
                                         nameUTF8String:"MulleUIVideoGenerator"];
   if( ! context)
   {
      fprintf( stderr, "MulleUIVideoGenerator: could not create a Cairo context\n");
      return( MulleUIVideoGeneratorExitIO);
   }

   canvas = CGRectMake( 0.0, 0.0, width, height);
   layer  = [UIVideoGeneratorLayer layerWithFrame:canvas];
   [layer setFrameScriptUTF8String:frameScript];
   [layer setSetupScriptUTF8String:setupScript];
   [layer setOutputFileUTF8String:outputFile];
   [layer setSnapshotFileUTF8String:snapshotFile];
   [layer setFrameRateHz:frameRateHz];
   [layer setStartFrame:(NSUInteger) startFrame];

   [[layer control] setClearsFramebuffer:clearsFramebuffer];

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
   for( frameCount = startFrame; ; ++frameCount)
   {
      if( [[layer control] quitRequested] || [layer outputError])
         break;

      //
      // --frames limits whatever ends up in the destination: drawn frames for
      // a snapshot, emitted frames for a movie. --render-frames always limits
      // drawn frames, which is the only limit a script that holds everything
      // can ever reach.
      //
      if( frameLimit &&
          ( snapshotFile
            ? [layer drawnFrames] >= (NSUInteger) frameLimit
            : [layer emittedFrames] >= (NSUInteger) frameLimit))
         break;

      if( renderLimit && [layer drawnFrames] >= (NSUInteger) renderLimit)
         break;

      //
      // pacing is relative to the first drawn frame, so --start-frame does not
      // turn into a wait for all the frames before it
      //
      if( paced)
         sleepUntilWallClockTime( startTime +
                                  (double) (frameCount - startFrame) / frameRateHz);

      @autoreleasepool
      {
         [layer renderFrameInContext:(CGContext *) context
                              canvas:canvas];
      }

      if( strict && [layer scriptErrors])
      {
         fprintf( stderr, "MulleUIVideoGenerator: script error, stopping\n");
         strictFailure = YES;
         break;
      }
   }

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
   // One line, after the file is final, so that its size is the size of the
   // finished file. stderr, because stdout belongs to the script's print, and
   // after every run that reached the loop, so a failed run is readable too.
   //
   fprintf( stderr,
            "frames=%lu emitted=%lu errors=%lu bytes=%llu\n",
            (unsigned long) [layer drawnFrames],
            (unsigned long) [layer emittedFrames],
            (unsigned long) [layer scriptErrors],
            fileSizeUTF8String( snapshotFile ? snapshotFile : outputFile));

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
