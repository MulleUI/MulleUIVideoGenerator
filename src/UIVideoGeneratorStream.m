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

#ifdef __has_include
# if __has_include( "UIBitmapImage+JPGEncoder.h")
#  import "UIBitmapImage+JPGEncoder.h"
# endif
#endif

#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>


#define UIVideoGeneratorStreamBoundary   "mulleuivideogenerator"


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
   return( self);
}


- (void) dealloc
{
   NSUInteger   i;

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      closeViewer( &_viewers[ i]);

   if( _listenFD >= 0)
      close( _listenFD);

   [super dealloc];
}


- (NSUInteger) port
{
   return( _port);
}


//
// More viewers than slots are closed instead of queued: the viewer that gets a
// slot is the one that connected first, and the browser can simply reload.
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
// The JPEG is encoded once and copied into a buffer per viewer, because each
// connection has its own position in the stream.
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

   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
   {
      viewer = &_viewers[ i];
      if( viewer->fd < 0 || ! viewer->responded)
         continue;

      //
      // still sending the previous frame: skip this one. A live stream wants
      // the newest picture, not a backlog of every picture produced.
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
   struct mulle_data   data;
   UIBitmapImage       *image;
   NSUInteger          i;
   BOOL                hasViewer;

   //
   // no thread and no queue: the sockets are worked on the render thread, once
   // per emitted frame, which is also the rate a viewer wants
   //
   [self acceptViewers];
   [self readRequests];

   hasViewer = NO;
   for( i = 0; i < UIVideoGeneratorStreamMaxViewers; i++)
      if( _viewers[ i].fd >= 0 && _viewers[ i].responded)
         hasViewer = YES;

   if( ! hasViewer)
      return( YES);

   image = [UIBitmapImage imageWithBitmap:bitmap
                             freeWhenDone:NO];
   if( ! image)
      return( NO);

   data = [image JPGCData];
   if( ! data.length)
      return( NO);

   [self sendJPEG:data.bytes
           length:data.length];
   mulle_free( data.bytes);
   return( YES);
}

@end
