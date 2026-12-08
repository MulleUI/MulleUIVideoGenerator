var colorMatrixSource =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec4 uRow0;\n" +
   "uniform vec4 uRow1;\n" +
   "uniform vec4 uRow2;\n" +
   "uniform vec4 uRow3;\n" +
   "uniform vec4 uOffset;\n" +
   "uniform float uAlpha;\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 c = texture2D(uTexture, vTextureCoord);\n" +
   "   if (uAlpha == 0.0)\n" +
   "   {\n" +
   "      gl_FragColor = c;\n" +
   "      return;\n" +
   "   }\n" +
   "   if (c.a > 0.0)\n" +
   "      c.rgb /= c.a;\n" +
   "   vec4 result;\n" +
   "   result.r = dot(uRow0, c) + uOffset.r;\n" +
   "   result.g = dot(uRow1, c) + uOffset.g;\n" +
   "   result.b = dot(uRow2, c) + uOffset.b;\n" +
   "   result.a = dot(uRow3, c) + uOffset.a;\n" +
   "   vec3 rgb = mix(c.rgb, result.rgb, uAlpha);\n" +
   "   rgb *= result.a;\n" +
   "   gl_FragColor = vec4(rgb, result.a);\n" +
   "}\n";
