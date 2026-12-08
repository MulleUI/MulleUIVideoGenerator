//
// Shader sources for demo/pixi-filters.js.
//
// The filters are adapted from PixiJS Filters, MIT licensed.
// See demo/LICENSES/PixiJS-Filters.txt.
//

var ctx    = $('ctx');
var canvas = ctx.canvas;

var scene;
var displacementMap;
var filteredLayer;
var tempLayer;
var paddedScene;
var shadowLayer;
var filterPadding = 16;

if( ! scene)
   scene = ctx.createLayer( canvas.width, canvas.height);

if( ! filteredLayer)
   filteredLayer = ctx.createLayer( canvas.width, canvas.height);

if( ! tempLayer)
   tempLayer = ctx.createLayer( canvas.width, canvas.height);

if( ! paddedScene)
   paddedScene = ctx.createLayer( canvas.width + filterPadding * 2,
                                  canvas.height + filterPadding * 2);

if( ! shadowLayer)
   shadowLayer = ctx.createLayer( canvas.width + filterPadding * 2,
                                  canvas.height + filterPadding * 2);

if( ! displacementMap)
{
   displacementMap = ctx.createLayer( 4, 512);

   var data = [];
   var offset;
   var red;
   var green;
   var seed = 1;
   var x;
   var y;

   for( y = 0; y < 512; y++)
   {
      if( y % 48 === 0)
      {
         seed = ( seed * 1664525 + 1013904223) >>> 0;
         offset = ( seed % 512) - 256;
         red = offset > 0 ? offset : 0;
         green = offset < 0 ? -offset : 0;
      }

      for( x = 0; x < 4; x++)
         data.push( red, green, 0, 255);
   }

   ctx.setTarget( displacementMap);
      ctx.putImageData( { width: 4, height: 512, data: data }, 0, 0);
   ctx.setTarget( null);
}


var pixiFilters = {};

pixiFilters.crt =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec4 uLine;\n" +
   "uniform vec2 uNoise;\n" +
   "uniform vec3 uVignette;\n" +
   "uniform float uSeed;\n" +
   "uniform float uTime;\n" +
   "uniform vec2 uDimensions;\n" +
   "uniform vec4 uInputSize;\n" +
   "const float SQRT_2 = 1.414213;\n" +
   "float rand(vec2 co)\n" +
   "{\n" +
   "   return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);\n" +
   "}\n" +
   "float vignette(vec3 co, vec2 coord)\n" +
   "{\n" +
   "   float outter = SQRT_2 - uVignette[0] * SQRT_2;\n" +
   "   vec2 dir = vec2(0.5) - coord;\n" +
   "   dir.y *= uDimensions.y / uDimensions.x;\n" +
   "   float darker = clamp((outter - length(dir) * SQRT_2) / (0.00001 + uVignette[2] * SQRT_2), 0.0, 1.0);\n" +
   "   return darker + (1.0 - darker) * (1.0 - uVignette[1]);\n" +
   "}\n" +
   "float noise(vec2 coord)\n" +
   "{\n" +
   "   vec2 pixelCoord = coord * uInputSize.xy;\n" +
   "   pixelCoord.x = floor(pixelCoord.x / uNoise[1]);\n" +
   "   pixelCoord.y = floor(pixelCoord.y / uNoise[1]);\n" +
   "   return (rand(pixelCoord * uNoise[1] * uSeed) - 0.5) * uNoise[0];\n" +
   "}\n" +
   "vec3 interlaceLines(vec3 co, vec2 coord)\n" +
   "{\n" +
   "   vec3 color = co;\n" +
   "   float curvature = uLine[0];\n" +
   "   float lineWidth = uLine[1];\n" +
   "   float lineContrast = uLine[2];\n" +
   "   float verticalLine = uLine[3];\n" +
   "   vec2 dir = vec2(coord * uInputSize.xy / uDimensions - 0.5);\n" +
   "   float _c = curvature > 0. ? curvature : 1.;\n" +
   "   float k = curvature > 0. ? (length(dir * dir) * 0.25 * _c * _c + 0.935 * _c) : 1.;\n" +
   "   vec2 uv = dir * k;\n" +
   "   float v = verticalLine > 0.5 ? uv.x * uDimensions.x : uv.y * uDimensions.y;\n" +
   "   v *= min(1.0, 2.0 / lineWidth) / _c;\n" +
   "   float j = 1. + cos(v * 1.2 - uTime) * 0.5 * lineContrast;\n" +
   "   color *= j;\n" +
   "   float segment = verticalLine > 0.5 ? mod((dir.x + .5) * uDimensions.x, 4.) : mod((dir.y + .5) * uDimensions.y, 4.);\n" +
   "   color *= 0.99 + ceil(segment) * 0.015;\n" +
   "   return color;\n" +
   "}\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 finalColor = texture2D(uTexture, vTextureCoord);\n" +
   "   vec2 coord = vTextureCoord * uInputSize.xy / uDimensions;\n" +
   "   if (uNoise[0] > 0.0 && uNoise[1] > 0.0)\n" +
   "   {\n" +
   "      float n = noise(vTextureCoord);\n" +
   "      finalColor += vec4(n, n, n, finalColor.a);\n" +
   "   }\n" +
   "   if (uVignette[0] > 0.)\n" +
   "   {\n" +
   "      float v = vignette(finalColor.rgb, coord);\n" +
   "      finalColor *= vec4(v, v, v, finalColor.a);\n" +
   "   }\n" +
   "   if (uLine[1] > 0.0)\n" +
   "   {\n" +
   "      finalColor = vec4(interlaceLines(finalColor.rgb, vTextureCoord), finalColor.a);\n" +
   "   }\n" +
   "   gl_FragColor = finalColor;\n" +
   "}\n";


pixiFilters.zoom =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform float uStrength;\n" +
   "uniform vec2 uCenter;\n" +
   "uniform vec2 uRadii;\n" +
   "uniform vec4 uInputSize;\n" +
   "const int MAX_KERNEL_SIZE = 8;\n" +
   "float rand(vec2 co, float seed)\n" +
   "{\n" +
   "   const float a = 12.9898;\n" +
   "   const float b = 78.233;\n" +
   "   const float c = 43758.5453;\n" +
   "   float dt = dot(co + seed, vec2(a, b));\n" +
   "   float sn = mod(dt, 3.14159);\n" +
   "   return fract(sin(sn) * c + seed);\n" +
   "}\n" +
   "void main(void)\n" +
   "{\n" +
   "   float minGradient = uRadii[0] * 0.3;\n" +
   "   float innerRadius = (uRadii[0] + minGradient * 0.5) / uInputSize.x;\n" +
   "   float gradient = uRadii[1] * 0.3;\n" +
   "   float radius = (uRadii[1] - gradient * 0.5) / uInputSize.x;\n" +
   "   float countLimit = float(MAX_KERNEL_SIZE);\n" +
   "   vec2 dir = vec2(uCenter.xy / uInputSize.xy - vTextureCoord);\n" +
   "   float dist = length(vec2(dir.x, dir.y * uInputSize.y / uInputSize.x));\n" +
   "   float strength = uStrength;\n" +
   "   float delta = 0.0;\n" +
   "   float gap;\n" +
   "   if (dist < innerRadius)\n" +
   "   {\n" +
   "      delta = innerRadius - dist;\n" +
   "      gap = minGradient;\n" +
   "   }\n" +
   "   else if (radius >= 0.0 && dist > radius)\n" +
   "   {\n" +
   "      delta = dist - radius;\n" +
   "      gap = gradient;\n" +
   "   }\n" +
   "   if (delta > 0.0)\n" +
   "   {\n" +
   "      float normalCount = gap / uInputSize.x;\n" +
   "      delta = (normalCount - delta) / normalCount;\n" +
   "      countLimit *= delta;\n" +
   "      strength *= delta;\n" +
   "      if (countLimit < 1.0)\n" +
   "      {\n" +
   "         gl_FragColor = texture2D(uTexture, vTextureCoord);\n" +
   "         return;\n" +
   "      }\n" +
   "   }\n" +
   "   float offset = rand(vTextureCoord, 0.0);\n" +
   "   float total = 0.0;\n" +
   "   vec4 color = vec4(0.0);\n" +
   "   dir *= strength;\n" +
   "   for (int i = 0; i < MAX_KERNEL_SIZE; i++)\n" +
   "   {\n" +
   "      float t = float(i);\n" +
   "      float percent = (t + offset) / float(MAX_KERNEL_SIZE);\n" +
   "      float weight = 4.0 * (percent - percent * percent);\n" +
   "      vec2 p = vTextureCoord + dir * percent;\n" +
   "      vec4 sample = texture2D(uTexture, p);\n" +
   "      color += sample * weight;\n" +
   "      total += weight;\n" +
   "      if (t > countLimit) break;\n" +
   "   }\n" +
   "   color /= total;\n" +
   "   gl_FragColor = color;\n" +
   "}\n";


pixiFilters.shockwave =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec2 uCenter;\n" +
   "uniform float uTime;\n" +
   "uniform float uSpeed;\n" +
   "uniform vec4 uWave;\n" +
   "uniform vec4 uInputSize;\n" +
   "uniform vec4 uInputClamp;\n" +
   "const float PI = 3.14159;\n" +
   "void main(void)\n" +
   "{\n" +
   "   float uAmplitude = uWave[0];\n" +
   "   float uWavelength = uWave[1];\n" +
   "   float uBrightness = uWave[2];\n" +
   "   float uRadius = uWave[3];\n" +
   "   float halfWavelength = uWavelength * 0.5 / uInputSize.x;\n" +
   "   float maxRadius = uRadius / uInputSize.x;\n" +
   "   float currentRadius = uTime * uSpeed / uInputSize.x;\n" +
   "   float valid = (maxRadius <= 0.0 || currentRadius <= maxRadius) ? 1.0 : 0.0;\n" +
   "   float fade = (maxRadius > 0.0) ? 1.0 - (currentRadius / maxRadius) * (currentRadius / maxRadius) : 1.0;\n" +
   "   vec2 dir = vec2(vTextureCoord - uCenter / uInputSize.xy);\n" +
   "   dir.y *= uInputSize.y / uInputSize.x;\n" +
   "   float dist = length(dir);\n" +
   "   vec2 diffUV = dir / max(dist, 0.00001);\n" +
   "   float diff = (dist - currentRadius) / halfWavelength;\n" +
   "   float p = 1.0 - diff * diff;\n" +
   "   float active = step(currentRadius - halfWavelength, dist) * step(dist, currentRadius + halfWavelength) * step(0.0, dist) * valid;\n" +
   "   float powDiff = 1.25 * sin(diff * PI) * p * (uAmplitude * fade) * active;\n" +
   "   vec2 offset = diffUV * powDiff / uInputSize.xy;\n" +
   "   vec4 color = texture2D(uTexture, vTextureCoord + offset);\n" +
   "   color.rgb *= 1.0 + (uBrightness - 1.0) * p * fade * active;\n" +
   "   gl_FragColor = color;\n" +
   "}\n";


pixiFilters.glitch =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform sampler2D uDisplacementMap;\n" +
   "uniform float uSeed;\n" +
   "uniform vec2 uDimensions;\n" +
   "uniform float uAspect;\n" +
   "uniform float uFillMode;\n" +
   "uniform float uOffset;\n" +
   "uniform float uDirection;\n" +
   "uniform vec2 uRed;\n" +
   "uniform vec2 uGreen;\n" +
   "uniform vec2 uBlue;\n" +
   "uniform vec4 uInputSize;\n" +
   "uniform vec4 uInputClamp;\n" +
   "const int TRANSPARENT = 0;\n" +
   "const int ORIGINAL = 1;\n" +
   "const int LOOP = 2;\n" +
   "const int CLAMP = 3;\n" +
   "const int MIRROR = 4;\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 finalColor;\n" +
   "   vec2 coord = (vTextureCoord * uInputSize.xy) / uDimensions;\n" +
   "   float sinDir = sin(uDirection);\n" +
   "   float cosDir = cos(uDirection);\n" +
   "   float cx = coord.x - 0.5;\n" +
   "   float cy = (coord.y - 0.5) * uAspect;\n" +
   "   float ny = (-sinDir * cx + cosDir * cy) / uAspect + 0.5;\n" +
   "   ny = ny > 1.0 ? 2.0 - ny : (ny < 0.0 ? -ny : ny);\n" +
   "   vec4 dc = texture2D(uDisplacementMap, vec2(0.5, ny));\n" +
   "   float displacement = (dc.r - dc.g) * (uOffset / uInputSize.x);\n" +
   "   coord = vTextureCoord + vec2(cosDir * displacement, sinDir * displacement * uAspect);\n" +
   "   int fillMode = int(uFillMode);\n" +
   "   float keep = 1.0;\n" +
   "   if (fillMode == CLAMP)\n" +
   "   {\n" +
   "      coord = clamp(coord, uInputClamp.xy, uInputClamp.zw);\n" +
   "   }\n" +
   "   else\n" +
   "   {\n" +
   "      if (coord.x > uInputClamp.z)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.x -= uInputClamp.z;\n" +
   "         else if (fillMode == MIRROR) coord.x = uInputClamp.z * 2.0 - coord.x;\n" +
   "      }\n" +
   "      else if (coord.x < uInputClamp.x)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.x += uInputClamp.z;\n" +
   "         else if (fillMode == MIRROR) coord.x *= -uInputClamp.z;\n" +
   "      }\n" +
   "      if (coord.y > uInputClamp.w)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.y -= uInputClamp.w;\n" +
   "         else if (fillMode == MIRROR) coord.y = uInputClamp.w * 2.0 - coord.y;\n" +
   "      }\n" +
   "      else if (coord.y < uInputClamp.y)\n" +
   "      {\n" +
   "         if (fillMode == TRANSPARENT) keep = 0.0;\n" +
   "         else if (fillMode == LOOP) coord.y += uInputClamp.w;\n" +
   "         else if (fillMode == MIRROR) coord.y *= -uInputClamp.w;\n" +
   "      }\n" +
   "   }\n" +
   "   finalColor.r = texture2D(uTexture, coord + uRed * (1.0 - uSeed * 0.4) / uInputSize.xy).r;\n" +
   "   finalColor.g = texture2D(uTexture, coord + uGreen * (1.0 - uSeed * 0.3) / uInputSize.xy).g;\n" +
   "   finalColor.b = texture2D(uTexture, coord + uBlue * (1.0 - uSeed * 0.2) / uInputSize.xy).b;\n" +
   "   finalColor.a = texture2D(uTexture, coord).a;\n" +
   "   gl_FragColor = finalColor * keep;\n" +
   "}\n";

pixiFilters.tiltShift =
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


pixiFilters.godray =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec4 filterArea;\n" +
   "uniform vec2 dimensions;\n" +
   "\n" +
   "uniform vec2 light;\n" +
   "uniform float parallel;\n" +
   "uniform float aspect;\n" +
   "\n" +
   "uniform float gain;\n" +
   "uniform float lacunarity;\n" +
   "uniform float time;\n" +
   "uniform float alpha;\n" +
   "\n" +
   "vec3 mod289(vec3 x)\n" +
   "{\n" +
   "    return x - floor(x * (1.0 / 289.0)) * 289.0;\n" +
   "}\n" +
   "vec4 mod289(vec4 x)\n" +
   "{\n" +
   "    return x - floor(x * (1.0 / 289.0)) * 289.0;\n" +
   "}\n" +
   "vec4 permute(vec4 x)\n" +
   "{\n" +
   "    return mod289(((x * 34.0) + 1.0) * x);\n" +
   "}\n" +
   "vec4 taylorInvSqrt(vec4 r)\n" +
   "{\n" +
   "    return 1.79284291400159 - 0.85373472095314 * r;\n" +
   "}\n" +
   "vec3 fade(vec3 t)\n" +
   "{\n" +
   "    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);\n" +
   "}\n" +
   "// Classic Perlin noise, periodic variant\n" +
   "float pnoise(vec3 P, vec3 rep)\n" +
   "{\n" +
   "    vec3 Pi0 = mod(floor(P), rep); // Integer part, modulo period\n" +
   "    vec3 Pi1 = mod(Pi0 + vec3(1.0), rep); // Integer part + 1, mod period\n" +
   "    Pi0 = mod289(Pi0);\n" +
   "    Pi1 = mod289(Pi1);\n" +
   "    vec3 Pf0 = fract(P); // Fractional part for interpolation\n" +
   "    vec3 Pf1 = Pf0 - vec3(1.0); // Fractional part - 1.0\n" +
   "    vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);\n" +
   "    vec4 iy = vec4(Pi0.yy, Pi1.yy);\n" +
   "    vec4 iz0 = Pi0.zzzz;\n" +
   "    vec4 iz1 = Pi1.zzzz;\n" +
   "    vec4 ixy = permute(permute(ix) + iy);\n" +
   "    vec4 ixy0 = permute(ixy + iz0);\n" +
   "    vec4 ixy1 = permute(ixy + iz1);\n" +
   "    vec4 gx0 = ixy0 * (1.0 / 7.0);\n" +
   "    vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;\n" +
   "    gx0 = fract(gx0);\n" +
   "    vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);\n" +
   "    vec4 sz0 = step(gz0, vec4(0.0));\n" +
   "    gx0 -= sz0 * (step(0.0, gx0) - 0.5);\n" +
   "    gy0 -= sz0 * (step(0.0, gy0) - 0.5);\n" +
   "    vec4 gx1 = ixy1 * (1.0 / 7.0);\n" +
   "    vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;\n" +
   "    gx1 = fract(gx1);\n" +
   "    vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);\n" +
   "    vec4 sz1 = step(gz1, vec4(0.0));\n" +
   "    gx1 -= sz1 * (step(0.0, gx1) - 0.5);\n" +
   "    gy1 -= sz1 * (step(0.0, gy1) - 0.5);\n" +
   "    vec3 g000 = vec3(gx0.x, gy0.x, gz0.x);\n" +
   "    vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);\n" +
   "    vec3 g010 = vec3(gx0.z, gy0.z, gz0.z);\n" +
   "    vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);\n" +
   "    vec3 g001 = vec3(gx1.x, gy1.x, gz1.x);\n" +
   "    vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);\n" +
   "    vec3 g011 = vec3(gx1.z, gy1.z, gz1.z);\n" +
   "    vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);\n" +
   "    vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));\n" +
   "    g000 *= norm0.x;\n" +
   "    g010 *= norm0.y;\n" +
   "    g100 *= norm0.z;\n" +
   "    g110 *= norm0.w;\n" +
   "    vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));\n" +
   "    g001 *= norm1.x;\n" +
   "    g011 *= norm1.y;\n" +
   "    g101 *= norm1.z;\n" +
   "    g111 *= norm1.w;\n" +
   "    float n000 = dot(g000, Pf0);\n" +
   "    float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));\n" +
   "    float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));\n" +
   "    float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));\n" +
   "    float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));\n" +
   "    float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));\n" +
   "    float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));\n" +
   "    float n111 = dot(g111, Pf1);\n" +
   "    vec3 fade_xyz = fade(Pf0);\n" +
   "    vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);\n" +
   "    vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);\n" +
   "    float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x);\n" +
   "    return 2.2 * n_xyz;\n" +
   "}\n" +
   "float turb(vec3 P, vec3 rep, float lacunarity, float gain)\n" +
   "{\n" +
   "    float sum = 0.0;\n" +
   "    float sc = 1.0;\n" +
   "    float totalgain = 1.0;\n" +
   "    for (float i = 0.0; i < 6.0; i++)\n" +
   "    {\n" +
   "        sum += totalgain * pnoise(P * sc, rep);\n" +
   "        sc *= lacunarity;\n" +
   "        totalgain *= gain;\n" +
   "    }\n" +
   "    return abs(sum);\n" +
   "}\n" +
   "\n" +
   "\n" +
   "void main(void) {\n" +
   "    vec2 coord = vTextureCoord * filterArea.xy / dimensions.xy;\n" +
   "\n" +
   "    float d;\n" +
   "\n" +
   "    if (parallel > 0.5) {\n" +
   "        float _cos = light.x;\n" +
   "        float _sin = light.y;\n" +
   "        d = (_cos * coord.x) + (_sin * coord.y * aspect);\n" +
   "    } else {\n" +
   "        float dx = coord.x - light.x / dimensions.x;\n" +
   "        float dy = (coord.y - light.y / dimensions.y) * aspect;\n" +
   "        float dis = sqrt(dx * dx + dy * dy) + 0.00001;\n" +
   "        d = dy / dis;\n" +
   "    }\n" +
   "\n" +
   "    vec3 dir = vec3(d, d, 0.0);\n" +
   "\n" +
   "    float noise = turb(dir + vec3(time, 0.0, 62.1 + time) * 0.05, vec3(480.0, 320.0, 480.0), lacunarity, gain);\n" +
   "    noise = mix(noise, 0.0, 0.3);\n" +
   "    //fade vertically.\n" +
   "    vec4 mist = vec4(noise, noise, noise, 1.0) * (1.0 - coord.y);\n" +
   "    mist.a = 1.0;\n" +
   "    // apply user alpha\n" +
   "    mist *= alpha;\n" +
   "\n" +
   "    gl_FragColor = texture2D(uTexture, vTextureCoord) + mist;\n" +
   "\n" +
   "}\n";

pixiFilters.colorMatrix =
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


pixiFilters.convolution =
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


pixiFilters.dropShadow =
   "#version 100\n" +
   "precision mediump float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform vec2 uTexel;\n" +
   "uniform vec2 uOffset;\n" +
   "uniform vec2 uSize;\n" +
   "uniform vec3 uColor;\n" +
   "uniform float uAlpha;\n" +
   "const int RADIUS = 2;\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec4 src = texture2D(uTexture, vTextureCoord);\n" +
   "   float shadow = 0.0;\n" +
   "   float total = 0.0;\n" +
   "   for (int y = -RADIUS; y <= RADIUS; y++)\n" +
   "   {\n" +
   "      for (int x = -RADIUS; x <= RADIUS; x++)\n" +
   "      {\n" +
   "         vec2 uv = vTextureCoord - uOffset / uSize +\n" +
   "                   vec2(float(x), float(y)) * uTexel;\n" +
   "         vec4 sampleColor = texture2D(uTexture, clamp(uv, vec2(0.0), vec2(1.0)));\n" +
   "         shadow += sampleColor.a;\n" +
   "         total += 1.0;\n" +
   "      }\n" +
   "   }\n" +
   "   shadow /= total;\n" +
   "   vec4 shadowColor = vec4(uColor, shadow * uAlpha);\n" +
   "   gl_FragColor = src + shadowColor * (1.0 - src.a);\n" +
   "}\n";


pixiFilters.ascii =
   "#version 100\n" +
   "precision highp float;\n" +
   "varying vec2 vTextureCoord;\n" +
   "uniform sampler2D uTexture;\n" +
   "uniform float uSize;\n" +
   "uniform vec3 uColor;\n" +
   "uniform float uReplaceColor;\n" +
   "uniform vec4 uInputSize;\n" +
   "vec2 mapCoord(vec2 coord)\n" +
   "{\n" +
   "   coord *= uInputSize.xy;\n" +
   "   coord += uInputSize.zw;\n" +
   "   return coord;\n" +
   "}\n" +
   "vec2 unmapCoord(vec2 coord)\n" +
   "{\n" +
   "   coord -= uInputSize.zw;\n" +
   "   coord /= uInputSize.xy;\n" +
   "   return coord;\n" +
   "}\n" +
   "vec2 pixelate(vec2 coord, vec2 size)\n" +
   "{\n" +
   "   return floor(coord / size) * size;\n" +
   "}\n" +
   "vec2 getMod(vec2 coord, vec2 size)\n" +
   "{\n" +
   "   return mod(coord, size) / size;\n" +
   "}\n" +
   "float character(float n, vec2 p)\n" +
   "{\n" +
   "   p = floor(p * vec2(4.0, 4.0) + 2.5);\n" +
   "   if (clamp(p.x, 0.0, 4.0) == p.x)\n" +
   "   {\n" +
   "      if (clamp(p.y, 0.0, 4.0) == p.y)\n" +
   "      {\n" +
   "         if (int(mod(n / exp2(p.x + 5.0 * p.y), 2.0)) == 1) return 1.0;\n" +
   "      }\n" +
   "   }\n" +
   "   return 0.0;\n" +
   "}\n" +
   "void main(void)\n" +
   "{\n" +
   "   vec2 coord = mapCoord(vTextureCoord);\n" +
   "   vec2 pixCoord = pixelate(coord, vec2(uSize));\n" +
   "   pixCoord = unmapCoord(pixCoord);\n" +
   "   vec4 color = texture2D(uTexture, pixCoord);\n" +
   "   float gray = 0.3 * color.r + 0.59 * color.g + 0.11 * color.b;\n" +
   "   float n = 65536.0;\n" +
   "   if (gray > 0.2) n = 65600.0;\n" +
   "   if (gray > 0.3) n = 332772.0;\n" +
   "   if (gray > 0.4) n = 15255086.0;\n" +
   "   if (gray > 0.5) n = 23385164.0;\n" +
   "   if (gray > 0.6) n = 15252014.0;\n" +
   "   if (gray > 0.7) n = 13199452.0;\n" +
   "   if (gray > 0.8) n = 11512810.0;\n" +
   "   vec2 modd = getMod(coord, vec2(uSize));\n" +
   "   vec4 finalColor = (uReplaceColor > 0.5 ? vec4(uColor, 1.0) : color) * character(n, vec2(-1.0) + modd * 2.0);\n" +
   "   gl_FragColor = finalColor;\n" +
   "}\n";


function pixiTiltShiftUniforms( width, height, axis)
{
   var uniforms = {};

   uniforms.blur         = 8.0;
   uniforms.gradientBlur = Math.max( 24.0, height * 0.35);
   uniforms.start        = [ 0.0, height * 0.5 ];
   uniforms.end          = [ width, height * 0.5 ];
   uniforms.texSize      = [ width, height ];
   uniforms.delta        = axis === 0 ? [ 1.0, 0.0 ] : [ 0.0, 1.0 ];

   return( uniforms);
}


function pixiFilterUniforms( name, width, height, time)
{
   var uniforms = {};

   if( name === "crt")
   {
      uniforms.uLine     = [ 1.0, 1.0, 0.25, 0.0 ];
      uniforms.uNoise    = [ 0.15, 1.0 ];
      uniforms.uVignette = [ 0.3, 1.0, 0.3 ];
      uniforms.uSeed     = ( time * 13.0) % 100.0;
      uniforms.uTime     = time;
   }
   else if( name === "zoom")
   {
      uniforms.uStrength = 0.22 + 0.06 * Math.sin( time * 1.3);
      uniforms.uCenter   = [ width * 0.5, height * 0.5 ];
      uniforms.uRadii    = [ 0.0, -1.0 ];
   }
   else if( name === "shockwave")
   {
      uniforms.uTime   = ( time % 2.0) * 2.0;
      uniforms.uSpeed  = 500.0;
      uniforms.uCenter = [ width * 0.5, height * 0.5 ];
      uniforms.uWave   = [ 50.0, 80.0, 1.0, -1.0 ];
   }
   else if( name === "glitch")
   {
      uniforms.uDisplacementMap = {
         image: displacementMap,
         filter: "nearest",
         wrap: "clamp"
      };
      uniforms.uSeed      = ( time * 0.37) % 1.0;
      uniforms.uAspect    = height / width;
      uniforms.uFillMode  = 0.0;
      uniforms.uOffset    = 100.0;
      uniforms.uDirection = 0.0;
      uniforms.uRed       = [ 2.0, 0.0 ];
      uniforms.uGreen     = [ 0.0, 0.0 ];
      uniforms.uBlue      = [ -2.0, 0.0 ];
   }
   else if( name === "godray")
   {
      var angle = ( 30.0 + 15.0 * Math.sin( time * 0.7)) * Math.PI / 180.0;

      uniforms.filterArea = [ width, height, 0.0, 0.0 ];
      uniforms.dimensions = [ width, height ];
      uniforms.light      = [ Math.cos( angle), Math.sin( angle) ];
      uniforms.parallel   = 1.0;
      uniforms.aspect     = height / width;
      uniforms.gain       = 0.5;
      uniforms.lacunarity = 2.5;
      uniforms.time       = time;
      uniforms.alpha      = 0.8;
   }
   else if( name === "colorMatrix")
   {
      uniforms.uRow0  = [ 0.393, 0.769, 0.189, 0.0 ];
      uniforms.uRow1  = [ 0.349, 0.686, 0.168, 0.0 ];
      uniforms.uRow2  = [ 0.272, 0.534, 0.131, 0.0 ];
      uniforms.uRow3  = [ 0.0, 0.0, 0.0, 1.0 ];
      uniforms.uOffset = [ 0.0, 0.0, 0.0, 0.0 ];
      uniforms.uAlpha = 1.0;
   }
   else if( name === "convolution")
   {
      uniforms.texelSize = [ 1.0 / width, 1.0 / height ];
      uniforms.uKernel0  = [ -1.0, -1.0, -1.0 ];
      uniforms.uKernel1  = [ -1.0, 8.0, -1.0 ];
      uniforms.uKernel2  = [ -1.0, -1.0, -1.0 ];
   }
   else if( name === "dropShadow")
   {
      var paddedWidth  = width + filterPadding * 2;
      var paddedHeight = height + filterPadding * 2;

      uniforms.uTexel  = [ 1.0 / paddedWidth, 1.0 / paddedHeight ];
      uniforms.uOffset = [ 8.0, 8.0 ];
      uniforms.uSize   = [ paddedWidth, paddedHeight ];
      uniforms.uColor  = [ 0.10, 0.65, 1.0 ];
      uniforms.uAlpha  = 0.65;
   }
   else if( name === "ascii")
   {
      uniforms.uSize         = 16.0;
      uniforms.uColor        = [ 1.0, 1.0, 1.0 ];
      uniforms.uReplaceColor = 0.0;
   }

   return( uniforms);
}
