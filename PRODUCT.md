# Product

<!-- impeccable:product-schema 1 -->

## Platform

desktop

## Users

Equipe de Comunicação e TI da **Prefeitura Municipal de Telêmaco Borba (Paraná)** operando computadores Windows no fluxo diário de diagramação, conferência e publicação do Boletim Oficial do Município.

## Product Purpose

Substituir o fluxo manual no Adobe InDesign por uma aplicação desktop standalone e 100% offline que automatiza a unificação de atos oficiais (PDFs enviados por secretarias), a geração do sumário dinâmico em duas passadas, a numeração sequencial, a aplicação de capa e cabeçalho vetoriais e a exportação otimizada para portal web (~150 DPI) ou impressão (300 DPI). O sucesso significa publicar edições regulares e complementares com rapidez, fidelidade visual e zero perda de assinaturas digitais ou cortes de página.

## Positioning

Pipeline offline especializado em diários e boletins oficiais municipais: combina sanitização/achatamento via Ghostscript embarcado (preservando selos ICP-Brasil/Gov.br e PDFs escaneados), enquadramento geométrico proporcional sem distorção ou rotação forçada (`bottom-center` em retrato e topo abaixo do cabeçalho em paisagem) e sumário _Two-Pass_ com recálculo automático de paginação.

## Operating Context

- Ambiente desktop Windows (`minWidth: 1024`, `minHeight: 680`), sem acesso à internet obrigatório, sem banco de dados e sem autenticação.
- Persistência de rascunhos em arquivos locais `.boletim.json`, com detecção de arquivos PDF ausentes ou movidos no Windows Explorer e lista de projetos recentes.
- Entrada de arquivos heterogêneos (PDFs nativos, escaneados, assinados digitalmente, formatos A4 Retrato, Paisagem, Carta e Ofício).
- Publicação de edições ordinárias e edições complementares (`Edição XXXX - Complementar`), com opção de incluir ou omitir Capa e Sumário.

## Capabilities and Constraints

- **100% offline:** todos os ativos (worker local do `pdfjs-dist`, binário portátil `gswin64c.exe` + `gsdll64.dll`, templates vetoriais) são empacotados localmente via Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- **Estrutura configurável:** Capa (Página 1, sem número impresso) e Sumário dinâmico são opcionais; modo Complementar acrescenta `- Complementar` após o número da edição na capa e no cabeçalho.
- **Gestão da fila:** importação múltipla por diálogo ou Drag & Drop, reordenação manual, ordenação hierárquica por Categoria/Órgão configurável, edição de título e ementa, substituição de arquivo preservando metadados, histórico Desfazer/Refazer (`Ctrl+Z`/`Ctrl+Y`) e navegação direta ao clicar no card.
- **Pré-visualização e diagnóstico:** preview interativo com âncoras de seção, página digitável, navegação por scroll do mouse, guias de margem/cabeçalho (`ContentBox`), verificação de integridade do sistema e logs locais em `%APPDATA%\pdf-merge\logs\app.log`.
- **Proteção contra perda de dados:** indicador de estado (`Salvo` / `Não salvo`) e alerta ao sair ou trocar de projeto com alterações pendentes.
- **Terminologia oficial:** "Boletim Oficial", "Atos Oficiais", "Edição nº", "Complementar", "Sumário", "Categoria/Órgão", "Ementa".

## Brand Commitments

- Identidade institucional da **Prefeitura Municipal de Telêmaco Borba — Paraná**.
- Ativos oficiais preservados: brasão municipal (`resources/icon.png`), template vetorial de capa (`assets/templates/capa-template.pdf`) e template vetorial de cabeçalho (`assets/templates/cabecalho-template.pdf`).
- Tom de voz claro, direto, técnico-institucional em português do Brasil (`pt-BR`).

## Evidence on Hand

- Especificações de produto, arquitetura e geometria em `.specs/01-product-spec.md`, `.specs/02-architecture-spec.md` e `.specs/03-pdf-geometry-spec.md`.
- Templates vetoriais reais em `assets/templates/capa-template.pdf` e `assets/templates/cabecalho-template.pdf`.
- Configuração geométrica ativa em `layout.config.json`.
- Documento oficial de teste em `assets/pdfs/ATA 02.2025 CHAMAMENTO PUBLICO 03.2025.pdf`.
- Sem métricas de telemetria ou depoimentos externos (uso interno offline; não fabricar números ou depoimentos).

## Product Principles

1. **Precisão editorial acima de tudo:** paginação, margens de segurança e integridade visual dos atos oficiais nunca podem ser comprometidas por automação apressada.
2. **Operação offline confiável:** cada etapa crítica (sanitização, composição, preview, exportação e diagnóstico) deve funcionar integralmente sem rede nem dependências externas.
3. **Fluxo contínuo sem fricção:** edição de metadados, organização da fila e conferência do PDF acontecem lado a lado, com atalhos de teclado e resposta imediata.
4. **Segurança contra perda de trabalho:** alterações não salvas, arquivos movidos no disco e falhas de renderização são sinalizados explicitamente com caminhos de recuperação.

## Accessibility & Inclusion

- Operação completa por teclado (atalhos globais `Ctrl+N/O/S/I/E/Z/Y`, `Ctrl+1/2/3`, `Ctrl++/-/0`, `F5` e navegação por setas no combobox de categorias).
- Contraste legível em temas claro e escuro, com suporte à preferência do sistema operacional (`Claro` / `Escuro` / `Sistema`).
