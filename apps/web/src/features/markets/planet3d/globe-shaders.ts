/** Les shaders de la planète (GLSL) : jour et nuit tenus par la position réelle du soleil. */

/** Part du jour d'un point de la Terre : 0 de nuit, 1 de jour, un fondu à la frontière. */
const DAYLIGHT = `
  float daylight(vec3 earthNormal, vec3 sun) {
    return smoothstep(-0.12, 0.22, dot(earthNormal, sun));
  }
`;

export const OCEAN_VERTEX = `
  varying vec3 vEarthNormal;
  varying vec3 vViewNormal;
  void main() {
    vEarthNormal = normal;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const OCEAN_FRAGMENT = `
  uniform vec3 uOcean;
  uniform vec3 uOceanNight;
  uniform vec3 uRim;
  uniform vec3 uSun;
  varying vec3 vEarthNormal;
  varying vec3 vViewNormal;
  ${DAYLIGHT}
  void main() {
    float day = daylight(normalize(vEarthNormal), uSun);
    float rim = pow(1.0 - max(dot(normalize(vViewNormal), vec3(0.0, 0.0, 1.0)), 0.0), 3.0);
    vec3 color = mix(uOceanNight, uOcean, day) + uRim * rim * (0.25 + 0.75 * day);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export const ATMOSPHERE_VERTEX = `
  varying vec3 vViewNormal;
  void main() {
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ATMOSPHERE_FRAGMENT = `
  uniform vec3 uRim;
  uniform float uEdge;
  uniform float uStrength;
  varying vec3 vViewNormal;
  void main() {
    // Vue de dos, la coque de l'atmosphère : nulle à son bord extérieur, pleine contre la planète
    float depth = clamp(-normalize(vViewNormal).z / uEdge, 0.0, 1.0);
    gl_FragColor = vec4(uRim, pow(depth, 3.0) * uStrength);
    #include <colorspace_fragment>
  }
`;

export const LAND_VERTEX = `
  uniform float uPointSize;
  uniform vec3 uSun;
  varying float vDay;
  ${DAYLIGHT}
  void main() {
    vDay = daylight(normalize(position), uSun);
    gl_PointSize = uPointSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LAND_FRAGMENT = `
  uniform vec3 uLand;
  uniform vec3 uLandNight;
  varying float vDay;
  void main() {
    float distanceToCenter = length(gl_PointCoord - 0.5);
    if (distanceToCenter > 0.5) discard;
    gl_FragColor = vec4(mix(uLandNight, uLand, vDay), 1.0);
    #include <colorspace_fragment>
  }
`;

export const CITY_VERTEX = `
  attribute float aOpen;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vOpen;
  void main() {
    vOpen = aOpen;
    float pulse = 1.0 + aOpen * 0.18 * sin(uTime * 2.4 + position.x * 9.0);
    gl_PointSize = mix(5.0, 26.0, aOpen) * pulse * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CITY_FRAGMENT = `
  uniform vec3 uCity;
  uniform vec3 uCityClosed;
  varying float vOpen;
  void main() {
    float distanceToCenter = length(gl_PointCoord - 0.5) * 2.0;
    if (distanceToCenter > 1.0) discard;
    float core = 1.0 - smoothstep(0.14, 0.3, distanceToCenter);
    float halo = pow(1.0 - distanceToCenter, 2.2) * 0.75;
    float closedDot = 1.0 - smoothstep(0.7, 1.0, distanceToCenter);
    vec3 color = mix(uCityClosed, uCity, vOpen);
    float alpha = mix(closedDot * 0.9, max(core, halo), vOpen);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

export const ARC_VERTEX = `
  varying float vAlong;
  void main() {
    vAlong = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Une lueur court le long de l'arc, de la première ville à la seconde, sur un trait à peine vu. */
export const ARC_FRAGMENT = `
  uniform vec3 uArc;
  uniform float uTime;
  uniform float uOffset;
  varying float vAlong;
  void main() {
    float head = fract(uTime * 0.22 + uOffset);
    float behind = fract(head - vAlong);
    float pulse = pow(1.0 - behind, 6.0);
    gl_FragColor = vec4(uArc, 0.16 + 0.84 * pulse);
    #include <colorspace_fragment>
  }
`;
