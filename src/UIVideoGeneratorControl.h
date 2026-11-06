//
//  UIVideoGeneratorControl.h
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

//
// The object a frame script gets as $('app'). It answers the questions
// "is this rendered frame part of the output?" and "should the app stop?",
// and it carries the run counters the script reads every frame.
//
// Emission is automatic by default: every rendered frame counts as one output
// frame. A script that wants to decide for itself sends -setAutomaticEmission:
// NO once (usually in its setup script) and then -emit on the frames it wants
// to keep. -hold suppresses the current frame regardless of the automatic
// setting.
//
// These methods are called from JavaScript through the MulleJS Objective-C
// bridge, so they are plain void messages without return values where
// possible.
//
@interface UIVideoGeneratorControl : NSObject
{
   BOOL           _automaticEmission;
   BOOL           _emitRequested;
   BOOL           _holdRequested;
   BOOL           _quitRequested;
   BOOL           _clearsFramebuffer;
   BOOL           _clearRequested;
   unsigned long  _frameLimit;
   NSUInteger     _frame;
   double         _time;
   double         _fps;
}

// called by the layer before the setup and frame scripts run
- (void) beginFrameWithFrame:(NSUInteger) frame
                        time:(double) time
                         fps:(double) fps;

// the same numbers as the globals used to be, read once at the top of a script
- (NSUInteger) frame;
- (double) time;
- (double) fps;

// called by the layer after the scripts ran
- (BOOL) shouldEmitFrame;

// -emit and -hold can be sent again, the last message wins
- (void) emit;
- (void) hold;

//
// The canvas is cleared to black before every frame by default, like the
// window backend does. -setClearsFramebuffer:NO keeps the previous frame
// instead, so drawing accumulates into a screensaver style trail. -clear wipes
// the canvas once before the next frame, which restarts such a trail.
//
- (BOOL) clearsFramebuffer;
- (void) setClearsFramebuffer:(BOOL) flag;

- (void) clear;

// default YES
- (BOOL) automaticEmission;
- (void) setAutomaticEmission:(BOOL) flag;

//
// The frame budget of the run: what --frames was given, 0 when there is no
// limit. A script reads it instead of repeating the number from the command
// line, which is how an animation of known length stays in step with the run.
// --snapshot makes it 1, because that run draws a single frame.
//
- (unsigned long) frameLimit;
- (void) setFrameLimit:(unsigned long) limit;

// requests termination, the render loop asks -quitRequested and stops
- (void) quit;

- (BOOL) quitRequested;

// private, used by UIVideoGeneratorLayer: YES when the canvas should be wiped
// before the next frame
- (BOOL) takeClearRequest;

@end
