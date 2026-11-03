#ifndef mulle_ui_video_generator_version_h__
#define mulle_ui_video_generator_version_h__

/*
 *  You can maintain this file with `mulle-project-version`
 *  version:  major, minor, patch
 */
#define MULLE_UI_VIDEO_GENERATOR_VERSION  ((0UL << 20) | (7 << 8) | 56)


static inline unsigned int   MulleUIVideoGenerator_get_version_major( void)
{
   return( MULLE_UI_VIDEO_GENERATOR_VERSION >> 20);
}


static inline unsigned int   MulleUIVideoGenerator_get_version_minor( void)
{
   return( (MULLE_UI_VIDEO_GENERATOR_VERSION >> 8) & 0xFFF);
}


static inline unsigned int   MulleUIVideoGenerator_get_version_patch( void)
{
   return( MULLE_UI_VIDEO_GENERATOR_VERSION & 0xFF);
}

#endif
