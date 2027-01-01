// Adapted from the Felt Friends viewer for the Fresno chili.
import * as T from "three";
// Each strand is sampled from the Blender groom, with its own original scan dye.
export function unpack(buffer, key, rim, fill) {
  if (buffer.byteLength < 16) throw Error("Truncated felt header");
  const [magic, n, f, count] = new Uint32Array(buffer, 0, 4);
  if (
    magic !== 0x544c4546 ||
    !n ||
    !f ||
    !count ||
    count > 110000 ||
    buffer.byteLength !== 16 + n * 24 + f * 12 + count * 84
  )
    throw Error("Invalid felt asset");
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(buffer, 16, n * 3), 3),
  );
  geometry.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(buffer, 16 + n * 12, n * 3), 3),
  );
  // Keep large meshes intact. Smaller meshes need half as many GPU index bytes.
  const indices = new Uint32Array(buffer, 16 + n * 24, f * 3);
  // Check before narrowing to 16 bits so invalid indices cannot wrap onto valid vertices.
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= n) throw Error("Felt vertex index out of range");
  }
  geometry.setIndex(
    new T.BufferAttribute(n <= 65535 ? new Uint16Array(indices) : indices, 1),
  );
  const data = new Int16Array(buffer, 16 + n * 24 + f * 12);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const felt = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.99,
    sheen: 0.23,
    sheenColor: 0xb08b7e,
    sheenRoughness: 0.84,
    specularIntensity: 0.065,
  });
  return { geometry, felt, fibers: wool(data, key, rim, fill) };
}
function wool(data, key, rim, fill) {
  const count = data.length / 42;
  // One 12-point line per instance. Keep the packed Blender data on the GPU.
  const geometry = new T.InstancedBufferGeometry();
  const packed = new T.InstancedInterleavedBuffer(data, 42, 1);
  geometry.instanceCount = count;
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(new Float32Array(36), 3),
  );
  geometry.setIndex(Array.from({ length: 22 }, (_, i) => Math.ceil(i / 2)));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 0.095);
  const knots = Array.from({ length: 9 }, (_, i) => "knot" + i);
  const points = Array.from(
    { length: 12 },
    (_, i) =>
      "vec3(" +
      [0, 1, 2]
        .map(
          (j) =>
            knots[Math.floor((3 * i + j) / 4)] + "." + "xyzw"[(3 * i + j) % 4],
        )
        .join(",") +
      ")",
  );
  for (const [i, name] of [...knots, "rootNormal", "dyeColor"].entries())
    geometry.setAttribute(
      name,
      new T.InterleavedBufferAttribute(
        packed,
        i < 9 ? 4 : 3,
        i < 9 ? i * 4 : 36 + (i - 9) * 3,
      ),
    );
  const uniforms = {
    keyPos: { value: key.position },
    rimPos: { value: rim.position },
    keyRgb: { value: new T.Color() },
    rimRgb: { value: new T.Color() },
    ambient: { value: 1 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 attribute vec4 ${knots.join(",")}; attribute vec3 rootNormal,dyeColor;
 uniform vec3 keyPos,rimPos,keyRgb,rimRgb;
 uniform float ambient;


 varying vec4 woolColor;
 void main(){
 vec3 knots[12]=vec3[12](${points.join(",")});
 int j=gl_VertexID;
 vec3 strand=j==0?knots[1]-knots[0]:knots[j]-knots[max(j-1,0)];
 vec3 coat=dyeColor/32000.;
 vec3 n=normalize(mat3(modelMatrix)*rootNormal);
 vec4 p=modelMatrix*vec4(knots[j]/500000.,1.);
 vec3 eye=normalize(cameraPosition-p.xyz);
 float facing=dot(n,eye);
 gl_Position=projectionMatrix*viewMatrix*p;

 float edge=pow(1.-abs(facing),2.);



 float k=max(0.,dot(normalize(keyPos),n));

 float r=max(0.,dot(normalize(rimPos),n));
 float bounce=smoothstep(0.,.023,p.y);
 vec3 light=(k*keyRgb+r*rimRgb+vec3(ambient*(.55+.33*n.y)*(.55+.45*bounce)))*.3183;
 vec3 dye=(coat+.046*sqrt(coat))*light;
 vec3 axis=normalize(mat3(modelMatrix)*strand);
 vec3 h=normalize(eye+normalize(keyPos));
 float sheen=pow(max(0.,1.-pow(abs(dot(axis,h)),2.)),18.);
 float back=pow(max(0.,1.-abs(dot(axis,normalize(rimPos)))),4.);
 dye+=.039*sheen*k*keyRgb+.14*edge*back*rimRgb*r;
 woolColor=vec4(dye,(.43-.15*edge)*smoothstep(-.45,-.08,facing));
 }`,
    fragmentShader: `varying vec4 woolColor;
 void main(){
 gl_FragColor=woolColor;
 #include <colorspace_fragment>
 }`,
  });
  const fibers = new T.LineSegments(geometry, mat);
  fibers.onBeforeRender = () => {
    uniforms.keyRgb.value.copy(key.color).multiplyScalar(key.intensity);
    uniforms.rimRgb.value.copy(rim.color).multiplyScalar(rim.intensity);
    uniforms.ambient.value = fill.intensity;
  };
  fibers.raycast = () => {};
  return fibers;
}
