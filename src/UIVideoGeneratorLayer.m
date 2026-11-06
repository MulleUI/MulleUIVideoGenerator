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
#import "UIVideoGeneratorStream.h"

#import "import-private.h"

#include <stdio.h>
#include <string.h>
#include <strings.h>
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


//
// The extension selects the writer. The AVI writer is the default, so a name
// without .gif keeps working exactly as before.
//
static BOOL   pathHasGIFExtension( char *s)
{
   char   *dot;

   if( ! s)
      return( NO);

   dot = strrchr( s, '.');
   return( dot && ! strcasecmp( dot, ".gif"));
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
      _control            = [[UIVideoGeneratorControl instance] retain];
      _frameRateHz        = 30.0;
      _outputFrameRateHz  = 0.0;
      _sandbox            = YES;
   }
   return( self);
}


- (void) dealloc
{
   [self closeOutput];
   //
   // the only -release in this class, and the reason -closeOutput leaves the
   // writer in place: the layer owns it for its whole life
   //
   [_writer release];
   [_gifWriter release];

   MulleObjCObjectSetDuplicatedUTF8String( self, &_frameScriptUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_setupScriptUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_outputFileUTF8String, NULL);
   MulleObjCObjectSetDuplicatedUTF8String( self, &_snapshotFileUTF8String, NULL);
   [_stream release];
   [_js release];
   [_control release];
   [super dealloc];
}


- (MulleJS *) javascript
{
   if( ! _js)
   {
      _js = [[MulleJS instance] retain];
      if( ! _js)
         _sandboxFailed = YES;
      else
      {
         if( _sandbox && ! [_js enableSandboxWithRootUTF8String:NULL])
            _sandboxFailed = YES;
      }
   }
   return( _js);
}


- (UIVideoGeneratorControl *) control
{
   if( ! _control)
      _control = [[UIVideoGeneratorControl instance] retain];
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


- (void) setSandbox:(BOOL) flag
{
   _sandbox = flag;
   if( ! flag)
      return;

   if( ! _js)
   {
      [self javascript];
      return;
   }

   if( ! [_js enableSandboxWithRootUTF8String:NULL])
      _sandboxFailed = YES;
}


- (BOOL) sandboxFailed
{
   return( _sandboxFailed);
}


//
// Send it before the first frame: the writer is created for the first emitted
// frame and lives until the layer is deallocated, so a destination can not be
// switched while frames are being written.
//
- (void) setOutputFileUTF8String:(char *) s
{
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
   struct CGBitmap   bitmap;
   BOOL              rval;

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
   // A screenshot through the generic context call, and the bitmap's own PNG
   // writer: no backend is named here, and the conversion from the native
   // premultiplied layout to straight RGBA happens in the writer.
   //
   bitmap = [self screenshotInContext:context];
   if( CGBitmapIsNull( bitmap))
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: empty canvas, no image written to \"%s\"\n",
               _snapshotFileUTF8String);
      return( NO);
   }

   rval = CGBitmapWriteToPNGFile( bitmap, _snapshotFileUTF8String) == 0;
   if( rval)
   {
      //
      // report what was written, because a snapshot is one file and the run
      // summary can only report its size in bytes: the pixel size comes from
      // the bitmap that the PNG writer encoded.
      //
      fprintf( stderr,
               "MulleUIVideoGenerator: wrote \"%s\" %dx%d\n",
               _snapshotFileUTF8String,
               (int) bitmap.info.size.width,
               (int) bitmap.info.size.height);
   }
   CGBitmapDone( bitmap);

   if( ! rval)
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
- (CGFloat) effectiveOutputFrameRateHz
{
   return( _outputFrameRateHz > 0.0 ? _outputFrameRateHz : _frameRateHz);
}


- (UIAVIMovieWriter *) writerForBitmapSize:(struct CGPixelSize) size
{
   if( _writerClosed)
      return( NULL);
   if( _writer)
      return( _writer);
   if( _writerFailed)
      return( NULL);

   _writer = [[UIAVIMovieWriter movieWithFileUTF8String:_outputFileUTF8String
                                              bitmapSize:size
                                             frameRateHz:[self effectiveOutputFrameRateHz]
                                                   codec:UIAVIMovieMJPGCodec] retain];
   if( ! _writer)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not open \"%s\" for writing\n",
               _outputFileUTF8String);
      _writerFailed = YES;
   }
   return( _writer);
}


- (UIAnimatedGIF *) gifWriterForBitmapSize:(struct CGPixelSize) size
{
   if( _writerClosed)
      return( NULL);
   if( _gifWriter)
      return( _gifWriter);
   if( _writerFailed)
      return( NULL);

   _gifWriter = [[UIAnimatedGIF animatedGIFWithUTF8String:_outputFileUTF8String
                                               bitmapSize:size
                                            animationRate:1.0 / (double) [self effectiveOutputFrameRateHz]
                                                     loop:YES] retain];
   if( ! _gifWriter)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not open \"%s\" for writing\n",
               _outputFileUTF8String);
      _writerFailed = YES;
   }
   return( _gifWriter);
}


- (BOOL) startStreamOnPort:(NSUInteger) port
{
   if( _stream)
      return( YES);

   _stream = [[UIVideoGeneratorStream streamWithPort:port] retain];
   return( _stream != NULL);
}


- (BOOL) closeOutput
{
   BOOL   rval;

   //
   // the stream owns two threads and they must be joined before the process
   // exits, or the Objective-C runtime waits for them during its shutdown
   //
   [_stream finish];

   if( _writerClosed)
      return( ! _outputError);

   if( ! _writer && ! _gifWriter)
      return( ! _outputError);

   //
   // The writer stays owned by the layer until it is deallocated, which sends
   // -closeOutput again. The flag keeps that second call from closing a GIF
   // writer a second time, which would report a finalize failure.
   //
   _writerClosed = YES;
   rval          = _writer ? [_writer close] : [_gifWriter close];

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
// The generic framebuffer readback: the layer's frame as straight
// (unpremultiplied), top-down RGBA bytes in a bitmap the caller owns. Every
// backend implements this call - CPU and GPU alike - so neither the movie nor
// the snapshot has to know what draws.
//
// The frame is read and not the canvas: -renderInContext: draws the canvas
// into the frame, so reading at (0,0) would crop as soon as the layer is not
// at the framebuffer origin. A layer that rotates or scales itself would need
// the bounding box of its transformed corners; the generator sets neither.
//
- (struct CGBitmap) screenshotInContext:(CGContext *) context
{
   CGRect   frame;

   frame = [self frame];
   return( [context readFramebufferBitmap:CGPixelRectMake( (NSInteger) frame.origin.x,
                                                           (NSInteger) frame.origin.y,
                                                           (NSInteger) frame.size.width,
                                                           (NSInteger) frame.size.height)
                  framebufferBitmapType:CGFramebufferRGBABytes
                              allocator:NULL]);
}


//
// The live view of a frame: the same screenshot the movie takes, handed to the
// stream's encoder thread. This returns once the bitmap is queued, so the
// render loop is never held up by a JPEG that a viewer would have skipped.
//
- (BOOL) streamFrameInContext:(CGContext *) context
{
   struct CGBitmap   bitmap;
   BOOL              rval;

   bitmap = [self screenshotInContext:context];
   if( CGBitmapIsNull( bitmap))
   {
      fprintf( stderr, "MulleUIVideoGenerator: empty bitmap, no frame sent\n");
      return( NO);
   }

   //
   // the stream owns the bitmap from here on: it may drop the frame when the
   // encoder is behind, and it frees the screenshot either way
   //
   rval = [_stream sendBitmap:bitmap];

   if( ! rval)
      fprintf( stderr, "MulleUIVideoGenerator: could not encode a frame for the stream\n");
   return( rval);
}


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
   UIAnimatedGIF         *gif;

   if( _snapshotFileUTF8String)
      return( YES);

   if( _stream)
      return( [self streamFrameInContext:context]);

   if( ! _outputFileUTF8String)
      return( YES);

   //
   // The generic screenshot: a copy of the whole canvas, in straight RGBA.
   // The copy is ours, so the writer frees it once it is encoded - the canvas
   // can be cleared for the next frame in the meantime.
   //
   bitmap = [self screenshotInContext:context];
   if( CGBitmapIsNull( bitmap))
   {
      fprintf( stderr, "MulleUIVideoGenerator: empty bitmap, no frame written\n");
      return( NO);
   }

   size = bitmap.info.size;
   if( size.width <= 0 || size.height <= 0)
   {
      CGBitmapDone( bitmap);
      return( NO);
   }

   if( pathHasGIFExtension( _outputFileUTF8String))
   {
      gif = [self gifWriterForBitmapSize:size];
      if( ! gif)
      {
         CGBitmapDone( bitmap);
         return( NO);
      }

      if( ! [gif addBitmap:bitmap
               freeWhenDone:YES])
      {
         fprintf( stderr,
                  "MulleUIVideoGenerator: could not write frame to \"%s\"\n",
                  _outputFileUTF8String);
         return( NO);
      }
      return( YES);
   }

   writer = [self writerForBitmapSize:size];
   if( ! writer)
   {
      CGBitmapDone( bitmap);
      return( NO);
   }

   if( ! [writer addBitmap:bitmap
              freeWhenDone:YES])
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


- (void) setOutputFrameRateHz:(CGFloat) frameRateHz
{
   _outputFrameRateHz = frameRateHz > 0.0 ? frameRateHz : 0.0;
}


//
// Only a file output is sampled. A snapshot is one image and a stream already
// runs at the drawing rate. The schedule is absolute from the first drawn
// frame, so a slow frame does not make the output drift.
//
- (BOOL) shouldWriteFrame
{
   double   renderTime;
   double   dueTime;
   CGFloat  outputRate;

   if( ! _outputFileUTF8String || _snapshotFileUTF8String || _stream)
      return( YES);

   outputRate = [self effectiveOutputFrameRateHz];
   if( outputRate >= _frameRateHz)
      return( YES);

   renderTime = (double) (_renderFrame - _startFrame) / (double) _frameRateHz;
   dueTime    = (double) _emittedFrames / (double) outputRate;
   return( renderTime + 1e-9 >= dueTime);
}


//
// Only meaningful before the first frame: a script that starts at frame 3000
// gets 3000 as `frame` and 100 seconds as `time` and does not have to render
// the frames before it.
//
- (void) setStartFrame:(NSUInteger) frame
{
   _renderFrame = frame;
   _startFrame  = frame;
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
// Wipes the whole canvas to black through the generic framebuffer clear, the
// same call a window backend answers at the start of a frame. How that is done
// is the backend's business, so nothing here has to know which one it is
// talking to.
//
- (void) clearCanvasInContext:(CGContext *) context
{
   [context clearFramebuffer];
}


//
// The generic layer entry point. A UIWindow draws this layer, main.m calls
// -renderFrameInContext: directly; both render exactly one frame.
//
- (BOOL) drawInContext:(CGContext *) context
{
   if( ![super drawInContext:context])
      return( NO);
   return( [self renderFrameInContext:context]);
}


//
// One frame: refresh the globals, clear the canvas unless overdraw is wanted,
// run the setup script if it changed, run the frame script and, when the frame
// is kept, hand it to the movie writer.
//
// The caller drives this with a CGContext - no backend is named here, there is
// no window and no UIApplication involved.
//
- (BOOL) renderFrameInContext:(CGContext *) context
{
   CGRect       canvas;
   MulleJS      *js;
   double       frameRateHz;

   if( _sandboxFailed)
      return( NO);

   canvas      = [self canvas];
   frameRateHz = _frameRateHz;

   @autoreleasepool
   {
      js = [self javascript];

      //
      // Everything the canvas functions and the frame script need is looked up
      // by name. `ctx` is special cased by MulleGraphicsJS: it becomes the
      // userdata that carries the HTML5 canvas methods and their canvas.
      //
      //
      // the default font is resolved before the script runs, so a text
      // measurement in the first frame does not fail on a font that no drawing
      // call has loaded yet
      //
      [context fontWithNameUTF8String:"sans"];
      [js setObject:[NSValue valueWithPointer:context]
             forKey:@"ctx"];
      [js setObject:context
             forKey:@"CGContext"];
      [js setObject:@(canvas.size.width)
             forKey:@"width"];
      [js setObject:@(canvas.size.height)
             forKey:@"height"];
      [js setObject:[self control]
             forKey:@"app"];

      //
      // The run counters are updated on the app object instead of being
      // injected as globals, so a script reads them with [app frame] and
      // friends. width/height stay in the object table because the canvas
      // object reads them when it is built.
      //
      [[self control] beginFrameWithFrame:_renderFrame
                                    time:frameRateHz > 0.0 ? (double) _renderFrame / frameRateHz : 0.0
                                     fps:frameRateHz];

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
      if( _lastFrameEmitted && [self shouldWriteFrame])
      {
         //
         // a frame that should be in the movie but is not makes the movie
         // wrong, so the run stops instead of counting it as emitted
         //
         if( [self writeFrameInContext:context])
            ++_emittedFrames;
         else
            _outputError = YES;
      }
      ++_drawnFrames;
      ++_renderFrame;
   }

   return( YES);
}


@end
