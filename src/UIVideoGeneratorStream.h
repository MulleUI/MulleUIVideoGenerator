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

#include <mulle-thread/mulle-atomic.h>


#define UIVideoGeneratorStreamMaxViewers  8


//
// One viewer, from the first byte of its request to the last byte that was
// handed to the kernel. `pending` is the frame currently going out; a viewer
// that still has one is skipped instead of queued, and the remainder is
// retried with the next frame, so a slow reader loses frames but keeps its
// connection.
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
// The object is thread safe, so the render thread, the encoder thread and the
// caster thread can all message it. The work is split over two
// MulleInvocationQueues: one turns a UIBitmapImage into JPEG bytes, one owns
// the sockets. Objects are handed over between them and the receiving thread
// gains access with MulleObjCTAOKnownThreadSafe. Each queue holds only a few
// frames, so a slow encoder or caster drops frames instead of queueing a
// backlog a viewer would see seconds later.
//
// Loopback only, and no authentication: a generator is a developer tool, not
// a service.
//
@interface UIVideoGeneratorStream : MulleObject < MulleObjCThreadSafe>
{
   int                                      _listenFD;
   unsigned short                           _port;
   struct UIVideoGeneratorStreamViewer      _viewers[ UIVideoGeneratorStreamMaxViewers];

   MulleInvocationQueue                     *_encoderQueue;
   MulleInvocationQueue                     *_casterQueue;

   mulle_atomic_pointer_t                   _viewerCount;    // written by the caster

   BOOL                                     _finished;
   BOOL                                     _encodeError;
}

+ (instancetype) streamWithPort:(NSUInteger) port;

// the port that was bound
- (NSUInteger) port;

//
// Stops the two queues and joins them. Send it when the run is over and before
// the process exits: the threads belong to this process, and the Objective-C
// runtime waits for them while it shuts down. A frame that is still going out
// is drained for a moment before the sockets close, bounded so a viewer that
// has stopped reading does not hold up the end of the run. Safe to send more
// than once.
//
- (void) finish;

//
// Hands the bitmap to the encoder queue and returns at once; the call takes
// ownership of the bitmap, whether the frame is encoded, dropped or the
// queues have stopped.
//
// Returns NO when the frame could not be handed over, or when the encoder
// already failed, which is the sticky error the caller stops the run on. A
// viewer that goes away is not an error, and without a connected viewer
// nothing is encoded.
//
- (BOOL) sendBitmap:(struct CGBitmap) bitmap;

@end
