# Plano: separar o medidor num pacote (`three-cad-measure`)

Este documento descreve como tirar o medidor de distâncias de dentro do site e transformá-lo num pacote próprio, ainda dentro deste repositório. A ideia é que, mais tarde, o pacote possa ir para um repositório separado e ser publicado no npm, sem mudar o código do site.

Status: P1–P7 feitos (PRs #12–#18). Falta publicar no npm e mover para outro repo (seção 9).

## 1. Objetivo

| Hoje | Depois |
|---|---|
| O medidor vive em `src/measure/` e depende de classes do site (`SceneView`) | O medidor vive em `packages/three-cad-measure/` e depende só do three.js e do three-mesh-bvh |
| O site chama arquivos internos | O site importa o pacote pelo nome: `import { MeasureTool } from 'three-cad-measure'` |
| Mudar de repositório exigiria reescrever partes | Mudar de repositório é um comando (`git subtree split`) |

O que **não** muda para quem usa o site: o comportamento, os números, o painel e as teclas.

## 2. Nome

Nomes livres no npm, conferidos em 2026-12-01:

| Nome | Observação |
|---|---|
| `three-cad-measure` | **escolhido**: diz que é para three.js e que mede como um CAD |
| `three-measure` | curto, mas genérico |
| `three-snap-measure` | foca no snap |
| `@meshbranch/measure` | exige criar a organização `meshbranch` no npm |

Antes de publicar, conferir o nome de novo.

## 3. Estrutura de pastas

```
meshbranch/
├── package.json                  # "workspaces": ["packages/*"]
├── src/                          # o site
│   └── ui/MeasurePanel.tsx       # continua no site (é React)
└── packages/
    └── three-cad-measure/
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts        # modo biblioteca: gera dist/index.js e os tipos
        ├── README.md             # documentação própria, em inglês
        ├── LICENSE               # MIT
        ├── src/
        │   ├── index.ts          # o que o pacote exporta
        │   ├── tool.ts           # MeasureTool
        │   ├── host.ts           # cena, câmera, raycast, projeção (era o SceneView)
        │   ├── picker.ts
        │   ├── topology.ts
        │   ├── estimate.ts
        │   ├── classify.ts
        │   ├── distance.ts
        │   ├── measure.ts
        │   ├── overlay.ts
        │   └── types.ts
        ├── test/                 # testes atuais do medidor, movidos
        └── examples/
            └── basic.html        # cena mínima com um cubo e um cilindro
```

## 4. Onde está o acoplamento hoje

Levantado no código em 2026-12-01:

| Arquivo | Depende do site em | O que fazer |
|---|---|---|
| `picker.ts` | `SceneView`: `raycastAt`, `isVisiblePoint`, `toScreen`, `cam`, `canvas`, `modelDiagonal` | passar a usar um objeto `MeasureHost` do próprio pacote |
| `tool.ts` | `SceneView`: `setTool`, `overlay`, `touch`, `modelMeshes`, `modelDiagonal` | o `MeasureTool` cria o próprio grupo na cena e escuta os eventos do mouse sozinho |
| `topology.ts` | lê `mesh.userData.brepFaces`, que o leitor de STEP do site grava | virar opção: `faceRanges(mesh)`; o site passa a função que lê o `userData` |
| `scene.ts` (site) | cria o `CSS2DRenderer`, o grupo `overlay`, os eventos `pointermove` e `pointerup` do modo medida | isso tudo vai para dentro do pacote |
| `scene.ts` (site) | liga o three-mesh-bvh no `THREE.Mesh.prototype` | continua no site; o pacote só exige que ele esteja ligado, e avisa se não estiver |

Os outros arquivos (`classify`, `distance`, `estimate`, `measure`, `types`) já dependem só do three.js.

## 5. API pública

Só isto é exportado. O resto fica interno.

```ts
import { MeasureTool, estimatedFaces, faceRanges } from 'three-cad-measure';

const tool = new MeasureTool({
  scene,                          // THREE.Scene onde ficam as linhas e marcas
  camera,                         // câmera, ou função que devolve a câmera atual
  domElement: renderer.domElement,
  meshes: () => visibleMeshes,    // quais malhas podem ser medidas (função: a lista pode mudar)
  // opcionais
  faceSources: [faceRanges(m => m.userData.brepFaces), estimatedFaces], // faces do STEP primeiro; padrão [estimatedFaces]
  ink: 0x111827,                  // cor das linhas tracejadas e dos rótulos
  requestRender: () => {},        // apps que desenham sob demanda
  labelParent: element,           // onde ficam os rótulos HTML; padrão: o pai do domElement
});

tool.enabled = true;                      // liga o modo medida (cursor em cruz, eventos do mouse)
tool.addEventListener('change', e => {    // A, B e as linhas da tabela mudaram
  e.state.a; e.state.b; e.state.rows;     // rows: { label, value, approx, delta, from, to }[]
});
tool.setFocus(rowIndex);                  // destaca uma linha da tabela na cena
tool.setInk(0xe7e9ee);                    // tema escuro
tool.clear();
tool.render();                            // desenha os rótulos HTML; chamar depois de renderer.render
tool.dispose();
```

Funções puras também exportadas, para quem quer só as contas:

```ts
import { buildTopology, measure } from 'three-cad-measure';
const topo = buildTopology(meshes, diagonal);
const rows = measure(entityA, entityB);
```

Também exportados: `MeasureHost` e o tipo `Picker` (para trocar o modo de achar o ponto) e os tipos `Entity`, `Row`, `Vertex`, `Edge`, `Face`, `FaceSource`. Ficaram para depois: cores de A/B, raios de snap e unidades configuráveis, e o evento `hover`.

Regras do pacote:

- Não importa React, nem nada do site.
- Não muda o protótipo do three.js. Quem usa liga o three-mesh-bvh, como já mostra o README.
- Não guarda nada no `localStorage`.
- O painel com a tabela fica fora. O pacote entrega os dados (`rows`), e cada app desenha o seu.

## 6. `package.json` do pacote

```json
{
  "name": "three-cad-measure",
  "version": "0.1.0",
  "description": "CAD-style measuring for three.js: snap to vertices, edges and faces; minimum, maximum and center distances.",
  "license": "MIT",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } },
  "files": ["dist"],
  "sideEffects": false,
  "peerDependencies": { "three": ">=0.160.0", "three-mesh-bvh": ">=0.9.0" },
  "devDependencies": { "three": "...", "three-mesh-bvh": "...", "vitest": "...", "typescript": "...", "vite": "..." },
  "scripts": { "build": "vite build && tsc --emitDeclarationOnly", "test": "vitest run" },
  "keywords": ["three", "threejs", "measure", "cad", "snap", "step", "distance"]
}
```

Durante o desenvolvimento, o site usa o pacote pelo código-fonte (o Vite resolve `three-cad-measure` para `packages/three-cad-measure/src`). Assim não é preciso fazer build do pacote a cada mudança.

## 7. Passos

Cada passo é uma PR. Depois de cada um, o site precisa continuar igual: testes passando e as mesmas medidas na peça de referência (seção 8).

| # | Passo | Pronto quando |
|---|---|---|
| P1 | Criar o workspace: `packages/three-cad-measure/` com `package.json`, `tsconfig`, e o `package.json` da raiz com `"workspaces"` | `npm install` liga o pacote; o site ainda não usa |
| P2 | Mover os arquivos sem acoplamento (`types`, `classify`, `distance`, `estimate`, `measure`) e seus testes, com `git mv` para manter o histórico | o site importa esses arquivos pelo nome do pacote; testes passam |
| P3 | Criar `host.ts` (raycast com BVH, projeção na tela, visibilidade, tamanho do modelo) e mudar `picker.ts` para usá-lo | `picker.ts` não importa mais `SceneView` |
| P4 | Trocar `brepFaces` fixo pela opção `faceRanges`; mover `topology.ts` | o site passa a função que lê `userData.brepFaces` |
| P5 | Mover `overlay.ts` e `tool.ts`; o `MeasureTool` passa a criar o próprio grupo na cena, o `CSS2DRenderer` e os eventos do mouse | `scene.ts` do site perde `overlay`, `labels`, `setTool` e o código de eventos do modo medida |
| P6 | Site usa só a API pública da seção 5 | nenhum import de `packages/*/src` no site, só `three-cad-measure` |
| P7 | Build de biblioteca, `README.md` do pacote, `examples/basic.html`, CI rodando os testes do pacote | `npm run build -w three-cad-measure` gera `dist/` com tipos |

## 8. Como validar cada passo

- **Testes:** os 75 testes atuais passam (os do medidor passam a rodar dentro do pacote).
- **Peça de referência:** em `extruder-body.stp`, as mesmas duas faces paralelas dão 11.63 / 78.40 / 41.39 / 11.15 mm e 0.00°.
- **Snap:** a varredura no navegador acha todos os tipos (vértice, meio, centro, reta, arco, círculo, plano, cilindro).
- **Desempenho:** o tempo de JS para 300 movimentos do mouse não piora (hoje: 250 ms no STEP e 396 ms no STL).
- **Isolamento:** um teste de build falha se algum arquivo do pacote importar algo de fora dele (regra no `tsconfig` com `rootDir` dentro do pacote).

## 9. Mudar para outro repositório (depois)

1. Criar a branch só com a pasta do pacote e seu histórico:

   ```
   git subtree split --prefix=packages/three-cad-measure -b three-cad-measure
   ```

2. Criar o repositório novo e enviar essa branch para ele.
3. Publicar no npm: `npm publish` (exige conta no npm, feito pelo dono).
4. No MeshBranch: apagar `packages/three-cad-measure/`, tirar o `"workspaces"`, o alias do Vite e o `paths` do tsconfig, e instalar `three-cad-measure` do npm. O resto do código do site não muda.

## 10. Riscos

| Risco | Plano |
|---|---|
| Quebrar o medidor ao mover arquivos | um passo por PR, com a validação da seção 8 em cada um |
| Versões diferentes do three.js no site e no pacote | `three` como peer dependency; o site é quem instala |
| Quem usa esquecer de ligar o three-mesh-bvh | o `MeasureTool` avisa no console e funciona mais devagar, sem quebrar |
| Mudanças futuras do three.js (por exemplo, o `CSS2DRenderer`) | a CI roda os testes e o build do pacote com a versão do three.js do site; testar também a versão mínima fica para quando o pacote tiver repo próprio |
| Manter o pacote depois de publicado | só depois da mudança de repositório; até lá, ele segue as versões do site |

## 11. Fora deste plano

- Publicar no npm e criar o repositório novo (seção 9 fica para depois).
- Painel pronto em HTML puro para quem não usa React. Pode entrar depois como `three-cad-measure/panel`.
- Leitor de STEP dentro do pacote. O pacote só recebe as faixas de faces; quem lê o arquivo é o app.
