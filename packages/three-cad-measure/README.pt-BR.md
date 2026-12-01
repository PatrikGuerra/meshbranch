# three-cad-measure

Medição no estilo CAD para [three.js](https://threejs.org). Aponte para um modelo e o cursor gruda em vértices, pontos médios, centros, arestas e faces. Escolha uma coisa para ver o tamanho dela, ou duas para ver a distância entre elas.

É o medidor do [MeshBranch](https://github.com/PatrikGuerra/meshbranch), separado como pacote.

[English](README.md)

- [Recursos](#recursos)
- [Instalação](#instalação)
- [Começo rápido](#começo-rápido)
- [Configuração em detalhe](#configuração-em-detalhe)
- [Como usar](#como-usar)
- [O que ele mede](#o-que-ele-mede)
- [Faces: estimadas ou exatas (STEP)](#faces-estimadas-ou-exatas-step)
- [API](#api)
- [Receitas](#receitas)
- [Exemplo](#exemplo)
- [Limites](#limites)
- [Desenvolvimento](#desenvolvimento)

## Recursos

- **Snap** em vértices, meio de arestas, centro de círculos, arestas (reta, arco, círculo, curva) e faces (plano, cilindro, outra).
- **Prioridade** como nos programas de CAD: vértice, depois meio ou centro, depois aresta, depois face. Pontos escondidos são ignorados.
- **Duas escolhas** dão distância mínima, máxima e entre centros, e também distância perpendicular, entre eixos e ângulo quando faz sentido.
- **Uma escolha** dá o tamanho dela: coordenadas, comprimento, raio, diâmetro, área, normal, eixo.
- **Desenho na cena:** destaque de A e B, linhas tracejadas para cada distância, rótulos HTML com os valores.
- **Funciona em qualquer malha** (STL, OBJ, glTF, ...). As faces são achadas pelos triângulos. Faces exatas de um leitor STEP podem ser usadas.
- **Sem framework de UI.** O pacote entrega os dados (`rows`). Seu app desenha o próprio painel.
- Câmera perspectiva e ortográfica, mouse e toque.

## Instalação

```sh
npm install three-cad-measure three three-mesh-bvh
```

| Dependência (peer) | Versão | Para quê |
|---|---|---|
| `three` | >= 0.160 | o motor 3D (usa também o `CSS2DRenderer` de `three/addons`) |
| `three-mesh-bvh` | >= 0.9 | raycast rápido; sem ele, modelos grandes ficam lentos |

O pacote é um módulo ES com tipos TypeScript.

## Começo rápido

```ts
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { MeasureTool } from 'three-cad-measure';

// 1. Ligar o three-mesh-bvh (uma vez, no início).
THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

// 2. Criar o BVH de cada malha que pode ser medida.
meshes.forEach(m => m.geometry.computeBoundsTree());

// 3. Criar a ferramenta.
const tool = new MeasureTool({
  scene,
  camera,
  domElement: renderer.domElement,
  meshes: () => meshes,
});
tool.enabled = true;

// 4. Mostrar os resultados.
tool.addEventListener('change', e => {
  console.table(e.state.rows.map(r => ({ label: r.label, value: r.value })));
});

// 5. Desenhar os rótulos depois de cada quadro.
renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  tool.render();
});
```

## Configuração em detalhe

### 1. three-mesh-bvh

O pacote **não** muda os protótipos do three.js. Quem faz isso é o seu app, uma vez (passo 1 acima). Depois chame `geometry.computeBoundsTree()` em cada malha que pode ser medida, quando ela carregar.

Se uma malha não tiver BVH, a ferramenta funciona, mas mais devagar. Ela avisa uma vez no console:
`three-cad-measure: three-mesh-bvh is not on for every mesh; picking will be slow.`

> **Usando faces exatas do STEP (`faceRanges`)?** Crie o BVH com `computeBoundsTree({ indirect: true })`. O BVH normal muda a ordem dos triângulos, e as faixas de faces apontam para os triângulos pela ordem.

### 2. Laço de desenho

O desenho (destaques, linhas, marcas) são objetos normais do three.js dentro de `scene`, então o seu `renderer.render()` já desenha. Os rótulos são HTML e saem com `tool.render()`. Chame **depois** de `renderer.render()`, em todo quadro que você desenhar.

Se o seu app desenha **só quando algo muda**, passe `requestRender`. A ferramenta chama essa função sempre que o desenho muda:

```ts
let dirty = true;
const tool = new MeasureTool({ /* ... */, requestRender: () => { dirty = true; } });
renderer.setAnimationLoop(() => {
  if (!dirty) return;
  dirty = false;
  renderer.render(scene, camera);
  tool.render();
});
```

### 3. Rótulos

Os rótulos ficam numa camada por cima do canvas. Por padrão a camada vai para o elemento pai do canvas, então esse elemento precisa ter posição:

```css
.viewer { position: relative; }  /* o elemento que contém o canvas */
```

Passe `labelParent` para colocar a camada em outro lugar. A camada ignora o mouse (`pointer-events: none`), então os cliques chegam ao canvas.

O pacote **não traz CSS**. Estilize as duas classes:

| Classe | O que é |
|---|---|
| `m-label` | um valor medido na cena, por exemplo `41.39 mm` |
| `m-tag` | a etiqueta `A` / `B` ao lado de cada escolha |

```css
.m-label { font: 600 11.5px/1 ui-monospace, monospace; padding: 4px 7px; border-radius: 6px;
           background: #111827; color: #fff; white-space: nowrap; }
.m-tag   { font: 700 10px/1 system-ui, sans-serif; padding: 3px 5px; border-radius: 5px;
           background: #fff; color: #111827; border: 1px solid #9ca3af; transform: translate(10px, -12px); }
```

### 4. Controle da câmera

A ferramenta só conta um **clique** (o mouse andou menos de 4 px) como escolha. Arrastar fica livre, então o `OrbitControls` e parecidos continuam funcionando juntos. Com o botão do mouse apertado, o snap do hover pausa.

Se o seu app também seleciona objetos no clique, desligue isso durante a medição (veja [Receitas](#receitas)).

## Como usar

| Ação | Resultado |
|---|---|
| Mover o mouse | gruda e destaca o que está embaixo |
| Clicar | escolhe **A**; o próximo clique escolhe **B** |
| Clicar numa terceira coisa | recomeça com um novo **A** |
| Shift + clique | troca o **B** |
| Clicar de novo em A ou B | tira essa escolha |
| Clicar no vazio | limpa as duas |
| Segurar Alt | desliga o snap (escolhe a face embaixo do cursor) |

Em telas de toque, o raio do snap é o dobro.

## O que ele mede

Todos os valores estão nas **unidades do modelo, mostrados como mm**. Se o modelo estiver em metros, mude a escala (veja [Limites](#limites)).

### Uma escolha

| Escolha | Linhas |
|---|---|
| Vértice, ponto médio, centro | `X`, `Y`, `Z` |
| Aresta reta | `Length` |
| Arco ou círculo | `Radius`, `Diameter`, `Length`, `Center` |
| Outra curva | `Length` (aproximado) |
| Plano | `Area`, `Normal` |
| Cilindro | `Area`, `Radius`, `Diameter`, `Axis` |
| Outra face | `Area` (aproximado) |

### Duas escolhas

| Linha | Quando | O que é |
|---|---|---|
| `Distance` | dois pontos | distância em linha reta |
| `Minimum` | sempre (se não forem dois pontos) | menor distância entre A e B |
| `Maximum` | sempre (se não forem dois pontos) | maior distância entre A e B |
| `Center` | sempre (se não forem dois pontos) | distância entre os centros |
| `Perpendicular` | plano com ponto, ou com aresta/plano paralelo | distância na direção da normal do plano |
| `Axis distance` | dois eixos paralelos (furos, pinos, arestas retas) | distância entre os eixos |
| `Angle` | os dois têm direção (reta, plano, eixo de cilindro) | ângulo entre eles |

As linhas de distância trazem `from`, `to` e `delta` (ΔX, ΔY, ΔZ). A ferramenta desenha cada uma como linha tracejada.

### Valores aproximados

Uma linha vem com `approx: true` quando é medida nos triângulos, não na forma real. Por exemplo, a distância mínima até uma face curva. Mostre isso ao usuário (o MeshBranch põe um `~`). Linhas entre pontos, arestas retas e planos são exatas.

## Faces: estimadas ou exatas (STEP)

Para grudar em faces e arestas, a ferramenta primeiro divide cada malha em faces. Isso é feito uma vez, no primeiro hover, e fica guardado até o `refresh()`.

**`estimatedFaces`** (o padrão) acha as faces só pelos triângulos. Triângulos vizinhos ficam na mesma face quando a dobra entre eles é de 20° ou menos. Partes planas dentro de uma região curva viram face própria quando são reais (3+ triângulos ou 10% da área). Funciona com STL, OBJ e qualquer malha.

**`faceRanges(get)`** usa faces que você já conhece. `get(mesh)` devolve uma lista `[primeiro, último, primeiro, último, ...]`: o primeiro e o último triângulo de cada face. Devolva `null`/`undefined` para malhas sem isso. É o que os leitores de STEP entregam.

Passe as fontes em `faceSources`, em ordem. A primeira que responder para uma malha vence:

```ts
import { MeasureTool, faceRanges, estimatedFaces } from 'three-cad-measure';

new MeasureTool({
  /* ... */
  faceSources: [faceRanges(m => m.userData.brepFaces), estimatedFaces],
});
```

Com o [occt-import-js](https://github.com/kovacsv/occt-import-js), cada malha tem `brep_faces: { first, last }[]`:

```ts
mesh.userData.brepFaces = Int32Array.from(m.brep_faces.flatMap(f => [f.first, f.last]));
mesh.geometry.computeBoundsTree({ indirect: true }); // mantém a ordem dos triângulos
```

Você também pode escrever sua própria fonte. Uma `FaceSource` recebe a malha, o número de triângulos, os ids dos cantos soldados (3 por triângulo) e as posições soldadas, e devolve um id de face por triângulo (`Int32Array`), ou `null`:

```ts
import type { FaceSource } from 'three-cad-measure';
const byGroup: FaceSource = (mesh, triCount) => {
  const groups = mesh.geometry.groups;
  if (!groups.length) return null;
  const out = new Int32Array(triCount).fill(-1);
  groups.forEach((g, id) => { for (let t = g.start / 3; t < (g.start + g.count) / 3; t++) out[t] = id; });
  return out;
};
```

## API

Tudo abaixo é exportado por `three-cad-measure`. O resto é interno e pode mudar.

### `new MeasureTool(options)`

| Opção | Tipo | Padrão | O que faz |
|---|---|---|---|
| `scene` | `THREE.Scene` | obrigatório | onde entram destaques, linhas e marcas (num grupo chamado `three-cad-measure`) |
| `camera` | `THREE.Camera \| () => THREE.Camera` | obrigatório | use uma função se o app troca de câmera |
| `domElement` | `HTMLElement` | obrigatório | o canvas; os eventos do mouse vêm dele |
| `meshes` | `THREE.Mesh[] \| () => THREE.Mesh[]` | obrigatório | o que pode ser medido; malhas escondidas são ignoradas |
| `faceSources` | `FaceSource[]` | `[estimatedFaces]` | como achar as faces; a primeira resposta vence |
| `ink` | `number` | `0x111827` | cor das linhas tracejadas e das marcas |
| `requestRender` | `() => void` | nenhum | chamada quando o desenho muda |
| `labelParent` | `HTMLElement` | pai do `domElement` | onde fica a camada de rótulos |

As cores das escolhas são fixas: A é verde-azulado (`0x0d9488`), B é laranja (`0xea580c`).

### Propriedades

| Membro | Tipo | O que é |
|---|---|---|
| `enabled` | `boolean` | `true` escuta o mouse e mostra o cursor em cruz; `false` para e limpa o hover |
| `state` | `MeasureState` | `a`, `b`, `hover` e `rows` atuais (só leitura) |
| `host` | `MeasureHost` | o ajudante de raycast e tela que a ferramenta usa |
| `picker` | `Picker` | a função que transforma um evento do mouse numa escolha; pode ser trocada |

### Métodos

| Método | O que faz |
|---|---|
| `render()` | desenha os rótulos HTML; chamar depois de `renderer.render()` |
| `set(a, b)` | define as escolhas você mesmo (`Entity \| null`) |
| `clear()` | tira as duas escolhas |
| `setFocus(i \| null)` | destaca a linha `i` na cena (por exemplo, quando o mouse passa nela no seu painel) |
| `setInk(cor)` | muda a cor das linhas e marcas (tema escuro) |
| `refresh()` | esquece as faces e as escolhas; chamar quando as malhas mudam |
| `hover(evento \| null)`, `click(evento)` | o que os eventos do mouse chamam; útil em testes ou entrada própria |
| `topology()` | faces, arestas e vértices de cada malha (criados no primeiro uso) |
| `dispose()` | tira tudo o que a ferramenta pôs: eventos, grupo na cena, camada de rótulos |

### Eventos

| Evento | Dados | Quando |
|---|---|---|
| `change` | `{ state: MeasureState }` | A, B, as linhas ou o foco mudaram |

O hover **não** dispara `change`, para o seu painel não redesenhar a cada movimento do mouse. Leia `tool.state.hover` se precisar.

### Tipos

```ts
type MeasureState = { a: Entity | null; b: Entity | null; hover: Entity | null; rows: Row[] };

type Row = {
  label: string;                     // 'Minimum', 'Radius', ...
  value: string;                     // já formatado, ex.: '41.39 mm', '90.00°'
  approx?: boolean;                  // medido nos triângulos
  from?: THREE.Vector3;              // pontas da linha tracejada
  to?: THREE.Vector3;
  delta?: [number, number, number];  // ΔX, ΔY, ΔZ
};

type Entity = Vertex | Edge | Face;   // cada um tem `kind` e a `mesh` de onde veio
type Vertex = { kind: 'vertex'; p: THREE.Vector3; label: 'Vertex' | 'Midpoint' | 'Center'; mesh: THREE.Mesh };
type Edge   = { kind: 'edge'; id: number; points: THREE.Vector3[]; closed: boolean; length: number; shape: EdgeShape; mesh: THREE.Mesh };
type Face   = { kind: 'face'; id: number; tris: Float32Array; area: number; centroid: THREE.Vector3; shape: FaceShape; mesh: THREE.Mesh };

type EdgeShape = { type: 'line'; dir } | { type: 'circle'; center; normal; radius } | { type: 'curve' };
type FaceShape = { type: 'plane'; normal } | { type: 'cylinder'; axis; point; radius } | { type: 'other' };
```

Todas as coordenadas são do mundo (world).

### Funções puras

Para a sua UI, um servidor ou testes, sem a ferramenta:

```ts
import { buildTopology, measure } from 'three-cad-measure';

const topo = buildTopology(meshes, diagonal);   // Map<Mesh, { faces, edges, vertices, ... }>
const face = topo.get(mesh)!.faces[0];
const rows = measure(face, null);               // uma escolha
const rows2 = measure(vertexA, vertexB);        // duas escolhas
```

`diagonal` é o tamanho da caixa do modelo. Ele define as tolerâncias.

### `MeasureHost`

O ajudante que a ferramenta usa para falar com a vista: `raycastAt(evento)`, `toScreen(ponto)`, `isVisiblePoint(ponto, tol)`, `diagonal()`, `meshes()`, `camera`. Só é preciso para escrever um `Picker` próprio.

### `Picker`

```ts
type Picker = (host: MeasureHost, e: MouseEvent, opts: { snap: boolean; scale: number }) => Entity | null;
```

`snap` é `false` com o Alt apertado. `scale` é `2` no toque.

## Receitas

### React

```tsx
const [state, setState] = useState<MeasureState | null>(null);
useEffect(() => {
  if (!measuring) return;
  const tool = new MeasureTool({ scene, camera: () => view.camera, domElement: canvas, meshes: () => view.meshes });
  tool.addEventListener('change', e => setState({ ...e.state }));
  tool.enabled = true;
  const off = view.onAfterRender(() => tool.render());
  return () => { off(); tool.dispose(); setState(null); };
}, [measuring]);
```

Copie o estado (`{ ...e.state }`) para o React ver um objeto novo.

### Tema escuro

```ts
tool.setInk(dark ? 0xe7e9ee : 0x111827);
```

### Não selecionar objetos durante a medição

A ferramenta não bloqueia outros eventos do canvas. Pule a sua seleção por clique enquanto `tool.enabled` for `true`.

### O modelo mudou

Carregue as malhas novas, crie o BVH delas e chame `tool.refresh()`. Se `meshes` for uma função, ela é lida de novo.

### Destacar uma linha a partir do seu painel

```ts
row.onmouseenter = () => tool.setFocus(i);
row.onmouseleave = () => tool.setFocus(null);
```

### Manter o picker padrão e somar a ele

```ts
const pick = tool.picker;
tool.picker = (host, e, o) => (myFilter(e) ? pick(host, e, o) : null);
```

## Exemplo

[`examples/basic.html`](examples/basic.html): uma caixa e um pino, three.js de um CDN, a ferramenta do `dist/`.

```sh
cd packages/three-cad-measure
npm run build
python -m http.server 8080 --bind 127.0.0.1
```

Abra http://127.0.0.1:8080/examples/basic.html e clique em duas faces.

## Limites

- **Unidades:** os valores aparecem como `mm`. Mude a escala de modelos em outra unidade antes de medir.
- **Uma ferramenta por página** é o ideal: o desenho divide um pequeno cache de materiais.
- **Raios de snap fixos:** 10 px vértice, 8 px meio/centro, 6 px aresta (o dobro no toque).
- **Cores fixas** para A e B.
- **Sem painel:** o pacote entrega as linhas; a tabela é sua.
- As faces do `estimatedFaces` são um palpite. Malhas muito grosseiras podem juntar ou separar faces. Use faces exatas quando tiver.

## Desenvolvimento

O pacote mora no repositório do MeshBranch como workspace do npm. Na raiz do repositório:

| Comando | O que faz |
|---|---|
| `npm test` | roda todos os testes, inclusive `packages/three-cad-measure/test` |
| `npx tsc --noEmit -p packages/three-cad-measure` | checa os tipos; também falha se o pacote importar algo de fora da pasta |
| `npm run build -w three-cad-measure` | gera `dist/index.js` e os arquivos `.d.ts` |

O site do MeshBranch usa o pacote pelo código-fonte (um alias no Vite), então as mudanças aparecem sem build.

## Licença

[MIT](LICENSE) © Patrik Guerra
