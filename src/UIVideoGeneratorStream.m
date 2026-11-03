//
//  UIVideoGeneratorStream.m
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
#import "UIVideoGeneratorStream.h"

#import "import-private.h"

#import <MulleInvocationQueue/MulleInvocationQueue.h>

#ifdef __has_include
# if __has_include( "UIBitmapImage+JPGEncoder.h")
#  import "UIBitmapImage+JPGEncoder.h"
# endif
#endif

#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>


#define UIVideoGeneratorStreamBoundary        "mulleuivideogenerator"

//
// frames a queue may hold: one running and a couple waiting. More would only
// delay the picture a viewer sees.
//
#define UIVideoGeneratorStreamPipelineDepth   3

//
// how long the end of a run waits for a viewer that is behind to take the rest
// of the frame it already has. Shorter than the interval of a whole frame at
// 60 Hz would be pointless, longer would delay every run that ends with a
// viewer that has stopped reading for good.
//
#define UIVideoGeneratorStreamDrainTimeout    500


static char   streamResponse[] =
   "HTTP/1.0 200 OK\r\n"
   "Cache-Control: no-store, no-cache, must-revalidate\r\n"
   "Pragma: no-cache\r\n"
   "Content-Type: multipart/x-mixed-replace; boundary=" UIVideoGeneratorStreamBoundary "\r\n"
   "\r\n";


static void   closeViewer( struct UIVideoGeneratorStreamViewer *viewer)
{
   if( viewer->fd >= 0)
      close( viewer->fd);
   if( viewer->pending)
      mulle_free( viewer->pending);

   memset( viewer, 0, sizeof( *viewer));
   viewer->fd = -1;
}


//
// Only for the HTTP header, which is a few hundred bytes: a partial write here
// means the viewer is gone or wedged, and dropping it is the right answer.
//
static long   monotonicMilliseconds( void)
{
   struct timespec   now;

   clock_gettime( CLOCK_MONOTONIC, &now);
   return( (long) now.tv_sec * 1000L + (long) (now.tv_nsec / 1000000L));
}


static BOOL   sendAll( int fd, char *bytes, size_t length)
{
   ssize_t   written;

   while( length)
   {
      written = send( fd, bytes, length, 0);
      if( written <= 0)
         return( NO);

      bytes  += written;
      length -= (size_t) written;
   }
   return( YES);
}


@interface UIVideoGeneratorStream ()
- (void) pollViewers;
- (void) retryViewers;
- (void) drainViewers;
- (void) encodeImage:(UIBitmapImage *) image;
- (void) castData:(NSData *) data;
@end


@implementation UIVideoGeneratorStream

+ (instancetype) streamWithPort:(NSUInteger) port
{
   UIVideoGeneratorStream   *obj;

   obj = [self alloc];
   obj = [obj initWithPort:port];
   obj = [obj autorelease];
   return( obj);
}


- (instancetype) initWithPort:(NSUInteger) port
{
   struct sockaddr_in   address;
   NSUInteger           i;
   NSUInteger           configuration;
   int                  fd;
   int                  flags;
   int                  yes;

   self = [super init];
   if( ! self)
      return( nil);

   if( port == 0 || port > 65535)
   {
      [self release];
      return( nil);
   }

   //
   // a viewer that closes its tab must not kill the generator with SIGPIPE
   //
   signal( SIGPIPE, SIG_IGN);

   fd = socket( AF_INET, SOCK_STREAM, 0);
   if( fd < 0)
   {
      [self release];
      return( nil);
   }

   yes = 1;
   setsockopt( fd, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof( yes));

   memset( &address, 0, sizeof( address));
   address.sin_family      = AF_INET;
   address.sin_addr.s_addr = htonl( INADDR_LOOPBACK);
   address.sin_port        = htons( (unsigned short) port);

   if( bind( fd, (struct sockaddr *) &address, sizeof( address)) < 0 ||
       listen( fd, 4) < 0)
   {
      fprintf( stderr,
               "MulleUIVideoGenerator: could not serve on port %u: %s\n",
               (unsigned int) port,
               strerror( errno));
      close( fd);
      [self release];
      return( nil);
   }

   flags = fcntl( fd, F_GETFL, 0);
   fcntl( fd, F_SETFL, flags | O_NONBLOCK);

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      _viewers[ i].fd = -1;

   _listenFD = fd;
   _port     = (unsigned short) port;

   //
   // terminate has to wait for the invocations that are already queued, or a
   // final frame could be lost when a run ends
   //
   configuration = MulleInvocationQueueCatchesExceptions
                   | MulleInvocationQueueTerminateWaitsForCompletion;

   _encoderQueue = [[MulleInvocationQueue invocationQueueWithCapacity:0
                                                       configuration:configuration] retain];
   _casterQueue  = [[MulleInvocationQueue invocationQueueWithCapacity:0
                                                       configuration:configuration] retain];
   if( ! _encoderQueue || ! _casterQueue)
   {
      fprintf( stderr, "MulleUIVideoGenerator: could not create the stream queues\n");
      [self release];
      return( nil);
   }

   [_encoderQueue start];
   [_casterQueue start];
   return( self);
}


- (void) dealloc
{
   [self finish];

   [_encoderQueue release];
   [_casterQueue release];
   [super dealloc];
}


- (NSUInteger) port
{
   return( _port);
}


//
// The queues are terminated and not just released: terminate joins the
// execution threads. Closing the sockets happens after that, so the caster is
// not using a descriptor that is already gone, and this thread may touch the
// sockets for the drain.
//
- (void) finish
{
   NSUInteger   i;

   if( _finished)
      return;
   _finished = YES;

   [_encoderQueue terminate];
   [_casterQueue terminate];

   //
   // a frame that was half out when the run ended would otherwise be cut off
   // by the close below, leaving the viewer with a truncated part
   //
   [self drainViewers];

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      closeViewer( &_viewers[ i]);

   if( _listenFD >= 0)
      close( _listenFD);
   _listenFD = -1;
}


//
// More viewers than slots are closed instead of queued: the viewer that gets a
// slot is the one that connected first, and the browser can simply reload.
//
// Runs on the caster queue.
//
- (void) acceptViewers
{
   struct sockaddr_in   address;
   socklen_t            length;
   NSUInteger           i;
   int                  fd;
   int                  flags;

   for( ;;)
   {
      length = sizeof( address);
      fd     = accept( _listenFD, (struct sockaddr *) &address, &length);
      if( fd < 0)
         return;

      for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
         if( _viewers[ i].fd < 0)
            break;

      if( i == UIVideoGeneratorStreamMaxViewers)
      {
         close( fd);
         continue;
      }

      flags = fcntl( fd, F_GETFL, 0);
      fcntl( fd, F_SETFL, flags | O_NONBLOCK);

      memset( &_viewers[ i], 0, sizeof( _viewers[ i]));
      _viewers[ i].fd = fd;
   }
}


//
// A viewer counts as served once its request is complete. The path is not
// looked at: every request gets the same stream, which is all this server has.
//
- (void) readRequests
{
   struct UIVideoGeneratorStreamViewer   *viewer;
   char                                  buffer[ 1025];
   ssize_t                               length;
   NSUInteger                            i;

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
   {
      viewer = &_viewers[ i];
      if( viewer->fd < 0 || viewer->responded)
         continue;

      length = recv( viewer->fd, buffer, sizeof( buffer) - 1, 0);
      if( length == 0)
      {
         closeViewer( viewer);
         continue;
      }
      if( length < 0)
      {
         if( errno != EAGAIN && errno != EWOULDBLOCK)
            closeViewer( viewer);
         continue;
      }

      buffer[ length] = 0;
      if( ! strstr( buffer, "\r\n\r\n"))
         continue;

      if( ! sendAll( viewer->fd, streamResponse, strlen( streamResponse)))
      {
         closeViewer( viewer);
         continue;
      }
      viewer->responded = YES;
   }
}


- (void) updateViewerCount
{
   NSUInteger   i;
   NSUInteger   count;

   count = 0;
   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      if( _viewers[ i].fd >= 0 && _viewers[ i].responded)
         count++;

   _mulle_atomic_pointer_write( &_viewerCount, (void *) (uintptr_t) count);
}


- (void) flushViewer:(struct UIVideoGeneratorStreamViewer *) viewer
{
   ssize_t   written;

   while( viewer->pendingOffset < viewer->pendingLength)
   {
      written = send( viewer->fd,
                      viewer->pending + viewer->pendingOffset,
                      viewer->pendingLength - viewer->pendingOffset,
                      0);
      if( written <= 0)
      {
         if( written < 0 && (errno == EAGAIN || errno == EWOULDBLOCK))
            return;
         closeViewer( viewer);
         return;
      }
      viewer->pendingOffset += (size_t) written;
   }

   mulle_free( viewer->pending);
   viewer->pending       = NULL;
   viewer->pendingLength = 0;
   viewer->pendingOffset = 0;
}


//
// Finishes the frame that is still going out. A viewer that stopped on EAGAIN
// keeps its `pending` buffer, and without this it would be skipped by every
// following frame and never get anything again. Skipping a stalled viewer may
// cost it pictures, never its connection.
//
- (void) retryViewers
{
   struct UIVideoGeneratorStreamViewer   *viewer;
   NSUInteger                            i;

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
   {
      viewer = &_viewers[ i];
      if( viewer->fd < 0 || ! viewer->pending)
         continue;

      [self flushViewer:viewer];
   }
}


//
// Waits a bounded moment for the viewers that still have bytes to send, then
// gives up. Only called after the queues are joined, so no caster thread is
// using the sockets while this polls them.
//
- (void) drainViewers
{
   struct UIVideoGeneratorStreamViewer   *viewers[ UIVideoGeneratorStreamMaxViewers];
   struct UIVideoGeneratorStreamViewer   *viewer;
   struct pollfd                         fds[ UIVideoGeneratorStreamMaxViewers];
   long                                  start;
   long                                  remaining;
   NSUInteger                            i;
   NSUInteger                            n;
   int                                   rc;

   start = monotonicMilliseconds();
   for( ;;)
   {
      n = 0;
      for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      {
         viewer = &_viewers[ i];
         if( viewer->fd < 0 || ! viewer->pending)
            continue;

         viewers[ n]     = viewer;
         fds[ n].fd      = viewer->fd;
         fds[ n].events  = POLLOUT;
         fds[ n].revents = 0;
         n++;
      }

      if( ! n)
         return;

      remaining = UIVideoGeneratorStreamDrainTimeout - (monotonicMilliseconds() - start);
      if( remaining <= 0)
         return;

      rc = poll( fds, (nfds_t) n, (int) remaining);
      if( rc < 0)
      {
         if( errno == EINTR)
            continue;
         return;
      }
      if( rc == 0)
         return;

      for( i = 0; i < n; i++)
         if( fds[ i].revents)
            [self flushViewer:viewers[ i]];
   }
}


//
// The JPEG is copied into a buffer per viewer, because each connection has its
// own position in the stream.
//
- (void) sendJPEG:(void *) bytes
           length:(NSUInteger) length
{
   struct UIVideoGeneratorStreamViewer   *viewer;
   char                                  header[ 128];
   NSUInteger                            i;
   size_t                                frameLength;
   size_t                                headerLength;

   headerLength = (size_t) snprintf( header, sizeof( header),
                                     "--%s\r\n"
                                     "Content-Type: image/jpeg\r\n"
                                     "Content-Length: %lu\r\n"
                                     "\r\n",
                                     UIVideoGeneratorStreamBoundary,
                                     (unsigned long) length);
   frameLength = headerLength + length + 2;

   //
   // clear what a slow viewer still owes the socket before offering it the new
   // picture, so the frame in flight cannot wedge the connection
   //
   [self retryViewers];

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
   {
      viewer = &_viewers[ i];
      if( viewer->fd < 0 || ! viewer->responded)
         continue;

      //
      // still sending the previous frame after the retry: skip this one. A
      // live stream wants the newest picture, not a backlog of every picture
      // produced.
      //
      if( viewer->pending)
         continue;

      viewer->pending = mulle_malloc( frameLength);
      if( ! viewer->pending)
      {
         closeViewer( viewer);
         continue;
      }

      memcpy( viewer->pending, header, headerLength);
      memcpy( viewer->pending + headerLength, bytes, length);
      viewer->pending[ frameLength - 2] = '\r';
      viewer->pending[ frameLength - 1] = '\n';
      viewer->pendingLength = frameLength;
      viewer->pendingOffset = 0;

      [self flushViewer:viewer];
   }
}


- (BOOL) sendBitmap:(struct CGBitmap) bitmap
{
   UIBitmapImage   *image;

   if( _finished || _encodeError)
   {
      CGBitmapDone( bitmap);
      return( NO);
   }

   //
   // only the caster knows about viewers. Poll it until one shows up, so a
   // viewer can connect to an idle generator. A queued frame polls anyway, in
   // -castData:.
   //
   if( ! _mulle_atomic_pointer_read( &_viewerCount))
   {
      CGBitmapDone( bitmap);
      if( ! [_casterQueue numberOfInvocations])
         [_casterQueue addInvocation:[NSInvocation mulleInvocationWithTarget:self
                                                                   selector:@selector( pollViewers)]];
      return( YES);
   }

   //
   // the encoder runs ahead of the caster on a big canvas. A queue full of
   // screenshots would show a viewer pictures from seconds ago, so the frame is
   // dropped instead
   //
   if( [_encoderQueue numberOfInvocations] >= UIVideoGeneratorStreamPipelineDepth)
   {
      CGBitmapDone( bitmap);
      return( YES);
   }

   //
   // freeWhenDone:YES makes the image the owner of the screenshot
   //
   image = [UIBitmapImage imageWithBitmap:bitmap
                             freeWhenDone:YES];
   if( ! image)
      return( NO);

   //
   // the encoder thread gains access with the same strategy, so this pair does
   // nothing for a thread safe object - it documents the hand over
   //
   [image mulleRelinquishAccessWithTAOStrategy:MulleObjCTAOKnownThreadSafe];

   [_encoderQueue addInvocation:[NSInvocation mulleInvocationWithTarget:self
                                                               selector:@selector( encodeImage:)
                                                                 object:image]];
   return( YES);
}



//
// Encoder queue. The image is thread safe, so gaining access is a formality
// here, but it is what the hand over requires and it autoreleases the image in
// this thread's pool.
//
- (void) encodeImage:(UIBitmapImage *) image
{
   NSData             *data;
   struct mulle_data  jpeg;

   [image mulleGainAccessWithTAOStrategy:MulleObjCTAOKnownThreadSafe];

   jpeg = [image JPGCData];
   if( ! jpeg.bytes || ! jpeg.length)
   {
      _encodeError = YES;
      return;
   }

   data = [NSData dataWithBytesNoCopy:jpeg.bytes
                               length:jpeg.length
                         freeWhenDone:YES];
   if( ! data)
   {
      mulle_free( jpeg.bytes);
      _encodeError = YES;
      return;
   }

   //
   // the caster is behind, so this picture would go out stale: drop it
   //
   if( [_casterQueue numberOfInvocations] >= UIVideoGeneratorStreamPipelineDepth)
      return;

   [data mulleRelinquishAccessWithTAOStrategy:MulleObjCTAOKnownThreadSafe];

   [_casterQueue addInvocation:[NSInvocation mulleInvocationWithTarget:self
                                                              selector:@selector( castData:)
                                                                object:data]];
}



//
// Caster queue, shared with -castData: only this queue touches the sockets.
//
- (void) pollViewers
{
   [self acceptViewers];
   [self readRequests];
   [self updateViewerCount];
}


//
// Caster queue. The data is thread safe as well, so the gain only hands it
// into this thread's pool.
//
- (void) castData:(NSData *) data
{
   [data mulleGainAccessWithTAOStrategy:MulleObjCTAOKnownThreadSafe];

   [self acceptViewers];
   [self readRequests];
   [self updateViewerCount];
   [self sendJPEG:(void *) [data bytes]
           length:[data length]];
}

@end
