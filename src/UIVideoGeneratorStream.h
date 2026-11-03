//
//  UIVideoGeneratorStream.h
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


#define UIVideoGeneratorStreamMaxViewers  8


//
// One viewer, from the first byte of its request to the last byte that was
// handed to the kernel. `pending` is the frame currently going out; a viewer
// that still has one is skipped instead of queued.
//
struct UIVideoGeneratorStreamViewer
{
   int      fd;
   BOOL     responded;
   char     *pending;
   size_t   pendingLength;
   size_t   pendingOffset;
};


//
// Serves the emitted frames to a browser as one MJPEG stream
// (`multipart/x-mixed-replace`). Each frame is a JPEG, the same encoding a
// movie frame gets, so a viewer and an AVI file show the same pixels.
//
// Loopback only, and no authentication: a generator is a developer tool, not
// a service. Every socket is non-blocking and worked on the render thread, so
// a viewer that stops reading slows nothing down; it is served the next frame
// it is ready for, or skipped.
//
@interface UIVideoGeneratorStream : MulleObject
{
   int                                      _listenFD;
   unsigned short                           _port;
   struct UIVideoGeneratorStreamViewer      _viewers[ UIVideoGeneratorStreamMaxViewers];
}

+ (instancetype) streamWithPort:(NSUInteger) port;

// the port that was bound
- (NSUInteger) port;

//
// Encodes the bitmap as one JPEG and hands it to every viewer that is ready.
// Returns NO when the frame could not be encoded; a viewer that goes away is
// not an error. Without a connected viewer nothing is encoded.
//
- (BOOL) sendBitmap:(struct CGBitmap) bitmap;

@end
