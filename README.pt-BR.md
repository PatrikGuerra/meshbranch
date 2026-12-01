<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" width="88" height="88" alt="Logo do MeshBranch">
  </picture>
</p>

<h1 align="center">MeshBranch</h1>

<p align="center">
  <b>Veja, inspecione e meça os modelos 3D de qualquer repositório público do GitHub, direto no navegador.</b><br>
  STEP · STL · OBJ — sem instalar, sem login, sem upload.
</p>

<p align="center">
  <a href="https://patrikguerra.github.io/meshbranch/"><img alt="Demo" src="https://img.shields.io/badge/demo-abrir-0f766e?style=flat-square"></a>
  <a href="https://github.com/PatrikGuerra/meshbranch/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PatrikGuerra/meshbranch/ci.yml?style=flat-square&label=CI"></a>
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/github/license/PatrikGuerra/meshbranch?style=flat-square"></a>
  <a href="README.md"><img alt="English" src="https://img.shields.io/badge/readme-English-555?style=flat-square"></a>
</p>

<p align="center">
  <img src="docs/assets/viewer.png" alt="Uma montagem STEP aberta no MeshBranch" width="900">
</p>

## Por quê

O GitHub mostra arquivos STL, mas não mostra montagens STEP, grupos de OBJ nem as peças dentro deles. Para revisar uma mudança mecânica, é preciso baixar o arquivo e abrir num programa de CAD.

O MeshBranch abre o arquivo onde ele já está. Cole o link de um repositório, branch, pasta ou arquivo, e o modelo aparece no navegador com a árvore de peças completa.

## Recursos

| | |
|---|---|
| **Formatos de CAD e impressão** | Montagens STEP/STP (lidas com OpenCascade em WebAssembly), STL (binário e texto) e OBJ com as cores do `.mtl`. |
| **Árvore de peças** | Todas as peças e submontagens do STEP, com busca. Mostrar, esconder ou isolar qualquer peça; clicar no 3D acha a peça na árvore. |
| **Visual por peça** | Cor, transparência (0–90%) e modo de vista de cada peça ou grupo; um clique volta às cores do arquivo. |
| **Medidor** | Distâncias entre vértices, arestas e faces, com snap, como num CAD. [Veja abaixo](#medidor). |
| **Vistas** | View cube com 26 vistas, Fit/Iso/Top/Front/Right, projeção perspectiva ou ortográfica, sólido, arestas ou wireframe, grade. |
| **Navegador do repositório** | Árvore de arquivos de qualquer branch ou commit, só com os arquivos 3D, com busca e filtros por formato. |
| **Links para compartilhar** | O endereço segue o caminho do GitHub (`#/owner/repo/blob/<branch>/<arquivo>`), para colar num PR ou issue. |
| **Privado por padrão** | Roda todo no navegador. Os arquivos vêm direto do GitHub e não saem do seu computador. |
| **Leve no limite do GitHub** | Funciona sem token. Baixar arquivos não gasta pedidos à API, e os arquivos ficam guardados no navegador. |

<p align="center">
  <img src="docs/assets/parts.png" alt="Uma peça azul e transparente, e uma submontagem escondida, no tema escuro" width="900">
</p>

## Medidor

Aperte <kbd>M</kbd> ou o botão **Measure** e escolha até dois itens. O cursor gruda em vértices, meios de aresta, centros de círculo e arestas; as faces acendem sob o cursor. Segure <kbd>Alt</kbd> para desligar o snap.

<p align="center">
  <img src="docs/assets/measure.png" alt="Duas faces paralelas medidas: mínima, máxima, centro, perpendicular e ângulo" width="900">
</p>

| Seleção | Medidas |
|---|---|
| Vértice | X, Y, Z |
| Aresta reta | comprimento |
| Círculo ou arco | raio, diâmetro, comprimento, centro |
| Face | área; normal (plano); raio, diâmetro e eixo (cilindro) |
| Dois itens | distância mínima, máxima e entre centros, cada uma com ΔX/ΔY/ΔZ |
| Plano + ponto, ou planos/retas paralelos | distância perpendicular |
| Retas, planos, eixos de cilindro | ângulo |
| Dois furos ou pinos paralelos | distância entre os eixos |

Valores medidos na malha de uma superfície curva aparecem com `≈`. STL e OBJ não têm faces de CAD; o MeshBranch estima as faces pelos triângulos e mede do mesmo jeito. O projeto do medidor está em [`docs/MEASURE.md`](docs/MEASURE.md).

## Links

| GitHub | MeshBranch |
|---|---|
| `github.com/owner/repo` | `…/meshbranch/#/owner/repo` |
| `github.com/owner/repo/tree/<branch>/<pasta>` | `…/meshbranch/#/owner/repo/tree/<branch>/<pasta>` |
| `github.com/owner/repo/blob/<branch>/<arquivo>` | `…/meshbranch/#/owner/repo/blob/<branch>/<arquivo>` |
| qualquer link do GitHub | `…/meshbranch/#ref=<link>` |

## Teclado

| Tecla | Ação | Tecla | Ação |
|---|---|---|---|
| <kbd>F</kbd> | ajustar a câmera | <kbd>E</kbd> | sólido com arestas |
| <kbd>0</kbd> | isométrica | <kbd>W</kbd> | wireframe |
| <kbd>7</kbd> / <kbd>1</kbd> / <kbd>3</kbd> | topo / frente / direita | <kbd>G</kbd> | grade |
| <kbd>5</kbd> | perspectiva ↔ ortográfica | <kbd>M</kbd> | medidor |
| <kbd>Esc</kbd> | limpar seleção ou medida | ↑ ↓ <kbd>Espaço</kbd> | andar na árvore, mostrar/esconder peça |

## Limites

- Só repositórios públicos. Sem login, o GitHub aceita **60 pedidos por hora por IP**; abrir um repositório gasta de 1 a 3, baixar arquivos não gasta nada.
- Arquivos no Git LFS ainda não abrem (planejado).
- 3MF, glTF/GLB e PLY estão planejados para a v1.1.

## Rodar no seu computador

Precisa de Node.js 22 ou mais novo.

```bash
npm install
npm run dev        # servidor de desenvolvimento
npm test           # testes (Vitest)
npm run build      # site estático em dist/
npm run preview    # serve o dist/ em 127.0.0.1
```

Cada push na branch padrão é testado e publicado no GitHub Pages pelo [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Créditos

| Projeto | Uso | Licença |
|---|---|---|
| [three.js](https://threejs.org) | desenho 3D, leitores de STL/OBJ/MTL, controles de câmera | MIT |
| [occt-import-js](https://github.com/kovacsv/occt-import-js), de Viktor Kovacs | leitura de STEP no navegador | LGPL-2.1 |
| [Open CASCADE Technology](https://dev.opencascade.org) | o núcleo de CAD dentro do occt-import-js | LGPL-2.1 com exceção |
| [three-viewport-gizmo](https://github.com/Fennec-hub/three-viewport-gizmo) | o view cube | MIT |
| [React](https://react.dev) | interface | MIT |
| [Vite](https://vite.dev) e [Vitest](https://vitest.dev) | build e testes | MIT |
| [TypeScript](https://www.typescriptlang.org) | linguagem | Apache-2.0 |

O occt-import-js é carregado como módulo e arquivo WebAssembly separados, sem mudanças, como a LGPL permite.

Referências: [Online3DViewer](https://github.com/kovacsv/Online3DViewer) (MIT) para o visualizador, e a ferramenta Measure do Onshape para o medidor.

Modelos nas imagens: `as1_pe_203.stp` do [kovacsv/Online3DViewer](https://github.com/kovacsv/Online3DViewer) (MIT), e as peças de extrusora e duto do [prusa3d/Original-Prusa-i3](https://github.com/prusa3d/Original-Prusa-i3) (GPL-2.0). O MeshBranch só mostra esses arquivos a partir dos repositórios deles.

## Licença

[MIT](LICENSE) © 2026 Patrik Guerra
