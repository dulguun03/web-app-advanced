export const vertexSource = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uTime;
uniform float uChapter;
uniform float uOrbit;
uniform float uCompact;

const float PI = 3.14159265;
const vec3 IRIS = vec3(.28, .18, .78);
const vec3 LIME = vec3(.67, 1.0, .28);

mat2 rotation(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, -s, s, c);
}

float roundBox(vec2 q, vec2 h, float bevel) {
  vec2 d = abs(q) - h + bevel;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - bevel;
}

float lathe(vec3 p, float radius, float centerY, float height) {
  return roundBox(vec2(length(p.xz), p.y - centerY), vec2(radius, height), height * .48);
}

float torus(vec3 p, float radius, float thickness) {
  return length(vec2(length(p.xz) - radius, p.y)) - thickness;
}

vec2 closer(vec2 a, float distance, float material) {
  return distance < a.x ? vec2(distance, material) : a;
}

vec2 vault(vec3 p) {
  vec2 result = vec2(p.y + 1.61, 0.0);
  vec3 bounds = abs(p - vec3(0., -.03, 0.)) - vec3(2.35, 2.53, 2.35);
  float outer = length(max(bounds, 0.));
  if (outer > .08) return closer(result, outer, 1.);

  result = closer(result, lathe(p, 2.30, -1.548, .079), 1.0);
  result = closer(result, lathe(p, 2.21, -1.452, .062), 2.0);
  result = closer(result, torus(p + vec3(0., 1.427, 0.), 2.195, .012), 3.0);
  result = closer(result, lathe(p, 1.965, -1.359, .073), 1.0);
  result = closer(result, lathe(p, 1.82, -1.279, .033), 4.0);
  result = closer(result, torus(p + vec3(0., 1.242, 0.), 1.62, .014), 5.0);
  result = closer(result, torus(p + vec3(0., 1.247, 0.), 1.72, .007), 3.0);

  vec3 core = p - vec3(0., .19 + sin(uTime * .68) * .08 + .13 * uChapter, 0.);
  float coreDistance = length(core);
  if (coreDistance > 2.12) return closer(result, coreDistance - 2.04, 6.);
  vec3 rot = core;
  rot.xz = rotation(uTime * .23 + uChapter * .78) * rot.xz;
  rot.xy = rotation(-.31) * rot.xy;
  float longAngle = atan(rot.z, rot.x);
  float latitude = rot.y / max(length(rot), .001);
  float flutes = abs(fract(longAngle * (13.0 / PI) + latitude * .62) - .5);
  float shallowCut = smoothstep(.43, .49, flutes) * .018 * (1. - pow(abs(latitude), 7.));
  result = closer(result, coreDistance - .93 + shallowCut, 6.0);
  result = closer(result, torus(rot, .922, .015), 5.0);
  result = closer(result, torus(rot - vec3(0., .435, 0.), .821, .011), 4.0);
  result = closer(result, torus(rot + vec3(0., .435, 0.), .821, .011), 4.0);

  vec3 first = core;
  first.xz = rotation(.27 + uChapter * .64 + sin(uTime * .32) * .18) * first.xz;
  first.xy = rotation(-1.04 + uChapter * .28) * first.xy;
  first.yz = rotation(.25) * first.yz;
  float a = atan(first.z, first.x);
  float width = length(first.xz);
  float gaps = (abs(sin(a * 1.5 + uChapter * .36)) - .92) * .48;
  float belt = roundBox(vec2(width - 1.36, first.y), vec2(.118, .114), .045);
  result = closer(result, max(belt, gaps), 7.0);
  float insert = torus(first - vec3(0., .091, 0.), 1.414, .018);
  result = closer(result, max(insert, gaps + .010), 5.0);
  result = closer(result, max(torus(first + vec3(0., .091, 0.), 1.31, .016), gaps + .014), 4.0);

  vec3 second = core;
  second.xz = rotation(-.54 - uChapter * .52 + uTime * .13) * second.xz;
  second.yz = rotation(.91 + uChapter * .17) * second.yz;
  second.xy = rotation(.30) * second.xy;
  float b = atan(second.z, second.x);
  float gapB = (cos(b * 2. + uChapter) - .61) * .39;
  result = closer(result, max(torus(second, 1.64, .043), gapB), 4.0);
  result = closer(result, max(torus(second - vec3(0., .025, 0.), 1.64, .013), gapB + .02), 8.0);

  vec3 track = core;
  track.yz = rotation(.26 + .30 * uChapter) * track.yz;
  track.xy = rotation(-.27 - .33 * uChapter) * track.xy;
  result = closer(result, torus(track, 1.98, .008), 3.0);
  float sweep = uTime * .72 - uChapter * .92;
  vec3 tracer = vec3(cos(sweep) * 1.98, 0., sin(sweep) * 1.98);
  result = closer(result, length(track - tracer) - .045, 5.0);
  return result;
}

vec3 normalAt(vec3 p, float width) {
  vec2 h = vec2(width, 0.);
  return normalize(vec3(
    vault(p + h.xyy).x - vault(p - h.xyy).x,
    vault(p + h.yxy).x - vault(p - h.yxy).x,
    vault(p + h.yyx).x - vault(p - h.yyx).x
  ));
}

float panelLight(vec3 direction, vec3 axis, float exponent) {
  return pow(max(dot(direction, normalize(axis)), 0.), exponent);
}

vec3 reflectance(vec3 r) {
  vec3 light = vec3(.026, .021, .06) + vec3(.047, .039, .103) * max(0., r.y);
  light += vec3(.73, .65, 1.0) * panelLight(r, vec3(-.7, .82, .7), 9.) * 1.56;
  light += vec3(.57, .46, 1.0) * panelLight(r, vec3(.7, .14, -.62), 15.) * 1.82;
  light += vec3(.30, .43, .92) * panelLight(r, vec3(-.58, -.18, -.6), 7.) * .64;
  light += vec3(1., .63, .35) * panelLight(r, vec3(.83, .8, .27), 37.) * .42;
  light += vec3(.46, .51, .68) * exp(-abs(r.y - .53) * 27.) * smoothstep(-.65, .42, r.x);
  return light;
}

float hash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

vec3 backdrop(vec2 uv, vec3 ray) {
  vec3 bg = vec3(.036, .030, .084);
  bg += IRIS * .24 * exp(-dot(uv - vec2(.06, .05), uv - vec2(.06, .05)) * 2.75);
  bg += vec3(.085, .073, .15) * exp(-abs(ray.y + .15) * 12.) * .58;
  vec2 map = uv * 78. + uPointer * 1.7;
  vec2 tile = floor(map);
  vec2 dotPos = vec2(hash(tile), hash(tile + 11.)) * .7 + .15;
  float stars = (1. - smoothstep(.028, .16, length(fract(map) - dotPos))) * step(.936, hash(tile + 21.));
  return bg + vec3(.51, .52, .9) * stars * (.22 + .18 * sin(hash(tile) * 29. + uTime));
}

vec3 shade(vec3 p, vec3 ray, float material, float distance) {
  vec3 n = normalAt(p, .0026 + distance * .00024);
  float facing = max(dot(n, -ray), 0.);
  float edge = pow(1. - facing, 4.);
  vec3 studio = reflectance(reflect(ray, n));
  float l = max(dot(n, normalize(vec3(-.65, .80, .54))), 0.);
  if (material < .5) {
    float radial = length(p.xz);
    vec2 cell = abs(fract(p.xz * .56 + .5) - .5);
    float line = (1. - smoothstep(.0018, .010 + distance * .00055, min(cell.x, cell.y))) * exp(-max(radial - 2., 0.) * .42);
    float measuring = (1. - smoothstep(.009, .023, min(abs(radial - 2.61), abs(radial - 2.75)))) * .14;
    float shine = exp(-radial * radial * .18);
    float shadow = smoothstep(2.0, 3.14, radial);
    return vec3(.023, .025, .058) + IRIS * (.115 * shine + .33 * line + measuring) * (.32 + shadow * .68);
  }
  if (material < 1.5) return vec3(.035, .030, .064) + studio * .24 + vec3(.24, .20, .48) * (l * .12 + edge * .19);
  if (material < 2.5) return vec3(.05, .044, .087) + studio * .66;
  if (material < 3.5) return vec3(.33, .30, .72) * (.60 + .7 * l);
  if (material < 4.5) return vec3(.07, .059, .12) + studio * .91 + IRIS * edge * .48;
  if (material < 5.5) return LIME * (.77 + l * .34);
  if (material < 6.5) {
    float lightBands = exp(-abs(n.y + .29) * 14.) * smoothstep(-.9, .32, n.x);
    return vec3(.075, .055, .18) + studio * .86 + IRIS * (.17 + l * .14 + edge * .34 + lightBands * .74);
  }
  if (material < 7.5) return vec3(.085, .069, .14) + studio * 1.03 + IRIS * edge * .33;
  return vec3(.49, .40, .94) + studio * .49;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2. - uResolution) / uResolution.y;
  float chapter = clamp(uChapter, 0., 2.15);
  float angle = .47 + chapter * .79 + uOrbit + uPointer.x * .18 + sin(uTime * .20) * .08;
  float distanceFromCore = mix(6.95, 6.25, smoothstep(0., 1., chapter)) + smoothstep(1., 2., chapter) * .47;
  float tall = smoothstep(.60, 1.06, uResolution.x / uResolution.y);
  distanceFromCore += (1. - tall) * 1.25 - uCompact * 1.07;
  vec3 eye = vec3(sin(angle) * distanceFromCore, 1.68 + .36 * chapter + uPointer.y * .48, cos(angle) * distanceFromCore);
  vec3 forward = normalize(vec3(0., -.14, 0.) - eye);
  vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
  vec3 up = cross(right, forward);
  vec3 ray = normalize(forward * 1.83 + uv.x * right + uv.y * up);
  vec3 air = backdrop(uv, ray);
  float traveled = .75;
  vec2 hit = vec2(1., 0.);
  for (int step = 0; step < 74; step++) {
    hit = vault(eye + ray * traveled);
    if (hit.x < .0024 + traveled * .00026 || traveled > 19.) break;
    traveled += hit.x * .79;
  }
  vec3 color = air;
  if (traveled < 19. && hit.x < .023) {
    vec3 point = eye + ray * traveled;
    vec3 shaded = shade(point, ray, hit.y, traveled);
    color = mix(shaded, air, 1. - exp(-max(0., traveled - 4.8) * (hit.y < .5 ? .11 : .027)));
  }
  float halo = exp(-dot(uv - vec2(0., .15), uv - vec2(0., .15)) * 4.8);
  color += vec3(.091, .047, .217) * halo * .14;
  color *= 1. - .44 * smoothstep(.31, 1.62, length(uv * vec2(.75, .87)));
  color = color / (1. + color * .34);
  color = pow(max(color, 0.), vec3(.84));
  color += (hash(gl_FragCoord.xy) - .5) * .018;
  gl_FragColor = vec4(color, 1.);
}
`;
