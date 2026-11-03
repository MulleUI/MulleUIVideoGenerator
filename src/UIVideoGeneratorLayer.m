//
//  UIVideoGeneratorLayer.m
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
#define _GNU_SOURCE

#import "UIVideoGeneratorLayer.h"

#import "UIVideoGeneratorControl.h"

#import "import-private.h"

#include <cairo/cairo.h>
#include <stdio.h>
#include <sys/stat.h>



//
// mtime has a one second granularity on some filesystems, the size is mixed in
// so that two quick edits of the setup script are still noticed. A change of
// the frame script does not need this: it is read from disk on every frame.
//
static long long   timestampOfFileUTF8String( char *s)
{
   struct stat   info;

   if( ! s || stat( s, &info) != 0)
      return( -1);

   return( (long long) info.st_mtime * 1000000000LL + (long long) info.st_size);
}


@implementation UIVideoGeneratorLayer

//
// +layerWithFrame: funnels into -initWithFrame:, not into -init, so the
// defaults have to be set here.
//
- (instancetype) initWithFrame:(CGRect) frame
{
   self = [super initWithFrame:frame];
   if( self)
   {
      _control     = [[UIVideoGeneratorControl alloc] init];
      _frameRateHz = 30.0;
   }
   return( self);
}


- (void) dealloc
{
   [self closeOutput];

   MulleObjCObjectSetDuplicatedUTF8String( self, &_frameScriptUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_setupScriptUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_outputFileUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_snapshotFileUTF8String, NULL);
   [_js release];
   [_control release];
   [super dealloc];
}


- (MulleJS *) javascript
{
   if( ! _js)
      _js = [[MulleJS alloc] init];
   return( _js);
}


- (UIVideoGeneratorControl *) control
{
   if( ! _control)
      _control = [[UIVideoGeneratorControl alloc] init];
   return( _control);
}


- (void) setFrameScriptUTF8String:(char *) s
{
   MulleObjCObjectSetDuplicatedUTF8String( self, &_frameScriptUTF8String, s);
}


- (void) setSetupScriptUTF8String:(char *) s
{
   MulleObjCObjectSetDuplicatedUTF8String( self, &_setupScriptUTF8String, s);
   _setupScriptHasRun             = NO;
   _setupScriptModificationTime   = -1;
}


//
// A new destination starts a new movie. The old one is finalized here, so a
// script that switches files does not leave a truncated AVI behind.
//
- (void) setOutputFileUTF8String:(char *) s
{
   [self closeOutput];
   MulleObjCObjectSetDuplicatedUTF8String( self, &_outputFileUTF8String, s);
   _writerFailed = NO;
}


//
// A snapshot is a still image, so there is no writer to open and nothing to
// finalize. The image itself is written by -writeSnapshotInContext: once the
// render loop has stopped, not for every emitted frame: a buildup of n frames
// would otherwise encode n images to keep one.
//
- (void) setSnapshotFileUTF8String:(char *) s
{
   MulleObjCObjectSetDuplicatedUTF8String( self, &_snapshotFileUTF8String, s);
}


//
// Writes the canvas as it stands, which is the frame the loop stopped on. An
// image of a frame that the script did not emit is not what was asked for, so
// that is reported as a failure instead.
//
- (BOOL) writeSnapshotInContext:(CGContext *) context
{
   if( ! _snapshotFileUTF8String)
      return( YES);

   if( ! _lastFrameEmitted)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: no emitted frame to write to \"%s\"\n",
               _snapshotFileUTF8String);
      return( NO);
   }

   //
   // the Cairo target flushes before it reads the pixels, so the frame is
   // complete on disk without an explicit flush here
   //
   if( ! [(CGCairoBitmapContext *) context writePNGUTF8String:_snapshotFileUTF8String])
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not write image \"%s\"\n",
               _snapshotFileUTF8String);
      return( NO);
   }
   return( YES);
}


//
// A writer that could not be opened is not retried on every frame: the first
// failure is reported and remembered, so a broken destination produces one
// diagnostic and not one per emitted frame.
//
- (UIAVIMovieWriter *) writerForBitmapSize:(struct CGPixelSize) size
{
   if( _writer)
      return( _writer);
   if( _writerFailed)
      return( NULL);

   _writer = [[UIAVIMovieWriter alloc] initWithFileUTF8String:_outputFileUTF8String
                                                   bitmapSize:size
                                                  frameRateHz:_frameRateHz
                                                        codec:UIAVIMovieMJPGCodec];
   if( ! _writer)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not open \"%s\" for writing\n",
               _outputFileUTF8String);
      _writerFailed = YES;
   }
   return( _writer);
}


- (BOOL) closeOutput
{
   BOOL   rval;

   if( ! _writer)
      return( ! _outputError);

   rval    = [_writer close];
   [_writer release];
   _writer = NULL;

   if( ! rval)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not finalize \"%s\"\n",
               _outputFileUTF8String);
      _outputError = YES;
   }
   return( rval);
}


//
// Reads the whole bitmap of the context. The Cairo context owns it, the writer
// converts and encodes it within the call, so it is only borrowed here.
//
//
// Returns NO when a frame that should be part of the movie could not be
// written. Having no output file at all is not a failure, there is just
// nothing to do.
//
- (BOOL) writeFrameInContext:(CGContext *) context
{
   struct CGBitmap       bitmap;
   struct CGPixelSize    size;
   UIAVIMovieWriter      *writer;

   if( _snapshotFileUTF8String)
      return( YES);

   if( ! _outputFileUTF8String)
      return( YES);

   bitmap = [(CGCairoBitmapContext *) context bitmap];
   if( ! bitmap.bytes)
   {
      fprintf( stderr, "MulleUIVideoGenerator: empty bitmap, no frame written\n");
      return( NO);
   }

   size = bitmap.info.size;
   if( size.width <= 0 || size.height <= 0)
      return( NO);

   writer = [self writerForBitmapSize:size];
   if( ! writer)
      return( NO);

   if( ! [writer addBitmap:bitmap
              freeWhenDone:NO])
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not write frame to \"%s\"\n",
               _outputFileUTF8String);
      return( NO);
   }
   return( YES);
}


- (void) setFrameRateHz:(CGFloat) frameRateHz
{
   _frameRateHz = frameRateHz > 0.0 ? frameRateHz : 30.0;
}


//
// Only meaningful before the first frame: a script that starts at frame 3000
// gets 3000 as `frame` and 100 seconds as `time` and does not have to render
// the frames before it.
//
- (void) setStartFrame:(NSUInteger) frame
{
   _renderFrame = frame;
   _drawnFrames = 0;
}


- (NSUInteger) emittedFrames
{
   return( _emittedFrames);
}


- (NSUInteger) drawnFrames
{
   return( _drawnFrames);
}


- (NSUInteger) scriptErrors
{
   return( _scriptErrors);
}


- (BOOL) outputError
{
   return( _outputError);
}


//
// The setup script is re-run whenever the file changes, so an agent can edit
// it together with the frame script. It shares the interpreter with the frame
// script, which is why its globals survive.
//
- (BOOL) setupScriptNeedsRun
{
   long long   timestamp;

   if( ! _setupScriptUTF8String)
      return( NO);

   timestamp = timestampOfFileUTF8String( _setupScriptUTF8String);
   if( _setupScriptHasRun && timestamp == _setupScriptModificationTime)
      return( NO);

   _setupScriptHasRun           = YES;
   _setupScriptModificationTime = timestamp;
   return( YES);
}


//
// Wipes the whole canvas to black, the way CGCairoGraphicsContext clears its
// framebuffer at the start of a frame. Source rather than the usual blend, and
// cairo_paint instead of a fill, so the previous frame is replaced and a
// transform the script left behind does not move or shrink the wipe.
//
- (void) clearCanvasInContext:(CGContext *) context
{
   cairo_t   *cr;

   cr = [(CGCairoBitmapContext *) context cairoContext];
   if( ! cr)
      return;

   cairo_save( cr);
   {
      cairo_set_operator( cr, CAIRO_OPERATOR_SOURCE);
      cairo_set_source_rgb( cr, 0.0, 0.0, 0.0);
      cairo_paint( cr);
   }
   cairo_restore( cr);
}


//
// One frame: refresh the globals, clear the canvas unless overdraw is wanted,
// run the setup script if it changed, run the frame script and, when the frame
// is kept, hand it to the movie writer.
//
// The caller drives this with a CGCairoBitmapContext, there is no window and
// no UIApplication involved.
//
- (BOOL) renderFrameInContext:(CGContext *) context
                       canvas:(CGRect) canvas
{
   MulleJS      *js;
   char         prelude[ 256];
   double       frameRateHz;

   frameRateHz = _frameRateHz;

   @autoreleasepool
   {
      js = [self javascript];

      //
      // Everything the canvas functions and the frame script need is looked up
      // by name. `cgContext` is special cased by MulleGraphicsJS: it becomes
      // the userdata that carries the HTML5 canvas methods.
      //
      //
      // make this font available to JS for "free". The Cairo context resolves
      // it through its own font function table.
      //
      [context fontWithNameUTF8String:"sans"];
      [js setObject:self
             forKey:@"CALayer"];
      [js setObject:[NSValue valueWithPointer:context]
             forKey:@"cgContext"];
      [js setObject:context
             forKey:@"CGContext"];
      [js setObject:@(canvas.size.width)
             forKey:@"width"];
      [js setObject:@(canvas.size.height)
             forKey:@"height"];
      [js setObject:[self control]
             forKey:@"control"];

      //
      // `var` rather than a plain assignment: the engine may run the script in
      // strict mode, where assigning to an undeclared name throws.
      //
      snprintf( prelude, sizeof( prelude),
                "var frame = %lu, time = %g, fps = %g, width = %g, height = %g;",
                (unsigned long) _renderFrame,
                frameRateHz > 0.0 ? (double) _renderFrame / frameRateHz : 0.0,
                frameRateHz,
                (double) canvas.size.width,
                (double) canvas.size.height);

      [js runScriptUTF8String:prelude];

      [[self control] beginFrame];

      //
      // before the setup script, so a setup that draws lands on a clean
      // canvas instead of being wiped by it
      //
      if( [[self control] takeClearRequest])
         [self clearCanvasInContext:context];

      //
      // MulleJS prints the error and its position itself and returns NO. The
      // count is what `--strict` and the run summary use: the run keeps going
      // by default, so an edit can still fix the script.
      //
      if( [self setupScriptNeedsRun])
      {
         if( ![js runScriptFileUTF8String:_setupScriptUTF8String])
            ++_scriptErrors;
      }

      if( _frameScriptUTF8String)
      {
         if( ![js runScriptFileUTF8String:_frameScriptUTF8String])
            ++_scriptErrors;
      }

      //
      // The frame counter advances with the render loop, the emitted frame
      // counter only with frames the script (or its default setting) keeps.
      // A frame limit therefore counts output frames, which is what a video
      // writer will care about.
      //
      // `_lastFrameEmitted` is remembered even when there is no movie, because
      // a snapshot run has to know whether the canvas still holds a frame that
      // belongs in the image. It is not a decision that can be deferred: only
      // the scripts know what they emitted, and they have already run.
      //
      _lastFrameEmitted = [[self control] shouldEmitFrame];
      if( _lastFrameEmitted)
      {
         //
         // a frame that should be in the movie but is not makes the movie
         // wrong, so the run stops instead of counting it as emitted
         //
         if( [self writeFrameInContext:context])
         {
            [[self control] noteEmittedFrame];
            ++_emittedFrames;
         }
         else
            _outputError = YES;
      }
      ++_drawnFrames;
      ++_renderFrame;
   }

   return( YES);
}


@end
