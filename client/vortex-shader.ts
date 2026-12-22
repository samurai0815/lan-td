// Draws the vortex on a square; vUV runs from 0 to 1, downwards on the screen. The title picture uses it too.
export const FRAGMENT = `
in vec2 vUV;
out vec4 finalColor;
uniform float uTime, uFlash;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  float edge = length(p);
  if (edge > 1.0) discard;
  // The deeper, the further down on the screen: this makes it a funnel.
  vec2 q = p;
  for (int i = 0; i < 4; i++) { float d = 1.0 - min(length(q), 1.0); q = p - vec2(0.0, 0.34 * d * d); }
  float r = length(q), twist = 2.6 * log(r + 0.06);
  // Two layers of clouds turn at different speeds around bright arms.
  vec2 slow = turn(q, twist + uTime * 0.7), fast = turn(q, twist * 1.4 + uTime * 1.3);
  float clouds = 0.6 * noise(slow * 5.0 + 3.0) + 0.4 * noise(fast * 11.0);
  float a = atan(q.y, q.x) + twist + uTime * 1.1;
  float arms = pow(0.5 + 0.5 * cos(a * 3.0 + clouds * 2.2), 3.0);
  float wisps = pow(0.5 + 0.5 * cos(a * 7.0 - uTime * 1.5 + clouds * 5.0), 6.0);
  vec3 color = mix(vec3(0.05, 0.01, 0.14), vec3(0.22, 0.07, 0.52), clouds * smoothstep(0.05, 0.9, r));
  color += arms * mix(vec3(0.95, 0.35, 1.0), vec3(0.32, 0.30, 1.0), smoothstep(0.15, 0.95, r)) * (0.35 + 0.75 * clouds);
  color += wisps * vec3(0.35, 0.75, 1.0) * 0.4 * smoothstep(0.12, 0.5, r);
  // Stars that are pulled in
  for (int i = 0; i < 14; i++) {
    float k = float(i), t = fract(uTime * (0.16 + 0.1 * hash(vec2(k, 1.0))) + hash(vec2(k, 2.0)));
    float sr = 0.97 * pow(1.0 - t, 0.75), sa = hash(vec2(k, 3.0)) * 6.283 - 2.6 * log(sr + 0.06) - uTime * 0.7;
    float near = length(q - sr * vec2(cos(sa), sin(sa)));
    color += vec3(0.9, 0.8, 1.0) * smoothstep(0.045, 0.0, near) * smoothstep(0.0, 0.15, t) * 1.3;
  }
  // Dark throat with a pulsing core, shaded wall at the front, glowing rim
  color *= smoothstep(0.02, 0.38, r) * 0.9 + 0.1;
  color += vec3(0.85, 0.65, 1.0) * exp(-r * r * 190.0) * (1.0 + 0.3 * sin(uTime * 4.0));
  color += vec3(0.55, 0.25, 1.0) * exp(-r * r * 22.0) * 0.55;
  color *= 1.0 - 0.45 * smoothstep(0.35, 1.0, p.y);
  color += vec3(0.72, 0.45, 1.0) * smoothstep(0.86, 0.99, edge) * (0.55 + 0.35 * clouds);
  color += uFlash * vec3(0.6, 0.45, 0.9) * (0.25 + arms);
  float alpha = smoothstep(1.0, 0.965, edge);
  finalColor = vec4(min(color, 1.0) * alpha, alpha);
}`;

/** Pixi's default is mediump. Some graphics chips really calculate that with 16 bits, and then there is no noise. */
export const PRECISE = { preferredFragmentPrecision: 'highp' } as const;

/** For a mesh in the game; the gates use it too. */
export const VERTEX = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
void main() {
  vUV = aUV;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

