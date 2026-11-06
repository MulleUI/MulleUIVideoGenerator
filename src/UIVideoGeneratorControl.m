//
//  UIVideoGeneratorControl.m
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
#import "UIVideoGeneratorControl.h"

#import "import-private.h"


@implementation UIVideoGeneratorControl

- (instancetype) init
{
   self = [super init];
   if( self)
   {
      _automaticEmission = YES;
      _clearsFramebuffer  = YES;
   }
   return( self);
}


- (void) beginFrameWithFrame:(NSUInteger) frame
                        time:(double) time
                         fps:(double) fps
{
   _emitRequested = NO;
   _holdRequested = NO;
   _frame         = frame;
   _time          = time;
   _fps           = fps;
}


- (NSUInteger) frame
{
   return( _frame);
}


- (double) time
{
   return( _time);
}


- (double) fps
{
   return( _fps);
}


- (BOOL) shouldEmitFrame
{
   if( _holdRequested)
      return( NO);
   return( _emitRequested || _automaticEmission);
}


- (void) emit
{
   _emitRequested = YES;
   _holdRequested = NO;
}


- (void) hold
{
   _holdRequested = YES;
}


- (BOOL) clearsFramebuffer
{
   return( _clearsFramebuffer);
}


- (void) setClearsFramebuffer:(BOOL) flag
{
   _clearsFramebuffer = flag;
}


- (void) clear
{
   _clearRequested = YES;
}


- (BOOL) automaticEmission
{
   return( _automaticEmission);
}


- (void) setAutomaticEmission:(BOOL) flag
{
   _automaticEmission = flag;
}


- (unsigned long) frameLimit
{
   return( _frameLimit);
}


- (void) setFrameLimit:(unsigned long) limit
{
   _frameLimit = limit;
}


- (void) quit
{
   _quitRequested = YES;
}


- (BOOL) quitRequested
{
   return( _quitRequested);
}


//
// One answer per frame: a one-shot request survives until the next frame and
// is then forgotten, the automatic setting applies to every frame.
//
- (BOOL) takeClearRequest
{
   BOOL   flag;

   flag            = _clearRequested || _clearsFramebuffer;
   _clearRequested = NO;
   return( flag);
}

@end
