//
//  UIVideoGeneratorLayer.h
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

@class MulleJS;
@class UIAVIMovieWriter;
@class UIAnimatedGIF;
@class UIVideoGeneratorControl;
@class UIVideoGeneratorStream;


//
// A layer that hands its canvas to MulleJS once per frame.
//
// The setup script runs once before the first frame. The frame script runs on
// every frame and is re-read from disk each time, so editing it is enough to
// steer a running generator. The setup script is watched as well and re-run
// when its modification time changes.
//
// Both scripts share one interpreter, so globals defined by the setup script
// stay alive for the frame script.
//
// Every emitted frame is written to an AVI movie (MJPEG), or to an animated
// GIF when the output name ends in .gif. The writer is opened with the size of
// the first emitted frame, so the file is finalized by -closeOutput, which the
// caller should send once the render loop has stopped. Frames of a different
// size are scaled.
//
// With a snapshot file instead of an output file, the frame the render loop
// stopped on is written to a PNG by -writeSnapshotInContext:. That is how a
// single frame is inspected without encoding a movie, and it costs one image
// per run instead of one per frame.
//
@interface UIVideoGeneratorLayer : CGGraphicsLayer
{
   char                     *_frameScriptUTF8String;
   char                     *_setupScriptUTF8String;
   char                     *_outputFileUTF8String;
   char                     *_snapshotFileUTF8String;
   UIAVIMovieWriter         *_writer;
   UIAnimatedGIF            *_gifWriter;
   UIVideoGeneratorStream   *_stream;
   MulleJS                  *_js;
   UIVideoGeneratorControl  *_control;
   NSUInteger               _renderFrame;
   NSUInteger               _drawnFrames;
   NSUInteger               _emittedFrames;
   NSUInteger               _scriptErrors;
   NSUInteger               _startFrame;
   CGFloat                  _frameRateHz;
   CGFloat                  _outputFrameRateHz;
   long long                _setupScriptModificationTime;
   BOOL                     _sandbox;
   BOOL                     _sandboxFailed;
   BOOL                     _setupScriptHasRun;
   BOOL                     _writerFailed;
   BOOL                     _writerClosed;
   BOOL                     _outputError;
   BOOL                     _lastFrameEmitted;
}

- (void) setFrameScriptUTF8String:(char *) s;
- (void) setSetupScriptUTF8String:(char *) s;

// NULL (the default) writes no output file. A name ending in ".gif" selects
// the animated GIF writer instead of the AVI writer.
- (void) setOutputFileUTF8String:(char *) s;

// NULL (the default) writes no image. Takes precedence over the movie: the
// caller decides which one it wants, -writeFrameInContext: never writes an
// image.
- (void) setSnapshotFileUTF8String:(char *) s;

//
// The interpreter is sandboxed by default: documented app selectors only, and
// files below the working directory. Send NO before the first frame to allow
// the full scripting API. -sandboxFailed reports an interpreter that could not
// be restricted; it must not be run.
//
- (void) setSandbox:(BOOL) flag;
- (BOOL) sandboxFailed;

//
// Writes the frame that was rendered last as a PNG and returns NO when there
// is nothing to write or the file could not be written. Sent once after the
// render loop, and only then: the earlier frames of a buildup are not images
// of their own.
//
- (BOOL) writeSnapshotInContext:(CGContext *) context;

//
// Serves every emitted frame as MJPEG on http://127.0.0.1:<port>/ instead of
// writing it to a file. Send it once, before the first frame: the listener
// lives as long as the layer. Returns NO when the port could not be bound.
//
- (BOOL) startStreamOnPort:(NSUInteger) port;

// finalizes the output, safe to send more than once. Returns NO when the
// output could not be opened, written or finalized, which -outputError reports
// too. The writer itself is released in -dealloc, so no frame can be written
// after this.
- (BOOL) closeOutput;

//
// used for the time global and the default frame rate of the movie.
//
// CGFloat and not double: UIAVIMovieWriter implements setFrameRateHz: as
// well, and mulle-objc wants one signature per selector. With double here
// every run warned about "varying signatures ... for setFrameRateHz:".
//
- (void) setFrameRateHz:(CGFloat) frameRateHz;

//
// The rate of the written file, which can be lower than the drawing rate.
// 0 (the default) uses the frame rate above. A lower rate samples frames:
// with 30 Hz drawing and 2 Hz output, one in fifteen drawn frames is written
// and the file plays at 2 fps. Must not be higher than the frame rate.
//
- (void) setOutputFrameRateHz:(CGFloat) frameRateHz;

//
// the frame number of the first drawn frame, 0 by default. `frame` and `time`
// continue from there, so a run can start in the middle of an animation. Send
// it before the first frame; it resets the drawn counter too.
//
- (void) setStartFrame:(NSUInteger) frame;

//
// One frame: the caller drives this, there is no window and no UIApplication.
// Any CGContext will do - the aex-gl software GLES2 context this program
// creates, or a window's context when the layer is used inside a UI
// hierarchy. The canvas comes from -canvas, and a render loop stops itself
// when -quitRequested or the frame limit is reached.
//
- (BOOL) renderFrameInContext:(CGContext *) context;

//
// The same frame through the generic layer entry point, so this is a normal
// CGGraphicsLayer that a UIWindow can draw and not only a loop that main.m
// drives.
//
- (BOOL) drawInContext:(CGContext *) context;

- (UIVideoGeneratorControl *) control;

- (NSUInteger) emittedFrames;

// frames drawn, whether the script kept them or not
- (NSUInteger) drawnFrames;

//
// script runs that returned an error, the setup script and the frame script
// combined. MulleJS prints the error itself, the layer only counts it.
//
- (NSUInteger) scriptErrors;

//
// YES when the movie could not be opened, written or finalized. The failure is
// sticky, so a render loop can ask after every frame and stop, instead of
// producing a movie with holes in it and reporting success.
//
- (BOOL) outputError;

@end
