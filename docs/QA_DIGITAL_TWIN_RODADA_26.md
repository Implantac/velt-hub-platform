# QA — Digital Twin pessoal · rodada 26

**Desenvolvimento local concluído e validado; não publicado. Manutenção de dependências pendente.**

## Base, recuperação e cronologia

Base publicada registrada25: `7134bbc64a3c28ab3946d075a22b23eec3a3fb1a`, já contendo o projeto completo18–24 e o CI25 aprovado. Não houve consulta nova à main, CI remoto, Lovable ou Vercel nesta rodada. Sucesso remoto25 é histórico; não equivale a CI/deploy26. Apps conectados não autorizam mutações remotas.

A persistência do workspace trouxe59 de737 arquivos da cópia25;678 estavam ausentes, não divergentes. Foi criada uma cópia26 isolada usando esses59 arquivos e as678 fontes byte-idênticas do ZIP24 selado, SHA256 `1244f3bd78576f7722b5170f22057afe67871aa428b28386b03a40bf48ca0672`. **Os737 hashes publicados foram conferidos**, incluindo os cinco documentos25 e a configuração pública .env já existente na base. Nenhuma cópia histórica foi reparada/sobrescrita; nenhum ambiente privado foi copiado. Git somente local/sem remote; base local de referência é um snapshot de conteúdo, não uma nova publicação ou substituição do histórico GitHub.

Referência instruída da sessão:12/11/2026,America/Sao_Paulo. O relógio do ambiente é uma observação separada nos recibos e não altera essa autoridade. ZIPs selados18–24 e recibos de publicação25 não foram reescritos.

## Problemas do consumidor anterior

TwinPanel chamava getDigitalTwin/upsertDigitalTwin da API legada; o prefill ocorria durante render e dependia de work_style truthy, podendo ignorar os outros campos ou repor uma edição. Horas vazias/entrada inválida eram convertidas a0 via Number(value)||0. Arrays eram unidos e separados por vírgula, perdendo limites/ordem/conteúdo literal de itens. Não havia confirmação integral da base/recibo, revisão/consentimento ou isolamento próprio por conta. O servidor legado atualiza sem CAS completo, ignora erro da pré-leitura e permanece uma fronteira distinta.

**Somente o consumidor Twin foi migrado**, como adapter fino para DigitalTwinSurface. As funções antigas permanecem exportadas em brain-evolution.functions.ts, sem mudança de bytes. Não há consumidor conhecido de UI delas no código atual; isso não remove endpoints nem corrige clientes externos/antigos. Skills compartilhado continua intacto. Os outros cinco painéis (Experimentos/Decisões/Anti-golpe/Conselho/Mentor) não foram corrigidos/homologados por esta mudança.

## Contrato pessoal e leitura

- Escopo explícito `{accountId,workspaceId}` antes de consulta; accountId deve coincidir com Auth. Guard confirma a sessão antes de cada RPC; o servidor protege uma troca posterior ao guard.
- Membership reconhecida owner/admin/editor/viewer; viewer só escreve seu próprio perfil. A política existente de Twin é pessoal por user_id+workspace membership. Nenhuma RLS/migration/constraint/tipo foi alterada.
- GET dedicado getPersonalDigitalTwin, SELECT completo filtrado por user_id/workspace_id e maybeSingle. Erro, singleton múltiplo, undefined, campo ausente ou escopo incompatível são falha, nunca ausência. Somente null em snapshot válido confirma ausência.
- Registro completo com nove campos, ID/escopo/versão/criação/atualização/inferred/observations, sem coerção/truncamento. Limites amplos de legado e teto total262144 caracteres; JSON técnico limitado a65536 caracteres/8000nós/profundidade24. Excesso falha fechado, não é recortado.
- Loading/falha inicial/ausência/cache antigo separados. Releitura GET não grava e não substitui o rascunho; base diferente exige escolha explícita para descartá-lo/carregar a versão lida.

## Edição preservadora

Nove campos opcionais: work_style/daily_hours/audience_type/best_channel/monetization_model/preferred_formats/avoided_formats/pain_points/strengths. Sem default inventado de horas ou perfil vazio. Novo zero ou lista declarada sem itens é informação deliberada; todos os campos nulos não criam uma linha por padrão.

Rascunho é preenchido integralmente ao começar, sem setState durante render ou dependência no estilo. Comparar primeiro o texto/array original permite **omitir campos não alterados**, preservando inclusive valores legados fora dos limites novos, strings vazias, null/lista vazia, precisão de horas e itens vazios antigos. Alterar outro campo não obriga normalizar esse legado.

Novos textos limitados a80/120/40/60; somente texto exatamente vazio editado vira null, sem trim implícito. Horas novas finitas0–24: string vazia→null,0→0, decimal com ponto/vírgula; notação científica/espacos/unidades/infinito/NaN não são reinterpretados. Um valor antigo inalterado continua original. APIs aceitam somente número/null, sem coerção de strings.

Listas são arrays de campos individuais, não split/join de vírgula: até20 itens,40 caracteres em formatos e120 em dificuldades/forças quando uma lista é explicitamente alterada. Itens novos vazios/só espaços devem ser preenchidos ou removidos, sem trim silencioso dos válidos. Vírgulas, quebras, repetição e ordem preservadas. Null (“não informado”) e[] (“declarada sem itens”) têm ações e apresentação diferentes. Modificar uma lista valida a lista proposta inteira; deixá-la intacta preserva até itens legados que não caberiam em uma nova lista.

Escolher editar→editar→revisar antes/depois dos campos alterados→consentir→salvar. Back usa botão não-submit com default cancelado e formulário por etapa. Nada é salvo em change/blur/navegação. No-op semântico fica visível sem convidar regravação; API também confirma no-op sem mudar campo/versão/data. Consentimento é local da montagem e é revogado por mudança/leitura/remount, não armazenado com o draft.

## Gravação dedicada e recibo

savePersonalDigitalTwin recebe escopo, base integral nullable, changes estrito apenas dos nove campos e operationId UUID. Não aceita patch de inferred/observations/ID/datas/versão/atores. recordDigitalTwin:

1. Valida input/conta e membership; faz pré-leitura pessoal completa e exige igualdade de todos os campos/JSON/versões/datas com a base esperada, inclusive ausência.
2. No-op devolve a mesma linha/data/metadados, sem segunda membership ou mutação.
3. Mudança revalida membership imediatamente antes da escrita (preflight, não atomicidade). INSERT apenas após ausência confirmada, com ID=operationId, versão1, campos não declarados nulos, inferred{},observations[], criação/atualização explícitas. UNIQUE existente resolve disputa de criação com erro, sem fallback UPDATE.
4. UPDATE somente dos campos efetivamente diferentes e version+1, com filtros ID,user_id,workspace_id,version,updated_at exatos. Versão limite int32 falha antes da escrita. O trigger touch_updated_at existente fornece a data real de atualização; não se compara a um timestamp fabricado pelo relógio da requisição.
5. Exige uma linha retornada válida e confere recibo integral: referência/ator/workspace/mode/changedFields/valores/ID/versão/data, preservação da criação/inferred/observations e demais campos. No-op é igualdade integral; update exige versão+1 e data diferente; create exige defaults e datas conferidos. Datas equivalentes com offsets/zeros são reconhecidas sem perder microssegundos.

Sem UPSERT/delete, retry POST, cleanup de linha após erro, eventos/memórias/cache DB/IA/onboarding/Score/recomendação ocultos. Outros leitores (ex.: Conselho/Decisões) poderão usar um perfil salvo em consultas futuras; salvá-lo não executa esses motores nem prova personalização ou resultados.

## Runtime, incerteza e respostas tardias

Chaves de snapshot/draft/recibo incluem conta+workspace. Query de view é desabilitada para rede, GC5min inativa; não usa localStorage/sessionStorage/persistência do rascunho. Ledger de módulo guarda somente flags/referência/feedback, nunca campos pessoais/JSON privados de SSR. Snapshot SSR é idle.

Trava síncrona antes do primeiro await evita segundo clique no mesmo runtime e sobrevive remount. POST com resultado não confirmado mantém draft e referência, bloqueia editar/salvar/descartar e não executa follow-up GET/POST automático. GET de montagem/retorno não basta para desbloquear: é necessário GET deliberado válido+conferência humana renovada+abandono explícito, sem reenvio/rebase. Um novo envio depois disso é nova intenção revisada, não replay da anterior.

Recibo confirmado continua sucesso primário se a releitura falha, retorna outro estado ou o observador já saiu. Aviso de releitura é separado. Handler desmontado não inicia follow-up RPC; resposta atualiza só cache/flags de sua chave original. Conta/workspace novos têm child keyed e consentimento próprios. Uma requisição já enviada pode terminar na conta original; navegar não promete cancelamento/rollback.

Browser reteve causalmente POST pendente em remount, saiu totalmente antes de liberá-lo (zero follow-up Twin GET do observador antigo), trocou conta durante POST e GET e workspace durante GET/POST. Draft/base/checkbox novos permaneceram e nenhum RPC indevido foi despachado. Nova montagem pode realizar seu próprio GET legítimo.

## Interface, idioma e verificação visual

H1 do BrainLabFrame preservado, Twin h2 e cards/editor/feedback/erro h3; labels/fieldset/legend, foco de etapa/retorno e botão44px. UI somente texto escapado, inclusive technical JSON; sem executar HTML ou converter URL técnica em link. PT/EN87folhas novas por idioma, todos os namespaces anteriores intactos. Timestamp visível no fuso America/Sao_Paulo com browser de QA emAsia/Tokyo.

320/1280px em ambos idiomas. A primeira revisão de screenshot encontrou header estreito no celular apesar de zero overflow/Axe: alterado para empilhar título/descrição/ação. Adicionadas regressões de classes e bounding box >=220px/ação abaixo no browser. Todo o código foi congelado novamente e gates/build/HTTP/três suítes de navegador repetidos; os resultados anteriores estão em history e não são usados como finais.

## Evidências no código final

| Camada                          | Resultado                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Runtime local                   | Node22.13.0 /Chromium158.0.8127.18                                                                                    |
| Testes completos finais         | **4456 aprovados /143arquivos /0falhas**,400 novos em7suítes                                                          |
| Typecheck/lint finais           | PASS28,14s /22,86s                                                                                                    |
| Build Vercel local              | PASS, envelope local heap1536MB/swap1536MB temporários; produto/CI intactos                                           |
| Digital Twin                    | **45 checks /45 Axe**                                                                                                 |
| Skills nativo regressão         | **53 checks /31 Axe**                                                                                                 |
| Skills Lab/integração regressão | **35 checks /33 Axe**                                                                                                 |
| Browser combinado               | **133 checks /109 Axe**, zero violações detectadas/pageErrors/routeErrors/RPCs ou mutações inesperadas                |
| HTTP local anônimo              | **30 HTML /25 assets /0erros**; shells privados não homologam acesso autenticado                                      |
| Transporte sintético            | **22POST Twin +39POST Skills =61**,7GET Twin no harnessSkills e8GET Skills no harnessTwin;245reportsCSP interceptados |
| Preservação                     | **649src** iguais gates/build/browser/final;625 outros src baseline,31migrations e protegidos intactos                |
| Cleanup                         | Ambos previews encerrados,8080fechada,swap0/arquivo removido, saída compilada hasheada/removida                       |

Vitest puro/SSR/handlers com Supabase sintético e Chromium real no artefato Vercel, Auth/RPC somente no harness externo. Não há modo demo/mocks novos no produto. BrowsernegaHTTPexterno/fechaWS, servidorfetchnegado; zero tentativas inesperadas detectadas, não certificação de firewall de todos os transportes. Axe não certifica WCAG, e245reportsCSP interceptados não são um atestado de conformidade CSP.

Históricos preservados: tentativa tsc com heap padrão esgotou memória do sandbox; envelope local1536+swap resolveu sem mudar produto/CI. Uma fixture SSR tinha array readonly incompatível com props; ajustada apenas no teste. Asserções de contagem de arquivos durante preparação do freeze foram corrigidas após listar21novos src, não mudanças de produto. Resultados não passaram a ser aprovados por ocultar falhas. Revisão móvel final passou após repetição completa.

## Dependências e limites não resolvidos

Auditoria pública26: geralexit1/**sete moderados dev**, produção --omit=dev --audit-level=moderate exit0/**zero**. Lock `82539eb958951d9aed7233a40ac81b3a86091b5cb72ae874dcbe0d7cfa8e264a` intacto; cadeia minimatch anterior continua exigindo manutenção/revisão segura. Sem fix forçado/fork/override/waiver/threshold/CI alterado ou aceite de risco. Zero em produção é recorte, não correção ou encerramento da pendência.

Perfil é registro substituível, não histórico imutável. operationId é referência/ID na criação, não chave idempotente durável; não garante exactly-once. Trava/draft não coordenam abas/reloads/processos/dispositivos. Pré-leitura integral+CAS protegem esta API, não todos os escritores; legacy endpoints continuam com outro contrato. Membership preflight não é atômica com write/RLS. Precisão/trigger/concorrência/Postgres/RLS reais não foram homologados26 e nenhuma política/migration foi aplicada.

Auth/shell/workspace/motores/Skills/Learning/Navigator/Coach/Score/Missões/Dashboard e outros cinco painéis preservados. Homologação Auth/RLS/Postgres/SMTP/IA/provedores reais, instalação limpa/backup/LGPD e liberação comercial continuam dependentes de autorização/ambiente isolado. Perfil não é certificação/diagnóstico/avaliação de equipe/previsão ou prova de resultado.

Entrega contém projeto completo (sem .env/credenciais/Git/deps/runtime/cache/artefatos de deploy) e patch incremental26 sobre7134bbc. Preservar o .env público já presente na base autorizada ou configurar ambiente próprio sem segredos no repositório; nenhum ambiente privado é distribuído. Não aplicar cumulativos18–24 novamente. Conferir recibos de patch/hash/cleanup e ZIP externo; não inferir conclusão se o recibo final falhar.
