(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // vendor/codrops/js/gl/glsl.js
  var header = (
    /* glsl */
    `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uEdge;
uniform float uTravel;
uniform float uProgress;
uniform float uVelocity;
uniform sampler2D uHero;
uniform vec4 uHeroBox;
uniform vec4 uVeil;
uniform vec2 uHeroSpan;
uniform vec3 uPaper;

in vec2 vPx; // this pixel, in CSS px from the canvas's top-left, y down
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Smooth value noise, 0 to 1.
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

// Layered noise, 0 to 1, finer detail at each octave.
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v / 0.97;
}

// How dark the veil over the photograph is at a height in the canvas, as
// the page's CSS lays it: from uVeil.x at the hero's top to uVeil.y at
// uVeil.z of the way down, then to uVeil.w at its bottom, and that below.
float veil(float y) {
  float t = clamp((y - uHeroSpan.x) / uHeroSpan.y, 0.0, 1.0);
  return t < uVeil.z ? mix(uVeil.x, uVeil.y, t / uVeil.z) : mix(uVeil.y, uVeil.w, (t - uVeil.z) / (1.0 - uVeil.z));
}

// The hero's photograph at a point, as the page draws it (cover, under its
// veil). Below the photograph's own bottom it repeats its last row, so
// whatever reaches down out of the hero carries its colours.
vec3 photo(vec2 px) {
  vec2 uv = clamp((px - uHeroBox.xy) / uHeroBox.zw, 0.0, 1.0);
  return texture(uHero, uv).rgb * (1.0 - veil(px.y));
}

// The seam's colour at a pixel, from how much of it belongs to the
// photograph (h, 0 to 1). The page under the canvas is the hero above
// uEdge and white below it, so only the difference is painted: white where
// the seam cuts up into the hero, the photograph (dark) where it reaches
// down into the page. Premultiplied alpha.
//
// Right at the edge, the canvas's pixels and the page's edge don't line up
// (the canvas is scaled, and the page moves by fractions of a pixel), so
// within a pixel of it the seam is painted outright.
vec4 paint(vec2 px, float h, vec3 dark) {
  float page = step(px.y, uEdge);
  float a = abs(h - page);
  float near = 1.0 - step(1.0, abs(px.y - uEdge));
  return mix(vec4(mix(dark, uPaper, page) * a, a), vec4(mix(uPaper, dark, h), 1.0), near);
}
`
  );

  // vendor/codrops/js/gl/Strip.js
  var vertex = `#version 300 es
uniform vec2 uSize;
out vec2 vPx;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); // one triangle over the canvas
  vPx = vec2(p.x, 1.0 - p.y) * uSize;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  var Strip = class {
    constructor(seam2, { above, below, fragment, uniforms = {}, textures = {}, bleed = false, dpr = 1.5 }) {
      this.seam = seam2;
      this.bleed = bleed;
      this.above = above;
      this.below = below;
      this.textures = textures;
      this.maxDpr = dpr;
      const paper = gsap.utils.splitColor(getComputedStyle(document.documentElement).getPropertyValue("--paper").trim()).map((c) => c / 255);
      this.uniforms = { uTravel: 0, uProgress: 0, uVelocity: 0, uPaper: paper, ...uniforms };
      this.canvas = document.createElement("canvas");
      const gl = this.gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
      if (!gl) throw new Error("WebGL 2 is not available");
      seam2.el.append(this.canvas);
      this.program = this.compile(vertex, header + fragment);
      gl.useProgram(this.program);
      this.locations = {};
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seam2.img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(this.program, "uHero"), 0);
      Object.keys(textures).forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(gl.getUniformLocation(this.program, name), i + 1);
      });
      gl.disable(gl.DEPTH_TEST);
      this.resize();
      addEventListener("resize", () => {
        this.resize();
        this.render();
      });
    }
    compile(vs, fs) {
      const gl = this.gl;
      const shader2 = (type, source) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const program = gl.createProgram();
      gl.attachShader(program, shader2(gl.VERTEX_SHADER, vs));
      gl.attachShader(program, shader2(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return program;
    }
    // The box's size, and where the photograph is drawn in it (seam.photo),
    // from the hero's top, which is (hero height − above) over the canvas's
    // top.
    resize() {
      const above = Math.round(this.above());
      const below = Math.round(this.below());
      this.seam.el.style.setProperty("--above", `${above}px`);
      this.seam.el.style.setProperty("--below", `${below}px`);
      const width = this.seam.el.clientWidth;
      const height = above + below;
      const dpr = Math.min(this.maxDpr, devicePixelRatio || 1);
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
      this.size = [width, height];
      if (this.bleed) this.seam.photo.bleed(below);
      const hero = this.seam.hero.offsetHeight;
      const box = this.seam.photo.box();
      this.uniforms.uHeroBox = [box.x, box.y - (hero - above), box.width, box.height];
      this.uniforms.uHeroSpan = [above - hero, hero];
      this.uniforms.uVeil = [...this.seam.veil];
      this.uniforms.uSize = this.size;
      this.uniforms.uEdge = above;
      const gl = this.gl;
      Object.values(this.textures).forEach((source, i) => {
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source());
      });
    }
    set(values) {
      Object.assign(this.uniforms, values);
    }
    render() {
      var _a;
      const gl = this.gl;
      this.uniforms.uTravel = this.seam.travel;
      this.uniforms.uProgress = this.seam.progress;
      this.uniforms.uVelocity = this.seam.velocity;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program);
      for (const [name, value] of Object.entries(this.uniforms)) {
        const at = (_a = this.locations)[name] ?? (_a[name] = gl.getUniformLocation(this.program, name));
        if (at === null) continue;
        if (typeof value === "number") gl.uniform1f(at, value);
        else gl[`uniform${value.length}fv`](at, value);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };

  // vendor/codrops/js/seams/mist.js
  function mist(seam2) {
    const strip = new Strip(seam2, {
      above: seam2.room.up,
      below: () => 2,
      // the page's own white, so no sliver of the edge shows under the mist
      dpr: 2,
      // the canvas's pixels on the page's, so that white doesn't blur up into the hero
      fragment: (
        /* glsl */
        `
      void main() {
        // Before the page moves, the plain edge.
        if (uProgress <= 0.0) {
          outColor = vec4(0.0);
          return;
        }
        vec2 px = vPx;
        float h = (uEdge - px.y) / uEdge; // up from the edge, 0 to 1

        // How far the mist has come: from a faint haze along the edge as
        // the page starts to move to its full height most of the way up,
        // slowly at first.
        float rise = smoothstep(0.0, 0.85, uProgress);

        // Three layers of fog, each a noise field folded into itself so
        // it curls, rising (and drifting a little sideways) as the seam
        // travels, the nearer layers larger and faster. Each reaches
        // higher as the mist rises, and is thickest at the edge.
        float clear = 1.0;
        for (int i = 0; i < 3; i++) {
          float layer = float(i);
          float size = 260.0 - layer * 70.0;
          vec2 q = (px + vec2(0.15, 0.6) * uTravel * (1.0 - layer * 0.3)) / size + layer * 13.1;
          vec2 fold = vec2(fbm(q), fbm(q + vec2(5.2, 1.3)));
          float wisp = fbm(q + 1.6 * fold);
          float reach = rise * 1.4 - 0.25 - h * (1.1 + layer * 0.35);
          float fog = smoothstep(0.0, 0.45, wisp + reach - 0.3) * (1.0 - layer * 0.25);
          clear *= 1.0 - fog;
        }

        // Thinning out to nothing at the box's top, and nothing at all
        // before the seam has moved.
        float wisps = (1.0 - clear) * smoothstep(1.0, 0.7, h) * smoothstep(0.0, 0.04, uProgress);

        // Under the wisps, a bank of fog lying along the edge, solid white
        // where it meets the page and thinning upwards, its height
        // wandering, so mist and page are one with no line between them.
        // It grows with the mist, from nothing.
        float bank = (20.0 + 70.0 * fbm(vec2(px.x / 180.0 + uTravel / 900.0, 2.0))) * sqrt(rise);
        float ground = 1.0 - smoothstep(0.0, max(bank, 0.001), uEdge - px.y);
        float a = 1.0 - (1.0 - wisps) * (1.0 - ground);
        if (px.y >= uEdge) a = 1.0; // below the edge, the page's own white
        outColor = vec4(uPaper * a, a);
      }`
      )
    });
    seam2.onChange(() => strip.render());
    strip.render();
  }

  // node_modules/@paper-design/shaders/dist/vertex-shader.js
  var vertexShaderSource = `#version 300 es
precision mediump float;

layout(location = 0) in vec4 a_position;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_imageAspectRatio;
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;

out vec2 v_objectUV;
out vec2 v_objectBoxSize;
out vec2 v_responsiveUV;
out vec2 v_responsiveBoxGivenSize;
out vec2 v_patternUV;
out vec2 v_patternBoxSize;
out vec2 v_imageUV;

vec3 getBoxSize(float boxRatio, vec2 givenBoxSize) {
  vec2 box = vec2(0.);
  // fit = none
  box.x = boxRatio * min(givenBoxSize.x / boxRatio, givenBoxSize.y);
  float noFitBoxWidth = box.x;
  if (u_fit == 1.) { // fit = contain
    box.x = boxRatio * min(u_resolution.x / boxRatio, u_resolution.y);
  } else if (u_fit == 2.) { // fit = cover
    box.x = boxRatio * max(u_resolution.x / boxRatio, u_resolution.y);
  }
  box.y = box.x / boxRatio;
  return vec3(box, noFitBoxWidth);
}

void main() {
  gl_Position = a_position;

  vec2 uv = gl_Position.xy * .5;
  vec2 boxOrigin = vec2(.5 - u_originX, u_originY - .5);
  vec2 givenBoxSize = vec2(u_worldWidth, u_worldHeight);
  givenBoxSize = max(givenBoxSize, vec2(1.)) * u_pixelRatio;
  float r = u_rotation * 3.14159265358979323846 / 180.;
  mat2 graphicRotation = mat2(cos(r), sin(r), -sin(r), cos(r));
  vec2 graphicOffset = vec2(-u_offsetX, u_offsetY);


  // ===================================================

  float fixedRatio = 1.;
  vec2 fixedRatioBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );

  v_objectBoxSize = getBoxSize(fixedRatio, fixedRatioBoxGivenSize).xy;
  vec2 objectWorldScale = u_resolution.xy / v_objectBoxSize;

  v_objectUV = uv;
  v_objectUV *= objectWorldScale;
  v_objectUV += boxOrigin * (objectWorldScale - 1.);
  v_objectUV += graphicOffset;
  v_objectUV /= u_scale;
  v_objectUV = graphicRotation * v_objectUV;

  // ===================================================

  v_responsiveBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  float responsiveRatio = v_responsiveBoxGivenSize.x / v_responsiveBoxGivenSize.y;
  vec2 responsiveBoxSize = getBoxSize(responsiveRatio, v_responsiveBoxGivenSize).xy;
  vec2 responsiveBoxScale = u_resolution.xy / responsiveBoxSize;

  #ifdef ADD_HELPERS
  v_responsiveHelperBox = uv;
  v_responsiveHelperBox *= responsiveBoxScale;
  v_responsiveHelperBox += boxOrigin * (responsiveBoxScale - 1.);
  #endif

  v_responsiveUV = uv;
  v_responsiveUV *= responsiveBoxScale;
  v_responsiveUV += boxOrigin * (responsiveBoxScale - 1.);
  v_responsiveUV += graphicOffset;
  v_responsiveUV /= u_scale;
  v_responsiveUV.x *= responsiveRatio;
  v_responsiveUV = graphicRotation * v_responsiveUV;
  v_responsiveUV.x /= responsiveRatio;

  // ===================================================

  float patternBoxRatio = givenBoxSize.x / givenBoxSize.y;
  vec2 patternBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  patternBoxRatio = patternBoxGivenSize.x / patternBoxGivenSize.y;

  vec3 boxSizeData = getBoxSize(patternBoxRatio, patternBoxGivenSize);
  v_patternBoxSize = boxSizeData.xy;
  float patternBoxNoFitBoxWidth = boxSizeData.z;
  vec2 patternBoxScale = u_resolution.xy / v_patternBoxSize;

  v_patternUV = uv;
  v_patternUV += graphicOffset / patternBoxScale;
  v_patternUV += boxOrigin;
  v_patternUV -= boxOrigin / patternBoxScale;
  v_patternUV *= u_resolution.xy;
  v_patternUV /= u_pixelRatio;
  if (u_fit > 0.) {
    v_patternUV *= (patternBoxNoFitBoxWidth / v_patternBoxSize.x);
  }
  v_patternUV /= u_scale;
  v_patternUV = graphicRotation * v_patternUV;
  v_patternUV += boxOrigin / patternBoxScale;
  v_patternUV -= boxOrigin;
  // x100 is a default multiplier between vertex and fragmant shaders
  // we use it to avoid UV presision issues
  v_patternUV *= .01;

  // ===================================================

  vec2 imageBoxSize;
  if (u_fit == 1.) { // contain
    imageBoxSize.x = min(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else if (u_fit == 2.) { // cover
    imageBoxSize.x = max(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else {
    imageBoxSize.x = min(10.0, 10.0 / u_imageAspectRatio * u_imageAspectRatio);
  }
  imageBoxSize.y = imageBoxSize.x / u_imageAspectRatio;
  vec2 imageBoxScale = u_resolution.xy / imageBoxSize;

  v_imageUV = uv;
  v_imageUV *= imageBoxScale;
  v_imageUV += boxOrigin * (imageBoxScale - 1.);
  v_imageUV += graphicOffset;
  v_imageUV /= u_scale;
  v_imageUV.x *= u_imageAspectRatio;
  v_imageUV = graphicRotation * v_imageUV;
  v_imageUV.x /= u_imageAspectRatio;

  v_imageUV += .5;
  v_imageUV.y = 1. - v_imageUV.y;
}`;

  // node_modules/@paper-design/shaders/dist/shader-mount.js
  var DEFAULT_MAX_PIXEL_COUNT = 1920 * 1080 * 4;
  var ShaderMount = class {
    constructor(parentElement, fragmentShader, uniforms, webGlContextAttributes, speed = 0, frame = 0, minPixelRatio = 2, maxPixelCount = DEFAULT_MAX_PIXEL_COUNT, mipmaps = []) {
      __publicField(this, "parentElement");
      __publicField(this, "canvasElement");
      __publicField(this, "gl");
      __publicField(this, "program", null);
      __publicField(this, "uniformLocations", {});
      /** The fragment shader that we are using */
      __publicField(this, "fragmentShader");
      /** Stores the RAF for the render loop */
      __publicField(this, "rafId", null);
      /** Time of the last rendered frame */
      __publicField(this, "lastRenderTime", 0);
      /** Total time that we have played any animation, passed as a uniform to the shader for time-based VFX */
      __publicField(this, "currentFrame", 0);
      /** The speed that we progress through animation time (multiplies by delta time every update). Allows negatives to play in reverse. If set to 0, rAF will stop entirely so static shaders have no recurring performance costs */
      __publicField(this, "speed", 0);
      /** Actual speed used that accounts for visibility: we pause the shader if the tab is hidden or the element out of the viewport */
      __publicField(this, "currentSpeed", 0);
      /** Uniforms that are provided by the user for the specific shader being mounted (not including uniforms that this Mount adds, like time and resolution) */
      __publicField(this, "providedUniforms");
      /** Names of the uniforms that should have mipmaps generated for them */
      __publicField(this, "mipmaps", []);
      /** Just a sanity check to make sure frames don't run after we're disposed */
      __publicField(this, "hasBeenDisposed", false);
      /** If the resolution of the canvas has changed since the last render */
      __publicField(this, "resolutionChanged", true);
      /** Store textures that are provided by the user */
      __publicField(this, "textures", /* @__PURE__ */ new Map());
      __publicField(this, "minPixelRatio");
      __publicField(this, "maxPixelCount");
      __publicField(this, "isSafari", isSafari());
      __publicField(this, "uniformCache", {});
      __publicField(this, "textureUnitMap", /* @__PURE__ */ new Map());
      __publicField(this, "ownerDocument");
      __publicField(this, "initProgram", () => {
        const program = createProgram(this.gl, vertexShaderSource, this.fragmentShader);
        if (!program) return;
        this.program = program;
        this.gl.useProgram(program);
      });
      __publicField(this, "setupPositionAttribute", () => {
        const positionAttributeLocation = this.gl.getAttribLocation(this.program, "a_position");
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        const positions = [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1];
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(positions), this.gl.STATIC_DRAW);
        this.gl.enableVertexAttribArray(positionAttributeLocation);
        this.gl.vertexAttribPointer(positionAttributeLocation, 2, this.gl.FLOAT, false, 0, 0);
      });
      __publicField(this, "setupUniforms", () => {
        const uniformLocations = {
          u_time: this.gl.getUniformLocation(this.program, "u_time"),
          u_pixelRatio: this.gl.getUniformLocation(this.program, "u_pixelRatio"),
          u_resolution: this.gl.getUniformLocation(this.program, "u_resolution")
        };
        Object.entries(this.providedUniforms).forEach(([key, value]) => {
          uniformLocations[key] = this.gl.getUniformLocation(this.program, key);
          if (value instanceof HTMLImageElement) {
            const aspectRatioUniformName = `${key}AspectRatio`;
            uniformLocations[aspectRatioUniformName] = this.gl.getUniformLocation(this.program, aspectRatioUniformName);
          }
        });
        this.uniformLocations = uniformLocations;
      });
      /**
       * The scale that we should render at.
       * - Used to target 2x rendering even on 1x screens for better antialiasing
       * - Prevents the virtual resolution from going beyond the maximum resolution
       * - Accounts for the page zoom level so we render in physical device pixels rather than CSS pixels
       */
      __publicField(this, "renderScale", 1);
      __publicField(this, "parentWidth", 0);
      __publicField(this, "parentHeight", 0);
      __publicField(this, "parentDevicePixelWidth", 0);
      __publicField(this, "parentDevicePixelHeight", 0);
      __publicField(this, "devicePixelsSupported", false);
      __publicField(this, "intersectionObserver", null);
      __publicField(this, "isInViewport", true);
      __publicField(this, "resizeObserver", null);
      __publicField(this, "setupResizeObserver", () => {
        this.resizeObserver = new ResizeObserver(([entry]) => {
          if (entry?.borderBoxSize[0]) {
            const physicalPixelSize = entry.devicePixelContentBoxSize?.[0];
            if (physicalPixelSize !== void 0) {
              this.devicePixelsSupported = true;
              this.parentDevicePixelWidth = physicalPixelSize.inlineSize;
              this.parentDevicePixelHeight = physicalPixelSize.blockSize;
            }
            this.parentWidth = entry.borderBoxSize[0].inlineSize;
            this.parentHeight = entry.borderBoxSize[0].blockSize;
          }
          this.handleResize();
        });
        this.resizeObserver.observe(this.canvasElement);
      });
      __publicField(this, "setupIntersectionObserver", () => {
        const view = this.ownerDocument.defaultView;
        if (!view?.IntersectionObserver) return;
        this.intersectionObserver = new view.IntersectionObserver(([entry]) => {
          this.isInViewport = entry?.isIntersecting ?? true;
          this.updateCurrentSpeed();
        });
        this.intersectionObserver.observe(this.parentElement);
      });
      // Visual viewport resize handler, mainly used to react to browser zoom changes.
      // Resize observer by itself does not react to pinch zoom, and although it usually
      // reacts to classic browser zoom, it's not guaranteed in edge cases.
      // Since timing between visual viewport changes and resize observer is complex
      // and because we'd like to know the device pixel sizes of elements, we just restart
      // the observer to get a guaranteed fresh callback regardless if it would have triggered or not.
      __publicField(this, "handleVisualViewportChange", () => {
        this.resizeObserver?.disconnect();
        this.setupResizeObserver();
      });
      /** Resize handler for when the container div changes size or the max pixel count changes and we want to resize our canvas to match */
      __publicField(this, "handleResize", () => {
        let targetPixelWidth = 0;
        let targetPixelHeight = 0;
        const dpr = Math.max(1, window.devicePixelRatio);
        const pinchZoom = visualViewport?.scale ?? 1;
        if (this.devicePixelsSupported) {
          const scaleToMeetMinPixelRatio = Math.max(1, this.minPixelRatio / dpr);
          targetPixelWidth = this.parentDevicePixelWidth * scaleToMeetMinPixelRatio * pinchZoom;
          targetPixelHeight = this.parentDevicePixelHeight * scaleToMeetMinPixelRatio * pinchZoom;
        } else {
          let targetRenderScale = Math.max(dpr, this.minPixelRatio) * pinchZoom;
          if (this.isSafari) {
            const zoomLevel = bestGuessBrowserZoom(this.ownerDocument);
            targetRenderScale *= Math.max(1, zoomLevel);
          }
          targetPixelWidth = Math.round(this.parentWidth) * targetRenderScale;
          targetPixelHeight = Math.round(this.parentHeight) * targetRenderScale;
        }
        const maxPixelCountHeadroom = Math.sqrt(this.maxPixelCount) / Math.sqrt(targetPixelWidth * targetPixelHeight);
        const scaleToMeetMaxPixelCount = Math.min(1, maxPixelCountHeadroom);
        const newWidth = Math.round(targetPixelWidth * scaleToMeetMaxPixelCount);
        const newHeight = Math.round(targetPixelHeight * scaleToMeetMaxPixelCount);
        const newRenderScale = newWidth / Math.round(this.parentWidth);
        if (this.canvasElement.width !== newWidth || this.canvasElement.height !== newHeight || this.renderScale !== newRenderScale) {
          this.renderScale = newRenderScale;
          this.canvasElement.width = newWidth;
          this.canvasElement.height = newHeight;
          this.resolutionChanged = true;
          this.gl.viewport(0, 0, this.gl.canvas.width, this.gl.canvas.height);
          this.render(performance.now());
        }
      });
      __publicField(this, "render", (currentTime) => {
        if (this.hasBeenDisposed) return;
        if (this.program === null) {
          console.warn("Tried to render before program or gl was initialized");
          return;
        }
        const dt = currentTime - this.lastRenderTime;
        this.lastRenderTime = currentTime;
        if (this.currentSpeed !== 0) {
          this.currentFrame += dt * this.currentSpeed;
        }
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
        this.gl.uniform1f(this.uniformLocations.u_time, this.currentFrame * 1e-3);
        if (this.resolutionChanged) {
          this.gl.uniform2f(this.uniformLocations.u_resolution, this.gl.canvas.width, this.gl.canvas.height);
          this.gl.uniform1f(this.uniformLocations.u_pixelRatio, this.renderScale);
          this.resolutionChanged = false;
        }
        this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
        if (this.currentSpeed !== 0) {
          this.requestRender();
        } else {
          this.rafId = null;
        }
      });
      __publicField(this, "requestRender", () => {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
        }
        this.rafId = requestAnimationFrame(this.render);
      });
      /** Creates a texture from an image and sets it into a uniform value */
      __publicField(this, "setTextureUniform", (uniformName, image) => {
        if (!image.complete || image.naturalWidth === 0) {
          throw new Error(`Paper Shaders: image for uniform ${uniformName} must be fully loaded`);
        }
        const { texture, textureUnit } = this.createTexture(uniformName);
        this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, image);
        if (this.mipmaps.includes(uniformName)) {
          this.gl.generateMipmap(this.gl.TEXTURE_2D);
          this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR_MIPMAP_LINEAR);
        }
        const error = this.gl.getError();
        if (error !== this.gl.NO_ERROR || texture === null) {
          console.error("Paper Shaders: WebGL error when uploading texture:", error);
          return;
        }
        this.textures.set(uniformName, texture);
        const location2 = this.uniformLocations[uniformName];
        if (location2) {
          this.gl.uniform1i(location2, textureUnit);
          const aspectRatioUniformName = `${uniformName}AspectRatio`;
          const aspectRatioLocation = this.uniformLocations[aspectRatioUniformName];
          if (aspectRatioLocation) {
            const aspectRatio = image.naturalWidth / image.naturalHeight;
            this.gl.uniform1f(aspectRatioLocation, aspectRatio);
          }
        }
      });
      __publicField(this, "createTexture", (uniformName) => {
        const existingTexture = this.textures.get(uniformName);
        if (existingTexture) {
          this.gl.deleteTexture(existingTexture);
        }
        if (!this.textureUnitMap.has(uniformName)) {
          this.textureUnitMap.set(uniformName, this.textureUnitMap.size);
        }
        const textureUnit = this.textureUnitMap.get(uniformName);
        this.gl.activeTexture(this.gl.TEXTURE0 + textureUnit);
        const texture = this.gl.createTexture();
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
        return { texture, textureUnit };
      });
      /** Utility: recursive equality test for all the uniforms */
      __publicField(this, "areUniformValuesEqual", (a, b) => {
        if (a === b) return true;
        if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
          return a.every((val, i) => this.areUniformValuesEqual(val, b[i]));
        }
        return false;
      });
      /** Sets the provided uniform values into the WebGL program, can be a partial list of uniforms that have changed */
      __publicField(this, "setUniformValues", (updatedUniforms) => {
        Object.entries(updatedUniforms).forEach(([key, value]) => {
          let cacheValue = value;
          if (value instanceof HTMLImageElement) {
            cacheValue = `${value.src.slice(0, 200)}|${value.naturalWidth}x${value.naturalHeight}`;
          }
          if (this.areUniformValuesEqual(this.uniformCache[key], cacheValue)) return;
          this.uniformCache[key] = cacheValue;
          const location2 = this.uniformLocations[key];
          if (!location2) {
            console.warn(`Uniform location for ${key} not found`);
            return;
          }
          if (value instanceof HTMLImageElement) {
            this.setTextureUniform(key, value);
          } else if (Array.isArray(value)) {
            let flatArray = null;
            let valueLength = null;
            if (value[0] !== void 0 && Array.isArray(value[0])) {
              const firstChildLength = value[0].length;
              if (value.every((arr) => arr.length === firstChildLength)) {
                flatArray = value.flat();
                valueLength = firstChildLength;
              } else {
                console.warn(`All child arrays must be the same length for ${key}`);
                return;
              }
            } else {
              flatArray = value;
              valueLength = flatArray.length;
            }
            switch (valueLength) {
              case 2:
                this.gl.uniform2fv(location2, flatArray);
                break;
              case 3:
                this.gl.uniform3fv(location2, flatArray);
                break;
              case 4:
                this.gl.uniform4fv(location2, flatArray);
                break;
              case 9:
                this.gl.uniformMatrix3fv(location2, false, flatArray);
                break;
              case 16:
                this.gl.uniformMatrix4fv(location2, false, flatArray);
                break;
              default:
                console.warn(`Unsupported uniform array length: ${valueLength}`);
            }
          } else if (typeof value === "number") {
            this.gl.uniform1f(location2, value);
          } else if (typeof value === "boolean") {
            this.gl.uniform1i(location2, value ? 1 : 0);
          } else {
            console.warn(`Unsupported uniform type for ${key}: ${typeof value}`);
          }
        });
      });
      /** Gets the current total animation time from 0ms */
      __publicField(this, "getCurrentFrame", () => {
        return this.currentFrame;
      });
      /** Set a frame to get a deterministic result, frames are literally just milliseconds from zero since the animation started */
      __publicField(this, "setFrame", (newFrame) => {
        this.currentFrame = newFrame;
        this.lastRenderTime = performance.now();
        this.renderUnlessAnimating();
      });
      /** Set an animation speed (or 0 to stop animation) */
      __publicField(this, "setSpeed", (newSpeed = 1) => {
        this.speed = newSpeed;
        this.updateCurrentSpeed();
      });
      /** Apply the target speed, pausing (0) while the tab is hidden or the element is out of the viewport */
      __publicField(this, "updateCurrentSpeed", () => {
        this.setCurrentSpeed(this.ownerDocument.hidden || !this.isInViewport ? 0 : this.speed);
      });
      __publicField(this, "setCurrentSpeed", (newSpeed) => {
        this.currentSpeed = newSpeed;
        if (this.rafId === null && newSpeed !== 0) {
          this.lastRenderTime = performance.now();
          this.rafId = requestAnimationFrame(this.render);
        }
        if (this.rafId !== null && newSpeed === 0) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      });
      /** Set the maximum pixel count for the shader, this will limit the number of pixels that will be rendered */
      __publicField(this, "setMaxPixelCount", (newMaxPixelCount = DEFAULT_MAX_PIXEL_COUNT) => {
        this.maxPixelCount = newMaxPixelCount;
        this.handleResize();
      });
      /** Set the minimum pixel ratio for the shader */
      __publicField(this, "setMinPixelRatio", (newMinPixelRatio = 2) => {
        this.minPixelRatio = newMinPixelRatio;
        this.handleResize();
      });
      /** Update the uniforms that are provided by the outside shader, can be a partial set with only the uniforms that have changed */
      __publicField(this, "setUniforms", (newUniforms) => {
        this.setUniformValues(newUniforms);
        this.providedUniforms = { ...this.providedUniforms, ...newUniforms };
        this.renderUnlessAnimating();
      });
      /** Render right away only when the rAF loop isn't running */
      __publicField(this, "renderUnlessAnimating", () => {
        if (this.rafId === null) {
          this.render(performance.now());
        }
      });
      __publicField(this, "handleDocumentVisibilityChange", () => {
        this.updateCurrentSpeed();
      });
      /** Dispose of the shader mount, cleaning up all of the WebGL resources */
      __publicField(this, "dispose", () => {
        this.hasBeenDisposed = true;
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        if (this.gl && this.program) {
          this.textures.forEach((texture) => {
            this.gl.deleteTexture(texture);
          });
          this.textures.clear();
          this.gl.deleteProgram(this.program);
          this.program = null;
          this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);
          this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, null);
          this.gl.bindRenderbuffer(this.gl.RENDERBUFFER, null);
          this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
          this.gl.getError();
        }
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
        if (this.resizeObserver) {
          this.resizeObserver.disconnect();
          this.resizeObserver = null;
        }
        if (this.intersectionObserver) {
          this.intersectionObserver.disconnect();
          this.intersectionObserver = null;
        }
        visualViewport?.removeEventListener("resize", this.handleVisualViewportChange);
        this.ownerDocument.removeEventListener("visibilitychange", this.handleDocumentVisibilityChange);
        this.uniformLocations = {};
        this.canvasElement.remove();
        delete this.parentElement.paperShaderMount;
      });
      if (parentElement?.nodeType === 1) {
        this.parentElement = parentElement;
      } else {
        throw new Error("Paper Shaders: parent element must be an HTMLElement");
      }
      this.ownerDocument = parentElement.ownerDocument;
      if (!this.ownerDocument.querySelector("style[data-paper-shader]")) {
        const styleElement = this.ownerDocument.createElement("style");
        styleElement.innerHTML = defaultStyle;
        styleElement.setAttribute("data-paper-shader", "");
        this.ownerDocument.head.prepend(styleElement);
      }
      const canvasElement = this.ownerDocument.createElement("canvas");
      this.canvasElement = canvasElement;
      this.parentElement.prepend(canvasElement);
      this.fragmentShader = fragmentShader;
      this.providedUniforms = uniforms;
      this.mipmaps = mipmaps;
      this.currentFrame = frame;
      this.minPixelRatio = minPixelRatio;
      this.maxPixelCount = maxPixelCount;
      const gl = canvasElement.getContext("webgl2", {
        antialias: false,
        depth: false,
        stencil: false,
        ...webGlContextAttributes
      });
      if (!gl) {
        throw new Error("Paper Shaders: WebGL is not supported in this browser");
      }
      this.gl = gl;
      this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      this.initProgram();
      this.setupPositionAttribute();
      this.setupUniforms();
      this.setUniformValues(this.providedUniforms);
      this.setupResizeObserver();
      visualViewport?.addEventListener("resize", this.handleVisualViewportChange);
      this.setupIntersectionObserver();
      this.setSpeed(speed);
      this.parentElement.setAttribute("data-paper-shader", "");
      this.parentElement.paperShaderMount = this;
      this.ownerDocument.addEventListener("visibilitychange", this.handleDocumentVisibilityChange);
    }
  };
  function createShader(gl, type, source) {
    const shader2 = gl.createShader(type);
    if (!shader2) return null;
    gl.shaderSource(shader2, source);
    gl.compileShader(shader2);
    if (!gl.getShaderParameter(shader2, gl.COMPILE_STATUS)) {
      console.error("An error occurred compiling the shaders: " + gl.getShaderInfoLog(shader2));
      gl.deleteShader(shader2);
      return null;
    }
    return shader2;
  }
  function createProgram(gl, vertexShaderSource2, fragmentShaderSource) {
    const format = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT);
    const precision = format ? format.precision : null;
    if (precision && precision < 23) {
      vertexShaderSource2 = vertexShaderSource2.replace(/precision\s+(lowp|mediump)\s+float;/g, "precision highp float;");
      fragmentShaderSource = fragmentShaderSource.replace(/precision\s+(lowp|mediump)\s+float/g, "precision highp float").replace(/\b(uniform|varying|attribute)\s+(lowp|mediump)\s+(\w+)/g, "$1 highp $3");
    }
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource2);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
    if (!vertexShader || !fragmentShader) return null;
    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Unable to initialize the shader program: " + gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return null;
    }
    gl.detachShader(program, vertexShader);
    gl.detachShader(program, fragmentShader);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return program;
  }
  var defaultStyle = `@layer paper-shaders {
  :where([data-paper-shader]) {
    isolation: isolate;
    position: relative;

    & > canvas {
      contain: strict;
      display: block;
      position: absolute;
      inset: 0;
      z-index: -1;
      width: 100%;
      height: 100%;
      border-radius: inherit;
      corner-shape: inherit;
    }
  }
}`;
  function isSafari() {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes("safari") && !ua.includes("chrome") && !ua.includes("android");
  }
  function bestGuessBrowserZoom(doc) {
    const viewportScale = visualViewport?.scale ?? 1;
    const viewportWidth = visualViewport?.width ?? window.innerWidth;
    const scrollbarWidth = window.innerWidth - doc.documentElement.clientWidth;
    const innerWidth = viewportScale * viewportWidth + scrollbarWidth;
    const ratio = outerWidth / innerWidth;
    const zoomPercentageRounded = Math.round(100 * ratio);
    if (zoomPercentageRounded % 5 === 0) {
      return zoomPercentageRounded / 100;
    }
    if (zoomPercentageRounded === 33) {
      return 1 / 3;
    }
    if (zoomPercentageRounded === 67) {
      return 2 / 3;
    }
    if (zoomPercentageRounded === 133) {
      return 4 / 3;
    }
    return ratio;
  }

  // node_modules/@paper-design/shaders/dist/shader-utils.js
  var declarePI = `
#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846
`;
  var rotation2 = `
vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}
`;
  var simplexNoise = `
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
    -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
    + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy),
      dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
`;

  // node_modules/@paper-design/shaders/dist/shaders/water.js
  var waterFragmentShader = `#version 300 es
precision mediump float;

uniform float u_time;

uniform vec4 u_colorBack;
uniform vec4 u_colorHighlight;

uniform sampler2D u_image;
uniform float u_imageAspectRatio;

uniform float u_size;
uniform float u_highlights;
uniform float u_layering;
uniform float u_edges;
uniform float u_caustic;
uniform float u_waves;

in vec2 v_imageUV;

out vec4 fragColor;

${declarePI}
${rotation2}
${simplexNoise}

float getUvFrame(vec2 uv) {
  float aax = 2. * fwidth(uv.x);
  float aay = 2. * fwidth(uv.y);

  float left   = smoothstep(0., aax, uv.x);
  float right = 1.0 - smoothstep(1. - aax, 1., uv.x);
  float bottom = smoothstep(0., aay, uv.y);
  float top = 1.0 - smoothstep(1. - aay, 1., uv.y);

  return left * right * bottom * top;
}

mat2 rotate2D(float r) {
  return mat2(cos(r), sin(r), -sin(r), cos(r));
}

float getCausticNoise(vec2 uv, float t, float scale) {
  vec2 n = vec2(.1);
  vec2 N = vec2(.1);
  mat2 m = rotate2D(.5);
  for (int j = 0; j < 6; j++) {
    uv *= m;
    n *= m;
    vec2 q = uv * scale + float(j) + n + (.5 + .5 * float(j)) * (mod(float(j), 2.) - 1.) * t;
    n += sin(q);
    N += cos(q) / scale;
    scale *= 1.1;
  }
  return (N.x + N.y + 1.);
}

void main() {
  vec2 imageUV = v_imageUV;
  vec2 patternUV = v_imageUV - .5;
  patternUV = (patternUV * vec2(u_imageAspectRatio, 1.));
  patternUV /= (.01 + .09 * u_size);

  float t = u_time;

  float wavesNoise = snoise((.3 + .1 * sin(t)) * .1 * patternUV + vec2(0., .4 * t));

  float causticNoise = getCausticNoise(patternUV + u_waves * vec2(1., -1.) * wavesNoise, 2. * t, 1.5);

  if (u_layering > 0.) {
    causticNoise += u_layering * getCausticNoise(patternUV + 2. * u_waves * vec2(1., -1.) * wavesNoise, 1.5 * t, 2.);
  }
  causticNoise = causticNoise * causticNoise;

  float edgesDistortion = smoothstep(0., .1, imageUV.x);
  edgesDistortion *= smoothstep(0., .1, imageUV.y);
  edgesDistortion *= (smoothstep(1., 1.1, imageUV.x) + (1.0 - smoothstep(.8, .95, imageUV.x)));
  edgesDistortion *= (1.0 - smoothstep(.9, 1., imageUV.y));
  edgesDistortion = mix(edgesDistortion, 1., u_edges);

  float causticNoiseDistortion = .02 * causticNoise * edgesDistortion;

  float wavesDistortion = .1 * u_waves * wavesNoise;

  imageUV += vec2(wavesDistortion, -wavesDistortion);
  imageUV += (u_caustic * causticNoiseDistortion);

  float frame = getUvFrame(imageUV);

  vec4 image = texture(u_image, imageUV);
  vec4 backColor = u_colorBack;
  backColor.rgb *= backColor.a;

  vec3 color = backColor.rgb * (1. - image.a * frame) + image.rgb * frame;
  float opacity = backColor.a + image.a * frame;

  float hightlight = .025 * u_highlights * causticNoise;
  hightlight *= u_colorHighlight.a;
  color = mix(color, u_colorHighlight.rgb, .05 * u_highlights * causticNoise * u_colorHighlight.a);
  opacity += hightlight;

  color += hightlight * (.5 + .5 * wavesNoise);
  opacity += hightlight * (.5 + .5 * wavesNoise);

  opacity = clamp(opacity, 0., 1.);

  fragColor = vec4(color, opacity);
}
`;

  // motion.js
  var $ = (s) => document.querySelector(s);
  var $$ = (s) => Array.from(document.querySelectorAll(s));
  var reel = $(".reel");
  var stage = $(".stage");
  var scene = $$(".scene");
  var captions = $$(".scene-caption");
  var choices = $$(".chapter-button");
  var progress = $(".film-progress i");
  var toggle = $("#motion-toggle");
  var root = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var shader = null;
  var st = null;
  var stSeam = null;
  var seam = null;
  var motion = false;
  var lastScene = -1;
  var currentP = 0;
  var clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  var smooth = (a, b, x) => {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  var gs = window.gsap;
  var ST = window.ScrollTrigger;
  function language(v) {
    root.lang = v;
    $("#lang").textContent = v === "ja" ? "EN" : "\u65E5\u672C\u8A9E";
    updateToggle();
  }
  $("#lang").onclick = () => language(root.lang === "ja" ? "en" : "ja");
  function updateToggle() {
    const v = motion;
    toggle.setAttribute("aria-pressed", String(!v));
    toggle.querySelector(".lang-ja").textContent = v ? "\u9759\u6B62\u8868\u793A" : "\u52D5\u304D\u3092\u518D\u958B";
    toggle.querySelector(".lang-en").textContent = v ? "Still mode" : "Enable motion";
  }
  function setScene(i) {
    if (i === lastScene) return;
    captions.forEach((el, k) => el.classList.toggle("active", i === k));
    choices.forEach((el, k) => el.setAttribute("aria-pressed", String(i === k)));
    if (shader) shader.setSpeed(i === 0 && motion ? 0.44 : 0);
    stage.dataset.activeScene = String(i);
    lastScene = i;
  }
  function render(p) {
    currentP = clamp(p);
    const a = smooth(0.21, 0.4, currentP), b = smooth(0.58, 0.79, currentP);
    const alpha = [1, a, b];
    for (let i = 0; i < scene.length; i++) {
      const n = i === 0 ? clamp(currentP / 0.4) : i === 1 ? clamp((currentP - 0.21) / 0.58) : clamp((currentP - 0.58) / 0.42);
      gs.set(scene[i], { opacity: alpha[i], scale: 1.015 + n * 0.085, xPercent: i === 1 ? -n * 1.6 : n * 0.7 });
    }
    gs.set(progress, { scaleX: currentP });
    setScene(b > 0.5 ? 2 : a > 0.5 ? 1 : 0);
  }
  function disable() {
    motion = false;
    st?.kill();
    st = null;
    stSeam?.kill();
    stSeam = null;
    gs?.killTweensOf(scene);
    if (shader) {
      shader.dispose();
      shader = null;
      $("#water").classList.remove("ready");
    }
    $("#seam").replaceChildren();
    seam = null;
    root.classList.remove("motion-enabled");
    root.classList.add("static-motion");
    scene.forEach((s, i) => {
      s.style.opacity = i === 0 ? "1" : "0";
      s.style.transform = "none";
    });
    lastScene = -1;
    setScene(0);
    updateToggle();
    root.dataset.motion = "static";
  }
  function imageBox(img) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
    return { x: (w - width) / 2, y: (h - height) / 2, width, height };
  }
  async function enable() {
    if (motion) return;
    if (!gs || !ST) {
      disable();
      return;
    }
    motion = true;
    root.classList.remove("static-motion");
    root.classList.add("motion-enabled");
    root.dataset.motion = "enabled";
    updateToggle();
    gs.registerPlugin(ST);
    lastScene = -1;
    render(0);
    try {
      const img = $("#reef-source");
      await img.decode();
      if (!motion) return;
      shader = new ShaderMount($("#water"), waterFragmentShader, {
        u_image: img,
        u_colorBack: [0.025, 0.1, 0.13, 1],
        u_colorHighlight: [0.77, 0.96, 0.95, 0.48],
        u_highlights: 0.08,
        u_layering: 0.24,
        u_edges: 0.035,
        u_caustic: 0.045,
        u_waves: 0.035,
        u_size: 1.25,
        u_fit: 2,
        u_scale: 1,
        u_rotation: 0,
        u_originX: 0.5,
        u_originY: 0.5,
        u_offsetX: 0,
        u_offsetY: 0,
        u_worldWidth: 0,
        u_worldHeight: 0
      }, { alpha: false, antialias: false }, 0.44, 0, 1, 1280 * 720);
      if (shader.canvasElement) {
        $("#water").classList.add("ready");
        root.dataset.paperShader = "active";
      }
    } catch (e) {
      root.dataset.paperShader = "fallback";
      console.warn("Paper shader fallback:", String(e));
      $("#water").replaceChildren();
    }
    st = ST.create({ trigger: reel, start: "top top", end: "bottom bottom", onUpdate: (s) => render(s.progress), onRefresh: (s) => render(s.progress) });
    render(st.progress);
    try {
      const img = scene[2].querySelector("img");
      await img.decode();
      if (!motion) return;
      seam = {
        el: $("#seam"),
        hero: stage,
        img,
        travel: 0,
        progress: 0,
        velocity: 0,
        veil: [0, 0, 0.5, 0],
        photo: { box: () => imageBox(img) },
        room: { up: () => Math.max(100, Math.min(250, innerHeight * 0.27)) },
        listeners: [],
        onChange(fn) {
          this.listeners.push(fn);
        }
      };
      mist(seam);
      root.dataset.codrops = "active";
      const draw = (s) => {
        if (!seam) return;
        seam.travel = s.progress * innerHeight;
        seam.progress = s.progress;
        seam.velocity = s.getVelocity();
        seam.listeners.forEach((fn) => fn());
      };
      stSeam = ST.create({ trigger: reel, start: "bottom bottom", end: "bottom top", onUpdate: draw, onRefresh: draw });
      draw(stSeam);
    } catch (e) {
      root.dataset.codrops = "fallback";
      console.warn("Mist fallback:", String(e));
      $("#seam").replaceChildren();
      seam = null;
    }
  }
  choices.forEach((b, i) => b.addEventListener("click", () => {
    if (!motion) return;
    let target = [0, 0.48, 0.92][i], distance = reel.offsetHeight - stage.offsetHeight;
    window.scrollTo({ top: reel.offsetTop + distance * target, behavior: "smooth" });
  }));
  toggle.onclick = () => {
    if (motion) {
      const top = reel.offsetTop;
      disable();
      window.scrollTo({ top, behavior: "instant" });
    } else enable();
  };
  reduced.addEventListener("change", (e) => {
    if (e.matches) disable();
    else enable();
  });
  document.addEventListener("visibilitychange", () => {
    if (shader) shader.setSpeed(!document.hidden && lastScene === 0 && motion ? 0.44 : 0);
  });
  if (reduced.matches || new URLSearchParams(location.search).has("still")) disable();
  else enable();
})();
