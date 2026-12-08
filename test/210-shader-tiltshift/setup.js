var tiltShiftSource =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform float blur;\n" +
   "uniform float gradientBlur;\n" +
   "uniform vec2 start;\n" +
   "uniform vec2 end;\n" +
   "uniform vec2 delta;\n" +
   "uniform vec2 texSize;\n" +
   "\n" +
   "float random(vec3 scale, float seed)\n" +
   "{\n" +
   "    return fract(sin(dot(gl_FragCoord.xyz + seed, scale)) * 43758.5453 + seed);\n" +
   "}\n" +
   "\n" +
   "void main(void)\n" +
   "{\n" +
   "    vec4 color = vec4(0.0);\n" +
   "    float total = 0.0;\n" +
   "\n" +
   "    float offset = random(vec3(12.9898, 78.233, 151.7182), 0.0);\n" +
   "    vec2 normal = normalize(vec2(start.y - end.y, end.x - start.x));\n" +
   "    float radius = smoothstep(0.0, 1.0, abs(dot(vTextureCoord * texSize - start, normal)) / gradientBlur) * blur;\n" +
   "\n" +
   "    for (float t = -30.0; t <= 30.0; t++)\n" +
   "    {\n" +
   "        float percent = (t + offset - 0.5) / 30.0;\n" +
   "        float weight = 1.0 - abs(percent);\n" +
   "        vec4 sample = texture2D(uTexture, vTextureCoord + delta / texSize * percent * radius);\n" +
   "        sample.rgb *= sample.a;\n" +
   "        color += sample * weight;\n" +
   "        total += weight;\n" +
   "    }\n" +
   "\n" +
   "    color /= total;\n" +
   "    color.rgb /= color.a + 0.00001;\n" +
   "\n" +
   "    gl_FragColor = color;\n" +
   "}\n";
