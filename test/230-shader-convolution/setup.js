var convolutionSource =
   "#version 100\n" +
   "precision mediump float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec2 texelSize;\n" +
   "uniform vec3 uKernel0;\n" +
   "uniform vec3 uKernel1;\n" +
   "uniform vec3 uKernel2;\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 c11 = texture2D(uTexture, vTextureCoord - texelSize);\n" +
   "   vec4 c12 = texture2D(uTexture, vec2(vTextureCoord.x, vTextureCoord.y - texelSize.y));\n" +
   "   vec4 c13 = texture2D(uTexture, vec2(vTextureCoord.x + texelSize.x, vTextureCoord.y - texelSize.y));\n" +
   "   vec4 c21 = texture2D(uTexture, vec2(vTextureCoord.x - texelSize.x, vTextureCoord.y));\n" +
   "   vec4 c22 = texture2D(uTexture, vTextureCoord);\n" +
   "   vec4 c23 = texture2D(uTexture, vec2(vTextureCoord.x + texelSize.x, vTextureCoord.y));\n" +
   "   vec4 c31 = texture2D(uTexture, vec2(vTextureCoord.x - texelSize.x, vTextureCoord.y + texelSize.y));\n" +
   "   vec4 c32 = texture2D(uTexture, vec2(vTextureCoord.x, vTextureCoord.y + texelSize.y));\n" +
   "   vec4 c33 = texture2D(uTexture, vTextureCoord + texelSize);\n" +
   "   gl_FragColor =\n" +
   "       c11 * uKernel0.x + c12 * uKernel0.y + c13 * uKernel0.z +\n" +
   "       c21 * uKernel1.x + c22 * uKernel1.y + c23 * uKernel1.z +\n" +
   "       c31 * uKernel2.x + c32 * uKernel2.y + c33 * uKernel2.z;\n" +
   "   gl_FragColor.a = c22.a;\n" +
   "}\n";
